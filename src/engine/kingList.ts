import type { Progress } from "../types";

// The twelve weekly bosses and the monthly one. Only data lives here: duel.ts
// reads it while loading, so this file must not import another engine module.
//
// A boss is equally hard for everyone: `band` is the difficulty of its questions
// (the same scale as ranks), `hits` how many right answers it takes before the
// seal bonus, and `hearts` how many misses end it. scripts/sim-v248.mjs prints what
// each rank wins with these numbers; run it after changing any of them.
//
// `ready` opens a boss, and is set once its pictures are in src/assets/kings.
export type King = {
  id: string; name: string; title: string; ready?: true;
  band: [low: number, high: number];
  /** The same band in TOEIC points, as shown to the player. */
  toeic: string;
  hits: number; hearts: number; coins: number;
  /** Wins that buy its seal when the lucky one never comes. */
  marks: number;
  color: string; deep: string;
  lines: { meet: string; charge: string; hurt: string; beat: string; win: string };
};
export const KINGS: King[] = [
  { id: "slime", name: "貪睡史萊姆", title: "再睡五分鐘就好", ready: true, band: [0, 235], toeic: "100–220", hits: 20, hearts: 7, coins: 30, marks: 4, color: "#22b8f0", deep: "#0d2f5e",
    lines: { meet: "呼嚕…誰啊…再睡五分鐘…", charge: "吵死了，我要翻身壓扁你！", hurt: "哇！我、我醒了！", beat: "好啦…我起床就是了。", win: "呼…那我繼續睡囉。" } },
  { id: "worm", name: "拼字書蟲", title: "字母少一個都不行", ready: true, band: [235, 400], toeic: "220–355", hits: 24, hearts: 7, coins: 30, marks: 5, color: "#e06a5a", deep: "#1c3442",
    lines: { meet: "你拼錯了，我聞得出來。", charge: "整本字典砸過去！", hurt: "我的眼鏡！我看不到字了！", beat: "一個字母都沒錯…服了你。", win: "回去把單字抄十遍。" } },
  { id: "mummy", name: "發票木乃伊", title: "還在等中獎的那一天", ready: true, band: [400, 600], toeic: "355–480", hits: 26, hearts: 7, coins: 35, marks: 6, color: "#8a6bc4", deep: "#3b2145",
    lines: { meet: "統編…請問需要統編嗎…", charge: "三千張發票，全部捲住你！", hurt: "別扯！那張還沒對獎！", beat: "末三碼…居然中了…", win: "謝謝光臨，歡迎再來。" } },
  { id: "fox", name: "九尾妖狐", title: "她說的答案，都別急著信", ready: true, band: [600, 800], toeic: "480–560", hits: 28, hearts: 7, coins: 35, marks: 8, color: "#d45ad0", deep: "#32123f",
    lines: { meet: "又來一個以為自己會的？坐吧。", charge: "看著我，選你覺得錯的那個。", hurt: "哎呀…你沒上當？", beat: "被你看穿了。這次算你贏。", win: "真乖。下禮拜再來被我騙。" } },
  { id: "hydra", name: "報表九頭蛇", title: "改完一張，長出兩張", ready: true, band: [800, 1000], toeic: "560–650", hits: 30, hearts: 8, coins: 40, marks: 8, color: "#4cc65f", deep: "#0d2a18",
    lines: { meet: "嘶…這份報表，九個人要九種版本。", charge: "嘶！九張嘴，一起催你！", hurt: "嘶！數字居然對起來了？", beat: "嘶…存檔。真的是最終版了。", win: "嘶…明天早上，再改一版。" } },
  { id: "gargoyle", name: "文法石像鬼", title: "蹲在句子上的守衛", ready: true, band: [1000, 1150], toeic: "650–710", hits: 32, hearts: 8, coins: 40, marks: 8, color: "#a88bf0", deep: "#33285e",
    lines: { meet: "站住。你的時態不對。", charge: "吃我一記，假設語氣！", hurt: "我身上…有裂縫？", beat: "句子通順。你可以過去了。", win: "主詞和動詞都不合，重寫。" } },
  { id: "shade", name: "月影刺客", title: "月光照不到的那一位", ready: true, band: [1150, 1310], toeic: "710–740", hits: 34, hearts: 8, coins: 45, marks: 8, color: "#c5432f", deep: "#2a2322",
    lines: { meet: "你看見我了？那就留不得你了。", charge: "影子，交叉。", hurt: "…被你碰到衣角了。", beat: "這把刀送你。別再找我。", win: "你連我的影子都沒追上。" } },
  { id: "vampire", name: "合約吸血鬼", title: "小字裡藏著尖牙", ready: true, band: [1310, 1525], toeic: "740–785", hits: 36, hearts: 8, coins: 45, marks: 10, color: "#ef5470", deep: "#541a34",
    lines: { meet: "簽這裡，這裡，還有這裡。", charge: "違約金，連本帶利！", hurt: "你…你真的看了小字？", beat: "合約作廢。算你識貨。", win: "謝謝簽約，期限是永遠。" } },
  { id: "ghost", name: "考場幽靈", title: "還剩最後五分鐘", ready: true, band: [1525, 1685], toeic: "785–825", hits: 38, hearts: 9, coins: 50, marks: 10, color: "#7fbfa6", deep: "#1c2f27",
    lines: { meet: "請把手機關機，放在椅子下。", charge: "時間到，全部停筆！", hurt: "你怎麼還有時間檢查？", beat: "交卷…我終於可以離開了。", win: "答案卡，劃錯格了喔。" } },
  { id: "kraken", name: "深淵海妖", title: "沉船都認得牠的影子", ready: true, band: [1685, 1840], toeic: "825–860", hits: 40, hearts: 9, coins: 50, marks: 10, color: "#ff6f58", deep: "#0e2f56",
    lines: { meet: "聽見海底的歌了嗎？那是在叫你。", charge: "八隻觸手，一起收緊。", hurt: "你切斷了我的觸手…還有七隻。", beat: "海面平靜了。去吧，小水手。", win: "沉下去吧，這裡很安靜。" } },
  { id: "lava", name: "熔岩巨像", title: "火山深處的守門者", ready: true, band: [1840, 2085], toeic: "860–915", hits: 42, hearts: 10, coins: 55, marks: 10, color: "#ff7a2b", deep: "#4a1a10",
    lines: { meet: "吾沉睡千年。是你吵醒的？", charge: "大地，裂開。", hurt: "核心…在燒…", beat: "碎成石頭，也不丟臉。", win: "化成灰，也是一種休息。" } },
  { id: "storm", name: "雷霆龍王", title: "盤踞雲端的古龍", ready: true, band: [1985, 2315], toeic: "895–955", hits: 44, hearts: 10, coins: 60, marks: 10, color: "#b45cff", deep: "#2e1052",
    lines: { meet: "渺小的挑戰者，報上名來。", charge: "萬雷，聽我號令。", hurt: "鱗片…裂了？有意思。", beat: "雲散了。這片天空歸你。", win: "雷聲還沒停，你就倒下了。" } },
];
// The one monthly boss. It waits for the rank where the golden certificate starts.
export const INK: King = { id: "ink", name: "墨水魔導師", title: "寫下所有考題的那隻手", ready: true, band: [2000, 2500], toeic: "895–970", hits: 75, hearts: 16, coins: 300, marks: 1, color: "#5b6cff", deep: "#131638",
  lines: { meet: "你讀過的每一題，都是我寫的。", charge: "讓墨水，淹沒這一頁。", hurt: "這一句…我沒有寫過。", beat: "最後一頁，留給你自己寫。", win: "這一章還沒結束。回去再讀。" } };
/** Index into RANKS: reaching this rank once opens the monthly boss for good. The weekly ones are open to all. */
export const INK_RANK = 7;
export const ALL_KINGS = [...KINGS, INK];
export const KING_BY_ID = new Map(ALL_KINGS.map(king => [king.id, king]));

const limited = { limited: true as const };
// A boss without pictures cannot be beaten yet, so its avatar is not listed either.
export const kingItems = [
  ...KINGS.filter(king => king.ready).map(king => ({ id: `avatar-king-${king.id}`, kind: "avatar" as const, name: king.name, rarity: king.band[0] < 600 ? "稀有" : "史詩",
    condition: `拿到週王「${king.name}」的王之印`, ...limited, test: (p: Progress) => !!p.kings?.seals[king.id] })),
  { id: "frame-king-ink", kind: "frame" as const, name: "墨染終章框", rarity: "傳說", condition: `打倒月王「${INK.name}」`, ...limited, test: (p: Progress) => !!p.kings?.wins.ink },
  { id: "title-king-ink", kind: "title" as const, name: "最後一頁的主人", rarity: "傳說", condition: `打倒月王「${INK.name}」`, ...limited, test: (p: Progress) => !!p.kings?.wins.ink },
];
