import type { Progress } from "../types";

// The weekly bosses and the final one. Only data lives here: duel.ts reads it
// while loading, so this file must not import another engine module.
//
// Each rank from the first to the seventh opens one boss. `marks` is how many
// wins buy its seal, and changing the numbers here is all it takes; `hits` is
// how many plain right answers it takes.
export type King = {
  id: string; name: string; title: string;
  /** Index into RANKS: reaching this rank once opens the boss for good. */
  rank: number;
  hits: number; hearts: number; coins: number; marks: number;
  color: string; deep: string;
  lines: { meet: string; charge: string; hurt: string; beat: string; win: string };
};
export const KINGS: King[] = [
  { id: "slime", name: "貪睡史萊姆", title: "再睡五分鐘就好", rank: 0, hits: 8, hearts: 5, coins: 40, marks: 4, color: "#3cc9b4", deep: "#12414a",
    lines: { meet: "呼嚕…誰啊…再睡五分鐘…", charge: "吵死了，我要翻身壓扁你！", hurt: "哇！我、我醒了！", beat: "好啦…我起床就是了。", win: "呼…那我繼續睡囉。" } },
  { id: "worm", name: "拼字書蟲", title: "字母少一個都不行", rank: 1, hits: 9, hearts: 5, coins: 50, marks: 5, color: "#8ac94a", deep: "#2c4a22",
    lines: { meet: "你拼錯了，我聞得出來。", charge: "整本字典砸過去！", hurt: "我的眼鏡！我看不到字了！", beat: "一個字母都沒錯…服了你。", win: "回去把單字抄十遍。" } },
  { id: "mummy", name: "發票木乃伊", title: "還在等中獎的那一天", rank: 2, hits: 10, hearts: 5, coins: 60, marks: 6, color: "#e0b660", deep: "#4c3820",
    lines: { meet: "統編…請問需要統編嗎…", charge: "三千張發票，全部捲住你！", hurt: "別扯！那張還沒對獎！", beat: "末三碼…居然中了…", win: "謝謝光臨，歡迎再來。" } },
  { id: "yeti", name: "冷氣雪怪", title: "辦公室永遠十六度", rank: 3, hits: 10, hearts: 5, coins: 80, marks: 8, color: "#63b9f2", deep: "#1c3a64",
    lines: { meet: "會冷？那你多穿一件啊。", charge: "強風模式，十六度！", hurt: "誰把我調到二十八度！", beat: "好熱…我要融化了…", win: "外套記得帶，下次見。" } },
  { id: "gargoyle", name: "文法石像鬼", title: "蹲在句子上的守衛", rank: 4, hits: 11, hearts: 5, coins: 100, marks: 8, color: "#a88bf0", deep: "#33285e",
    lines: { meet: "站住。你的時態不對。", charge: "吃我一記，假設語氣！", hurt: "我身上…有裂縫？", beat: "句子通順。你可以過去了。", win: "主詞和動詞都不合，重寫。" } },
  { id: "vampire", name: "合約吸血鬼", title: "小字裡藏著尖牙", rank: 5, hits: 11, hearts: 5, coins: 120, marks: 10, color: "#ef5470", deep: "#541a34",
    lines: { meet: "簽這裡，這裡，還有這裡。", charge: "違約金，連本帶利！", hurt: "你…你真的看了小字？", beat: "合約作廢。算你識貨。", win: "謝謝簽約，期限是永遠。" } },
  { id: "ghost", name: "考場幽靈", title: "還剩最後五分鐘", rank: 6, hits: 12, hearts: 5, coins: 150, marks: 10, color: "#7f9bff", deep: "#232a66",
    lines: { meet: "請把手機關機，放在椅子下。", charge: "時間到，全部停筆！", hurt: "你怎麼還有時間檢查？", beat: "交卷…我終於可以離開了。", win: "答案卡，劃錯格了喔。" } },
];
// The one boss at the end. It waits for the rank where the golden certificate starts.
export const INK: King = { id: "ink", name: "墨水魔導師", title: "寫下所有考題的那隻手", rank: 7, hits: 23, hearts: 6, coins: 300, marks: 1, color: "#5b6cff", deep: "#131638",
  lines: { meet: "你讀過的每一題，都是我寫的。", charge: "讓墨水，淹沒這一頁。", hurt: "這一句…我沒有寫過。", beat: "最後一頁，留給你自己寫。", win: "這一章還沒結束。回去再讀。" } };
export const ALL_KINGS = [...KINGS, INK];
export const KING_BY_ID = new Map(ALL_KINGS.map(king => [king.id, king]));

const limited = { limited: true as const };
export const kingItems = [
  ...KINGS.map(king => ({ id: `avatar-king-${king.id}`, kind: "avatar" as const, name: king.name, rarity: king.rank < 3 ? "稀有" : "史詩",
    condition: `拿到週王「${king.name}」的王之印`, ...limited, test: (p: Progress) => !!p.kings?.seals[king.id] })),
  { id: "frame-king-ink", kind: "frame" as const, name: "墨染終章框", rarity: "傳說", condition: `打倒終極魔王「${INK.name}」`, ...limited, test: (p: Progress) => !!p.kings?.marks.ink },
  { id: "title-king-ink", kind: "title" as const, name: "最後一頁的主人", rarity: "傳說", condition: `打倒終極魔王「${INK.name}」`, ...limited, test: (p: Progress) => !!p.kings?.marks.ink },
];
