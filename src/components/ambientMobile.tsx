import { useEffect, useRef } from "react";
import { gsap } from "../lib/gsap";
import { stage } from "../lib/intro";
import { RETURN_EVENT, isReturning } from "../lib/returnToTop";

/* ====================================================================================================
   AmbientMobile: background for your phone.

   The desktop version (ambient.tsx) counts each frame in JavaScript: hundreds of particles per
   canvas, springs, parallax. On the phone, the main thread is then also busy with
   scroll, so the background is jerky and looks like it was running at 10 fps.

   Here it's the other way around: everything is DRAWN ONCE on several small canvases (soft
   spots of light, streaks, three layers of blurred bokeh circles), and the movement is done by CSS itself
   (transform and opacity in @keyframes, see index.css). Such animations work on
   GPU composer, regardless of the main thread, so they are smooth (60 fps) even in
   while scrolling, and JavaScript does nothing during normal page operation.

   The background is pinned to the screen (fixed, fixed height 100lvh, so it does not jump when
   hiding the address bar) and does not respond to scrolling. It moves on its own: spots of light
   and streaks drift and bokeh particles slowly flow upwards (three layers with different speeds)
   and they loop seamlessly.
   JS only works during intro: it shifts the transparency of the four layer groups
   according to the common `stage` (see lib/intro.ts), and after its end it detaches from the ticker.
   ======================================================================================== */

const BASE = "#0d111c";

const COLORS = {
  amber: "255,176,96",
  gold: "255,200,130",
  champagne: "255,230,190",
  copper: "226,142,94",
  slate: "70,96,156",
  navy: "34,56,112",
};

// Same fading as glow() in ambient.tsx: gaussian center, smooth edge
function glowStops(g: CanvasGradient, rgb: string, alpha: number, stops = 14) {
  for (let i = 0; i <= stops; i++) {
    const t = i / stops;
    const a = alpha * Math.exp(-4.2 * t * t) * (1 - t ** 6);
    g.addColorStop(t, `rgba(${rgb},${a.toFixed(4)})`);
  }
}

