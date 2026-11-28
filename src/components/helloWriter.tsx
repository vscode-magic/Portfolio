import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "../lib/gsap";
import {
  ACCENT_COLOR,
  HELLO_SEQUENCE,
  STROKE_WIDTH,
  type HelloWord,
} from "../lib/helloStrokes";

const DRAW = 2.4; // seconds of writing one word
const HOLD = 0.8; // pause after writing before the word disappears
const ERASE = 0.5; // word disappearance
const EASE = { inOut: "sine.inOut", out: "sine.out" } as const;
const SVG_NS = "http://www.w3.org/2000/svg";

type Prepared = { path: Path2D; length: number };
const cache = new Map<string, Prepared[]>();

// We convert the paths to Path2D and measure their lengths once in the hidden SVG element
function prepare(word: HelloWord): Prepared[] {
  const hit = cache.get(word.id);
  if (hit) return hit;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  document.body.appendChild(svg);
  const prepared = word.strokes.map((s) => {
    const el = document.createElementNS(SVG_NS, "path");
    el.setAttribute("d", s.d);
    svg.appendChild(el);
    return { path: new Path2D(s.d), length: el.getTotalLength() };
  });
  svg.remove();
  cache.set(word.id, prepared);
  return prepared;
}

type Props = {
  play: boolean; // section is active (close to the end of the page)
  className?: string;
};

export function HelloWriter({ play, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState(0); // word number in current playback
  const [settled, setSettled] = useState(false); // the target word has already been written once
  const [wasPlaying, setWasPlaying] = useState(false);

  // after leaving the section, we start the cycle from the beginning
  if (play !== wasPlaying) {
    setWasPlaying(play);
    if (!play) {
      setStep(0);
      setSettled(false);
    }
  }

  // limited motion mode: target word ready immediately, no animation
  const reduce =
    typeof matchMedia !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const lastIndex = HELLO_SEQUENCE.length - 1;
  const index = !play
    ? -1
    : reduce || settled
      ? lastIndex
      : Math.min(step, lastIndex);
  const word = index >= 0 ? HELLO_SEQUENCE[index] : undefined;
  const last = index === lastIndex;

  useGSAP(
    () => {
      const canvas = canvasRef.current;
      const host = box.current;
      if (!canvas || !host || !word) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const prepared = prepare(word);
      const color = getComputedStyle(host).color;
      // the progress (p) and transparency (o) of each stroke are regular objects, without a DOM
      const state = word.strokes.map(() => ({ p: 0, o: 0 }));

      // size adjustment: the height of the container, but not wider than the container
      const fit = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const aspect = word.width / word.height;
        let h = host.clientHeight;
        let w = h * aspect;
        if (w > host.clientWidth) {
          w = host.clientWidth;
          h = w / aspect;
        }
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        canvas.width = Math.max(1, Math.round(w * dpr));
        canvas.height = Math.max(1, Math.round(h * dpr));
      };

      const draw = () => {
        ctx.setTransform(
          canvas.width / word.width,
          0,
          0,
          canvas.height / word.height,
          0,
          0,
        );
        ctx.clearRect(0, 0, word.width, word.height);
        ctx.lineWidth = STROKE_WIDTH;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        prepared.forEach(({ path, length }, i) => {
          const { p, o } = state[i];
          if (p <= 0 || o <= 0) return;
          ctx.globalAlpha = o;
          ctx.strokeStyle = word.strokes[i].accent ? ACCENT_COLOR : color;
          // partial dash: first p *length visible, rest hidden
          ctx.setLineDash(p >= 1 ? [] : [p * length, length * 2]);
          ctx.stroke(path);
        });
        ctx.globalAlpha = 1;
      };

      fit();
      draw();
      const observer = new ResizeObserver(() => {
        fit();
        draw();
      });
      observer.observe(host);

      if (reduce) {
        state.forEach((s) => {
          s.p = 1;
          s.o = 1;
        });
        draw();
        return () => observer.disconnect();
      }

      // We scale each word so that it is written exactly DRAW seconds
      const total = Math.max(...word.strokes.map((s) => s.delay + s.duration));
      const k = DRAW / total;

      const tl = gsap.timeline({
        onUpdate: draw,
        onComplete: () => {
          if (last) setSettled(true);
          else setStep((s) => s + 1);
        },
      });
      word.strokes.forEach((s, i) => {
        const at = s.delay * k;
        const duration = s.duration * k;
        tl.fromTo(
          state[i],
          { p: 0 },
          { p: 1, duration, ease: EASE[s.ease] },
          at,
        ).fromTo(
          state[i],
          { o: 0 },
          { o: 1, duration: duration / 2, ease: "none" },
          at,
        );
      });
      if (!last) {
        tl.to(
          canvas,
          { opacity: 0, duration: ERASE, ease: "power2.in" },
          DRAW + HOLD,
        );
      }

      return () => {
        tl.kill();
        observer.disconnect();
      };
    },
    { dependencies: [word, last, reduce], scope: box },
  );

  return (
    <div
      ref={box}
      className={`relative ${className ?? ""}`}
      style={{ contain: "layout paint" }}
    >
      <span className="sr-only">{HELLO_SEQUENCE[lastIndex].label}</span>
      {word && (
        <canvas
          key={index}
          ref={canvasRef}
          aria-hidden="true"
          className="absolute left-0 top-0 text-white"
        />
      )}
    </div>
  );
}
