import { growthOf } from "../engine/growth";
import type { Progress } from "../types";

// When this device last made a backup. It describes the device, not the
// player, so it lives beside the save instead of inside it: a restored or
// synced save never brings another phone's backup date along.
export const BACKUP_KEY = "matcha_backup_v1";
export type BackupNote = { at?: number; xp?: number; later?: number };

const DAY = 86_400_000;
export const BACKUP_EVERY = 7 * DAY;
const LATER = { first: 3 * DAY, again: 7 * DAY };
const FIRST_MATCHES = 3, FIRST_XP = 150, FRESH_XP = 40;

export function parseNote(raw: string | null): BackupNote {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(["at", "xp", "later"].flatMap(key => {
      const entry = (value as Record<string, unknown>)[key];
      return typeof entry === "number" && Number.isFinite(entry) && entry >= 0 ? [[key, entry]] : [];
    }));
  } catch { return {}; }
}

/** The last backup of this very save; a reset save has none. A date in the future is a wrong clock. */
export function lastBackup(p: Progress, note: BackupNote, now: number) {
  return note.at && note.at <= now && (note.xp ?? 0) <= growthOf(p).xp ? note.at : 0;
}

/** Remind after the third match, then weekly, and only when there is something new to lose. */
export function backupDue(p: Progress, note: BackupNote, now: number): "first" | "again" | null {
  const { xp } = growthOf(p), last = lastBackup(p, note, now);
  const kind = !last ? (p.duelStats?.matches ?? 0) >= FIRST_MATCHES || xp >= FIRST_XP ? "first" : null
    : now - last >= BACKUP_EVERY && xp - (note.xp ?? 0) >= FRESH_XP ? "again" : null;
  if (kind && note.later && note.later <= now && now - note.later < LATER[kind]) return null;
  return kind;
}

const listeners = new Set<() => void>();
export function readNote() {
  try { return localStorage.getItem(BACKUP_KEY) ?? ""; } catch { return ""; }
}
export function subscribeNote(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function write(note: BackupNote) {
  try { localStorage.setItem(BACKUP_KEY, JSON.stringify(note)); } catch { /* the reminder simply comes back */ }
  listeners.forEach(listener => listener());
}
export const markBackup = (p: Progress, now = Date.now()) => write({ at: now, xp: growthOf(p).xp });
export const remindLater = (now = Date.now()) => write({ ...parseNote(readNote()), later: now });

const two = (value: number) => String(value).padStart(2, "0");
export function backupFile(code: string, now = Date.now()) {
  const date = new Date(now), day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())];
  // The save code stays last, so whatever was added above it is easy to skip.
  const text = `喵上王者備份檔（${day.join("/")} ${two(date.getHours())}:${two(date.getMinutes())}）\n`
    + "要接著玩：打開喵上王者，選「還原進度」，再選這個檔案。\n請不要修改下面的內容。\n\n" + code + "\n";
  return new File([text], `喵上王者備份-${day.join("")}.txt`, { type: "text/plain" });
}
/** The save code inside a backup file, or the text itself when it is a bare code. */
export function codeIn(text: string) {
  const start = text.search(/MA1Z?\./);
  return start < 0 ? text : text.slice(start);
}

// Chat apps open links in a browser of their own, whose saves the phone's real
// browser never sees. Only LINE offers a link that leaves it.
export function inAppBrowser(ua = globalThis.navigator?.userAgent ?? ""): "line" | "other" | null {
  return /\bLine\//.test(ua) ? "line" : /FBAN|FBAV|Instagram|MicroMessenger/.test(ua) ? "other" : null;
}
export const isApple = (ua = globalThis.navigator?.userAgent ?? "") =>
  /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (globalThis.navigator?.maxTouchPoints ?? 0) > 1);
export const isInstalled = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true);
