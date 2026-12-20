import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useGSAP } from "@gsap/react";
import { useTranslation } from "react-i18next";
import { gsap, ScrollTrigger } from "../lib/gsap";
import type { Project } from "../lib/projects";
import { MOBILE } from "../lib/device";

type Props = {
  project: Project;
  index: number;
  style: CSSProperties; // pozycja w siatce bento (zmienne --c i --r)
  focused: boolean; // nad tą kartą jest kursor
  dimmed: boolean; // kursor jest nad inną kartą
  onActivate: (index: number) => void;
  onDeactivate: () => void;
};

const RADIUS = 28;

// strzałka w prawym górnym rogu kafla
function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export function ProjectCard({
  project,
  index,
  style,
  focused,
  dimmed,
  onActivate,
  onDeactivate,
}: Props) {
  const { t } = useTranslation();
  const card = useRef<HTMLDivElement>(null); // komórka siatki (wejście ze scrolla)
  const lift = useRef<HTMLDivElement>(null); // kafel + podpis (hover)
  const tile = useRef<HTMLDivElement>(null); // kafel (pozycja spotlightu)
  const [missing, setMissing] = useState(false);

  // wejście: kafel otwiera się jak kadr filmowy, zrzut się osadza, teksty wysuwają się spod maski
  useGSAP(
    () => {
      const el = card.current;
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const frame = el.querySelector<HTMLElement>("[data-frame]");
      const shot = el.querySelector<HTMLElement>("[data-shot]");
      const lines = el.querySelectorAll<HTMLElement>("[data-line]");
      if (!frame) return;

      const tl = gsap.timeline({
        paused: true,
        delay: (index % 2) * 0.14, // prawa kolumna wchodzi chwilę po lewej
        // po wejściu zdejmujemy maskę, żeby nie przycinała cienia kafla
        onComplete: () => {
          gsap.set(frame, { clearProps: "clipPath" });
        },
      });
      if (MOBILE) {
        // telefon: prosty wjazd (przezroczystość + ruch). Animacja maski clip-path i
        // powiększenia zrzutu przerysowuje kafel w każdej klatce, a to zacina scroll
        tl.fromTo(
          frame,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" },
          0,
        );
      } else {
        tl.fromTo(
          frame,
          {
            opacity: 0,
            clipPath: `inset(46% 0% 46% 0% round ${RADIUS}px)`,
          },
          {
            opacity: 1,
            clipPath: `inset(0% 0% 0% 0% round ${RADIUS}px)`,
            duration: 1.5,
            ease: "expo.out",
          },
          0,
        );
      }
      if (shot && !MOBILE) {
        tl.fromTo(
          shot,
          { scale: 1.12 },
          { scale: 1, duration: 2, ease: "expo.out" },
          0,
        );
      }
      tl.fromTo(
        lines,
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: MOBILE ? 0.7 : 1,
          ease: "power4.out",
          stagger: 0.08,
        },
        MOBILE ? 0.25 : 0.5,
      );

      ScrollTrigger.create({
        trigger: el,
        start: MOBILE ? "top 92%" : "top 90%",
        onEnter: () => tl.play(),
      });
      ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        onLeaveBack: () => tl.pause(0),
      });
    },
    { scope: card },
  );

  // wyróżnienie najechanej karty i wyciszenie pozostałych
  useEffect(() => {
    const el = lift.current;
    if (!el) return;
    gsap.to(el, {
      y: focused ? -6 : 0,
      scale: focused ? 1.012 : dimmed ? 0.99 : 1,
      opacity: dimmed ? 0.45 : 1,
      duration: 0.8,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [focused, dimmed]);

  // spotlight: poświata podąża za kursorem (zmienne CSS, bez re-renderu Reacta)
  const moveSpotlight = (e: React.PointerEvent) => {
    if (MOBILE || e.pointerType !== "mouse") return;
    const el = tile.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const number = String(index + 1).padStart(2, "0");
  const arrowLabel = t("projects.open", {
    name: project.name,
    defaultValue: "Open {{name}}",
  });

const arrowClass = `grid size-10 place-items-center rounded-full border transition-all duration-500 ${
  MOBILE ? "" : "backdrop-blur-md"
} ${
  focused
    ? "border-white/60 bg-white/20 text-white"
    : "border-white/20 bg-ink/50 text-white/80"
}`;
const arrowIcon = (
  <ArrowIcon
    className={`size-[18px] transition-transform duration-500 ${
      focused ? "translate-x-0.5 -translate-y-0.5" : ""
    }`}
  />
);

  

  return (
    <div
      ref={card}
      style={style}
      className="relative min-h-0 md:[grid-column:var(--c)] md:[grid-row:var(--r)]"
      onPointerEnter={(e) => e.pointerType === "mouse" && onActivate(index)}
      onPointerMove={moveSpotlight}
      onPointerLeave={(e) => e.pointerType === "mouse" && onDeactivate()}
    >
      <div
        ref={lift}
        className="flex h-full flex-col"
        style={{ willChange: "transform" }}
      >
        {/* kafel: rozmyte tło, szklane warstwy, zrzut w całości (bez przycinania) */}
        <div
          ref={tile}
          data-frame
          className={`relative aspect-[16/10] min-h-0 overflow-hidden border bg-ink transition-colors duration-700 md:aspect-auto md:flex-1 ${
            focused
              ? "border-white/28 border-t-white/50 border-l-white/38"
              : "border-white/10 border-t-white/30 border-l-white/20"
          }`}
          style={
            {
              "--mx": "50%",
              "--my": "50%",
              borderRadius: RADIUS,
              boxShadow: MOBILE
                ? "0 14px 30px -18px rgba(2,4,12,0.8)"
                : "0 28px 70px -34px rgba(2,4,12,0.9)",
            } as CSSProperties
          }
        >
          {/* rozmyte tło z tego samego zrzutu: tylko na komputerze (blur-2xl na każdej karcie
              to na telefonie spory koszt) */}
          {!missing && !MOBILE && (
            <img
              src={project.image}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              draggable={false}
              className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-50 blur-2xl saturate-150"
            />
          )}
          {/* przyciemnienie: jaśniej u góry, ciemniej u dołu, żeby zrzut „unosił się” nad tłem */}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/20 via-ink/35 to-ink/70" />

          {/* zapasowa wielka nazwa, gdy zrzut się nie wczyta */}
          {missing && (
            <span className="pointer-events-none absolute inset-0 grid place-items-center text-5xl font-semibold tracking-tight text-white/10 md:text-7xl">
              {project.name}
            </span>
          )}

          <div
            data-shot
            className={`absolute inset-0 flex items-center justify-center ${
              MOBILE ? "" : "p-3.5 pt-14"
            }`}
          >
            {!missing && (
              <img
                src={project.image}
                alt={t("projects.alt", { name: project.name })}
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setMissing(true)}
                className={
                  MOBILE
                    ? // telefon: zrzut wypełnia cały kafel zamiast być małą miniaturką w ramce
                      "size-full object-cover object-top"
                    : `max-h-full max-w-full rounded-xl object-contain shadow-[0_18px_50px_-18px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition-transform duration-[1400ms] ease-out ${
                        focused ? "scale-[1.03]" : "scale-100"
                      }`
                }
              />
            )}
          </div>

          {/* szklany połysk przy górnej krawędzi */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.08] to-transparent" />

          {!MOBILE && (
            <>
              {/* spotlight za kursorem */}
              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
                  focused ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  background:
                    "radial-gradient(420px circle at var(--mx) var(--my), rgba(255,255,255,0.16), transparent 60%)",
                }}
              />
              {/* pas światła przejeżdżający przez kafel przy najechaniu */}
              <div
                className={`pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.09] to-transparent transition-transform ease-out ${
                  focused
                    ? "translate-x-[400%] duration-[1400ms]"
                    : "translate-x-0 duration-0"
                }`}
              />
            </>
          )}

          {/* góra kafla: numer po lewej, strzałka po prawej */}
          <div className="absolute inset-x-4 top-4 flex items-start justify-between">
            <span
              className={`rounded-full border border-white/15 px-3 py-1 font-mono text-[11px] tracking-widest text-white/70 ${
                MOBILE ? "bg-ink/70" : "backdrop-blur-md bg-ink/40"
              }`}
            >
              {number}
            </span>
            {project.href ? (
              <a
                href={project.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={arrowLabel}
                data-cursor
                className={arrowClass}
              >
                {arrowIcon}
              </a>
            ) : (
              <span data-cursor className={arrowClass} aria-hidden="true">
                {arrowIcon}
              </span>
            )}
          </div>
        </div>

        {/* podpis pod kaflem: nazwa, jedno zdanie i chipy ze stackiem */}
        <div className="shrink-0 pt-4">
          <div className="overflow-hidden pb-1">
            <span
              data-line
              className="block text-xl font-medium tracking-tight"
            >
              <span
                className={`relative inline-block transition-colors duration-500 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-white/60 after:transition-transform after:duration-700 ${
                  focused
                    ? "text-white after:scale-x-100"
                    : "text-white/90 after:scale-x-0"
                }`}
              >
                {project.name}
              </span>
            </span>
          </div>

          <div className="overflow-hidden">
            <span
              data-line
              className={`mt-1 block text-sm transition-colors duration-500 ${
                MOBILE ? "" : "truncate"
              } ${focused ? "text-white/70" : "text-white/45"}`}
            >
              {t(`projects.items.${project.id}.summary`)}
            </span>
          </div>

          <div className="overflow-hidden pt-2.5">
            <span data-line className="flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <span
                  key={tech}
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] transition-colors duration-500 ${
                    focused
                      ? "border-white/30 bg-white/[0.06] text-white/80"
                      : "border-white/12 text-white/45"
                  }`}
                >
                  {tech}
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
