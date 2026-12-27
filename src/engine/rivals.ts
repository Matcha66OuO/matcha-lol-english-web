import type { Progress } from "../types";

// What each AI opponent says after a match: the first time and later on.
// Beaten = the player won. Nobody is ever mocked for a wrong answer.
const LINES: Record<string, { beaten: [first: string, again: string]; ahead: [first: string, again: string] }> = {
  sprout: { beaten: ["哇，你好厲害！教我教我！", "又輸給你了，我回去多曬點太陽。"], ahead: ["咦，我贏了？再一場嘛！", "我們一起長高，好不好？"] },
  "lost-minion": { beaten: ["原來出口在你那邊！", "又被你找到了…我明明換了路。"], ahead: ["我只是路過，居然贏了？", "別走，我又迷路了，陪我一場。"] },
  coffee: { beaten: ["哈欠…等我喝完這杯再說。", "今天喝了兩杯，怎麼還是輸你。"], ahead: ["咦？我是睡著贏的嗎？", "你也來一杯？我請。"] },
  commuter: { beaten: ["到站了，這場算你的。", "同一班車又遇到你，又被你贏走。"], ahead: ["我每天只練二十分鐘，你也可以。", "下一站，換你贏我。"] },
  "grammar-patrol": { beaten: ["時態、介系詞，全部合格。放行！", "又是你，紀錄保持得很乾淨。"], ahead: ["有幾個小地方，我開張溫馨提醒單。", "上次提醒的，這次有進步。"] },
  presenter: { beaten: ["Great point! 這頁我得重做了。", "你比我的簡報還有說服力。"], ahead: ["謝謝大家，提問時間留給你。", "下一頁更精彩，再來一場？"] },
  listener: { beaten: ["沒聽到你靠近…好耳力。", "我記得你的腳步聲，還是慢了一步。"], ahead: ["風聲、腳步聲、關鍵字，都要聽。", "先聽問句的第一個字，你會贏我。"] },
  gatekeeper: { beaten: ["門開了。金色證書就在裡面。", "你走這扇門，已經不用敲了。"], ahead: ["差一點就摸到門把了。", "我會一直在這裡等你。"] },
  "final-990": { beaten: ["多久了…終於有人讓我站起來。", "又是你。這張椅子該換人坐了。"], ahead: ["能走到我面前，已經很少見。", "再來。我想看你下一次的樣子。"] },
};

// Counted once per finished match, next to the lifetime record.
export function creditRival(before: Progress, after: Progress): Progress {
  const id = after.matchRun.opponentId;
  if (!id || (after.duelStats?.matches ?? 0) !== (before.duelStats?.matches ?? 0) + 1) return after;
  const old = after.rivals?.[id] ?? { met: 0, won: 0 };
  const won = Number((after.duelStats?.wins ?? 0) > (before.duelStats?.wins ?? 0));
  return { ...after, rivals: { ...after.rivals, [id]: { met: old.met + 1, won: old.won + won } } };
}

export function rivalSays(p: Progress, id: string, victory: boolean) {
  const lines = Object.hasOwn(LINES, id) ? LINES[id] : undefined;
  const { met, won } = p.rivals?.[id] ?? { met: 0, won: 0 };
  if (!lines || !met) return null;
  const seen = victory ? won > 1 : met - won > 1;
  return { line: lines[victory ? "beaten" : "ahead"][Number(seen)], met, won };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
export function cleanRivals(value: unknown): NonNullable<Progress["rivals"]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, { met?: unknown; won?: unknown } | null>).slice(0, 40)
    .flatMap(([id, entry]) => id.length <= 40 && entry && whole(entry.met) && whole(entry.won) && entry.won <= entry.met
      ? [[id, { met: entry.met, won: entry.won }]] : []));
}
export function mergeRivals(a: Progress["rivals"] = {}, b: Progress["rivals"] = {}) {
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(id =>
    [id, (b[id]?.met ?? 0) > (a[id]?.met ?? 0) ? b[id] : a[id]]));
}
