import type { RefObject } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger, SplitText } from "./gsap";
import { MOTION } from "./motion";
import { onOpen } from "./intro";
import { MOBILE, blur } from "./device";

// A register of active texts so that the animation of words can be played again without
// scrolling (e.g. after returning to the top, see returnToTop.ts).
type Replay = { el: HTMLElement; hide: () => void; play: () => void };
const replays = new Set<Replay>();

// Line above which text is already "in": same as MOTION.revealStart
// ("top 60%"), i.e. the top edge at 60% of the screen height.
const REVEAL_LINE = MOBILE ? 0.96 : 0.6;

// It now hides visible texts (the words return to their initial state) and returns the function,
// which plays exactly the same animation for them as during normal input.
// Call out when content is obscured; call the playback function when the background is ready.
export function prepareWordReplay(): () => void {
  const targets = [...replays].filter((r) => {
    const box = r.el.getBoundingClientRect();
    return box.top < window.innerHeight * REVEAL_LINE && box.bottom > 0;
  });
  targets.forEach((r) => r.hide());
  return () => targets.forEach((r) => r.play());
}

export function useWordReveal(ref: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      // current animation of words (with autoSplit it is created anew after each division)
      let current: gsap.core.Tween | null = null;
      let offGate = () => {};
      const replay: Replay = {
        el,
        hide: () => {
          offGate();
          current?.pause(0);
        },
        play: () => {
          current?.play();
        },
      };
      replays.add(replay);

      SplitText.create(el, {
        type: "words",
        autoSplit: true,
        onSplit(self) {
          const tween = gsap.from(self.words, {
            yPercent: 28,
            opacity: 0,
            ...blur(10), // words sharpen as in sharpen sharpness (on mobile without blur)
            duration: MOBILE ? 0.75 : 1.5, // phone: shorter, because finger scrolling is fast
            ease: "power3.out", // calmly, without reflection
            stagger: {
              amount: MOBILE
                ? Math.min(0.45, self.words.length * 0.04)
                : Math.min(1.1, self.words.length * 0.07),
            },
            paused: true,
          });

          current = tween;

          // word animation waits for the "text" gate: during the intro it opens,
          // when the light reaches the header, the intro intro is already open
          ScrollTrigger.create({
            trigger: el,
            start: MOTION.revealStart,
            onEnter: () => {
              offGate();
              offGate = onOpen("text", () => tween.play());
            },
          });
          ScrollTrigger.create({
            trigger: el,
            start: MOTION.resetStart,
            onLeaveBack: () => {
              offGate();
              tween.pause(0); // returns to its initial state
            },
          });

          return tween;
        },
      });

      return () => {
        replays.delete(replay);
      };
    },
    { scope: ref },
  );
}
