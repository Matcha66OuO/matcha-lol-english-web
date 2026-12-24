import assert from "node:assert/strict";
import { createServer } from "vite";
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};
const server = await createServer({
  configFile: false,
  envDir: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = (path) => server.ssrLoadModule("/src/" + path + ".ts");
  const { initialProgress, parseProgress, loadProgress, saveProgress } = await load("engine/storage");
  const { mergeSaves } = await load("services/saveMerge");
  const a = initialProgress(),
    b = initialProgress();
  const id = a.round.question.id;
  const paid = mergeSaves({...a,practiceTurns:8,practicePaid:{[id]:100}}, {...b,practiceTurns:6,practicePaid:{[id]:200}});
  assert.equal(paid.practiceTurns,8);
  assert.equal(paid.practicePaid[id],200);
  const r = { id, mode: "enZh", issue: "答案有誤", timestamp: 1000, note: "test" };
  const item = (reviews) => ({
    wins: 2,
    total: 3,
    run: 1,
    srs: { reviews, due: 100, ease: 2, interval: 1, reps: 1 },
  });
  Object.assign(a, {
    coins: 105,
    inventory: ["a", "b"],
    achievements: { one: 1 },
    claimed: ["one"],
    played: 8,
    wins: 6,
    bookmarks: [id],
    reports: [r],
    items: { [id]: item(3) },
    weakPoints: { [id]: { box: 1, due: 100 } },
    lastActiveDate: "2026-12-21",
    currentStreak: 9,
    longestStreak: 12,
    onboarded: true,
    customCards: [{ word: "alpha", meaning: "甲", example: "" }],
  });
  Object.assign(b, {
    coins: 30,
    inventory: ["c", "a"],
    achievements: { two: 2 },
    claimed: ["two"],
    played: 10,
    wins: 5,
    mmr: 1400,
    goal: 20,
    reports: [r, { ...r, timestamp: 2000 }],
    items: { [id]: item(2) },
    weakPoints: { [id]: { box: 2, due: 200 } },
    lastActiveDate: "2026-12-22",
    currentStreak: 2,
    longestStreak: 4,
    customCards: [{ word: "beta", meaning: "乙", example: "" }],
  });
  b.abilities.reading.rating = 1500;
  const copy = structuredClone([a, b]);
  for (const empty of [null, undefined, {}]) assert.deepEqual(mergeSaves(a, empty), a);
  const m = mergeSaves(a, b, { localUpdatedAt: 1, cloudUpdatedAt: 2 });
  assert.deepEqual([a, b], copy);
  const p = parseProgress(JSON.stringify(m), false);
  assert.ok(p);
  assert.deepEqual([p.coins, p.wins, p.played, p.goal, p.mmr, p.onboarded], [105, 6, 10, 20, 1400, true]);
  assert.deepEqual(p.inventory.sort(), ["a", "b", "c"]);
  assert.deepEqual(p.claimed.sort(), ["one", "two"]);
  assert.deepEqual(p.bookmarks, [id]);
  assert.equal(p.items[id].srs.reviews, 3);
  assert.equal(p.abilities.reading.rating, 1500);
  assert.equal(p.weakPoints[id].box, 2);
  assert.deepEqual([p.currentStreak, p.longestStreak, p.customCards.length, p.reports.length], [2, 12, 2, 2]);
  assert.equal(mergeSaves(m, b).reports.length, 2);
  const rollover = mergeSaves({ ...a, lastActiveDate: "2026-9-30" }, { ...b, lastActiveDate: "2026-10-1" });
  assert.equal(rollover.currentStreak, 2);
  const history = Array.from({ length: 40 }, (_, at) => ({
    id,
    at,
    mode: "enZh",
    correct: true,
    revenge: false,
    delta: 1,
  }));
  const capped = mergeSaves({ ...a, history: history.slice(0, 25) }, { ...b, history: history.slice(20) });
  assert.equal(capped.history.length, 30);
  assert.equal(capped.history.at(-1).at, 10);
  const client = await load("services/supabaseClient");
  assert.equal(client.cloudStatus(), "not-configured");
  assert.equal(await client.getClient(), null);
  const service = await load("services/authSyncService");
  await service.login("google");
  assert.match(service.snapshot().message, /尚未啟用/);
  const { track, queueKey, flush, setAnalytics } = await load("services/analyticsService");
  const queue = () => JSON.parse(store.get(queueKey) ?? "[]");
  for (let i = 0; i < 205; i++) track("match_started");
  assert.equal(queue().length, 200);
  assert.equal(queue()[0].properties.sequence, 6);
  await flush(async () => false);
  assert.equal(queue().length, 200);
  const batches = [];
  await flush(async (batch) => {
    batches.push(batch.length);
    return true;
  });
  assert.deepEqual(batches, Array(8).fill(25));
  assert.equal(queue().length, 0);
  track("quest_claimed");
  setAnalytics(false);
  track("runtime_error");
  assert.equal(queue().length, 0);
  setAnalytics(true);
  track("auth_signed_in");
  assert.equal(queue().length, 1);

  const { STORAGE_KEY } = await load("engine/storage");
  const wipeKeys = [
    STORAGE_KEY,
    ...["_pre_restore_backup", "_quarantine"].flatMap((suffix) => [
      STORAGE_KEY + suffix,
      STORAGE_KEY + suffix + "_meta",
    ]),
    "matcha_english_sync_meta_v1",
    queueKey,
  ];
  for (const key of wipeKeys) store.set(key, "fixture");
  let reloads = 0;
  globalThis.location = { reload: () => reloads++ };
  service.deleteGuestData("刪除 ");
  assert.equal(reloads, 0);
  assert.ok(wipeKeys.every((key) => store.has(key)));
  service.deleteGuestData("刪除");
  assert.equal(reloads, 1);
  assert.ok(service.localWiped());
  service.changed();
  assert.ok(wipeKeys.every((key) => !store.has(key)));

  // Inject a local PostgREST double after verifying the actual missing-env path.
  const events = new EventTarget();
  globalThis.window = Object.assign(events, { setTimeout });
  loadProgress();
  let current = a;
  assert.ok(saveProgress(a));
  let pulls = 0,
    updates = 0,
    reports = 0;
  const db = {
    auth: {
      onAuthStateChange(fn) {
        fn("INITIAL_SESSION", { user: { id: "fixture" } });
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from(table) {
      if (table === "user_profiles") return { upsert: async () => ({}) };
      if (table === "question_reports")
        return {
          insert: async () => {
            reports++;
            return {};
          },
        };
      let writing = false;
      return {
        select() {
          return this;
        },
        eq(k, v) {
          if (k === "server_updated_at") assert.equal(v, "rev" + pulls);
          return this;
        },
        update({ payload }) {
          writing = true;
          updates++;
          assert.equal(payload.coins, 105);
          return this;
        },
        async maybeSingle() {
          if (writing) return { data: updates === 1 ? null : { server_updated_at: "rev3" } };
          pulls++;
          return {
            data: {
              save_version: 3,
              server_updated_at: "rev" + pulls,
              payload: { ...b, inventory: ["device" + pulls] },
            },
          };
        },
      };
    },
  };
  const fake = await createServer({
    configFile: false,
    envDir: false,
    plugins: [
      {
        name: "mock",
        enforce: "pre",
        transform(code, id) {
          if (id.endsWith("/services/supabaseClient.ts"))
            return 'export const getClient=async()=>globalThis.fakeDb,cloudStatus=()=>"not-configured"';
        },
      },
    ],
    server: { middlewareMode: true, watch: null, ws: false, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    globalThis.fakeDb = db;
    const storage = await fake.ssrLoadModule("/src/engine/storage.ts");
    storage.loadProgress();
    const auth = await fake.ssrLoadModule("/src/services/authSyncService.ts");
    const disconnect = auth.connect({
      read: () => current,
      apply: (p) => {
        current = p;
        return storage.saveProgress(p);
      },
    });
    try {
      for (let i = 0; i < 100 && !auth.snapshot().last; i++)
        await new Promise((resolve) => setTimeout(resolve, 10));
      assert.ok(auth.snapshot().last, auth.snapshot().message);
      assert.equal(updates, 2);
      assert.ok(current.inventory.includes("device1") && current.inventory.includes("device2"));
      assert.equal(reports, 2);
      await auth.sync();
      assert.equal(reports, 2);
      assert.equal(updates, 3);
      const calls = [];
      db.rpc = async (name) => {
        calls.push(name);
        return {};
      };
      db.functions = {
        invoke: async (name) => {
          calls.push(name);
          return { error: true };
        },
      };
      auth.deleteGuestData("刪除");
      assert.equal(reloads, 1);
      assert.ok(store.has(storage.STORAGE_KEY));
      await auth.deleteAccount("取消");
      assert.deepEqual(calls, []);
      await auth.deleteAccount("刪除");
      assert.deepEqual(calls, ["delete_user_cloud_data", "delete-account"]);
      assert.match(auth.snapshot().message, /尚未刪除/);
      await auth.sync();
      assert.equal(updates, 3);
      db.functions.invoke = async () => ({});
      db.auth.signOut = async () => ({});
      globalThis.location = {
        reload() {
          calls.push("reload");
        },
      };
      await auth.deleteAccount("刪除");
      assert.equal(calls.at(-1), "reload");
      for (const key of [queueKey, storage.STORAGE_KEY, "matcha_english_sync_meta_v1"])
        assert.ok(!store.has(key));
    } finally {
      disconnect();
    }
  } finally {
    await fake.close();
  }
  console.log("V2.6 merge, guest, analytics and concurrent sync checks passed");
} finally {
  await server.close();
}
