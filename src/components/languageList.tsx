import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { LanguageShare } from "../lib/activity";

const TOP = 5;
// from the brightest (leader) to the dimmest, same blues as the activity grid
const COLORS = ["#3aa0ff", "#2f8fe8", "#2379c8", "#1f6cb4", "#1a5c96"];
const OTHER_COLOR = "rgba(255,255,255,0.28)";

type Props = {
  items: LanguageShare[];
  format: (minutes: number) => string;
};

function percent(share: number): string {
  if (share > 0 && share < 0.01) return "<1%";
  return `${Math.round(share * 100)}%`;
}

export function LanguageList({ items, format }: Props) {
  const { t } = useTranslation();
  const list = useRef<HTMLUListElement>(null);
  const [ready, setReady] = useState(false);

  // bars fill in once, when the list scrolls into view
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setReady(true);
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [items.length > 0]);

  if (items.length === 0) {
    return (
      <p className="px-4 py-10 text-sm text-white/50">
        {t("activity.noActivity")}
      </p>
    );
  }

  const rest = items.slice(TOP);
  const rows = [
    ...items.slice(0, TOP).map((item, i) => ({
      key: item.name,
      name: item.name,
      minutes: item.minutes,
      share: item.share,
      color: COLORS[i] ?? COLORS[COLORS.length - 1],
    })),
    ...(rest.length > 0
      ? [
          {
            key: "__other",
            name: t("activity.otherLanguages"),
            minutes: rest.reduce((sum, item) => sum + item.minutes, 0),
            share: rest.reduce((sum, item) => sum + item.share, 0),
            color: OTHER_COLOR,
          },
        ]
      : []),
  ];

  return (
    <ul ref={list} className="px-4 py-2">
      {rows.map((row, i) => (
        <li key={row.key} className="py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-baseline gap-2.5">
              <span className="font-mono text-[11px] text-white/30">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="truncate text-[15px] font-medium tracking-tight">
                {row.name}
              </span>
            </span>
            <span className="shrink-0 font-mono text-xs text-white/55">
              {format(row.minutes)}
              <span className="text-white/30"> · {percent(row.share)}</span>
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full transition-[width] duration-[900ms] ease-out"
              style={{
                width: ready ? `${Math.max(row.share * 100, 1.5)}%` : "0%",
                background: row.color,
                transitionDelay: `${i * 70}ms`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
