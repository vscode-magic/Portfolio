import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_TZ,
  addDays,
  todayIn,
  type Archive,
  type DayEntry,
  type Status,
} from "./activity";

const STATUS_EVERY_MS = 8_000; // how often we ask if you code
const RECENT_EVERY_MS = 150_000; // how often we pull data when you code
const RECENT_DAYS = 3;

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

// "recent" is the source of truth for days since sinceDate, so it replaces them entirely
function mergeRecent(
  days: DayEntry[],
  recent: DayEntry[],
  sinceDate: string,
): DayEntry[] {
  const byDate = new Map(
    days.filter((d) => d.date < sinceDate).map((d) => [d.date, d]),
  );
  for (const day of recent) byDate.set(day.date, day);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function useCodeTime(enabled: boolean) {
  const [archive, setArchive] = useState<Archive | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [failed, setFailed] = useState(false);
  const wasActive = useRef(false);

  const tz = archive?.timezone ?? DEFAULT_TZ;
  const [today, setToday] = useState(() => todayIn(DEFAULT_TZ));
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayIn(tz)), 60_000);
    return () => window.clearInterval(id);
  }, [tz]);

  // "recent" resynchronizes the last days (the server is on cooldown, so calling is cheap)
  const refreshRecent = useCallback(async () => {
    try {
      const recent = await getJson<{
        updatedAt: number | null;
        days: DayEntry[];
      }>(`/api/codetime/recent?days=${RECENT_DAYS}`);
      setArchive((previous) => {
        if (!previous) return previous;
        const since = addDays(todayIn(previous.timezone), -RECENT_DAYS);
        return {
          ...previous,
          updatedAt: recent.updatedAt ?? previous.updatedAt,
          days: mergeRecent(previous.days, recent.days, since),
        };
      });
    } catch {
      // we stay with the data we already have
    }
  }, []);

  // entire archive once; right after it we draw fresh days. The archive only reads the database
  // (and sometimes in the CDN cache), and synchronization with CodeTime only happens in "recent",
  // so without this step, when you open the page you see old data if you are not coding.
  useEffect(() => {
    const controller = new AbortController();
    getJson<Archive>("/api/codetime/archive", controller.signal)
      .then((loaded) => {
        setArchive(loaded);
        void refreshRecent();
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
    return () => controller.abort();
  }, [refreshRecent]);

  // status: only when the section is visible and the tab is active
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;

    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await getJson<Status>("/api/codetime/status");
        if (stopped) return;
        setStatus(next);
        // you start or finish writing: we download the data immediately
        if (next.active !== wasActive.current) void refreshRecent();
        wasActive.current = next.active;
      } catch {
        // Skip it, we'll try it in a moment
      }
    };

    // return to the tab: data may have changed when it was hidden (then we do not query anything)
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void refreshRecent();
      void poll();
    };

    void poll();
    const id = window.setInterval(poll, STATUS_EVERY_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, refreshRecent]);

  // data every few minutes, but only while typing
  const active = status?.active ?? false;
  useEffect(() => {
    if (!enabled || !active) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshRecent();
    }, RECENT_EVERY_MS);
    return () => window.clearInterval(id);
  }, [enabled, active, refreshRecent]);

  return { archive, status, failed, today };
}
