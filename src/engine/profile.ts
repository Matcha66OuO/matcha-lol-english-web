import { ITEM_BY_ID } from "../data/wordBank";
import type { Progress, Earnings } from "../types";
import { rankTimeLimit } from "./adaptiveEngine";
import { growthOf } from "./growth";
import { raised } from "./skillView";
import { GOLD_SCORE } from "./examForms";
import { predictedScore } from "./study";
import { isRankBadge, tracks, bestScore, ACHIEVEMENT_PAGES, COLLECTIBLES, ACHIEVEMENTS, MODE_REWARDS, SUMMITS, unlockedCollectibles, type Collectible, type GameMode } from "./duel";

export type Drill = { source:number; weaknessLabel?:string; ids?:string[]; campaign?:boolean; label?:string };
export function radarStats(p:Progress) {
  const axes = ["字彙","文法","聽力","閱讀","同義替換","答題速度"].map((label,i) =>
    ({ label, source:[1,2,4,3,6,0][i], total:0, wins:0, score:0 }));
  // Some imported profiles retain the recent log without per-item totals.
  // Only reconstruct missing IDs so the same answer never counts twice.
  const missing:Record<string,{total:number;wins:number}> = {};
  for (const h of p.history) {
    if (p.items[h.id]?.total) continue;
    const counts = missing[h.id] ??= {total:0,wins:0};
    counts.total++;
    counts.wins += Number(h.correct);
  }
  for (const [id, counts] of [...Object.entries(p.items), ...Object.entries(missing)]) {
    const item = ITEM_BY_ID.get(id);
    if (!item || !counts.total) continue;
    const axis = axes[item.part2 || item.passage?.kind === "listening" ? 2 : item.passage ? 3 :
      item.paraphrase ? 4 : item.part || item.wordSkill ? 1 : 0];
    axis.total += counts.total;
    axis.wins += counts.wins;
  }
  const recent = p.history.filter(h => typeof h.responseMs === "number" && h.responseMs >= 0 && Number.isFinite(h.responseMs));
  for (const h of recent.length ? recent : p.matchRun.answers) {
    const limit = rankTimeLimit({...h, options:[], answer:""},true);
    axes[5].wins += Math.max(0,1 - h.responseMs! / limit);
    axes[5].total++;
  }
  for (const a of axes) a.score = Math.round(100*a.wins/(a.total || 1));
  return axes;
}

export function weakDrills(p:Progress, axes:ReturnType<typeof radarStats>) {
  const grammar = Object.entries(p.grammarCats).filter(([,c]) => c.total > c.wins)
    .sort(([,a],[,b]) => a.wins/a.total-b.wins/b.total || b.total-a.total)[0];
  return axes.filter(a => a.source && a.total > a.wins).map(a =>
    a.source === 2 && grammar ? {...a, ...grammar[1], cat:grammar[0], label:"文法 · "+grammar[0]} : {...a, cat:undefined})
    .sort((a,b) => a.wins/a.total-b.wins/b.total || b.total-a.total).slice(0,2);
}

