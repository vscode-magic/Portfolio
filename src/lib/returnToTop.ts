import { gsap, ScrollTrigger } from "./gsap";
import { INTRO_PATH, stage } from "./intro";
import { smoothScroll } from "./useSmoothScroll";
import { prepareWordReplay } from "./useWordReveal";
import { MOBILE, blur, unblur } from "./device";

/* ====================================================================================================
   returnToTop.ts: "return to top" as a background animation, not a regular scroll

   The concept: instead of a long ride up, the site "closes" in the dark
   it jumps to the very top and only there reveals itself.

   1. Cover (0-0.8 sec): The page content dissolves in blur and the background becomes
      "breathes in": the vignette closes the view window, focus disappears, colors and dust
      they return to the point of light, and the light itself slides towards the top of the screen.
      At the same time, the dock ("taskbar") collapses and hides behind the bottom edge of the screen,
      and the scrollbar is hidden for the duration of the entire animation.
   2. Jump (0.8 s): at the darkest moment, the scroll lands at 0, without moving.
   3. Reveal (0.8-2.95 s): opposite to the intro. First the sheaf comes in from
      upper left corner, light DECREASES from above towards the header, dust falls from
      top edge (in the intro it spreads from the center), sharpness returns quickly,
      and the content only comes into focus when the background is already glowing.
   4. Text (from 1.65 s): words enter the hero with exactly the same animation as
      always (useWordReveal), but only when the background is already lit and the light reaches
      to the header, just like in the intro. The words are hidden at the jump, so at
      there is nothing "already seen" when the content is revealed.

   Everything happens on the same `stage` parameters that ambient reads,
   so the background is the same, only "reversed" and from a different place.
   ======================================================================================== */

// The point where the scroll lands at 0 (end of the curtain)
const JUMP = 0.8;

// When the words come in after the jump (seconds after the jump): the background is already lit and the light
// reaches the headline (in the intro the text enters at the same moment)
const WORDS_AFTER_JUMP = 0.85;

// Light path on return: descends from the top towards the header (in intro: from the middle).
// This is also the place where the dust falls.
const RETURN_PATH = {
  x: [0.5, 0.44, 0.34, 0.26],
  y: [0.02, 0.2, 0.46, 0.68],
};

// Modifier keys should not interrupt the animation
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
const SKIP_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

let running = false;

// ambientMobile listens for this event and follows `stage` for as long as the animation runs
export const RETURN_EVENT = "returntotop";
export const isReturning = () => running;

// Content elements that dissolve: everything in <main> except the cursor dot,
// and a footer (this is where the button is clicked).
function contentTargets(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>("main > *"),
    ...document.querySelectorAll<HTMLElement>("main ~ footer"),
  ].filter((el) => !el.hasAttribute("data-cursor-dot"));
}

function replacePath(next: { x: number[]; y: number[] }) {
  INTRO_PATH.x.splice(0, INTRO_PATH.x.length, ...next.x);
  INTRO_PATH.y.splice(0, INTRO_PATH.y.length, ...next.y);
}

