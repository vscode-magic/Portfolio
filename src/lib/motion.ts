import { MOBILE } from "./device";

export const MOTION = {
  // animation start: top edge at 40% of the screen from the bottom (computer). On the phone earlier
  // (right after entering the screen), because the finger scrolls faster and longer than the mouse wheel
  revealStart: MOBILE ? "top 96%" : "top 60%",
  resetStart: "top bottom", // reset: item completely off screen (from the bottom)
  ease: "power4.out",
  holdScreens: 0.35, // section freeze: how many scroll screens where nothing is happening
};
