import { cloudStatus, getClient } from "./supabaseClient";
export type EventName =
  | "onboarding_completed"
  | "placement_started"
  | "placement_completed"
  | "match_started"
  | "match_completed"
  | "quest_claimed"
  | "chest_opened"
  | "question_reported"
  | "auth_signed_in"
  | "cloud_sync_completed"
  | "runtime_error";
export const queueKey = "matcha_analytics_v1";
const setting = "matcha_usage_v1";
const session = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
let sequence = 0;
type Entry = {
  session_id: string;
  event_name: EventName;
  properties: { sequence: number; kind?: "error" | "rejection" };
  app_version: string;
};
export function enabled() {
  try {
    return localStorage.getItem(setting) !== "off";
  } catch {
    return false;
  }
}
export function setAnalytics(on: boolean) {
  try {
    localStorage.setItem(setting, on ? "on" : "off");
    if (!on) localStorage.removeItem(queueKey);
    return true;
  } catch {
    return false;
  }
}
function read(): Entry[] {
  try {
    const rows = JSON.parse(localStorage.getItem(queueKey) ?? "[]");
    return Array.isArray(rows) ? rows.slice(-200) : [];
  } catch {
    return [];
  }
}
function write(rows: Entry[]) {
  try {
    localStorage.setItem(queueKey, JSON.stringify(rows.slice(-200)));
    return true;
  } catch {
    return false;
  }
}
export function track(event_name: EventName, kind?: "error" | "rejection") {
  if (!enabled()) return;
  write([
    ...read(),
    { session_id: session, event_name, properties: { sequence: ++sequence, kind }, app_version: "2.6.0" },
  ]);
  if (cloudStatus() === "configured") void flush();
}
async function send(rows: Entry[]) {
  const client = await getClient();
  return !!client && enabled() && !(await client.from("analytics_events").insert(rows)).error;
}
let flushing = false;
export async function flush(upload = send) {
  if (flushing || !enabled() || (upload === send && cloudStatus() !== "configured")) return;
  flushing = true;
  try {
    while (enabled()) {
      const batch = read().slice(0, 25);
      if (!batch.length || !(await upload(batch)) || !enabled()) break;
      const ids = new Set(batch.map((r) => JSON.stringify(r)));
      if (!write(read().filter((r) => !ids.has(JSON.stringify(r))))) break;
    }
  } catch {
    /* Retry on next event or reconnect. */
  } finally {
    flushing = false;
  }
}
let installed = false;
export function installAnalytics() {
  if (installed) return;
  installed = true;
  // Never retain raw messages, stack frames, URLs or rejection values.
  window.addEventListener("error", () => track("runtime_error", "error"));
  window.addEventListener("unhandledrejection", () => track("runtime_error", "rejection"));
  window.addEventListener("online", () => void flush());
  void flush();
}
