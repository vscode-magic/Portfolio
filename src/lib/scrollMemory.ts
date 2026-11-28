import { ScrollTrigger } from "./gsap";
import { smoothScroll } from "./useSmoothScroll";
import type { ScrollMemory } from "./intro";

/* ====================================================================================================
   scrollMemory.ts: remembered position on the page

   -regular refresh (F5): the user returns to exactly the same place
   -Ctrl+F5 /first input /?intro: full intro from the top, forgotten position
     (this is decided by intro.ts, which then calls forget instead of restore)

   The item is kept in sessionStorage (separate for each tab, disappears after it
   closing, so the new tab is always the "first entry").

   Why not native browser restore: it does this before the page is full
   height (section pins, stop spacing, loaded fonts and images), so
   lands in the wrong place or at the very top. Here we are waiting for the website to grow to
   memorized height, and then we keep an eye on the position for a while while the system is in progress
   is moving.
   ======================================================================================== */

const KEY = "portfolioScroll";
const MIN_RESTORE = 8; // px: the position below this is effectively the top of the page
const WAIT_MS = 700; // this is the maximum we have to wait until the page grows to the remembered height
const SETTLE_MS = 3000; // that's how long we keep an eye on our position after entering, while the layout is still changing
const CHECK_EVERY_MS = 200;
const SAVE_EVERY_MS = 200;

// The browser cannot restore the scroll itself (it does it too early), we do it here
if (typeof window !== "undefined" && "scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const INTERACTIONS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

const maxScroll = () =>
  Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function read(): number | null {
  try {
    const value = Number(sessionStorage.getItem(KEY));
    return Number.isFinite(value) && value >= MIN_RESTORE ? value : null;
  } catch {
    return null;
  }
}

function write(y: number) {
  try {
    sessionStorage.setItem(KEY, String(Math.round(y)));
  } catch {
    /* We ignore */
  }
}

function clear() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* We ignore */
  }
}

// Animations with scrub (e.g. Fade) reach their value with a delay. Without it after
// returning to a remembered place (and after refreshing the layout, e.g. when fonts are loaded)
// you would see them "scroll" from the old value to the current one (speed run effect),
// so we finish them right away.
const settleScrubs = () =>
  ScrollTrigger.getAll().forEach((st) => {
    // getTween() returns 0 (not undefined) when trigger has no smoothing (scrub: true),
    // so just "?." is not enough
    const tween = st.getTween?.();
    if (tween && typeof tween.progress === "function") tween.progress(1);
  });

function scrollNow(y: number) {
  const lenis = smoothScroll.lenis;
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  window.scrollTo(0, y);
  ScrollTrigger.update();
  settleScrubs();
}

/* ----------saving ---------- */

// We turn on the recording only after restoring the position, otherwise it is the first scroll event
// (at the very top or at a page that is temporarily too low) would overwrite the stored place.
let saving = false;
let saveTimer = 0;

const save = () => {
  if (saving) write(window.scrollY);
};

const scheduleSave = () => {
  if (!saving || saveTimer) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = 0;
    save();
  }, SAVE_EVERY_MS);
};

function startSaving() {
  if (saving) return;
  saving = true;
  window.addEventListener("scroll", scheduleSave, { passive: true });
  // recording just before refreshing, closing or hiding the tab
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  save();
}

/* ----------playback ---------- */

async function restore(): Promise<void> {
  const target = read();
  if (target === null) {
    startSaving();
    return;
  }

  // 1. wait (briefly) until the page grows to the remembered height
  const reachable = () => maxScroll() >= target - 2;
  const started = performance.now();
  while (!reachable() && performance.now() - started < WAIT_MS) await frame();

  const place = () => scrollNow(Math.min(target, maxScroll()));
  place();

  // 2. for the first interaction (or SETTLE_MS) we keep an eye on the positions: fonts, images and
  //    the pins can still move the system after the first setting
  let checkTimer = 0;
  let endTimer = 0;
  const correct = () => {
    if (reachable() && Math.abs(window.scrollY - target) > 3) place();
  };
  const finish = () => {
    window.clearInterval(checkTimer);
    window.clearTimeout(endTimer);
    INTERACTIONS.forEach((e) => window.removeEventListener(e, finish));
    window.removeEventListener("load", correct);
    ScrollTrigger.removeEventListener("refresh", settleScrubs);
    startSaving();
  };
  checkTimer = window.setInterval(correct, CHECK_EVERY_MS);
  endTimer = window.setTimeout(finish, SETTLE_MS);
  INTERACTIONS.forEach((e) =>
    window.addEventListener(e, finish, { passive: true, once: true }),
  );
  window.addEventListener("load", correct, { once: true });
  void document.fonts?.ready.then(correct);
  // Refreshing the layout in the watch window cannot trigger "running" animations either
  ScrollTrigger.addEventListener("refresh", settleScrubs);
}

// The full intro starts from the top, so the old position is forgotten
function forget() {
  clear();
  startSaving();
}

export const scrollMemory: ScrollMemory = { restore, forget };
