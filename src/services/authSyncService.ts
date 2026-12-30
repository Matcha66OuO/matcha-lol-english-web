import type { User, SupabaseClient } from "@supabase/supabase-js";
import { parseProgress, STORAGE_KEY, lastSeenSaveRaw, clearSaveSlot } from "../engine/storage";
import type { Progress } from "../types";
import { getClient, cloudStatus } from "./supabaseClient";
import { mergeSaves } from "./saveMerge";
import { track, queueKey } from "./analyticsService";
import { BACKUP_KEY } from "./backup";

export const hint =
  "雲端服務尚未啟用，待填入 Supabase 專案金鑰後即可登入與跨裝置同步。目前進度仍保存在本機。";
const metaKey = "matcha_english_sync_meta_v1";
type Meta = {
  deleting?: string;
  updatedAt?: number;
  uid?: string;
  revision?: string;
  lastSyncedAt?: number;
  uploaded?: string[];
};
function meta(): Meta {
  try {
    return JSON.parse(localStorage.getItem(metaKey) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
function write(m: Meta) {
  localStorage.setItem(metaKey, JSON.stringify(m));
}
type State = { user?: User; busy: boolean; message: string; last?: number };
let state: State = { busy: false, message: "" };
const listeners = new Set<() => void>();
function update(p: Partial<State>) {
  state = { ...state, ...p };
  listeners.forEach((f) => f());
}
export const snapshot = () => state;
export function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
let timer: number,
  dirty = false;
let wiped = false;
export const localWiped = () => wiped;
const deletionPending = "帳號刪除尚未完成，已暫停同步。請重試刪除或聯絡管理員。";
function schedule() {
  clearTimeout(timer);
  timer = window.setTimeout(() => void sync(), 6000);
}
export function changed() {
  if (wiped || meta().deleting) return;
  try {
    write({ ...meta(), updatedAt: Date.now() });
  } catch {
    return;
  }
  if (state.user) {
    dirty = true;
    schedule();
    if (!state.busy) update({ message: "進度已更新，等待同步" });
  }
}
type Bridge = { read: () => Progress; apply: (p: Progress) => boolean };
let bridge: Bridge | undefined;
export function connect(app: Bridge) {
  bridge = app;
  let unsubscribe: (() => void) | undefined;
  function online() {
    if (state.user) void sync();
  }
  // The deleting tab receives no storage event. Other open tabs must drop
  // their in-memory copy before a pagehide clock update can restore it.
  function removed(event: StorageEvent) {
    if (event.key !== STORAGE_KEY || event.newValue !== null || event.storageArea !== localStorage) return;
    wiped = true;
    clearTimeout(timer);
    location.reload();
  }
  window.addEventListener("storage", removed);
  window.addEventListener("online", online);
  void getClient()
    .then((c) => {
      if (!c || bridge !== app) return;
      const { data } = c.auth.onAuthStateChange((event, s) => {
        const user = s?.user;
        if (user?.id === state.user?.id) return;
        clearTimeout(timer);
        const m = meta();
        dirty = false;
        update({ user, last: m.uid === user?.id ? m.lastSyncedAt : undefined, message: "" });
        if (user) {
          if (m.deleting) {
            update({ message: deletionPending });
            return;
          }
          if (event === "SIGNED_IN" || (event === "INITIAL_SESSION" && m.uid !== user.id))
            track("auth_signed_in");
          window.setTimeout(online, 0);
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    })
    .catch(() => update({ message: "無法載入登入狀態，請重新整理。" }));
  return () => {
    bridge = undefined;
    unsubscribe?.();
    window.removeEventListener("storage", removed);
    window.removeEventListener("online", online);
    clearTimeout(timer);
  };
}
async function run(action: (c: SupabaseClient) => Promise<string>, failure: string) {
  if (state.busy) return;
  update({ busy: true, message: "" });
  try {
    if (cloudStatus() === "offline") return update({ message: "目前離線，連線後請再試。" });
    const c = await getClient();
    if (!c) return update({ message: hint });
    update({ message: await action(c) });
    return true;
  } catch {
    update({ message: failure });
  } finally {
    update({ busy: false });
    if (dirty && state.user && !meta().deleting && cloudStatus() === "configured") schedule();
  }
}
export function login(method: "apple" | "google" | "email", email = "", token = "") {
  return run(
    async (c) => {
      const redirectTo = location.origin + location.pathname;
      const { error } =
        method !== "email"
          ? await c.auth.signInWithOAuth({ provider: method, options: { redirectTo } })
          : token
            ? await c.auth.verifyOtp({ email, token, type: "email" })
            : await c.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
      if (error) throw error;
      return method === "email" && !token ? "驗證碼已寄出，請查看信箱。" : "正在登入…";
    },
    token ? "驗證失敗，請確認六位數驗證碼或重新寄送。" : "登入未完成，請確認網路或信箱後重試。",
  );
}
export function logout() {
  return run(async (c) => {
    const { error } = await c.auth.signOut({ scope: "local" });
    if (error) throw error;
    return "已登出，進度保留於此裝置。";
  }, "登出失敗，請稍後再試。");
}

// A stable UUID makes retries safe even after a lost response or device switch.
async function reportId(parts: unknown[]) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(parts))),
  );
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), "8" + h.slice(13, 16), "a" + h.slice(17, 20), h.slice(20, 32)].join(
    "-",
  );
}
export function sync() {
  return run(async (c) => {
    const app = bridge,
      uid = state.user?.id;
    if (wiped || meta().deleting) return deletionPending;
    if (!uid || !app) return "請先登入。";
    dirty = false;
    const guard = () => {
      if (
        wiped ||
        meta().deleting ||
        uid !== state.user?.id ||
        bridge !== app ||
        localStorage.getItem(STORAGE_KEY) !== lastSeenSaveRaw()
      )
        throw Error();
    };
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: row, error } = await c
        .from("user_saves")
        .select("payload,server_updated_at,client_updated_at,save_version")
        .eq("user_id", uid)
        .maybeSingle();
      if (error) throw error;
      guard();
      const m = meta(),
        local = app.read();
      const updatedAt =
        Math.max(m.updatedAt ?? 0, Date.parse(row?.client_updated_at ?? row?.server_updated_at) || 0) ||
        Date.now();
      if (row && (row.save_version !== 3 || m.uid !== uid || row.server_updated_at !== m.revision)) {
        const cloud = parseProgress(JSON.stringify(row.payload), false);
        if (!cloud || row.save_version !== 3) return "雲端存檔無法讀取，已停止同步以保護進度。";
        const merged = mergeSaves(local, cloud, {
          localUpdatedAt: m.updatedAt,
          cloudUpdatedAt: Date.parse(row.client_updated_at ?? row.server_updated_at),
        });
        // Keep this device's active question, clock and navigation intact.
        const next = parseProgress(
          JSON.stringify({
            ...merged,
            tab: local.tab,
            round: local.round,
            active: local.active,
            matchRun: local.matchRun,
            queue: local.queue,
            duelRevealPending: Reflect.get(local, "duelRevealPending"),
          }),
          false,
        );
        if (!next || !app.apply(next)) return "無法安全寫入本機，請先匯出備份。";
      }
      guard();
      const p = app.read();
      const payload = { user_id: uid, payload: p, client_updated_at: new Date(updatedAt).toISOString() };
      const table = c.from("user_saves");
      const result = await (
        row
          ? table.update(payload).eq("user_id", uid).eq("server_updated_at", row.server_updated_at)
          : table.insert(payload)
      )
        .select("server_updated_at")
        .maybeSingle();
      if (result.error && result.error.code !== "23505") throw result.error;
      if (!result.data) continue;
      guard();
      const uploaded = new Set(m.uid === uid ? m.uploaded : []);
      const revision = result.data.server_updated_at;
      write({
        ...meta(),
        uid,
        revision,
        updatedAt: Math.max(meta().updatedAt ?? 0, updatedAt),
        uploaded: [...uploaded],
      });
      const profile = await c.from("user_profiles").upsert({
        user_id: uid,
        display_name: p.playerName,
        avatar_id: p.equipped?.avatar ?? null,
        target_score: p.targetScore,
        daily_goal: p.goal,
      });
      if (profile.error) throw profile.error;
      for (const r of p.reports) {
        const id = await reportId([uid, r.id, r.timestamp, r.issue]);
        if (uploaded.has(id)) continue;
        guard();
        const res = await c.from("question_reports").insert({
          id,
          user_id: uid,
          question_id: r.id,
          category: r.mode,
          issue_type: r.issue,
          note: r.note,
          app_version: "2.6.0",
        });
        if (res.error && res.error.code !== "23505") throw res.error;
        uploaded.add(id);
      }
      guard();
      if (meta().revision !== revision) continue;
      const last = Date.now();
      write({ ...meta(), lastSyncedAt: last, uploaded: [...uploaded] });
      update({ last });
      track("cloud_sync_completed");
      return dirty ? "進度已更新，等待同步" : "已登入・雲端已同步";
    }
    return "其他裝置正在更新，請稍後再同步。";
  }, "同步未完成，請確認網路及本機儲存空間後重試。");
}
function wipeLocalData() {
  dirty = false;
  clearTimeout(timer);
  try {
    localStorage.removeItem(metaKey);
    localStorage.removeItem(queueKey);
    localStorage.removeItem(BACKUP_KEY);
    const backup = clearSaveSlot("backup");
    const quarantine = clearSaveSlot("quarantine");
    localStorage.removeItem(STORAGE_KEY);
    wiped = true;
    return backup && quarantine;
  } catch {
    return false;
  }
}

