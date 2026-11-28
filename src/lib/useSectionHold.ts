import type { RefObject } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "./gsap";
import { MOTION } from "./motion";
import { MOBILE } from "./device";

// The refresh order of ScrollTriggers must match the order of sections on the page
// (from top to bottom), because each stop adds height, which determines the position
// all sections below. Higher priority = refreshed earlier.
export function pagePriority(el: Element): number {
  const sections = Array.from(document.querySelectorAll("main section"));
  const index = sections.indexOf(el.closest("section") ?? el);
  return 100 - Math.max(0, index) * 10;
}

// How long it takes for the section to decelerate, calculated as a multiple of the stopping distance.
// With ease sine.inOut the slowest torque is 1 -π/(2·spread) of the normal speed:
//   1.6 = approx. 2% (almost full stop, like a hard pin)
//   1.8 = approx. 13% (default)
//   2.4 = approx. 35%, 2.8 = approx. 44% (the section is only slightly "heavy")
// You can provide your own value for a specific section (third argument of useSectionHold).
const SPREAD = 1.8;
const MIN_SPREAD = Math.PI / 2 + 0.05; // below, the section would recede relative to the screen

// Section stops (scroll controlled transformation) are disabled for limited movement
// and on the phone: there the scroll is native and each section would be delayed
// relative to the finger. There are also no walks without stops, so the page is shorter.
const prefersReducedMotion = () =>
  MOBILE ||
  (typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// How many pixels does the scroll add when stopping (the page gets that much longer, like
// earlier at the pin). Without motion (prefer-reduced-motion) there is no stopping at all.
export function holdDistance(screens = MOTION.holdScreens): number {
  if (typeof window === "undefined" || prefersReducedMotion()) return 0;
  return window.innerHeight * Math.min(screens, 0.45);
}

// The position of the element from the top of the document is calculated from the page layout (offsetTop), so no
// depends on transforms that move the section while stopped.
export function documentTop(el: HTMLElement): number {
  let top = 0;
  let node: HTMLElement | null = el;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

// Soft section stop instead of hard pin.
//
// The hard pin changes the section speed from full to zero in one frame and back again,
// and this is what is visible as a "hook", despite Lenis' smooth appearance. Here's the section
// moved down (transform) along the scroll-controlled sine.inOut curve, so its
// speed changes smoothly: full, slows down, slowest in the middle, accelerates,
// full. The additional scroll length is the same as for the pin: section after release
// is exactly holdDistance lower, and this interval reserves the walk behind the section.
export function useSectionHold(
  ref: RefObject<HTMLElement | null>,
  screens = MOTION.holdScreens,
  spread = SPREAD,
) {
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;

      const hold = () => holdDistance(screens);
      const zone = () => hold() * Math.max(spread, MIN_SPREAD);

      // spacer reserves the space by which the section is moved down
      const spacer = document.createElement("div");
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.pointerEvents = "none";
      const syncSpacer = () => {
        spacer.style.height = `${hold()}px`;
        // Fade reads from here as long as the section is moved when released
        el.dataset.holdPx = String(hold());
      };
      syncSpacer();
      el.after(spacer);
      // walk height must be set before any trigger starts measuring
      ScrollTrigger.addEventListener("refreshInit", syncSpacer);

      gsap.fromTo(
        el,
        { y: 0 },
        {
          y: () => hold(),
          ease: "sine.inOut",
          force3D: true, // fixed layer: no text "skipping" after the animation ends
          scrollTrigger: {
            trigger: el,
            // center of deceleration zone = section centered on screen (high section:
            // its bottom at the bottom of the screen); at the very beginning of the page the zone starts from 0
            start: () => {
              const anchor =
                el.offsetHeight > window.innerHeight
                  ? documentTop(el) + el.offsetHeight - window.innerHeight
                  : documentTop(el) +
                    el.offsetHeight / 2 -
                    window.innerHeight / 2;
              return Math.max(0, anchor - zone() / 2);
            },
            end: () => `+=${zone()}`,
            scrub: true, // without additional delay: Lenis gives smoothness
            invalidateOnRefresh: true,
            refreshPriority: pagePriority(el),
          },
        },
      );

      return () => {
        ScrollTrigger.removeEventListener("refreshInit", syncSpacer);
        spacer.remove();
        delete el.dataset.holdPx;
      };
    },
    { scope: ref },
  );
}