// The dock ("taskbar") collapses and hides behind the bottom edge of the screen, like an upside-down input.
// The movement has a gentle, springy "inhale" at the start (ease back.in): dock first
// it rises and expands slightly, then narrows and falls off the screen, turning off at the end.
//
// We only change the inline translate/scale/opacity, because Tailwind centers the dock with the property
// CSS translate (-translate-x-1/2), and GSAP transforms would absorb it and break it down. We're not moving
// CSS variables or pointer-events of the vortex: after the jump, the vortex sets its state itself, and we set it after the animation
// we only remove our own overrides. Returns null when the dock is not visible anyway.
function prepareDockHide() {
  const dock = document.querySelector<HTMLElement>("[data-dock]");
  if (!dock) return null;
  const shown = () =>
    parseFloat(getComputedStyle(dock).getPropertyValue("--bar")) > 0.05;
  if (!shown()) return null;

  const rect = dock.getBoundingClientRect();
  const distance = Math.max(0, window.innerHeight - rect.top) + 32;
  // horizontal shift from class (e.g. -50%); for transformations from Tailwind v3 classes it is "none"
  const baseTranslate = getComputedStyle(dock).translate;
  const baseX =
    baseTranslate && baseTranslate !== "none"
      ? baseTranslate.split(" ")[0]
      : "0px";

  const saved = {
    origin: dock.style.transformOrigin,
    pointerEvents: dock.style.pointerEvents,
  };
  dock.style.transformOrigin = "50% 100%";
  // without pointer-events Dock closes the open popup itself (see tick in dock.tsx)
  dock.style.pointerEvents = "none";

  const state = { p: 0 }; // 0 = in place, 1 = hidden (with back.in at the start slightly < 0)
  const apply = () => {
    const p = state.p;
    dock.style.setProperty("translate", `${baseX} ${p * distance}px`);
    dock.style.setProperty("scale", `${1 - 0.18 * p} ${1 - 0.12 * p}`);
    dock.style.opacity = String(1 - Math.min(1, Math.max(0, (p - 0.5) / 0.5)));
  };
  const restore = () => {
    ["translate", "scale", "opacity"].forEach((prop) =>
      dock.style.removeProperty(prop),
    );
    dock.style.transformOrigin = saved.origin;
    // vortex restores pointer-events when docked; we return to the saved value
    // only if the dock after the jump is still shown (i.e. the vortex has not reset)
    if (shown()) dock.style.pointerEvents = saved.pointerEvents;
  };
  return { state, apply, restore };
}

