import { useEffect, useMemo, useState } from "react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useGSAP } from "@gsap/react";
import { gsap } from "../lib/gsap";
import { Reveal } from "../components/reveal";
import { Fade } from "../components/fade";

/* =========================================================================
   TechStack: the "technologies" section for phones and tablets (instead of the 3D vortex).

   Five horizontal belts of icons drifting in alternating directions. It is pure CSS
   (transform only, see .tech-marquee in index.css), so it runs on the compositor and needs
   neither WebGL nor Three.js. The icons are the same files as in the vortex.

   - Every belt shows ALL icons, each in a different order, so the section holds
     five times more icons than before, and no two belts look alike.
   - Size and speed follow depth: the small, dim outer belts are "far away",
     the large middle one is "close" and moves fastest.
   - The loop is seamless on any screen width: the belt repeats the full set of icons
     enough times to always cover the screen plus one full shift. Previously it was
     only two copies, so on wide screens the end of the belt ran out and jumped back.
   ========================================================================= */

const modules = import.meta.glob<string>("../assets/icons/*.{png,webp,svg}", {
  eager: true,
  import: "default",
});

const ICONS = Object.entries(modules)
  .map(([path, src]) => ({
    src,
    name: path
      .split("/")
      .pop()!
      .replace(/\.\w+$/, ""),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

// Reorders the icons with a stride that is coprime with their count, so every icon
// appears exactly once and neighbours differ from belt to belt.
function shuffled(stride: number, start: number) {
  const n = ICONS.length;
  let s = Math.max(1, stride);
  while (gcd(s, n) !== 1) s += 1;
  return Array.from({ length: n }, (_, i) => ICONS[(start + i * s) % n]);
}

// size: tile edge (px), speed: px/s, phase: where in the loop the belt starts (0-1),
// depth: brightness of the belt (far belts are dimmer)
const BELTS = [
  {
    size: 56,
    speed: 18,
    reverse: false,
    stride: 1,
    start: 0,
    phase: 0,
    depth: 0.55,
  },
  {
    size: 72,
    speed: 24,
    reverse: true,
    stride: 7,
    start: 11,
    phase: 0.31,
    depth: 0.8,
  },
  {
    size: 92,
    speed: 32,
    reverse: false,
    stride: 11,
    start: 4,
    phase: 0.58,
    depth: 1,
  },
  {
    size: 72,
    speed: 24,
    reverse: true,
    stride: 13,
    start: 19,
    phase: 0.17,
    depth: 0.8,
  },
  {
    size: 56,
    speed: 18,
    reverse: false,
    stride: 17,
    start: 8,
    phase: 0.73,
    depth: 0.55,
  },
] as const;

type Belt = (typeof BELTS)[number];

function Row({ belt, vw }: { belt: Belt; vw: number }) {
  const icons = useMemo(
    () => shuffled(belt.stride, belt.start),
    [belt.stride, belt.start],
  );
  const gap = Math.round(belt.size * 0.22);
  const setWidth = icons.length * (belt.size + gap);
  // the belt moves by exactly one set, so it must hold the screen width plus one set
  const copies = Math.max(2, Math.ceil(vw / setWidth) + 1);
  const duration = setWidth / belt.speed;

  return (
    <div
      className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]"
      style={{ opacity: belt.depth }}
    >
      <div data-enter className="will-change-transform">
        <div
          className="tech-marquee flex w-max"
          style={
            {
              "--copies": copies,
              animationDuration: `${duration}s`,
              animationDirection: belt.reverse ? "reverse" : "normal",
              animationDelay: `${-belt.phase * duration}s`,
            } as React.CSSProperties
          }
        >
          {Array.from({ length: copies }, (_, c) => (
            <div key={c} className="flex shrink-0" aria-hidden={c > 0}>
              {icons.map((icon) => (
                <div
                  key={icon.name}
                  className="grid shrink-0 place-items-center rounded-[26%] border border-white/10 border-t-white/25 bg-white/[0.06]"
                  style={{
                    width: belt.size,
                    height: belt.size,
                    marginRight: gap,
                    padding: belt.size * 0.22,
                  }}
                >
                  <img
                    src={icon.src}
                    alt={c === 0 ? icon.name : ""}
                    decoding="async"
                    draggable={false}
                    className="size-full object-contain"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TechStack() {
  const { t } = useTranslation();
  const rows = useRef<HTMLDivElement>(null);

  // widest screen seen so far: it only grows, so rotating the device never rebuilds the belts
  const [vw, setVw] = useState(() =>
    typeof window === "undefined" ? 1280 : window.innerWidth,
  );
  useEffect(() => {
    const onResize = () => setVw((v) => Math.max(v, window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // entrance: the belts slide in from alternating sides, one after another, driven by scroll
  // (scrolling back up plays it in reverse)
  useGSAP(
    () => {
      const el = rows.current;
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const belts = gsap.utils.toArray<HTMLElement>("[data-enter]", el);
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: "top 100%",
          end: "top 48%",
          scrub: 0.4,
        },
      });
      belts.forEach((belt, i) => {
        tl.fromTo(
          belt,
          { opacity: 0, xPercent: (i % 2 ? -1 : 1) * 28, scale: 0.9 },
          {
            opacity: 1,
            xPercent: 0,
            scale: 1,
            ease: "power3.out",
            duration: 1,
          },
          i * 0.16,
        );
      });
    },
    { scope: rows },
  );

  return (
    <section className="relative z-30 py-24">
      <Fade className="px-6">
        <Reveal
          as="p"
          text={t("vortex.eyebrow")}
          className="mb-4 text-sm uppercase tracking-[0.3em] text-white/50"
        />
        <Reveal
          as="h2"
          text={t("vortex.title")}
          className="text-4xl font-semibold tracking-tight"
        />
      </Fade>

      <Fade mode="out" className="mt-12">
        <div ref={rows} className="space-y-4">
          {BELTS.map((belt, i) => (
            <Row key={i} belt={belt} vw={vw} />
          ))}
        </div>
      </Fade>
    </section>
  );
}
