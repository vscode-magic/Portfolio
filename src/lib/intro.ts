import { useSyncExternalStore } from "react";
import { gsap, ScrollTrigger } from "./gsap";
import { MOBILE } from "./device";

/* ====================================================================================================
   intro.ts: entire website input in one file (replaces introFx.tsx)

   1. decision whether to play full intro (first visit, Ctrl+F5, ?intro)
   2. scene state read by ambient.tsx in each frame
   3. start curtain from index.html + refresh the layout in the background (without waiting)
   4. goals when hero shows text, navigation and unlocks scroll
   5. playQuick (normal input) and playIntro (full, approx. 5.2 s) scenarios;
                    on the phone simpler and gentler, approx. 2.1 s)
   6. startEntrance the only function that app.tsx calls
   ======================================================================================== */

/* ----------1st decision ---------- */

const KEY = "portfolioIntroSeen";

// Full intro: first entry in the session, after a hard refresh or with ?intro in the address.
function decide(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const forced = new URLSearchParams(location.search).has("intro");
    const seen = sessionStorage.getItem(KEY) === "1";
    sessionStorage.setItem(KEY, "1");
    return !reduce && (forced || !seen);
  } catch {
    return false;
  }
}
export const INTRO_PLAYS = decide();

// Ctrl+F5 /Ctrl+Shift+R /Cmd+Shift+R: reset the flag just before reloading
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    const hard =
      (e.key === "F5" && (e.ctrlKey || e.shiftKey)) ||
      (key === "r" && e.shiftKey && (e.ctrlKey || e.metaKey));
    if (!hard) return;
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* We ignore */
    }
  });
}

/* ----------2nd scene (read by ambient in each frame) ---------- */

// Final state: the scene at rest as the user sees it after the intro.
const FINAL = {
  light: 1, // brightness of light layers (core, halo)
  size: 1, // light size: from a spark to a full spot
  bloom: 1, // spots fly out of the light into their places
  rays: 1, // streaks of light unfold from the upper left corner
  burst: 1, // particles fly out of the ignition light and into their places
  zoom: 0, // camera rollover: the scene starts slightly enlarged
  streak: 0, // anamorphic streak of light upon ignition
  defocus: 0, // 0-1: blur the entire scene (over-focus)
  dust: 1, // the brightness of dust beyond light
  script: 0, // 0-1: how much the script takes control of the lighting
  path: 1, // the progress of light along the path
  vignette: 0, // additional closure of the vignette
  grain: 0, // extra grain
  boost: 0, // a momentary "flash" of light
};

// Initial state of full intro: dark, blur, closed vignette.
const START: typeof FINAL = {
  light: 0,
  size: 0.1,
  bloom: 0,
  rays: 0,
  burst: 0,
  zoom: 1,
  streak: 0,
  defocus: 1,
  dust: 0,
  script: 1,
  path: 0,
  vignette: 1,
  grain: 1,
  boost: 0,
};

// Initial state of the intro on the phone: no camera rollover, vignette or grain (any of these
// effects is a full-screen layer that the phone must redraw every frame).
// Only a gentle brightening remains: light, stains and dust emerge from the darkness.
const START_MOBILE: typeof FINAL = {
  ...START,
  size: 0.6,
  rays: 1,
  burst: 1,
  zoom: 0,
  script: 0,
  path: 1,
  vignette: 0,
  grain: 0,
};
const START_NOW = MOBILE ? START_MOBILE : START;

export const stage: typeof FINAL = {
  ...(INTRO_PLAYS
    ? START_NOW
    : { ...FINAL, light: 0, defocus: 0.7, zoom: MOBILE ? 0 : 0.4 }),
};

// Light route (0-1 screen): ignition in the middle, slow descent towards the header (bottom left).
// The first point is also the place where the dust flies out.
export const INTRO_PATH = {
  x: [0.5, 0.42, 0.32, 0.26],
  y: [0.42, 0.52, 0.63, 0.68],
};

// ambient records a wave of light here so that the intro can trigger it
export const hooks: {
  pulse?: (x: number, y: number, strength?: number) => void;
} = {};

/* ----------3. start: curtain from index.html and refresh in the background ---------- */

// Removes the black veil from index.html (duration 0 = immediately)
function liftBoot(duration: number) {
  const el = document.getElementById("boot");
  if (!el) return;
  if (duration <= 0.02) {
    el.remove();
    return;
  }
  gsap.to(el, {
    opacity: 0,
    duration,
    ease: "power2.out",
    overwrite: true,
    onComplete: () => el.remove(),
  });
}

// The intro does NOT wait for anything (fonts, images, load). Layout that may have moved
// after loading fonts and images, we calculate them in the background, without blocking the start.
function refreshInBackground() {
  const refresh = () => ScrollTrigger.refresh();
  void document.fonts?.ready.then(refresh);
  if (document.readyState !== "complete") {
    window.addEventListener("load", refresh, { once: true });
  }
}