export function returnToTop(): void {
  const lenis = smoothScroll.lenis;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (running) return;

  // without movement or when already at the top: regular, smooth scroll
  if (reduce || window.scrollY < 4) {
    if (lenis) lenis.scrollTo(0, { duration: reduce ? 0.8 : 1.2 });
    else window.scrollTo({ top: 0 });
    return;
  }

  running = true;
  lenis?.stop();
  // phone: Lenis does not handle touch, so native scrolling is locked for the animation
  if (MOBILE) document.documentElement.style.overflow = "hidden";
  window.dispatchEvent(new Event(RETURN_EVENT));

  const rest = { ...stage }; // the resting state of the scene, to which we return at the end
  const savedPath = { x: [...INTRO_PATH.x], y: [...INTRO_PATH.y] };
  const targets = contentTargets();
  // classes in the footer have their own opacity transition which would interfere with the animation
  targets.forEach((el) => (el.style.transition = "none"));

  const dock = prepareDockHide();
  // the scrollbar shows up with every scroll event, so it would flash after the jump
  const scrollbar = document.querySelector<HTMLElement>("[data-scrollbar]");
  if (scrollbar) scrollbar.style.visibility = "hidden";

  // the light path changes while the scene is still fully visible, but this
  // doesn't move anything: light doesn't read the path (script = 0), but particles do
  // burst = 1 are in their places. Only then do they converge to a new point.
  replacePath(RETURN_PATH);
  stage.path = 0;

  let jumped = false;
  let finished = false;
  let speedUp: gsap.core.Tween | null = null;

  // playing the animation of words (set at the moment of jumping, see jump)
  let replayWords: (() => void) | null = null;
  const playWords = () => {
    replayWords?.();
    replayWords = null;
  };

  const jump = () => {
    if (jumped) return;
    jumped = true;
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    ScrollTrigger.update();
    // the texts visible at the top return to their "before animation" state while the content is still there
    // still covered; we will recreate them when the background is ready
    replayWords = prepareWordReplay();
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    speedUp?.kill();
    SKIP_EVENTS.forEach((e) => window.removeEventListener(e, skip));
    jump(); // if someone had interrupted before the jump
    playWords(); // words are never hidden
    gsap.set(targets, { clearProps: "opacity,filter" });
    targets.forEach((el) => (el.style.transition = ""));
    dock?.restore();
    if (scrollbar) scrollbar.style.visibility = "";
    replacePath(savedPath);
    Object.assign(stage, rest);
    lenis?.start();
    if (MOBILE) document.documentElement.style.overflow = "";
    running = false;
  };

  const tl = gsap.timeline({ onComplete: finish });

  // any interaction smoothly speeds up the animation
  function skip(e: Event) {
    if (speedUp) return;
    if (e.type === "keydown" && MODIFIERS.has((e as KeyboardEvent).key)) return;
    speedUp = gsap.to(tl, {
      timeScale: 5,
      duration: 0.35,
      ease: "power2.in",
      overwrite: true,
    });
  }

  const T = JUMP;

  // the dock rolls up and hides behind the lower edge (elastic "inhale", then falls)
  if (dock) {
    tl.to(
      dock.state,
      { p: 1, duration: 0.62, ease: "back.in(1.4)", onUpdate: dock.apply },
      0,
    );
  }

  tl
    // 1st veil: the content dissolves in blur, slightly in front of the background
    .to(
      targets,
      { opacity: 0, ...blur(8), duration: 0.65, ease: "power2.in" },
      0,
    )
    // the background "breathes in": the window closes, focus escapes, everything returns to light
    .to(stage, { vignette: 0.92, duration: T, ease: "sine.inOut" }, 0)
    .to(stage, { defocus: 0.85, duration: T, ease: "sine.inOut" }, 0)
    .to(stage, { light: 0.3, duration: T, ease: "sine.inOut" }, 0)
    .to(stage, { zoom: 0.35, duration: T, ease: "power2.inOut" }, 0)
    .to(stage, { rays: 0.25, duration: T, ease: "sine.inOut" }, 0)
    .to(stage, { bloom: 0.3, duration: T, ease: "sine.inOut" }, 0)
    .to(stage, { burst: 0, duration: T, ease: "sine.inOut" }, 0)
    // the light slides towards the top of the screen (start of the return route)
    .to(stage, { script: 1, duration: T, ease: "sine.inOut" }, 0)

    // 2nd jump: in the darkest moment, without driving
    .call(jump, [], T)

    // 3rd exposure: first a beam and light, focus returns quickly
    .to(stage, { light: 1, duration: 1.3, ease: "sine.out" }, T)
    .to(stage, { rays: 1, duration: 1.1, ease: "power2.out" }, T + 0.05)
    .to(stage, { defocus: 0, duration: 1.1, ease: "power2.out" }, T + 0.05)
    .to(stage, { bloom: 1, duration: 1.5, ease: "sine.inOut" }, T + 0.15)
    .to(stage, { burst: 1, duration: 1.6, ease: "sine.inOut" }, T)
    .to(stage, { vignette: 0, duration: 1.4, ease: "sine.inOut" }, T)
    .to(stage, { zoom: 0, duration: 1.6, ease: "power2.out" }, T)
    // the light comes down from above towards the header
    .to(stage, { path: 1, duration: 1.6, ease: "sine.inOut" }, T)
    // content (header, navigation) sharpens when the background is already lit
    .to(
      targets,
      { opacity: 1, ...unblur, duration: 0.9, ease: "power2.out" },
      T + 0.5,
    )
    // the words enter with the same animation as they always do when the light reaches the headline
    .call(playWords, [], T + WORDS_AFTER_JUMP)
    // scroll returns when the content is already visible
    .call(() => lenis?.start(), [], T + 1.1)
    // the light smoothly returns to the wander/cursor
    .to(stage, { script: 0, duration: 0.9, ease: "sine.inOut" }, T + 1.2)
    .call(finish, [], T + 2.15);

  SKIP_EVENTS.forEach((e) =>
    window.addEventListener(e, skip, { passive: true }),
  );
}
