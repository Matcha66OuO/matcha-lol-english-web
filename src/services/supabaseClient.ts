import type { SupabaseClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export function isCloudConfigured() {
  if (!url || !key) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.origin + "/" !== u.href || u.username || u.password) return false;
    if (/^sb_publishable_[\w-]{16,}$/.test(key)) return true;
    return (
      /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key) &&
      JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "anon"
    );
  } catch {
    return false;
  }
}
export const cloudStatus = () =>
  !isCloudConfigured() ? "not-configured" : globalThis.navigator?.onLine === false ? "offline" : "configured";
let client: Promise<SupabaseClient | null> | undefined;
export function getClient() {
  if (!isCloudConfigured()) return Promise.resolve(null);
  return (client ??= import("@supabase/supabase-js")
    .then(({ createClient }) => createClient(url, key))
    .catch(() => {
      client = undefined;
      return null;
    }));
}
