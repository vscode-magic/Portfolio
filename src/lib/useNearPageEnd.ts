import { useEffect, useState } from "react";

function measure(screens: number): boolean {
  const remaining =
    document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
  return remaining <= window.innerHeight * screens;
}

// true when there are no more than `screens` left in the window's height.
// It only depends on the height of the document and the position of the scroll, so it is not confused with pinned sections (swirl).
export function useNearPageEnd(screens: number): boolean {
  const [near, setNear] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setNear(measure(screens));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [screens]);

  return near;
}
