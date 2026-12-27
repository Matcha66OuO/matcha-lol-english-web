import { ITEM_BY_ID } from "../data/wordBank";
import type { Progress, Earnings } from "../types";
import { rankTimeLimit } from "./adaptiveEngine";
import { growthOf } from "./growth";
import { predictedScore } from "./study";
import { isRankBadge, tracks, ACHIEVEMENT_GROUPS, COLLECTIBLES, ACHIEVEMENTS, unlockedCollectibles } from "./duel";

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

const tiers = ["青銅", "白銀", "黃金", "鑽石"] as const;
const trackTiers = new Map<string, typeof tiers[number]>();
for (const group of Object.values(ACHIEVEMENT_GROUPS)) {
  group.forEach(([id], index) => {
    if (Object.hasOwn(tracks, id.split("-")[0]))
      trackTiers.set(id, id === "weak-20" || id === "spell-100" ? "鑽石" : tiers[index]);
  });
}
export function rewardFor(id:string) {
  const tier = trackTiers.get(id);
  if (tier) return {青銅:25,白銀:50,黃金:75,鑽石:100}[tier];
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
  for (const [key,field] of Object.entries(tracks)) counters[key] = p[field];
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
  return {
    ...xp ? { xp } : {}, ...hit ? { hit } : {},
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