const tiers = {
  青銅: ["weak-1", "double-1", "talk-1", "spell-5", "duels-2", "climb-1", "read-1", "read-5", "drill-30", "brawl-3", "exam-1", "king-1"],
  白銀: ["weak-5", "double-5", "talk-10", "spell-25", "duels-3", "climb-5", "read-10", "read-20", "drill-150", "chain-30", "exam-3"],
  黃金: ["double-10", "talk-30", "duels-5", "climb-10", "read-50", "drill-400", "brawl-50", "chain-50", "papers-5", "king-8", "hunt-6"],
  鑽石: ["weak-20", "spell-100", "drill-1000", "rise-100", "duels-10", "flow-15", "points-1000", "insight-12", "swift-1"],
  傳說: Object.values(SUMMITS).map(({ id }) => id as string),
};
const trackTiers = new Map(Object.entries(tiers).flatMap(([tier, ids]) => ids.map(id => [id, tier as keyof typeof tiers] as const)));
export function rewardFor(id:string) {
  const tier = trackTiers.get(id);
  if (tier) return {青銅:25,白銀:50,黃金:75,鑽石:100,傳說:200}[tier];
  return ["diamond","final-990","correct-1000","grammar-80"].includes(id) ? 100 :
    /^(matches|wins|correct|streak|daily)-/.test(id) ? 50 : 25;
}
export function tierFor(id: string) {
  return trackTiers.get(id) ?? (rewardFor(id) === 100 ? "鑽石" : rewardFor(id) === 50 ? "黃金" : "青銅");
}
const labels = {frame:"頭像框", title:"稱號", badge:"徽章", avatar:"頭像", cardSkin:"題卡", victory:"特效", theme:"主題", soundPack:"音效"};
export function exclusiveFor(id: string) {
  return COLLECTIBLES.filter(item => item.achievement === id || (item.id.endsWith("-rank-"+id) && !isRankBadge(item.id)))
    .map(item => "專屬"+labels[item.kind]+"「"+item.name+"」");
}
export function claimReward(p:Progress,id:string):Progress {
  if (!ACHIEVEMENTS.some(([key]) => key===id) || !Object.hasOwn(p.achievements ?? {},id) ||
      p.claimed?.includes(id)) return p;
  return {...p, claimed:[...p.claimed ?? [],id], coins:(p.coins ?? 0)+rewardFor(id)};
}
export function achievementProgress(p:Progress,id:string) {
  const [kind,n] = id.split("-");
  const counters:Record<string,number> = {correct:p.wins, matches:p.duelStats?.matches ?? 0,
    wins:p.duelStats?.wins ?? 0, streak:p.best, daily:p.dailyStreak, deck:p.customCards.length, stars:p.bookmarks.length};
  if (Object.hasOwn(tracks, kind)) counters[kind] = tracks[kind](p);
  const ranks:Record<string,number> = {gold:12, platinum:16, diamond:24};
  let value=0, goal=1;
  if (kind in counters && Number(n)) { value=counters[kind]; goal=Number(n); }
  if (id in ranks) { value=p.rank.step; goal=ranks[id]; }
  if (id==="grammar-80") {
    const cats=Object.values(p.grammarCats);
    goal=cats.length;
    value=cats.filter(c => c.total>=5 && c.wins*5>=c.total*4).length;
  }
  if (id==="five-streak") {
    goal=5;
    for (const a of [...p.matchRun.answers].reverse()) {
      if (!a.correct) break;
      value++;
    }
  }
  const done=Object.hasOwn(p.achievements ?? {},id);
  value=done ? goal : Math.min(goal,value);
  return {value,goal,done,ratio:value/goal};
}

export function earningsBetween(before: Progress, after: Progress, prior?: Earnings): Earnings {
  const owned = new Set(unlockedCollectibles(before).map(item => item.id));
  const xp = (prior?.xp ?? 0) + Math.max(0, growthOf(after).xp - growthOf(before).xp);
  // A new week brings a fresh boss, so compare within one week only.
  const hit = (prior?.hit ?? 0) + Math.max(0, (after.boss?.hurt ?? 0) - (before.boss?.key === after.boss?.key ? before.boss?.hurt ?? 0 : 0));
  const levels = [...new Set([...(prior?.levels ?? []), ...raised(before, after)])];
  return {
    ...levels.length ? { levels } : {}, ...xp ? { xp } : {}, ...hit ? { hit } : {},
    coins: (prior?.coins ?? 0) + (after.coins ?? 0) - (before.coins ?? 0),
    score: (prior?.score ?? 0) + predictedScore(after.abilities).total - predictedScore(before.abilities).total,
    unlocks: [...new Set([...(prior?.unlocks ?? []),
      ...ACHIEVEMENTS.filter(([id]) => after.achievements?.[id] && !before.achievements?.[id]).map(([id]) => id),
      ...unlockedCollectibles(after).filter(item => !owned.has(item.id)).map(item => item.id)])],
  };
}

export function closestAchievement(p: Progress) {
  return ACHIEVEMENTS.map(([id,name]) => ({id,name,...achievementProgress(p,id)}))
    .filter(a => !a.done && a.goal > 1 && a.value < a.goal)
    .sort((a,b) => b.ratio-a.ratio || (a.goal-a.value)-(b.goal-b.value))[0];
}

