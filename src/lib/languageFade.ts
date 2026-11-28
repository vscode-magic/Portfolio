import { gsap, ScrollTrigger } from "./gsap";
import { smoothScroll } from "./useSmoothScroll";
import { prepareWordReplay } from "./useWordReveal";
import { blur, unblur } from "./device";

/* ====================================================================================================
   languageFade.ts: smooth language change

   Problem: Reveal has a key with the current language, so after changing all the texts
   are reassembled. The words disappeared in one frame (intense jump), then
   the word animation started from zero and the section heights changed without
   refresh ScrollTriggers.

   Now changing the language is one smooth move:
   1. fade out (by click): the content softly fades into blur, along with movement
      switch (the switch itself, the header and the vortex canvas are not touched);
   2. replacement (when the lens arrives): the language changes when the content is already there
      invisible, so heavy rerender and layout changes are not visible;
   3. reveal: the layout is refreshed, the position is kept proportionally, the content is maintained
      sharpens and the words enter with the same animation as always (useWordReveal).
   ======================================================================================== */

const OUT = 0.32; // wygaszenie (s)
const IN = 0.55; // unveiling(s)
const WORDS_DELAY = 0.12; // the words start a moment after the beginning of the reveal

export type LanguageFade = {
  // after fading: change language, refresh layout and reveal content
  commit: (swap: () => unknown) => Promise<void>;
  // return without changing the language (e.g. the user moved the switch back)
  cancel: () => void;
};

let current: LanguageFade | null = null;

const reduceMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const frames = (count: number) =>
  new Promise<void>((resolve) => {
    const step = (left: number) =>
      requestAnimationFrame(() => (left <= 1 ? resolve() : step(left - 1)));
    step(count);
  });

// Content to be suppressed: children of the section (except the header with switch and canvas
// swirl, which is difficult to blur) and a footer.
function contentTargets(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      "main section > :not(header):not(canvas)",
    ),
    ...document.querySelectorAll<HTMLElement>("main ~ footer"),
  ];
}

// Animations with scrub (e.g. Fade) reach their value with a delay, and after
// refreshing the layout it would be visible, so we finish them immediately (see scrollMemory.ts).
function settleScrubs() {
  ScrollTrigger.getAll().forEach((st) => {
    const tween = st.getTween?.();
    if (tween && typeof tween.progress === "function") tween.progress(1);
  });
}

export function beginLanguageFade(): LanguageFade {
  if (current) return current;

  // no movement: only language replacement, no blanking
  if (reduceMotion()) {
    return {
      commit: async (swap) => {
        await swap();
      },
      cancel: () => {},
    };
  }

  let els = contentTargets();
  // classes (e.g. in the footer) have their own opacity transition, which would conflict with the animation
  els.forEach((el) => (el.style.transition = "none"));

  const hide = (list: HTMLElement[]) =>
    gsap.set(list, { opacity: 0, ...blur(6) });
  const finish = () => {
    gsap.set(els, { clearProps: "opacity,filter" });
    els.forEach((el) => (el.style.transition = ""));
    current = null;
  };

  const fadeOut = gsap.to(els, {
    opacity: 0,
    ...blur(6),
    duration: OUT,
    ease: "power2.in",
  });

  const fade: LanguageFade = {
    async commit(swap) {
      try {
        await fadeOut; // content is no longer visible (gsap tween is "thenable")

        // we maintain a proportional position: texts in the second language have a different length
        const before = Math.max(
          1,
          document.documentElement.scrollHeight - innerHeight,
        );
        const ratio = window.scrollY / before;

        await swap();
        await frames(2); // React assembles Reveal from scratch (key = language), SplitText splits words

        // new elements (if they appear) also start as invisible
        els = contentTargets();
        els.forEach((el) => (el.style.transition = "none"));
        hide(els);

        ScrollTrigger.refresh(); // section heights have changed
        const after = Math.max(
          0,
          document.documentElement.scrollHeight - innerHeight,
        );
        if (ratio > 0 && after > 0) {
          const y = Math.round(ratio * after);
          smoothScroll.lenis?.scrollTo(y, { immediate: true, force: true });
          window.scrollTo(0, y);
          ScrollTrigger.update();
        }
        settleScrubs();

        // visible texts return to their "before animation" state; They will enter with the same animation as always
        const playWords = prepareWordReplay();

        gsap.to(els, {
          opacity: 1,
          ...unblur,
          duration: IN,
          ease: "power2.out",
          onComplete: finish,
        });
        gsap.delayedCall(WORDS_DELAY, playWords);
      } catch (error) {
        // language change error cannot leave blank page
        gsap.to(els, {
          opacity: 1,
          ...unblur,
          duration: IN,
          onComplete: finish,
        });
        throw error;
      }
    },

    cancel() {
      fadeOut.kill();
      gsap.to(els, {
        opacity: 1,
        ...unblur,
        duration: 0.35,
        ease: "power2.out",
        onComplete: finish,
      });
    },
  };

  current = fade;
  return fade;
}