function blob(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rgb: string,
  alpha: number,
) {
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  glowStops(grad, rgb, alpha);
  g.fillStyle = grad;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// CSS size (w, h) canvas with `scale` bitmap; we draw in CSS coordinates
function setup(canvas: HTMLCanvasElement, w: number, h: number, scale: number) {
  canvas.width = Math.max(2, Math.round(w * scale));
  canvas.height = Math.max(2, Math.round(h * scale));
  const g = canvas.getContext("2d")!;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = "lighter";
  return g;
}

// Repeatable number generator so that the puck arrangement is the same after every refresh
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HUES: [string, number][] = [
  [COLORS.amber, 0.36],
  [COLORS.gold, 0.22],
  [COLORS.champagne, 0.18],
  [COLORS.copper, 0.15],
  [COLORS.slate, 0.09],
];
function pickHue(r: () => number) {
  let x = r();
  for (const [rgb, w] of HUES) {
    if ((x -= w) <= 0) return rgb;
  }
  return COLORS.amber;
}

// Blurred bokeh disc: darker interior and lighter edge; `soft` (0-1) blurs the edge
function bokeh(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: string,
  a: number,
  soft: number,
) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, `rgba(${rgb},${(a * 0.3).toFixed(3)})`);
  grad.addColorStop(0.62, `rgba(${rgb},${(a * 0.42).toFixed(3)})`);
  grad.addColorStop(0.86, `rgba(${rgb},${(a * (1 - 0.45 * soft)).toFixed(3)})`);
  grad.addColorStop(0.96, `rgba(${rgb},${(a * 0.3 * (1 - soft)).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

// Three depth layers: [number, min radius, max radius, brightness, edge softness]
// (the flow speed of each layer is in index.css: .amb-flow-1/2/3)
const DUST_LAYERS: [number, number, number, number, number][] = [
  [18, 7, 15, 0.34, 0.35], // far away: small, clearer, flows the slowest
  [12, 14, 28, 0.3, 0.55], // Middle
  [7, 26, 46, 0.24, 0.85], // close: large and very soft, flow the fastest
];

// Streaks of light from upper left corner: [angle from vertical (degrees), width/H, brightness, color]
const RAYS: [number, number, number, string][] = [
  [14, 0.06, 0.3, COLORS.gold],
  [24, 0.11, 0.22, COLORS.champagne],
  [34, 0.075, 0.3, COLORS.amber],
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function AmbientMobile() {
  const root = useRef<HTMLDivElement>(null);

  const glowGroup = useRef<HTMLDivElement>(null);
  const lampGroup = useRef<HTMLDivElement>(null);
  const beamsGroup = useRef<HTMLDivElement>(null);
  const motesGroup = useRef<HTMLDivElement>(null);
  const coverEl = useRef<HTMLDivElement>(null);

  const glowA = useRef<HTMLCanvasElement>(null);
  const glowB = useRef<HTMLCanvasElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const rays = useRef<HTMLCanvasElement>(null);

  // two tiles per layer
  const dust00 = useRef<HTMLCanvasElement>(null);
  const dust01 = useRef<HTMLCanvasElement>(null);
  const dust10 = useRef<HTMLCanvasElement>(null);
  const dust11 = useRef<HTMLCanvasElement>(null);
  const dust20 = useRef<HTMLCanvasElement>(null);
  const dust21 = useRef<HTMLCanvasElement>(null);

  // ----drawing (once and after changing the width, e.g. rotating the phone) ----
  useEffect(() => {
    const el = root.current;
    if (!el) return;

    const dustPairs: [
      React.RefObject<HTMLCanvasElement | null>,
      React.RefObject<HTMLCanvasElement | null>,
    ][] = [
      [dust00, dust01],
      [dust10, dust11],
      [dust20, dust21],
    ];

    let lastW = 0;
    const paint = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W || !H || W === lastW) return;
      lastW = W;

      // spots of light on a scale of 0.3: smooth gradients stretch without loss of quality,
      // and the texture on the GPU is several dozen times smaller than a full-screen CSS element
      const S = 0.3;
      if (glowA.current) {
        const g = setup(glowA.current, W, H, S);
        blob(g, W * 0.55, H * 0.04, H * 0.46, COLORS.amber, 0.5);
        blob(g, W * 0.55, H * 0.04, H * 0.3, COLORS.amber, 0.28);
        blob(g, W * 0.72, H * 0.76, H * 0.28, COLORS.copper, 0.4);
        blob(g, W * 0.28, H * 0.22, H * 0.16, COLORS.champagne, 0.2);
      }
      if (glowB.current) {
        const g = setup(glowB.current, W, H, S);
        blob(g, W * 1.0, H * 0.12, H * 0.36, COLORS.slate, 0.55);
        blob(g, W * 0.92, H * 0.4, H * 0.34, COLORS.navy, 0.6);
        blob(g, W * 0.08, H * 0.96, H * 0.3, COLORS.slate, 0.32);
      }
      if (light.current) {
        const g = setup(light.current, 160, 160, 1);
        blob(g, 80, 80, 80, COLORS.champagne, 0.42);
        blob(g, 80, 80, 48, COLORS.gold, 0.38);
      }

      // streaks: each is a vertical strip with a Gaussian cross-section, extinguished downwards,
      // rotated by its angle; all drawn once on one canvas
      if (rays.current) {
        const RW = W;
        const RH = H * 1.3;
        const g = setup(rays.current, RW, RH, 0.35);
        for (const [deg, wFrac, alpha, rgb] of RAYS) {
          const w = Math.max(8, H * wFrac);
          const len = RH * 1.25;
          const strip = document.createElement("canvas");
          strip.width = Math.max(2, Math.round(w * 0.5));
          strip.height = Math.max(2, Math.round(len * 0.35));
          const s = strip.getContext("2d")!;
          const h = s.createLinearGradient(0, 0, strip.width, 0);
          for (let i = 0; i <= 14; i++) {
            const t = i / 14;
            const a = alpha * Math.exp(-((t - 0.5) ** 2) / 0.045);
            h.addColorStop(t, `rgba(${rgb},${a.toFixed(4)})`);
          }
          s.fillStyle = h;
          s.fillRect(0, 0, strip.width, strip.height);
          s.globalCompositeOperation = "destination-in";
          const v = s.createLinearGradient(0, 0, 0, strip.height);
          v.addColorStop(0, "rgba(0,0,0,1)");
          v.addColorStop(0.35, "rgba(0,0,0,0.55)");
          v.addColorStop(1, "rgba(0,0,0,0)");
          s.fillStyle = v;
          s.fillRect(0, 0, strip.width, strip.height);

          g.save();
          g.translate(W * 0.1, -H * 0.1);
          g.rotate((-deg * Math.PI) / 180);
          g.drawImage(strip, -w / 2, 0, w, len);
          g.restore();
        }
      }

      // three layers of bokeh. Each is a screen-height tile, drawn once and inserted
      // twice one under the other; CSS moves them up exactly one tile and starts over
      // new, so the movement loops seamlessly. To make the tile joints invisible, discs
      // at the top and bottom edges are also drawn on the other side (wrapping).
      DUST_LAYERS.forEach(([count, rMin, rMax, alpha, soft], i) => {
        const pair = dustPairs[i];
        const first = pair?.[0].current;
        const second = pair?.[1].current;
        if (!first || !second) return;
        const DW = W * 1.16;
        const DH = H;
        const g = setup(first, DW, DH, 0.6);
        const rand = rng(1000 + i * 77);
        for (let n = 0; n < count; n++) {
          const r = rMin + (rMax - rMin) * rand() ** 1.4;
          const x = rand() * DW;
          const y = rand() * DH;
          const rgb = pickHue(rand);
          const a = alpha * (0.55 + 0.45 * rand());
          for (const dy of [0, -DH, DH]) {
            if (y + dy + r < 0 || y + dy - r > DH) continue;
            bokeh(g, x, y + dy, r, rgb, a, soft);
          }
        }
        // the second tile is a copy of the first
        second.width = first.width;
        second.height = first.height;
        second.getContext("2d")!.drawImage(first, 0, 0);
      });
    };

    paint();
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(paint, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // ----intro and "return to top": only group transparency, only while one of them lasts ----
  useEffect(() => {
    const apply = () => {
      const glow = glowGroup.current;
      const lamp = lampGroup.current;
      const beams = beamsGroup.current;
      const motes = motesGroup.current;
      const cover = coverEl.current;

      // "return to top" closes the view window (stage.vignette), at rest it is 0
      if (cover) cover.style.opacity = String(clamp01(stage.vignette));

      if (glow) glow.style.opacity = String(smooth(clamp01(stage.bloom)));
      if (lamp) lamp.style.opacity = String(smooth(clamp01(stage.light)));
      if (beams) beams.style.opacity = String(smooth(clamp01(stage.light)));
      if (motes)
        motes.style.opacity = String(
          smooth(clamp01(stage.dust)) * smooth(clamp01(stage.light)),
        );
    };
    const finished = () =>
      stage.light >= 0.999 && stage.bloom >= 0.999 && stage.dust >= 0.999;

    let on = false;
    const tick = () => {
      apply();
      if (finished() && !isReturning()) {
        gsap.ticker.remove(tick);
        on = false;
      }
    };
    const start = () => {
      if (on) return;
      on = true;
      gsap.ticker.add(tick);
    };

    apply();
    if (!finished()) start();
    window.addEventListener(RETURN_EVENT, start);
    return () => {
      window.removeEventListener(RETURN_EVENT, start);
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div
      ref={root}
      className="amb-root pointer-events-none fixed left-0 top-0 -z-10 w-full overflow-hidden"
      style={{ backgroundColor: BASE, contain: "layout paint" }}
      aria-hidden="true"
    >
      {/* base: navy blue-graphite brightened from the upper left corner + cool mist at the bottom */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to top, rgb(88 108 150 / 0.2) 0%, transparent 42%), radial-gradient(120% 90% at 16% -12%, #1b2134 0%, ${BASE} 52%, #090c15 100%)`,
        }}
      />

      {/* soft light spots (two layers move separately) */}
      <div ref={glowGroup} className="absolute inset-0" style={{ opacity: 0 }}>
        <canvas ref={glowA} className="amb-layer amb-a" />
        <canvas ref={glowB} className="amb-layer amb-b" />
      </div>

      {/* traveling light */}
      <div ref={lampGroup} className="absolute inset-0" style={{ opacity: 0 }}>
        <canvas ref={light} className="amb-lamp" />
      </div>

      {/* streaks of light */}
      <div ref={beamsGroup} className="absolute inset-0" style={{ opacity: 0 }}>
        <canvas ref={rays} className="amb-rays" />
      </div>

      {/* blurred bokeh discs in three layers of depth: they flow upwards, slightly swaying from side to side */}
      <div ref={motesGroup} className="absolute inset-0" style={{ opacity: 0 }}>
        <div className="amb-sway amb-sway-1">
          <div className="amb-flow amb-flow-1">
            <canvas ref={dust00} />
            <canvas ref={dust01} />
          </div>
        </div>
        <div className="amb-sway amb-sway-2">
          <div className="amb-flow amb-flow-2">
            <canvas ref={dust10} />
            <canvas ref={dust11} />
          </div>
        </div>
        <div className="amb-sway amb-sway-3">
          <div className="amb-flow amb-flow-3">
            <canvas ref={dust20} />
            <canvas ref={dust21} />
          </div>
        </div>
      </div>

      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 42%, transparent 52%, rgb(5 7 12 / 0.5) 100%)",
        }}
      />

      {/* curtain for "return to top": closes the view window, invisible at rest */}
      <div
        ref={coverEl}
        className="absolute inset-0"
        style={{
          opacity: 0,
          background:
            "radial-gradient(ellipse at 50% 42%, transparent 18%, rgb(5 7 12 / 0.96) 100%)",
        }}
      />
    </div>
  );
}
