// V2.39: a backup file anyone can make and use, and a reminder that is neither
// missing nor nagging. Checks that a file brings back the whole save, that a
// wrong or cut file never replaces progress, and when the reminder shows.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const store = new Map();
globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) };
const server = await createServer({ configFile: false, logLevel: "error",
  server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
const load = name => server.ssrLoadModule(`/src/${name}`);
const failures = [];
async function check(name, run) {
  try { await run(); } catch (error) { failures.push(name); console.error(`✗ ${name}\n`, error); }
}
try {
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode, STORAGE_KEY } = await load("engine/storage.ts");
  const { scoreDrill, makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { creditGrowth } = await load("engine/growth.ts");
  const { WORDS } = await load("data/wordBank.ts");
  const b = await load("services/backup.ts");
  const { BattleLobby } = await load("views/BattleLobby.tsx");
  const { Guide } = await load("components/Journey.tsx");
  const { InAppNotice } = await load("components/BackupReminder.tsx");
  const DAY = 86400000, NOW = new Date(2027, 0, 8, 12).getTime();
  const play = (p, count, at = NOW - DAY) => {
    for (let i = 0; i < count; i++) p = creditGrowth(p, scoreDrill(p, makeQuestion(WORDS[i], "enZh"), i % 4 > 0, at + i * 1000, 0), at + i * 1000);
    return p;
  };
  const noXp = { ...initialProgress(NOW), onboarded: true };
  const played = parseProgress(JSON.stringify({ ...play(noXp, 60), playerName: "小綠 🐱", coins: 777, inventory: ["avatar-matcha"],
    customCards: [{ word: "ledger", meaning: "分類帳", example: "" }], futureField: { kept: [1, 2] } }), false);
  const matches = (p, n) => ({ ...p, duelStats: { ...p.duelStats, matches: n } });

  await check("a backup file brings back the whole save, fields from newer versions included", async () => {
    const file = b.backupFile(await encodeSaveCode(played), NOW);
    assert.equal(file.name, "喵上王者備份-20270108.txt");
    assert.equal(file.type, "text/plain");
    const text = await file.text();
    assert.match(text.split("\n")[0], /2027\/01\/08 12:00/);
    const back = await decodeSaveCode(b.codeIn(text));
    assert.deepEqual(back, played);
    assert.deepEqual(back.futureField, { kept: [1, 2] });
  });
  await check("bare codes from every earlier version still work, wrapped ones too", async () => {
    const code = await encodeSaveCode(played);
    assert.deepEqual(await decodeSaveCode(b.codeIn(code)), played);
    assert.deepEqual(await decodeSaveCode(b.codeIn(code.replace(/(.{70})/g, "$1\r\n"))), played);
    const plain = "MA1." + Buffer.from(JSON.stringify(played)).toString("base64url");
    assert.deepEqual(await decodeSaveCode(b.codeIn(plain)), played);
    assert.deepEqual(await decodeSaveCode(b.codeIn("這是我的備份：\n" + code)), played);
  });
  await check("a wrong or cut-off file is refused", async () => {
    const text = await b.backupFile(await encodeSaveCode(played), NOW).text();
    for (const bad of ["", "hello", "{\"mmr\":1}", text.slice(0, text.length / 2), text.slice(0, -200)])
      assert.equal(await decodeSaveCode(b.codeIn(bad)), null, bad.slice(0, 20));
  });

  await check("the first reminder waits for three matches or as much practice", () => {
    assert.equal(b.backupDue(noXp, {}, NOW), null);
    assert.equal(b.backupDue(matches(noXp, 2), {}, NOW), null);
    assert.equal(b.backupDue(matches(noXp, 3), {}, NOW), "first");
    assert.equal(b.backupDue(play(noXp, 100), {}, NOW), "first");
  });
  await check("after a backup it is quiet for a week, and longer when nothing was played", () => {
    const p = matches(played, 5), { xp } = p.growth;
    assert.equal(b.backupDue(p, { at: NOW - DAY, xp: xp - 60 }, NOW), null);
    assert.equal(b.backupDue(p, { at: NOW - 8 * DAY, xp: xp - 60 }, NOW), "again");
    assert.equal(b.backupDue(p, { at: NOW - 80 * DAY, xp }, NOW), null);
  });
  await check("later hides it for a few days, not forever", () => {
    const p = matches(played, 5);
    assert.equal(b.backupDue(p, { later: NOW - 2 * DAY }, NOW), null);
    assert.equal(b.backupDue(p, { later: NOW - 4 * DAY }, NOW), "first");
    assert.equal(b.backupDue(p, { later: NOW + 400 * DAY }, NOW), "first");
  });
  await check("a wrong clock, a reset save or a damaged note never claims a backup exists", () => {
    const p = matches(played, 5), { xp } = p.growth;
    assert.equal(b.backupDue(p, { at: NOW + 90 * DAY, xp }, NOW), "first");
    assert.equal(b.lastBackup(matches(noXp, 3), { at: NOW - DAY, xp: 5000 }, NOW), 0);
    for (const raw of [null, "", "null", "[]", "{", "{\"at\":\"x\",\"xp\":-1}"]) assert.deepEqual(b.parseNote(raw), {});
  });
  await check("the backup date stays on the device and out of the save", async () => {
    store.set(STORAGE_KEY, "untouched");
    b.markBackup(played, NOW);
    assert.equal(b.lastBackup(played, b.parseNote(b.readNote()), NOW), NOW);
    b.remindLater(NOW + 5);
    assert.equal(b.parseNote(b.readNote()).at, NOW);
    assert.equal(store.get(STORAGE_KEY), "untouched");
    assert.ok(!JSON.stringify(played).includes(b.BACKUP_KEY));
    store.clear();
  });
  await check("delete all my data also clears the note", () => {
    const source = readFileSync(new URL("../src/services/authSyncService.ts", import.meta.url), "utf8");
    assert.match(source.slice(source.indexOf("function wipeLocalData")), /removeItem\(BACKUP_KEY\)/);
  });

  const lobby = (p, note) => {
    store.clear();
    if (note) store.set(b.BACKUP_KEY, JSON.stringify(note));
    return renderToStaticMarkup(createElement(BattleLobby, { progress: p, at: NOW, onBackup() {} }));
  };
  await check("the lobby shows the reminder only when due and always keeps a way in", () => {
    const p = matches(played, 5);
    assert.match(lobby(p), /backup-reminder/);
    const quiet = lobby(p, { at: NOW - DAY, xp: p.growth.xp });
    assert.doesNotMatch(quiet, /backup-reminder/);
    assert.match(quiet, /備份進度（上次 1\/7）/);
    // A tap made after the last clock tick counts right away.
    assert.doesNotMatch(lobby(p, { at: NOW + 20_000, xp: p.growth.xp }), /backup-reminder/);
    assert.match(lobby(noXp), /還原進度/);
  });
  await check("a new phone is offered the backup on the first screen", () => {
    assert.match(renderToStaticMarkup(createElement(Guide, { p: initialProgress(NOW), finish() {}, onRestore() {} })), /還原進度/);
  });
  await check("chat-app browsers are recognised and real ones are left alone", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
    assert.equal(b.inAppBrowser(`${iphone} Mobile/15E148 Safari Line/15.7.0`), "line");
    assert.equal(b.inAppBrowser(`${iphone} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`), "other");
    assert.equal(b.inAppBrowser(`${iphone} Version/18.5 Mobile/15E148 Safari/604.1`), null);
    assert.equal(b.inAppBrowser("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36"), null);
    assert.equal(renderToStaticMarkup(createElement(InAppNotice)), "");
  });
} finally { await server.close(); }
if (failures.length) { console.error(`\n${failures.length} 項沒過`); process.exit(1); }
console.log("V2.39 備份與還原測試通過");
