import type { Records } from "../types";

// The best single tries behind the hardest goal of each mode (V2.35). See
// SUMMITS in duel.ts. Absent until the first one.
const whole = (value: unknown, max = 100000): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;

export function cleanRecords(value: unknown): Records | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>, out: Records = {};
  for (const [best, run] of [["drill", "drillRun"], ["read", "readRun"], ["siege", "siegeRun"]] as const) {
    if (whole(raw[best])) out[best] = raw[best];
    // A row can never be longer than the best one.
    if (whole(raw[run])) out[run] = Math.min(raw[run], out[best] ?? 0);
  }
  if (whole(raw.hunt, 7) && raw.hunt > 0) out.hunt = raw.hunt;
  return Object.keys(out).length ? out : undefined;
}

export function mergeRecords(a?: Records, b?: Records): Records | undefined {
  if (!a || !b) return a ?? b;
  const hunt = Math.min(a.hunt ?? Infinity, b.hunt ?? Infinity);
  return { ...a, drill: Math.max(a.drill ?? 0, b.drill ?? 0), read: Math.max(a.read ?? 0, b.read ?? 0),
    ...((a.siege || b.siege) && { siege: Math.max(a.siege ?? 0, b.siege ?? 0), siegeRun: Math.max(a.siegeRun ?? 0, b.siegeRun ?? 0) }),
    ...(Number.isFinite(hunt) && { hunt }) };
}