// Achievement pages --------------------------------------------------------------
export type Award = ReturnType<typeof awardOf>;
const awardOf = (p: Progress, id: string, name: string) => {
  const state = achievementProgress(p, id);
  return { id, name, ...state, ready: state.done && !p.claimed?.includes(id) };
};
/** Every page with its cards. A card shows the step being worked on, or the last one. */
export function achievementPages(p: Progress) {
  return ACHIEVEMENT_PAGES.map(page => {
    const cards = page.series.map(({ name, steps }) => {
      const awards = steps.map(([id, title]) => awardOf(p, id, title));
      const ready = awards.filter(award => award.ready);
      return { name, awards, ready, done: awards.filter(award => award.done).length,
        now: awards.find(award => !award.done) ?? awards.at(-1)!, finished: !ready.length && awards.every(award => award.done) };
    });
    const awards = cards.flatMap(card => card.awards);
    return { id: page.id, name: page.name, cards, total: awards.length,
      done: awards.filter(award => award.done).length, ready: awards.filter(award => award.ready).length };
  });
}
export type AchievementCard = ReturnType<typeof achievementPages>[number]["cards"][number];

// The next reward of a mode, for the button that opens it.
const units: Record<string, string> = { drill: "題", brawl: "場", chain: "連擊", read: "篇", exam: "回", papers: "回", rise: "分", king: "次", flow: "題", points: "分", insight: "題", cert: "分", swift: "次", siege: "週", duels: "連勝" };
export function nextModeReward(p: Progress, mode: GameMode) {
  for (const id of MODE_REWARDS[mode]) {
    const { done, value, goal } = achievementProgress(p, id);
    if (done) continue;
    const prize = COLLECTIBLES.find(item => item.achievement === id);
    return { id, value, goal, unit: units[id.split("-")[0]] ?? "", kind: prize ? labels[prize.kind] : "金幣", name: prize?.name ?? "" };
  }
  return null;
}

// Where a collectible comes from: the collection groups what is still missing by this.
export const SOURCES = ["寶箱", "商城", "模式獎勵", "魔王", "週王", "牌位", "養貓", "套組"] as const;
export function sourceOf(item: Collectible): typeof SOURCES[number] {
  return !item.limited ? "寶箱" : item.sale ? "商城" : /-rank-/.test(item.id) ? "牌位" : /-king-/.test(item.id) ? "週王"
    : /-boss-/.test(item.id) || item.id === "avatar-hound" ? "魔王"
    : /-cat-/.test(item.id) ? "養貓" : /-set-/.test(item.id) ? "套組" : "模式獎勵";
}

// The hardest goal of a mode and the player's best try so far, which keeps
// counting after the goal is reached.
const bests: Record<GameMode, { rule: string; goal: number; best: (p: Progress) => number; say: (n: number) => string }> = {
  ranked: { goal: 12, rule: "中間輸一場就重新算。", best: p => p.bestDuelStreak, say: n => `${n} 連勝` },
  drill: { goal: 18, rule: "要在同一次練習裡完成。錯題特訓、自訂單字卡和 10 分鐘內做過的題目不算。", best: p => p.records?.drill ?? 0, say: n => `連對 ${n} 題` },
  brawl: { goal: 1500, rule: "60 秒內拿到 1,500 分，連擊越高分數越多。", best: p => p.brawl?.best ?? 0, say: n => `${n.toLocaleString("en-US")} 分` },
  read: { goal: 20, rule: "只算第一次讀的文章，可以分好幾天累積，答錯就重新算。", best: p => p.records?.read ?? 0, say: n => `連對 ${n} 題` },
  exam: { goal: GOLD_SCORE, rule: "金色證書的門檻。同一份考卷隔 30 天再考才算。", best: bestScore, say: n => `${n} 分` },
  king: { goal: 8, rule: "每週都集滿一次，漏掉一週就重新算。", best: p => p.records?.siege ?? 0, say: n => `連續 ${n} 週` },
};
export function summitOf(p: Progress, mode: GameMode) {
  const { id, name } = SUMMITS[mode], { goal, rule, best, say } = bests[mode];
  const value = best(p), done = Object.hasOwn(p.achievements ?? {}, id);
  const ratio = done ? 1 : Math.min(1, value / goal);
  return { id, name, rule, done, ratio, ready: done && !p.claimed?.includes(id), best: value ? say(value) : "還沒有紀錄",
    prize: COLLECTIBLES.find(item => item.achievement === id)! };
}
