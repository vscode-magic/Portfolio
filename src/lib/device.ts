/* ====================================================================================================
   device.ts: one place that tells you whether the site works in mobile mode.

   Mobile mode (lighter version of effects: simpler background and intro, icon strips instead of 3D swirl,
   without blurring) they get:
   -phones: touch screen with the shorter side below 700 px (CSS),
   -narrow windows (< 768 px), e.g. two programs side by side on a tablet,
   -tablets on which the full version turned out to be too slow (see fallBackToLite).
   Tablets with a shorter side of 700 px (e.g. Galaxy Tab S9 FE, iPad) start in full
   version, the same as on your computer.

   PRIVACY: Nothing here is sent or saved permanently. We do not read the device model,
   name of the graphics card, memory or number of cores (data used for fingerprinting).
   We only check the screen size and pointer type, and whether to switch to lightweight
   the version is determined by the measurement of the smoothness of the animation, which remains in the browser (see
   ambient.tsx). The only trace is a flag in sessionStorage, which disappears when the tab is closed.

   For tests on a computer: ?mobile forces mobile mode, ?full forces full mode.
   ======================================================================================== */

const TABLET_MIN_SHORT_SIDE = 700; // CSS px; below this, the touch screen is considered a phone
const FLAG = "perf";

const query = (): URLSearchParams => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams();
  }
};

const FORCED_FULL = typeof window !== "undefined" && query().has("full");

const COARSE =
  typeof window !== "undefined" &&
  (() => {
    try {
      return matchMedia("(pointer: coarse)").matches;
    } catch {
      return false;
    }
  })();

function detect(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const q = query();
    if (q.has("full")) return false;
    if (q.has("mobile")) return true;
    // the full version was too slow on this device: light until the end of the session
    if (sessionStorage.getItem(FLAG) === "lite") return true;
    if (matchMedia("(max-width: 767px)").matches) return true;
    if (COARSE) {
      return Math.min(screen.width, screen.height) < TABLET_MIN_SHORT_SIDE;
    }
    return false;
  } catch {
    return false;
  }
}

export const MOBILE = detect();

/**
 * Called when the liquidity measurement (ambient.tsx) finds that the full version is not working.
 * On a touch device that started in full version (tablet), it switches the page to light
 * and reloads it; returns true when it has done so. On the computer (the mouse) doesn't do anything, there
 * it is enough to gradually simplify the background on the spot.
 */
export function fallBackToLite(): boolean {
  if (MOBILE || !COARSE || FORCED_FULL) return false;
  try {
    sessionStorage.setItem(FLAG, "lite");
  } catch {
    return false;
  }
  location.reload();
  return true;
}

// CSS responds to this attribute (html[data-mobile]), so ?mobile also works in styles
if (MOBILE && typeof document !== "undefined") {
  document.documentElement.setAttribute("data-mobile", "");
}

export const blur = (px: number): { filter?: string } =>
  MOBILE ? {} : { filter: `blur(${px}px)` };
export const unblur: { filter?: string } = MOBILE
  ? {}
  : { filter: "blur(0px)" };