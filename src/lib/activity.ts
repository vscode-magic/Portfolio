export type DayEntry = {
  date: string;
  total: number;
  languages: Record<string, number>;
};

export type Archive = {
  timezone: string;
  since: string | null;
  updatedAt: number | null;
  days: DayEntry[];
};

export type Status = {
  active: boolean;
  lastEventAt: number | null;
  serverTime: number;
};

export type Range = { from: string; to: string };

export const PRESETS = [
  "today",
  "thisWeek",
  "lastWeek",
  "thisMonth",
  "lastMonth",
  "past7",
  "past30",
  "past90",
  "yearToDate",
  "allTime",
] as const;
export type PresetKey = (typeof PRESETS)[number];

export const DEFAULT_PRESET: PresetKey = "allTime";
export const DEFAULT_TZ = "Europe/Warsaw";

const WEEK_STARTS_ON = 1; // 1 = Monday, 0 = Sunday (This week /Last week ranges)
const DAY_MS = 86_400_000;
const ROLLING = { past7: 7, past30: 30, past90: 90 } as const;

// ---dates (ISO "YYYY-MM-DD", counted in UTC so that the browser zone does not shift the days) ---

export const toUtc = (iso: string): number => {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

export const fromUtc = (ms: number): string =>
  new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: string, days: number): string =>
  fromUtc(toUtc(iso) + days * DAY_MS);

export const weekday = (iso: string): number =>
  new Date(toUtc(iso)).getUTCDay(); // 0 = Sunday

export const todayIn = (timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

// ---ranges ---

const startOfWeek = (iso: string): string =>
  addDays(iso, -((weekday(iso) - WEEK_STARTS_ON + 7) % 7));

const monthRange = (iso: string, steps: number): Range => {
  const [year, month] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + steps, 1));
  const last = new Date(Date.UTC(year, month + steps, 0));
  return {
    from: first.toISOString().slice(0, 10),
    to: last.toISOString().slice(0, 10),
  };
};

function baseRange(
  preset: PresetKey,
  steps: number,
  today: string,
  since: string,
): Range {
  switch (preset) {
    case "today": {
      const day = addDays(today, steps);
      return { from: day, to: day };
    }
    case "thisWeek": {
      const from = addDays(startOfWeek(today), steps * 7);
      return { from, to: addDays(from, 6) };
    }
    case "lastWeek": {
      const from = addDays(startOfWeek(today), (steps - 1) * 7);
      return { from, to: addDays(from, 6) };
    }
    case "thisMonth":
      return monthRange(today, steps);
    case "lastMonth":
      return monthRange(today, steps - 1);
    case "past7":
    case "past30":
    case "past90": {
      // as in CodeTime: window from (today -N) to today
      const n = ROLLING[preset];
      const to = addDays(today, steps * (n + 1));
      return { from: addDays(to, -n), to };
    }
    case "yearToDate":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case "allTime":
      return { from: since, to: today };
  }
}

export function resolveRange(
  preset: PresetKey,
  steps: number,
  today: string,
  since: string,
): Range {
  const range = baseRange(preset, steps, today, since);
  return { from: range.from, to: range.to > today ? today : range.to };
}

export function canStep(
  preset: PresetKey,
  steps: number,
  direction: -1 | 1,
  today: string,
  since: string,
): boolean {
  if (preset === "yearToDate" || preset === "allTime") return false;
  const next = baseRange(preset, steps + direction, today, since);
  return direction > 0 ? next.from <= today : next.to >= since;
}

// ---statistics ---

export function sumRange(byDate: Map<string, DayEntry>, range: Range): number {
  let total = 0;
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) {
    total += byDate.get(day)?.total ?? 0;
  }
  return total;
}

export function streaks(byDate: Map<string, DayEntry>, today: string) {
  const dates = [...byDate.keys()]
    .filter((d) => (byDate.get(d)?.total ?? 0) > 0)
    .sort();

  let largest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of dates) {
    run = previous !== null && addDays(previous, 1) === date ? run + 1 : 1;
    largest = Math.max(largest, run);
    previous = date;
  }

  // the series continues if there was activity today or yesterday
  let current = 0;
  let cursor = (byDate.get(today)?.total ?? 0) > 0 ? today : addDays(today, -1);
  while ((byDate.get(cursor)?.total ?? 0) > 0) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, largest };
}

export function topLanguages(
  entry: DayEntry,
  limit: number,
): [string, number][] {
  return Object.entries(entry.languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

// ---net ---

// level colors 0-4 (0 = day in the inactive range), shades from the CodeTime dashboard
export const LEVEL_COLORS = [
  "#16222f",
  "#12385c",
  "#1a5c96",
  "#2379c8",
  "#3aa0ff",
];
export const OFF_COLOR = "rgba(255,255,255,0.045)"; // days outside the selected range

export function levelOf(minutes: number): number {
  if (minutes <= 0) return 0;
  if (minutes >= 90) return 4;
  if (minutes >= 50) return 3;
  if (minutes >= 20) return 2;
  return 1;
}

export function buildWeeks(today: string, weeks = 53): (string | null)[][] {
  const lastSunday = addDays(today, -weekday(today));
  const firstSunday = addDays(lastSunday, -(weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(firstSunday, week * 7 + day);
      return date > today ? null : date;
    }),
  );
}

// ---languages ---

export type LanguageShare = { name: string; minutes: number; share: number };

// minutes per language in the selected range, sorted from the most used
export function languageTotals(
  byDate: Map<string, DayEntry>,
  range: Range,
): LanguageShare[] {
  const sums = new Map<string, number>();
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) {
    const entry = byDate.get(day);
    if (!entry) continue;
    for (const [name, minutes] of Object.entries(entry.languages)) {
      if (minutes > 0) sums.set(name, (sums.get(name) ?? 0) + minutes);
    }
  }
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, minutes]) => ({
      name,
      minutes,
      share: total ? minutes / total : 0,
    }));
}