export function deleteGuestData(confirm: string) {
  if (confirm !== "刪除" || state.user || state.busy) return;
  if (wipeLocalData()) location.reload();
  else update({ message: "本機資料未能完全清除，請重試或清除此網站的瀏覽資料。" });
}

export function deleteAccount(confirm: string) {
  if (confirm !== "刪除") return;
  return run(async (c) => {
    if (!state.user) return "請先登入。";
    const uid = state.user.id;
    if (meta().deleting && meta().deleting !== uid) return "請登入原帳號完成刪除。";
    dirty = false;
    clearTimeout(timer);
    write({ ...meta(), deleting: uid });
    const { error } = await c.rpc("delete_user_cloud_data");
    if (error || state.user?.id !== uid) return deletionPending;
    const result = await c.functions.invoke("delete-account", { body: {} });
    if (result.error) {
      return "雲端資料已清除，但帳號尚未刪除。已暫停同步，請重試或聯絡管理員。";
    }
    wiped = true;
    const out = await c.auth.signOut({ scope: "local" }).catch(() => ({ error: true }));
    if (!wipeLocalData() || out.error) return "帳號已刪除，請清除此網站的瀏覽資料以完成本機清理。";
    location.reload();
    return "已清除資料";
  }, "刪除未完成，請確認連線後重試。");
}
