/* =========================================================================
   device.ts: single place that decides whether the site runs in mobile mode.

   Mobile mode = touch screen (pointer: coarse) or a narrow window (< 768 px).
   It serves a lighter version of the effects: a simpler CSS-driven background and
   intro, rows of tech icons instead of the 3D vortex, and no blur on whole sections.

   For testing on desktop:  ?mobile  forces mobile mode,  ?full  forces the full one.
   ========================================================================= */

function detect(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const q = new URLSearchParams(location.search);
    if (q.has("full")) return false;
    if (q.has("mobile")) return true;
    return (
      matchMedia("(pointer: coarse)").matches ||
      matchMedia("(max-width: 767px)").matches
    );
  } catch {
    return false;
  }
}

export const MOBILE = detect();

// CSS reacts to this attribute (html[data-mobile]), so ?mobile also works in styles
if (MOBILE && typeof document !== "undefined") {
  document.documentElement.setAttribute("data-mobile", "");
}

// Blurring whole sections and single words is expensive on phones and makes scrolling
// stutter. On mobile only opacity (and movement) is animated.
export const blur = (px: number): { filter?: string } =>
  MOBILE ? {} : { filter: `blur(${px}px)` };
export const unblur: { filter?: string } = MOBILE
  ? {}
  : { filter: "blur(0px)" };