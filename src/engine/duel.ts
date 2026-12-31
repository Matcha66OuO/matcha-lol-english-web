import { rankItems } from "./rankRewards";
import { beaten, bossItems } from "./bosses";
import { kingItems } from "./kingList";
import { catItems } from "./cat";
import { setDone } from "./sets";
import type { Equipped, MatchAnswer, Progress, Tier } from "../types";
import { ITEM_BY_ID } from "../data/wordBank";
import { routeFinished } from "./route";
import { GOLD_SCORE, scorable } from "./examForms";

export type Opponent = { id: string; name: string; title: string; minMs: number; maxMs: number; accuracy: number; tier: Tier; boss?: boolean };
export const OPPONENTS: Opponent[] = [
  { id: "lost-minion", name: "迷路小兵", title: "奶貓／街貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.54, tier: 1 },
  { id: "coffee", name: "咖啡還沒醒", title: "獵貓／劍貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.56, tier: 1 },
  { id: "commuter", name: "多益通勤客", title: "騎士貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.57, tier: 2 },
  { id: "grammar-patrol", name: "文法糾察隊", title: "將軍貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.58, tier: 3 },
  { id: "presenter", name: "外商簡報王", title: "傳奇貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.55, tier: 4 },
  { id: "listener", name: "聽力狙擊手", title: "傳奇貓級 AI", minMs: 13000, maxMs: 20000, accuracy: 0.56, tier: 4 },
  { id: "gatekeeper", name: "金色證書守門員", title: "大師貓 Boss", minMs: 13000, maxMs: 20000, accuracy: 0.58, tier: 5, boss: true },
  { id: "final-990", name: "990 滿分王", title: "喵上王者 Boss", minMs: 13000, maxMs: 20000, accuracy: 0.65, tier: 6, boss: true },
  // The village sparring partner. Kept last: opponentFor picks by position.
  { id: "sprout", name: "茶園小芽", title: "新手村陪練 AI", minMs: 15000, maxMs: 20000, accuracy: 0.42, tier: 1 },
];
export function opponentFor(progress: Progress): Opponent {
  // Live preferences and MMR may change during a duel. The saved
  // opponent always takes precedence when replaying its answers.
  const locked = OPPONENTS.find((opponent) => opponent.id === progress.matchRun.opponentId);
  if (locked) return locked;
  const selected = OPPONENTS.find(o => o.id === progress.preferredOpponent);
  if (selected) return selected;
  if (progress.matchRun.village) return OPPONENTS.find(o => o.id === "sprout")!;
  // The opponent comes from the rank on screen, like the questions (V2.31).
  const rankIndex = progress.rank.step < 28
    ? Math.floor(progress.rank.step / 4)
    : progress.rank.step - 21;
  // Each rank meets an opponent of the tier its questions come from; two take
  // turns at the seventh.
  const opponentIndex = [0, 0, 1, 1, 2, 3, 4 + progress.rank.step % 2, 6, 6, 7][rankIndex] ?? 0;
  return OPPONENTS[opponentIndex];
}
function hash(text: string) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return (h >>> 0) / 4294967295; }
// Duel speed scoring and the AI thinking clock use the same per-question
// limit the player actually sees (rankTimeLimit in adaptiveEngine, kept
// in sync here to avoid an import cycle). The old fixed 15s pace scored
// a correct 18s grammar answer as zero speed and let the AI reveal on
// Part 6 sentence insertion before a human could read four sentences.
function duelTimeMs(mode: MatchAnswer["mode"], id?: string, mockMode = false) {
  const item = id ? ITEM_BY_ID.get(id) : undefined;
  // Listening limits scale with the spoken word count so the longest
  // items still fit the advertised two TTS plays plus answering time;
  // mirror of listeningLimit in adaptiveEngine -- keep the two in sync.
  const listening = (floor: number) => {
    const spoken = mode === "part34"
      ? `${item?.passage?.passage ?? ""} ${item?.passage?.question ?? ""}`
      : `${item?.part2?.question ?? ""} ${item?.part2?.answer ?? ""} ${item?.part2?.distractors.join(" ") ?? ""} Option A Option B Option C`;
    const words = spoken.split(/\s+/).filter(Boolean).length;
    const allowance = mode === "part34" ? 8000 : 6000;
    return Math.max(floor, Math.ceil((words * 2 / 2.5 * 1000 + allowance) / 1000) * 1000);
  };
  if (mockMode) {
    if (mode === "part34") return listening(60000);
    if (mode === "reading7") return 40000;
    if (mode === "part2") return listening(35000);
    if (item?.zh === "Part 6 句子插入") return 35000;
    return item?.part === 6 ? 25000 : 15000;
  }
  if (mode === "part34") return listening(65000);
  if (mode === "reading7") {
    // Mirror of longReadingMs in adaptiveEngine.
    const passage = item?.passage;
    const extra = !(passage?.long || passage?.medium) ? 0 : (passage.questionIndex ?? 1) > 1 ? 15
      : Math.ceil((passage.passage ?? "").split(/\s+/).length * .36);
    return 45000 + extra * 1000;
  }
  if (item?.zh === "Part 6 句子插入") return 45000;
  return mode === "part2" ? listening(35000) : item?.part === 6 ? 25000 : 20000;
}
export function aiTurn(opponent: Opponent, answer: Pick<MatchAnswer, "id" | "mode">, index: number, streak = 0, nonce = "", mockMode = false, length = 7) {
  // The per-match nonce (optional in old saves) keeps the AI's rolls from
  // repeating verbatim whenever the same question lands at the same index
  // against the same opponent in a later match, while staying reproducible
  // from the saved match. Absent nonce keeps the legacy seed exactly.
  const seed = `${nonce ? `${nonce}:` : ""}${opponent.id}:${answer.id}:${answer.mode}:${index}`;
  const modeScale = duelTimeMs(answer.mode, answer.id, mockMode) / 20000;
  const responseMs = Math.round((opponent.minMs + hash(seed) * (opponent.maxMs - opponent.minMs)) * modeScale);
  // Accuracy is calibrated at the opponent's own tier. A manually locked
  // tier-6 drill should challenge a low-rank AI, and tier-1 questions should
  // not make a 990 boss miss at its headline rate.
  const tier: Tier = ITEM_BY_ID.get(answer.id)?.tier ?? 3;
  // opponent.tier is the question tier the headline accuracy is calibrated
  // at, so a matched-tier question uses the headline rate as-is. (Deriving
  // the tier from accuracy put the iron AI at tier 3.6, silently boosting
  // it to ~64% on the tier-1 questions beginners actually face.)
  const accuracy = Math.min(0.97, Math.max(0.32, opponent.accuracy + (opponent.tier - tier) * 0.034));
  const correct = hash(`${seed}:correct`) < accuracy;
  return { responseMs, correct, points: duelPoints(correct, responseMs, index, streak, answer.mode, answer.id, mockMode, length) };
}
export function duelPoints(correct: boolean, responseMs: number, index: number, streak = 0, mode: MatchAnswer["mode"] = "grammar", id?: string, mockMode = false, length = 7) {
  if (!correct) return 0;
  const speed = Math.max(0, Math.min(8, Math.round(8 * (1 - responseMs / duelTimeMs(mode, id, mockMode)))));
  const base = 100 + speed + Math.min(40, Math.max(0, streak - 1) * 10);
  return index === length - 1 ? base * 2 : base;
}
// The mock timing a match was actually played under, snapshotted in the
// match run. Reading the live toggle rescored finished matches whenever
// the player flipped 990 mode afterwards (or a save was imported with the
// toggle off), changing AI response times and speed points retroactively.
export function duelMockMode(progress: Progress) {
  return progress.matchRun.mock ?? progress.matchRun.mockValid ??
    (progress.matchRun.answers.length ? false : !!progress.mockMode);
}
export function duelScores(progress: Progress) {
  const opponent = opponentFor(progress);
  let player = 0, ai = 0, streak = 0, aiStreak = 0;
  progress.matchRun.answers.forEach((answer, index) => {
    streak = answer.correct ? streak + 1 : 0;
    player += duelPoints(answer.correct, answer.responseMs, index, streak, answer.mode, answer.id, duelMockMode(progress), progress.matchRun.length);
    const turn = aiTurn(opponent, answer, index, aiStreak + 1, progress.matchRun.nonce ?? "", duelMockMode(progress), progress.matchRun.length);
    aiStreak = turn.correct ? aiStreak + 1 : 0;
    ai += turn.points;
  });
  return { opponent, player, ai };
}

// limited items are rank, achievement or Boss rewards (SPEC V2 §2): the coin
// chest must never hand them out, or beating the 990 boss becomes optional.
export type Collectible = { id: string; kind: "title" | "badge" | "frame" | "avatar" | "cardSkin" | "theme" | "victory" | "soundPack"; name: string; rarity: string; condition: string; limited?: boolean; sale?: boolean; special?: boolean; achievement?: string; test: (p: Progress) => boolean };
const achievementItem = (achievement: string) => ({
  achievement, test: (p: Progress) => Object.hasOwn(p.achievements ?? {}, achievement),
});
// Made for the daily shop (V2.43): bought with coins, never in a chest.
const shopItem = (id: string, kind: "avatar" | "frame", name: string, rarity: string): Collectible =>
  ({ id, kind, name, rarity, limited: true, sale: true, condition: "每日商城購買", test: () => false });
// The special edition of an avatar (V2.52): the same character in another pose and
// style, collected apart from the original. An id in the inventory is all that makes
// it owned, so moving one from the shop to a goal only changes its line below.
const specialItem = (id: string, name: string, rarity: string): Collectible => ({ ...shopItem(`${id}-sp`, "avatar", name, rarity), special: true });
const wins = (p: Progress) => p.duelStats?.wins ?? 0;
export const COLLECTIBLES: Collectible[] = [
  ...rankItems,
  ...catItems,
  ...bossItems,
  ...kingItems,
  { id:"frame-mastery",limited:true,kind:"frame",name:"破曉之冠",rarity:"傳說",condition:"攻克 20 個弱點",...achievementItem("weak-20") },
  { id:"badge-reader",limited:true,kind:"badge",name:"雙卷秘印",rarity:"史詩",condition:"完成 5 組雙篇閱讀",...achievementItem("double-5") },
  { id:"title-reader",limited:true,kind:"title",name:"晨讀新芽",rarity:"稀有",condition:"閱讀模式讀懂 5 篇",...achievementItem("read-5") },
  { id:"frame-reader",limited:true,kind:"frame",name:"書頁翻飛框",rarity:"史詩",condition:"閱讀模式讀懂 20 篇",...achievementItem("read-20") },
  { id:"title-librarian",limited:true,kind:"title",name:"閱覽室長",rarity:"傳說",condition:"閱讀模式讀懂 50 篇",...achievementItem("read-50") },
  { id:"title-scribe",limited:true,kind:"title",name:"符文書寫者",rarity:"史詩",condition:"語境拼字答對 25 次",...achievementItem("spell-25") },
  { id:"title-route",limited:true,kind:"title",name:"生活英文通",rarity:"稀有",condition:"12 個生活主題都拿到星星",test:routeFinished },
  { id:"title-rookie",kind:"title",name:"初出茅廬",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"title-fast",limited:true,kind:"title",name:"秒答快槍手",rarity:"稀有",condition:"單場平均 12 秒內且最多錯 1 題",...achievementItem("fast-answer") },
  { id:"title-comeback",limited:true,kind:"title",name:"決勝翻盤王",rarity:"史詩",condition:"決勝加倍題逆轉勝",...achievementItem("final-comeback") },
  { id:"title-990",limited:true,kind:"title",name:"990 挑戰者",rarity:"傳說",condition:"擊敗 990 滿分王",achievement:"final-990",test:p=>!!p.duelStats?.bossWins.includes("final-990") },
  { id:"title-night",limited:true,kind:"title",name:"深夜刷題鬼",rarity:"稀有",condition:"午夜完成一場對戰",...achievementItem("night-duel") },
  { id:"badge-first",limited:true,kind:"badge",name:"首勝徽章",rarity:"普通",condition:"首次 1v1 獲勝",achievement:"first-duel-win",test:p=>wins(p)>=1 },
  { id:"badge-streak",limited:true,kind:"badge",name:"五連對徽章",rarity:"稀有",condition:"單場 5 連對",...achievementItem("five-streak") },
  { id:"badge-gold",limited:true,kind:"badge",name:"金色守門徽章",rarity:"史詩",condition:"擊敗金色證書守門員",achievement:"gatekeeper",test:p=>!!p.duelStats?.bossWins.includes("gatekeeper") },
  { id:"badge-perfect",limited:true,kind:"badge",name:"完美零封徽章",rarity:"傳說",condition:"全場答對並獲勝",...achievementItem("perfect-duel") },
  { id:"frame-blackgold",kind:"frame",name:"黑金框",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"frame-cyan",limited:true,kind:"frame",name:"青能框",rarity:"稀有",condition:"累計 3 勝",test:p=>wins(p)>=3 },
  { id:"frame-emerald",limited:true,kind:"frame",name:"翡翠框",rarity:"史詩",condition:"累計 10 勝",achievement:"wins-10",test:p=>wins(p)>=10 },
  { id:"frame-crimson",limited:true,kind:"frame",name:"緋紅框",rarity:"史詩",condition:"決勝逆轉勝",...achievementItem("final-comeback") },
  { id:"frame-star",limited:true,kind:"frame",name:"星穹框",rarity:"傳說",condition:"擊敗 990 滿分王",achievement:"final-990",test:p=>!!p.duelStats?.bossWins.includes("final-990") },
  { id:"title-commuter",limited:true,kind:"title",name:"通勤刷題客",rarity:"普通",condition:"累計答對 100 題",...achievementItem("correct-100") },
  { id:"title-deadline",limited:true,kind:"title",name:"期限守護者",rarity:"稀有",condition:"完成今日戰役 10 次",test:p=>(p.campaigns ?? 0)>=10 },
  { id:"title-inbox",limited:true,kind:"title",name:"收件匣清道夫",rarity:"稀有",condition:"清空錯題本",...achievementItem("clear-book") },
  { id:"title-meeting",limited:true,kind:"title",name:"會議紀錄王",rarity:"史詩",condition:"獨白聽力答對 30 題",...achievementItem("talk-30") },
  { id:"badge-listening",limited:true,kind:"badge",name:"聽力雷達徽章",rarity:"普通",condition:"模擬考考完 1 回",...achievementItem("exam-1") },
  { id:"badge-reading",limited:true,kind:"badge",name:"閱讀掃描徽章",rarity:"稀有",condition:"閱讀模式讀懂 1 篇",...achievementItem("read-1") },
  { id:"badge-grammar",limited:true,kind:"badge",name:"文法拆彈徽章",rarity:"稀有",condition:"自由練習答對 30 題",...achievementItem("drill-30") },
  { id:"badge-vocab",limited:true,kind:"badge",name:"字彙倉庫徽章",rarity:"史詩",condition:"單字亂鬥玩 3 場",...achievementItem("brawl-3") },
  { id:"frame-silver",kind:"frame",name:"銀翼框",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-violet",kind:"frame",name:"紫晶框",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-amber",kind:"frame",name:"琥珀框",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-pearl",kind:"frame",name:"珍珠框",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"title-streak7",limited:true,kind:"title",name:"七日不缺席",rarity:"稀有",condition:"連續練習 7 天",...achievementItem("daily-7") },
  { id:"badge-1000",limited:true,kind:"badge",name:"千題斬徽章",rarity:"傳說",condition:"累計答對 1000 題",...achievementItem("correct-1000") },
  // --- Original skins (avatar first): chest drops unless limited ---
  { id:"avatar-matcha",kind:"avatar",name:"抹茶咖啡師貓",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"avatar-fox",kind:"avatar",name:"霓虹小狐",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-owl",kind:"avatar",name:"符文貓頭鷹",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-robot",kind:"avatar",name:"收件匣機器人",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-panda",kind:"avatar",name:"會議熊貓",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-bat",kind:"avatar",name:"聽力夜蝠",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-knight",kind:"avatar",name:"文法騎士",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-wizard",kind:"avatar",name:"字彙法師",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-mooncat",limited:true,kind:"avatar",name:"深夜月貓",rarity:"稀有",condition:"午夜完成一場對戰",...achievementItem("night-duel") },
  { id:"avatar-phoenix",limited:true,kind:"avatar",name:"連勝鳳凰",rarity:"史詩",condition:"連續答對 10 題",...achievementItem("streak-10") },
  { id:"avatar-lion",limited:true,kind:"avatar",name:"金色守門獅",rarity:"史詩",condition:"擊敗金色證書守門員",achievement:"gatekeeper",test:p=>!!p.duelStats?.bossWins.includes("gatekeeper") },
  { id:"avatar-dragon",limited:true,kind:"avatar",name:"990 緋龍",rarity:"傳說",condition:"擊敗 990 滿分王",achievement:"final-990",test:p=>!!p.duelStats?.bossWins.includes("final-990") },
  { id:"avatar-frog",kind:"avatar",name:"期限青蛙",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-penguin",kind:"avatar",name:"出差企鵝",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-tiger",kind:"avatar",name:"簡報老虎",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-whale",kind:"avatar",name:"港灣鯨魚",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"card-classic",kind:"cardSkin",name:"黑金題卡",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"card-neon",kind:"cardSkin",name:"霓虹題卡",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"card-parchment",kind:"cardSkin",name:"羊皮紙題卡",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"card-sakura",kind:"cardSkin",name:"櫻花題卡",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"card-galaxy",limited:true,kind:"cardSkin",name:"星穹題卡",rarity:"傳說",condition:"累計答對 1000 題",...achievementItem("correct-1000") },
  { id:"theme-obsidian",kind:"theme",name:"黑曜競技場",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"theme-matcha",kind:"theme",name:"抹茶咖啡館",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"theme-library",kind:"theme",name:"午夜圖書館",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"theme-harbor",kind:"theme",name:"夕陽港灣",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"victory-confetti",kind:"victory",name:"金箔彩帶",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"victory-fireworks",kind:"victory",name:"港灣煙火",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"victory-petals",kind:"victory",name:"櫻花雨",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"victory-lightning",limited:true,kind:"victory",name:"決勝雷光",rarity:"史詩",condition:"決勝加倍題逆轉勝",...achievementItem("final-comeback") },
  { id:"sound-classic",kind:"soundPack",name:"經典合成音",rarity:"普通",condition:"初始擁有",test:()=>true },
  { id:"sound-arcade",kind:"soundPack",name:"街機音效包",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"sound-piano",kind:"soundPack",name:"鋼琴音效包",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"sound-rain",kind:"soundPack",name:"雨聲音效包",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  // Non-limited legendaries: without these the advertised 3% 傳說 rate was
  // impossible, because every legendary was achievement/Boss-limited.
  { id:"avatar-aurora",kind:"avatar",name:"極光獨角獸",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-deer",kind:"avatar",name:"鈴鐺小鹿",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-bee",kind:"avatar",name:"期限蜜蜂",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-koala",kind:"avatar",name:"會議無尾熊",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-raccoon",kind:"avatar",name:"檔案浣熊",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-octopus",kind:"avatar",name:"多工章魚",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-shark",kind:"avatar",name:"談判鯊魚",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-butterfly",kind:"avatar",name:"櫻花蝴蝶",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-astronaut",kind:"avatar",name:"990 太空人",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-duck",kind:"avatar",name:"報表小鴨",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-sheep",kind:"avatar",name:"排班綿羊",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-mouse",kind:"avatar",name:"快捷小鼠",rarity:"普通",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-seal",kind:"avatar",name:"合約海豹",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-hedgehog",kind:"avatar",name:"備忘刺蝟",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-squirrel",kind:"avatar",name:"庫存松鼠",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-eagle",kind:"avatar",name:"市場雄鷹",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"avatar-comet",kind:"avatar",name:"990 彗星貓",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  { id:"theme-aurora",kind:"theme",name:"極光天幕",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  { id:"victory-aurora",kind:"victory",name:"極光瀑布",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  // --- Animated frames (V2.15) ---
  { id:"frame-sakura",kind:"frame",name:"櫻吹雪框",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-neon",kind:"frame",name:"霓虹脈衝框",rarity:"稀有",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-thunder",kind:"frame",name:"雷鳴框",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-ghost",kind:"frame",name:"幽藍鬼火框",rarity:"史詩",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-halo",kind:"frame",name:"極光之環框",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  { id:"frame-comet",kind:"frame",name:"彗星軌道框",rarity:"傳說",condition:"寶箱隨機取得",test:()=>false },
  // --- One set per mode (V2.33): title, avatar and frame, the badges are above ---
  { id:"title-drill",limited:true,kind:"title",name:"練功狂",rarity:"稀有",condition:"自由練習答對 150 題",...achievementItem("drill-150") },
  { id:"avatar-beaver",limited:true,kind:"avatar",name:"練功河狸",rarity:"史詩",condition:"自由練習答對 400 題",...achievementItem("drill-400") },
  { id:"frame-dummy",limited:true,kind:"frame",name:"木人樁框",rarity:"傳說",condition:"自由練習答對 1,000 題",...achievementItem("drill-1000") },
  { id:"title-quick",limited:true,kind:"title",name:"單字快手",rarity:"稀有",condition:"單字亂鬥 30 連擊",...achievementItem("chain-30") },
  { id:"avatar-cheetah",limited:true,kind:"avatar",name:"閃電獵豹",rarity:"史詩",condition:"單字亂鬥 50 連擊",...achievementItem("chain-50") },
  { id:"frame-spark",limited:true,kind:"frame",name:"連擊火花框",rarity:"史詩",condition:"單字亂鬥玩 50 場",...achievementItem("brawl-50") },
  { id:"avatar-otter",limited:true,kind:"avatar",name:"讀書水獺",rarity:"稀有",condition:"閱讀模式讀懂 10 篇",...achievementItem("read-10") },
  { id:"title-examiner",limited:true,kind:"title",name:"考場老手",rarity:"稀有",condition:"模擬考考完 3 回",...achievementItem("exam-3") },
  { id:"avatar-giraffe",limited:true,kind:"avatar",name:"戴錶長頸鹿",rarity:"史詩",condition:"5 回模擬考全部考過",...achievementItem("papers-5") },
  { id:"frame-countdown",limited:true,kind:"frame",name:"倒數計時框",rarity:"史詩",condition:"模擬考估分比第一次高 100 分，或達到 860",...achievementItem("rise-100") },
  { id:"avatar-hound",limited:true,kind:"avatar",name:"魔王獵犬",rarity:"史詩",condition:"打倒魔王 8 次",...achievementItem("king-8") },
  { id:"title-allround",limited:true,kind:"title",name:"全能貓",rarity:"史詩",condition:"六個模式的第一個獎勵都拿到",test:p=>modesTried(p).length===6 },
  { id:"frame-hex",limited:true,kind:"frame",name:"六芒全能框",rarity:"傳說",condition:"六個模式的第一個獎勵都拿到",test:p=>modesTried(p).length===6 },
  // --- The hardest goal of each mode (V2.35) ---
  { id:"title-unbeaten",limited:true,kind:"title",name:"不敗神話",rarity:"傳說",condition:"對戰 12 連勝",...achievementItem("duels-12") },
  { id:"title-flow",limited:true,kind:"title",name:"心流大師",rarity:"傳說",condition:"自由練習連對 18 題",...achievementItem("flow-18") },
  { id:"title-thousand",limited:true,kind:"title",name:"千分傳說",rarity:"傳說",condition:"單字亂鬥一局 1,500 分",...achievementItem("points-1500") },
  { id:"title-insight",limited:true,kind:"title",name:"過目不忘",rarity:"傳說",condition:"閱讀新文章連對 20 題",...achievementItem("insight-20") },
  { id:"title-honours",limited:true,kind:"title",name:"金榜題名",rarity:"傳說",condition:"模擬考估分 860",...achievementItem("cert-860") },
  { id:"title-swift",limited:true,kind:"title",name:"兩日屠魔",rarity:"史詩",condition:"兩天內集滿每週寶箱進度",...achievementItem("swift-1") },
  { id:"title-siege",limited:true,kind:"title",name:"鎮魔大將",rarity:"傳說",condition:"連續 8 週集滿每週寶箱進度",...achievementItem("siege-8") },
  { id:"frame-summit",limited:true,kind:"frame",name:"登峰寶石框",rarity:"傳說",condition:"完成任何一個模式的最高挑戰",test:hasPeak },
  { id:"frame-set-office",limited:true,kind:"frame",name:"準時下班框",rarity:"史詩",condition:"集滿「辦公室小隊」",test:p=>setDone(p,"frame-set-office") },
  { id:"frame-set-forest",limited:true,kind:"frame",name:"螢火森林框",rarity:"史詩",condition:"集滿「森林夥伴」",test:p=>setDone(p,"frame-set-forest") },
  { id:"frame-set-ocean",limited:true,kind:"frame",name:"深海氣泡框",rarity:"史詩",condition:"集滿「深海會議」",test:p=>setDone(p,"frame-set-ocean") },
  { id:"frame-set-night",limited:true,kind:"frame",name:"月下星屑框",rarity:"史詩",condition:"集滿「深夜自習室」",test:p=>setDone(p,"frame-set-night") },
  { id:"frame-set-aurora",limited:true,kind:"frame",name:"極光羽翼框",rarity:"傳說",condition:"集滿「極光傳說」",test:p=>setDone(p,"frame-set-aurora") },
  // --- Daily shop, first season (V2.43) ---
  shopItem("avatar-shiba", "avatar", "珍奶柴犬", "普通"),
  shopItem("avatar-chick", "avatar", "早餐店小雞", "普通"),
  shopItem("avatar-sloth", "avatar", "加班樹懶", "普通"),
  shopItem("avatar-capybara", "avatar", "泡湯水豚", "稀有"),
  shopItem("avatar-dino", "avatar", "雞排小恐龍", "稀有"),
  shopItem("avatar-flamingo", "avatar", "拍照紅鶴", "稀有"),
  shopItem("avatar-wolf", "avatar", "霜原白狼", "史詩"),
  shopItem("avatar-ninetails", "avatar", "九尾靈狐", "傳說"),
  shopItem("frame-boba", "frame", "珍珠奶茶框", "稀有"),
  shopItem("frame-pixel", "frame", "像素愛心框", "史詩"),
  shopItem("frame-firework", "frame", "夜空煙火框", "史詩"),
  shopItem("frame-dragon", "frame", "金龍盤繞框", "傳說"),
  // --- Special editions (V2.52) ---
  specialItem("avatar-dragon", "990 緋龍・水墨", "傳說"),
  specialItem("avatar-aurora", "極光獨角獸・彩窗", "傳說"),
  specialItem("avatar-astronaut", "990 太空人・老海報", "傳說"),
  specialItem("avatar-comet", "990 彗星貓・漫畫", "傳說"),
  specialItem("avatar-phoenix", "連勝鳳凰・紙雕", "史詩"),
  specialItem("avatar-shark", "談判鯊魚・黑白", "史詩"),
  specialItem("avatar-bat", "聽力夜蝠・剪影", "史詩"),
  specialItem("avatar-knight", "文法騎士・手抄本", "史詩"),
  specialItem("avatar-whale", "港灣鯨魚・浮世繪", "史詩"),
  specialItem("avatar-wizard", "字彙法師・水彩", "史詩"),
];
// The rank crest already stands next to the name, so rank badges stay on the
// reward road as milestones: they are not listed, counted or worn as badges.
export const isRankBadge = (id: string) => id.startsWith("badge-rank-");
export const COLLECTION = COLLECTIBLES.filter(item => !isRankBadge(item.id));
// One badge is worn. Saves from before V2.21 may hold three: the latest counts.
export const wornBadge = (equipped?: Pick<Equipped, "badges">) => equipped?.badges?.findLast(id => !isRankBadge(id));
// The hardest goal of each mode (V2.35): one outstanding try, never a total.
// About half of the simulated keen players reach each one within half a year.
// The first goals (V2.35) were too easy and are ordinary steps now; what they
// gave stays with whoever got it, see hasPeak.
export const SUMMITS = {
  ranked: { id: "duels-12", name: "對戰 12 連勝", short: "12 連勝" },
  drill: { id: "flow-18", name: "自由練習連對 18 題", short: "連對 18 題" },
  brawl: { id: "points-1500", name: "單字亂鬥一局 1,500 分", short: "一局 1,500 分" },
  read: { id: "insight-20", name: "閱讀新文章連對 20 題", short: "新文章連對 20 題" },
  exam: { id: "cert-860", name: "模擬考估分 860", short: "估分 860" },
  king: { id: "siege-8", name: "連續 8 週集滿每週寶箱進度", short: "連續 8 週集滿" },
} as const;
export const summitsReached = (p: Pick<Progress, "achievements">) =>
  Object.values(SUMMITS).map(({ id }) => Object.hasOwn(p.achievements ?? {}, id));
// The frame comes with the first of them. Whoever earned a title for one of the
// easier goals of V2.35 keeps the frame too, with its gems dark again.
const PEAK_TITLES = ["title-unbeaten", "title-flow", "title-thousand", "title-insight", "title-honours"];
function hasPeak(p: Progress) {
  return summitsReached(p).some(Boolean) || PEAK_TITLES.some(id => p.inventory?.includes(id));
}
// The gems lit on 登峰寶石框, one per mode, as "101000".
export const summitGems = (p: Pick<Progress, "achievements">) => summitsReached(p).map(Number).join("");
export const SWIFT_DAYS = 2;
// One page per mode, then one for habits that cut across them. Steps of a
// series share a card: the card shows the next one to reach.
type Step = readonly [id: string, name: string];
type Series = { name: string; steps: readonly Step[] };
const one = (id: string, name: string): Series => ({ name, steps: [[id, name]] });
const summit = (mode: keyof typeof SUMMITS) => one(SUMMITS[mode].id, SUMMITS[mode].name);
export const ACHIEVEMENT_PAGES: { id: string; name: string; series: Series[] }[] = [
  { id: "ranked", name: "積分對戰", series: [
    { name: "牌位晉級", steps: [["gold","晉級劍貓"],["platinum","晉級騎士貓"],["diamond","晉級傳奇貓"]] },
    { name: "排位攀升", steps: [["climb-1","累計晉升 1 小階"],["climb-5","累計晉升 5 小階"],["climb-10","累計晉升 10 小階"]] },
    { name: "對戰連勝", steps: [["duels-2","對戰 2 連勝"],["duels-3","對戰 3 連勝"],["duels-5","對戰 5 連勝"],["duels-10","對戰 10 連勝"]] },
    { name: "累計勝場", steps: [["wins-10","累計 10 勝"],["wins-25","累計 25 勝"]] },
    { name: "對戰場數", steps: [["matches-10","完成 10 場 1v1"],["matches-50","完成 50 場 1v1"]] },
    one("first-duel-win","首次 1v1 獲勝"), one("fast-answer","單場又快又準"), one("five-streak","單場 5 連對"),
    one("streak-10","連續答對 10 題"), one("final-comeback","最後一題加倍逆轉勝"),
    one("promo-comeback","晉級賽先敗再連勝兩場"), one("close-win","極限壓線王"), one("perfect-duel","完美零封"),
    one("night-duel","深夜刷題黨"), one("boss-win","擊敗 AI Boss"), one("gatekeeper","擊敗金色證書守門員"),
    one("final-990","擊敗 990 滿分王"),
    summit("ranked"),
  ] },
  { id: "drill", name: "自由練習", series: [
    { name: "練習答對", steps: [["drill-30","自由練習答對 30 題"],["drill-150","自由練習答對 150 題"],["drill-400","自由練習答對 400 題"],["drill-1000","自由練習答對 1,000 題"]] },
    { name: "獨白聽力", steps: [["talk-1","答對 1 題獨白聽力"],["talk-10","答對 10 題獨白聽力"],["talk-30","答對 30 題獨白聽力"]] },
    { name: "語境拼字", steps: [["spell-5","語境拼字答對 5 次"],["spell-25","語境拼字答對 25 次"],["spell-100","語境拼字答對 100 次"]] },
    one("flow-15","自由練習連對 15 題"),
    summit("drill"),
  ] },
  { id: "brawl", name: "單字亂鬥", series: [
    { name: "亂鬥場數", steps: [["brawl-3","單字亂鬥玩 3 場"],["brawl-50","單字亂鬥玩 50 場"]] },
    { name: "亂鬥連擊", steps: [["chain-30","單字亂鬥 30 連擊"],["chain-50","單字亂鬥 50 連擊"]] },
    one("points-1000","單字亂鬥一局 1,000 分"),
    summit("brawl"),
  ] },
  { id: "read", name: "閱讀", series: [
    { name: "讀懂文章", steps: [["read-1","讀懂 1 篇文章"],["read-5","讀懂 5 篇文章"],["read-10","讀懂 10 篇文章"],["read-20","讀懂 20 篇文章"],["read-50","讀懂 50 篇文章"]] },
    { name: "雙篇閱讀", steps: [["double-1","完成 1 組雙篇閱讀"],["double-5","完成 5 組雙篇閱讀"],["double-10","完成 10 組雙篇閱讀"]] },
    one("insight-12","閱讀新文章連對 12 題"),
    summit("read"),
  ] },
  { id: "exam", name: "模擬考", series: [
    { name: "考完模擬考", steps: [["exam-1","考完 1 回模擬考"],["exam-3","考完 3 回模擬考"]] },
    one("papers-5","5 回模擬考全部考過"), one("rise-100","估分進步 100 分，或達到 860"),
    summit("exam"),
  ] },
  { id: "king", name: "魔王和每週寶箱", series: [
    { name: "打倒魔王", steps: [["king-1","打倒魔王 1 次"],["king-8","打倒魔王 8 次"]] },
    one("hunt-6","打倒 6 隻不同的魔王"),
    one("swift-1","兩天內集滿每週寶箱進度"),
    summit("king"),
  ] },
  { id: "habit", name: "學習習慣", series: [
    { name: "弱點攻克", steps: [["weak-1","攻克 1 個弱點"],["weak-5","攻克 5 個弱點"],["weak-20","攻克 20 個弱點"]] },
    { name: "累計答對", steps: [["correct-100","累計答對 100 題"],["correct-500","累計答對 500 題"],["correct-1000","累計答對 1000 題"]] },
    one("daily-7","連續練習 7 天"), one("clear-book","清空錯題本"), one("grammar-80","文法考點全數達標 80%"),
    one("owl","夜貓子 · 凌晨 0 至 4 點練習"), one("deck-10","自訂牌組達人 · 建立 10 張卡"), one("stars-20","摘星手 · 收藏 20 題"),
  ] },
];
export const ACHIEVEMENTS: Step[] = ACHIEVEMENT_PAGES.flatMap(page => page.series.flatMap(series => series.steps));

// Achievements that only need a number read off the save: `weak-5` is reached
// when `weak` reads 5. Saves from before a goal existed get it the same way.
const sat = (p: Progress) => (p.exams ?? []).filter(record => scorable(record.form, record.answered));
const middle = (record: { total: [number, number] }) => (record.total[0] + record.total[1]) / 2;
// A paper taken again soon is remembered, so it only counts after a month.
const AGAIN_AFTER = 30 * 86400000;
export const bestScore = (p: Progress) => Math.floor(Math.max(0, ...sat(p)
  .filter(record => !(p.exams ?? []).some(other => other.form === record.form && other.at < record.at && record.at - other.at < AGAIN_AFTER))
  .map(middle)));
export const tracks: Record<string, (p: Progress) => number> = {
  weak: p => p.masteredWeakPoints,
  double: p => p.doubleSets,
  read: p => p.articlesRead,
  talk: p => p.talkCorrect,
  spell: p => p.recallCorrect,
  duels: p => p.bestDuelStreak,
  flow: p => p.records?.drill ?? 0,
  points: p => p.brawl?.best ?? 0,
  insight: p => p.records?.read ?? 0,
  cert: p => bestScore(p),
  swift: p => Number((p.records?.hunt ?? Infinity) <= SWIFT_DAYS),
  siege: p => p.records?.siege ?? 0,
  climb: p => p.rankClimbs,
  drill: p => p.drillCorrect ?? 0,
  brawl: p => p.brawl?.rounds ?? 0,
  chain: p => p.brawl?.combo ?? 0,
  exam: p => sat(p).length,
  papers: p => new Set(sat(p).map(record => record.form)).size,
  // Points gained since the first exam. Reaching the gold certificate is enough.
  rise: p => {
    const scores = sat(p).sort((a, b) => a.at - b.at).map(middle);
    return scores.some(score => score >= GOLD_SCORE) ? 100 : Math.max(0, Math.floor(Math.max(0, ...scores) - (scores[0] ?? 0)));
  },
  king: p => Object.values(p.trophies ?? {}).reduce((sum, entry) => sum + entry.kills, 0) + Object.values(p.kings?.wins ?? {}).reduce((sum, wins) => sum + wins, 0),
  hunt: p => beaten(p),
};
export function learningRewards(p: Progress, at: number): Progress {
  let next = p;
  for (const [id] of ACHIEVEMENTS) {
    const [track, goal] = id.split("-");
    if (!Object.hasOwn(tracks, track) || Object.hasOwn(next.achievements ?? {}, id)) continue;
    if (tracks[track](p) >= Number(goal))
      next = { ...next, achievements: { ...next.achievements, [id]: at } };
  }
  if (next === p) return p;
  const prizes = COLLECTIBLES.filter(item => item.achievement && !p.achievements?.[item.achievement]
    && next.achievements?.[item.achievement] && item.test(next));
  return prizes.length ? { ...next, inventory: [...new Set([...(p.inventory ?? []), ...prizes.map(item => item.id)])] } : next;
}

// What each mode gives, in the order it is reached. The first one is the badge
// of the mode; all six badges together unlock 全能貓 and its frame.
export const MODE_REWARDS = {
  ranked: ["first-duel-win"],
  drill: ["drill-30", "drill-150", "drill-400", "drill-1000", "flow-18"],
  brawl: ["brawl-3", "chain-30", "chain-50", "brawl-50", "points-1500"],
  read: ["read-1", "read-5", "read-10", "read-20", "read-50", "insight-20"],
  exam: ["exam-1", "exam-3", "papers-5", "rise-100", "cert-860"],
  king: ["king-1", "king-8", "swift-1", "siege-8"],
} as const;
export type GameMode = keyof typeof MODE_REWARDS;
export const modesTried = (p: Progress) =>
  (Object.keys(MODE_REWARDS) as GameMode[]).filter(mode => p.achievements?.[MODE_REWARDS[mode][0]]);
export function unlockedCollectibles(progress: Progress) {
  const owned = new Set(progress.inventory ?? []);
  return COLLECTIBLES.filter((item) => owned.has(item.id) || item.test(progress));
}

export function chestPool(progress: Progress) {
  const unlocked = new Set(unlockedCollectibles(progress).map((item) => item.id));
  return COLLECTIBLES.filter((item) => !item.limited && !unlocked.has(item.id));
}
export const CHEST_COST = 200;
export const CHEST_PITY_LIMIT = 9;
export const CHEST_RARITIES = ["普通", "稀有", "史詩", "傳說"] as const;
const RARITY_WEIGHT: Record<string, number> = { "普通": 55, "稀有": 30, "史詩": 12, "傳說": 3 };
const isEpic = (item: Collectible) => item.rarity === "史詩" || item.rarity === "傳說";

// The chest never repeats an owned collectible, so the honest odds for the
// *next* chest change as rarities are exhausted. Expose the exact same
// renormalised weights used by the roll instead of letting the UI keep
// advertising 55/30/12/3 after, say, every 普通 item has been collected.
// Pity is likewise only "guaranteed" while an epic-or-better item remains.
export function chestOdds(progress: Progress) {
  const pool = chestPool(progress);
  const epicRemaining = pool.filter(isEpic).length;
  const pityReady = (progress.chestPity ?? 0) >= CHEST_PITY_LIMIT && epicRemaining > 0;
  const usable = pityReady ? pool.filter(isEpic) : pool;
  const remaining = new Map<string, number>();
  const usableRarities = new Set<string>();
  for (const item of pool) remaining.set(item.rarity, (remaining.get(item.rarity) ?? 0) + 1);
  for (const item of usable) usableRarities.add(item.rarity);
  const total = CHEST_RARITIES.reduce((sum, rarity) =>
    sum + (usableRarities.has(rarity) ? RARITY_WEIGHT[rarity] : 0), 0);
  return {
    pool,
    pityReady,
    epicRemaining,
    rows: CHEST_RARITIES.map((rarity) => ({
      rarity,
      remaining: remaining.get(rarity) ?? 0,
      percent: total && usableRarities.has(rarity)
        ? RARITY_WEIGHT[rarity] / total * 100 : 0,
    })),
  };
}

// Rarity-first chest roll: pick the rarity at the advertised rate
// (55/30/12/3, renormalised over rarities still in the pool), then a
// uniform item of that rarity. Weighting per item instead made the real
// rates depend on how many items of each rarity existed (普通 was ~15%,
// not 55%). Pity: after 9 chests without 史詩/傳說, the 10th is
// guaranteed 史詩 or better (12:3) when such an item remains.
export function chooseChestPrize(progress: Progress, random = Math.random) {
  const { pool, pityReady } = chestOdds(progress);
  if (!pool.length) return null;
  const usable = pityReady ? pool.filter(isEpic) : pool;
  const rarities = CHEST_RARITIES.filter((rarity) => usable.some((item) => item.rarity === rarity));
  const total = rarities.reduce((sum, rarity) => sum + RARITY_WEIGHT[rarity], 0);
  let roll = Math.min(0.999999999, Math.max(0, random())) * total;
  let rarity: string = rarities[rarities.length - 1];
  for (const candidate of rarities) { roll -= RARITY_WEIGHT[candidate]; if (roll < 0) { rarity = candidate; break; } }
  const items = usable.filter((item) => item.rarity === rarity);
  const index = Math.min(items.length - 1, Math.floor(Math.max(0, random()) * items.length));
  return items[index];
}
export function duelReward(player: number, ai: number) {
  return player > ai ? 60 : player === ai ? 40 : 25;
}
