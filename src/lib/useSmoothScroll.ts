import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./gsap";
import { INTRO_PLAYS, onOpen } from "./intro";
import { MOBILE } from "./device";
export const smoothScroll: { lenis: Lenis | null } = { lenis: null };

export function useSmoothScroll() {
  useEffect(() => {
    // smaller lerp = smoother and with greater delay
    const lenis = new Lenis({ lerp: 0.065, wheelMultiplier: 0.9 });
    lenis.on("scroll", ScrollTrigger.update);
    smoothScroll.lenis = lenis;

    // during the intro scroll is blocked, the page starts from the top
    if (INTRO_PLAYS) {
      window.history.scrollRestoration = "manual";
      window.scrollTo(0, 0);
      lenis.stop();
      // phone: Lenis does not take care of the touch, so we block the scroll in CSS during the intro
      if (MOBILE) document.documentElement.style.overflow = "hidden";
    }
    const offIntro = onOpen("done", () => {
      document.documentElement.style.overflow = "";
      lenis.start();
    });

    // phone: ignoreMobileResize disables automatic recalculation on window changes, so
    // We refresh the animation positions ourselves when the page height changes (e.g. they are loaded
    // project dumps). Without this, text animations fired too late.
    let roTimer = 0;
    let lastHeight = document.body.offsetHeight;
    const ro = MOBILE
      ? new ResizeObserver(() => {
          const h = document.body.offsetHeight;
          if (Math.abs(h - lastHeight) < 2) return;
          lastHeight = h;
          window.clearTimeout(roTimer);
          roTimer = window.setTimeout(() => ScrollTrigger.refresh(), 300);
        })
      : null;
    ro?.observe(document.body);

    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      offIntro();
      ro?.disconnect();
      window.clearTimeout(roTimer);
      document.documentElement.style.overflow = "";
      gsap.ticker.remove(tick);
      smoothScroll.lenis = null;
      lenis.destroy();
    };
  }, []);
}
