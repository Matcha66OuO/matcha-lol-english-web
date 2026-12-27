import type { PlayLog, Progress } from "../types";

// What a tester's file needs to answer "did they come back?": how much was
// played on each day and how every match ended. It stays on the device until
// the tester sends the feedback file. The earliest entries are the ones that
// tell a first week, so a full log stops growing instead of forgetting them.
export const LOG_DAYS = 90;
export const LOG_MATCHES = 200;
const DAY = 86400000;

// Zero-padded, so days sort as text and never depend on the reader's clock.
function dayKey(at: number) {
  const date = new Date(at);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

// `whole` is false for saves older than the log: their first match is unknown.
export const emptyLog = (since: number, whole: boolean): PlayLog =>
  ({ since, whole, placed: [0, 0], days: {}, matches: [] });

const logOf = (p: Progress, at: number) => p.log ?? emptyLog(at, false);

export function logAnswer(p: Progress, at: number): PlayLog {
  const log = logOf(p, at), key = dayKey(at);
  if (!(key in log.days) && Object.keys(log.days).length >= LOG_DAYS) return log;
  return { ...log, days: { ...log.days, [key]: (log.days[key] ?? 0) + 1 } };
}

export function logMatch(log: PlayLog, at: number, correct: number, length: number, result: 1 | 0 | -1): PlayLog {
  return log.matches.length >= LOG_MATCHES ? log
    : { ...log, matches: [...log.matches, [at, correct, length, result]] };
}

export function logPlacement(p: Progress, at: number, step: "start" | "finish"): PlayLog {
  const log = logOf(p, at), [started, finished] = log.placed;
  return { ...log, placed: step === "start" ? [started + 1, finished] : [started, finished + 1] };
}

function count(value: unknown, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? Math.min(max, value) : 0;
}

// A damaged log is repaired row by row and can never cost the save.
export function cleanLog(value: unknown, now = Date.now()): PlayLog {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyLog(now, false);
  const raw = value as Record<string, unknown>;
  const placed = Array.isArray(raw.placed) ? raw.placed : [];
  const days = raw.days && typeof raw.days === "object" ? Object.entries(raw.days) : [];
  const matches = Array.isArray(raw.matches) ? raw.matches : [];
  return {
    since: count(raw.since) || now, whole: raw.whole === true,
    placed: [count(placed[0]), count(placed[1])],
    days: Object.fromEntries(days.filter(([day, total]) => /^\d{4}-\d\d-\d\d$/.test(day) && count(total))
      .sort(([a], [b]) => a < b ? -1 : 1).slice(0, LOG_DAYS)),
    matches: matches.filter((row): row is PlayLog["matches"][number] => Array.isArray(row) && row.length === 4
      && count(row[0]) > 0 && Number.isSafeInteger(row[1]) && row[1] >= 0 && (row[2] === 5 || row[2] === 7) && row[1] <= row[2]
      && [1, 0, -1].includes(row[3])).slice(0, LOG_MATCHES),
  };
}

// Two devices: keep the longer story of each day and every distinct match.
export function mergeLogs(a?: PlayLog, b?: PlayLog): PlayLog | undefined {
  if (!a || !b) return a ?? b;
  const first = b.since < a.since ? b : a;
  const days = { ...a.days };
  for (const [day, total] of Object.entries(b.days)) days[day] = Math.max(days[day] ?? 0, total);
  const matches = new Map([...a.matches, ...b.matches].map(row => [row[0], row]));
  return cleanLog({ since: first.since, whole: a.whole && b.whole,
    placed: [Math.max(a.placed[0], b.placed[0]), Math.max(a.placed[1], b.placed[1])], days,
    matches: [...matches.values()].sort((x, y) => x[0] - y[0]) }, first.since);
}

// The four questions the trial has to answer. null means it cannot be told
// from this file yet: a save older than the log, or not enough days passed.
export function playMetrics(log: PlayLog, at: number) {
  const { matches, whole } = log;
  const days = Object.keys(log.days).sort();
  const streak = matches.findIndex((row, i) => i > 0 && row[3] === -1 && matches[i - 1][3] === -1);
  const firstDay = days.length ? Date.parse(days[0]) : NaN;
  const age = Math.floor((Date.parse(dayKey(at)) - firstDay) / DAY);
  return {
    days: days.length,
    placed: whole && log.placed[0] ? log.placed[1] > 0 : null,
    // Another match within a day of the first one.
    replayed: !whole || !matches.length ? null
      : matches.length > 1 && matches[1][0] - matches[0][0] <= DAY ? true
      : at - matches[0][0] > DAY ? false : null,
    // No further match after the first two losses in a row.
    leftAfterLosses: !whole || streak < 0 ? null
      : matches.length > streak + 1 ? false : at - matches[streak][0] > DAY ? true : null,
    // Played again on day 7 or later, counted from the first day of play.
    weekReturn: !whole || !(age >= 7) ? null : days.some(day => (Date.parse(day) - firstDay) / DAY >= 7),
  };
}