/* ----------4. Goals ---------- */

export type Gate = "text" | "chrome" | "done";

const open: Record<Gate, boolean> = {
  text: false, // words in hero can reveal themselves
  chrome: false, // Navigation
  done: false, // scroll unlocked, scroll hint
};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const openGate = (gate: Gate) => {
  if (open[gate]) return;
  open[gate] = true;
  emit();
};
const openAll = () => (["text", "chrome", "done"] as const).forEach(openGate);

export function useIntroGate(gate: Gate): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open[gate],
    () => true,
  );
}

export function onOpen(gate: Gate, cb: () => void): () => void {
  if (open[gate]) {
    cb();
    return () => {};
  }
  const listener = () => {
    if (!open[gate]) return;
    listeners.delete(listener);
    cb();
  };
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ----------5a. regular entrance (without full intro) ---------- */

// The light unfolds quickly and calmly after removing the curtain (this entrance after refreshing,
// not full intro); text and scroll are there immediately.
function playQuick(): () => void {
  openAll();
  const tweens = [
    gsap.to(stage, {
      light: 1,
      duration: 1.1,
      delay: 0.05,
      ease: "power2.out",
    }),
    gsap.to(stage, {
      defocus: 0,
      duration: 1.5,
      delay: 0.05,
      ease: "power2.inOut",
    }),
    gsap.to(stage, { zoom: 0, duration: 1.8, delay: 0.05, ease: "power2.out" }),
  ];
  return () => tweens.forEach((t) => t.kill());
}

/* ----------5b. full intro: "sharpen" (approx. 5.2 s) ---------- */

// Concept (inspired by PS5 boot background, approx. 11-15 s of video, no logo): one,
// continuous movement in four acts, built solely from layers of ambient music. Dynamics
// is matched to the measurement of this sequence in the video (brightness, sharpness, beam):
//
// 1. Bokeh fog (0-1.6 sec): huge, blurred circles of light in the dark, slowly
//    brighten to the first peak. The view window (vignette) is narrow and slowly closing
//    opens.
// 2. Breathing (1.6-2.25 s): brightness quickly descends to almost darkness, and at this
//    At the same time, the sharpness "pops": the discs turn into small, sharp ones
//    sparks. It is this moment of darkness between acts that makes it dynamic.
// 3. Shaft (2.25-4.1 s): Streaks of light emerge from the upper left corner, beneath
//    colors spread and the light (and fog at the bottom of the frame) grows to fullness.
// 4. Content (3.3 s+): when the sheaf is almost full, text enters, then navigation,
//    and finally the light returns to the cursor.
//
// Rules that make "premium":
// -the light curve has three sections that connect at the peak and valley with
//   zero velocity (sine), so there is no jerk anywhere;
// -the remaining properties have one smooth curve (no glued tweens);
// -acts overlap and the camera flows from the first to the last frame;
// -no "events" (waves, flashes): everything is continuous;
// -the last move (giving the cursor control) ends with the "done" gate,
//   so the last frame of the intro and the first frame of the page are identical.
const T = {
  peak: 1.6, // first brightness peak: bokeh fog in full swing
  dip: 2.25, // valley of brightness = moment of sharpening
  full: 3.7, // full brightness
  dust: 0.1, // dust emerges as fuzzy discs
  burst: 0.3, // particles spread from the ignition point
  vignette: 0.2, // the view window slowly opens
  grain: 0.5, // the grain falls silent
  zoom: 0, // the camera floats all the time
  size: 0.4, // the light grows
  focus: 1.45, // sharpness "snaps": rings → sparks (briefly and decisively)
  sweep: 1.0, // the light slides towards the headline
  rays: 2.25, // sheaf from the upper left corner
  bloom: 2.4, // colors spill out
  text: 3.3, // sheaf almost full: hero text enters
  chrome: 4.2, // Navigation
  handoff: 4.0, // the light goes back to roaming/cursor
  done: 5.2, // end: scroll unlocked
};

// Brightness levels in three sections of the "breathing" curve
const LIGHT = { peak: 0.55, dip: 0.15 };

// Modifier keys should not interrupt the intro (e.g. start Ctrl+F5)
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
const SKIP_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

// Full intro (computer): entire timeline described in the comment above.
function buildFullTimeline(tl: gsap.core.Timeline) {
  tl
    // camera: slow rollover from first to last frame
    .to(stage, { zoom: 0, duration: 4.8, ease: "power2.out" }, 0)
    // brightness: peak of fog, quick trough when sharpening, then builds to fullness
    // (sine.out at the start, so the fog is visible in the first second)
    .to(stage, { light: LIGHT.peak, duration: T.peak, ease: "sine.out" }, 0)
    .to(
      stage,
      { light: LIGHT.dip, duration: T.dip - T.peak, ease: "sine.inOut" },
      T.peak,
    )
    .to(
      stage,
      { light: 1, duration: T.full - T.dip, ease: "sine.inOut" },
      T.dip,
    )
    // dust emerges as huge, blurry discs (defocus is set to 1 to T.focus)
    .to(stage, { dust: 1, duration: 1.8, ease: "sine.inOut" }, T.dust)
    // the view window slowly opens, the grain fades away
    .to(stage, { vignette: 0, duration: 3.4, ease: "sine.inOut" }, T.vignette)
    .to(stage, { grain: 0, duration: 3.2, ease: "sine.out" }, T.grain)
    // particles spread from the ignition point; the glow falls out halfway
    // at the moment of sharpening, i.e. at the peak of movement
    .to(stage, { burst: 1, duration: 3.2, ease: "sine.inOut" }, T.burst)
    // light grows slower than brightness
    .to(stage, { size: 1, duration: 3.6, ease: "power2.inOut" }, T.size)
    // act 2: the focus snaps: the discs shrink into sharp sparks (briefly, decisively)
    .to(stage, { defocus: 0, duration: 0.9, ease: "power2.inOut" }, T.focus)
    // the light slides towards the headline
    .to(stage, { path: 1, duration: 3.4, ease: "sine.inOut" }, T.sweep)
    // act 3: a sheaf from the horn, then the colors
    .to(stage, { rays: 1, duration: 1.8, ease: "power1.inOut" }, T.rays)
    .to(stage, { bloom: 1, duration: 2.4, ease: "sine.inOut" }, T.bloom)
    // act 4: content
    .call(() => openGate("text"), [], T.text)
    .call(() => openGate("chrome"), [], T.chrome)
    // handover: light smoothly returns to roam/cursor
    .to(
      stage,
      { script: 0, duration: T.done - T.handoff, ease: "sine.inOut" },
      T.handoff,
    )
    .call(() => openGate("done"), [], T.done);
}

const TM = { text: 0.9, chrome: 1.4, done: 2.1 };

function buildMobileTimeline(tl: gsap.core.Timeline) {
  tl.to(stage, { light: 1, duration: 1.7, ease: "sine.inOut" }, 0.05)
    .to(stage, { size: 1, duration: 1.8, ease: "sine.out" }, 0.05)
    .to(stage, { bloom: 1, duration: 2.0, ease: "sine.inOut" }, 0.1)
    .to(stage, { defocus: 0, duration: 1.7, ease: "sine.inOut" }, 0.15)
    .to(stage, { dust: 1, duration: 1.6, ease: "sine.inOut" }, 0.25)
    .call(() => openGate("text"), [], TM.text)
    .call(() => openGate("chrome"), [], TM.chrome)
    .call(() => openGate("done"), [], TM.done);
}

function playIntro(): () => void {
  if (!INTRO_PLAYS) return () => {};

  Object.assign(stage, START_NOW);
  open.text = open.chrome = open.done = false;
  emit();

  gsap.ticker.lagSmoothing(120, 33);

  let finished = false;
  let speedUp: gsap.core.Tween | null = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    speedUp?.kill();
    gsap.ticker.lagSmoothing(0);
    Object.assign(stage, FINAL);
    openAll();
    SKIP_EVENTS.forEach((e) => window.removeEventListener(e, skip));
  };

  const tl = gsap.timeline({ onComplete: finish });

  function skip(e: Event) {
    if (speedUp) return;
    if (e.type === "keydown" && MODIFIERS.has((e as KeyboardEvent).key)) return;
    speedUp = gsap.to(tl, {
      timeScale: 6,
      duration: 0.35,
      ease: "power2.in",
      overwrite: true,
    });
  }

  if (MOBILE) buildMobileTimeline(tl);
  else buildFullTimeline(tl);

  SKIP_EVENTS.forEach((e) =>
    window.addEventListener(e, skip, { passive: true }),
  );

  return () => {
    tl.kill();
    finish();
  };
}

/* ----------6. only input for app.tsx ---------- */
export type ScrollMemory = {
  restore: () => Promise<void>;
  forget: () => void;
};

export function startEntrance(scroll?: ScrollMemory): () => void {
  let cancelled = false;
  let stop = () => {};

  const raf = requestAnimationFrame(() => {

    performance.mark("entrance:start");
    if (INTRO_PLAYS) {
      scroll?.forget();
      liftBoot(0);
      stop = playIntro();
      refreshInBackground();
      return;
    }
    void (scroll ? scroll.restore() : Promise.resolve()).then(() => {
      if (cancelled) return;
      liftBoot(0.4);
      stop = playQuick();
      refreshInBackground();
    });
  });

  return () => {
    cancelled = true;
    cancelAnimationFrame(raf);
    stop();
  };
}
