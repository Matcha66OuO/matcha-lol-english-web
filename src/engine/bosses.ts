import type { Progress, Topic } from "../types";
import { KING_BY_ID } from "./kingList";

// The twelve bosses that took turns by the month until V2.48. Five of them are
// weekly bosses now (kingList.ts has them too) and the other seven wait for
// events. Their frames, badges and titles stay, and so does every one already won.
// Only data lives here: duel.ts reads it while loading, so this file must not
// import an engine module other than the other list.
//
// The order is still the calendar of practice themes: the first is January's.
export type Boss = {
  id: string; name: string; side: "office" | "arena"; topic: Topic; title: string;
  // What the player may call themselves after beating it.
  honor: string; frame: string; look: string; color: string;
  lines: { meet: string; again: string; taunt: string; hurt: string; beat: string; fled: string };
};
export const BOSSES: Boss[] = [
  { id: "overtime", name: "加班魔王", side: "office", topic: "職場辦公", title: "下班時間的天敵", honor: "準時下班王", frame: "加班地獄框", look: "文件越堆越高，咖啡永遠冒著煙", color: "#ff9a4d",
    lines: { meet: "新人？剛好，這疊今天要交。", again: "又見面了。我幫你留了更多文件。", taunt: "才幾點，你該不會想下班吧？", hurt: "等等，誰准你把工作做完的？", beat: "好啦好啦…今天準時下班。", fled: "我先去開會，剩的你處理。" } },
  { id: "storm", name: "雷霆龍王", side: "arena", topic: "財務金融", title: "盤踞雲端的古龍", honor: "馭雷者", frame: "雷霆龍王框", look: "一條龍纏住整個頭像，背後打雷", color: "#8b7bff",
    lines: { meet: "渺小的挑戰者，報上名來。", again: "你還敢來？雷聲都記得你。", taunt: "這點雷，連我的鬍鬚都沒焦。", hurt: "鱗片…裂了？有意思。", beat: "雲散了。這片天空歸你。", fled: "風向變了，下次再分高下。" } },
  { id: "delay", name: "誤點機長", side: "office", topic: "旅遊交通", title: "永遠還要三十分鐘", honor: "準點起飛", frame: "航班延誤框", look: "看板跑著「誤點」，小飛機降不下來", color: "#5ec8ff",
    lines: { meet: "各位旅客，本班機預計…再三十分鐘。", again: "您又搭到我的班機，真是有緣。", taunt: "請繫好安全帶，我們還沒要飛。", hurt: "塔台，我們好像真的要起飛了？", beat: "準時抵達？這是我飛行生涯頭一次。", fled: "登機門更改，請改至下一季。" } },
  { id: "lava", name: "熔岩巨像", side: "arena", topic: "商務合約", title: "火山深處的守門者", honor: "熔岩行者", frame: "熔岩裂隙框", look: "碎石拼成的框，裂縫發光，岩漿往下滴", color: "#ff6a2b",
    lines: { meet: "吾沉睡千年。是你吵醒的？", again: "腳步聲很熟。又是你。", taunt: "搔癢。再用力一點。", hurt: "核心…在燒…", beat: "碎成石頭，也不丟臉。", fled: "岩漿退潮。吾先回去睡。" } },
  { id: "meeting", name: "會議黑洞", side: "office", topic: "行銷營運", title: "把整個下午吸進去", honor: "散會英雄", frame: "會議黑洞框", look: "便利貼一張張被轉進黑洞裡", color: "#c77dff",
    lines: { meet: "佔用大家五分鐘就好。（並沒有）", again: "上次還沒討論完，我們再對齊一下。", taunt: "這題我們先放著，下週再開一場。", hurt: "等等，怎麼有人講到重點了？", beat: "散會！…原來真的可以散會。", fled: "時間到了，剩下的寄信討論。" } },
  { id: "kraken", name: "深淵海妖", side: "arena", topic: "旅遊交通", title: "沉船都認得牠的影子", honor: "深海征服者", frame: "深淵觸手框", look: "觸手從下面捲上來，抓住頭像", color: "#1fd6c4",
    lines: { meet: "聽見海底的歌了嗎？那是在叫你。", again: "又一艘熟悉的小船。", taunt: "潮水才淹到你的腳踝呢。", hurt: "你切斷了我的觸手…還有七隻。", beat: "海面平靜了。去吧，小水手。", fled: "退潮了。下次漲潮再見。" } },
  { id: "seen", name: "已讀不回怪", side: "office", topic: "日常溝通", title: "看到了，但不想理你", honor: "秒回達人", frame: "已讀不回框", look: "聊天泡泡一直冒，永遠停在「…」", color: "#7be07a",
    lines: { meet: "（已讀）", again: "喔是你。剛剛在忙。（其實沒有）", taunt: "哈哈（沒有在笑）", hurt: "等等，你怎麼一直傳？", beat: "好！我回！我現在就回！", fled: "對方目前忙線中。" } },
  { id: "mecha", name: "霓虹機甲", side: "arena", topic: "行銷營運", title: "零號戰鬥單位", honor: "拆機專家", frame: "霓虹機甲框", look: "裝甲開開合合，準星來回掃描", color: "#ff3fd0",
    lines: { meet: "偵測到對手。威脅等級：低。", again: "比對成功。上次的資料已更新。", taunt: "護盾剩餘 98%。建議放棄。", hurt: "警告。預測模型失準。", beat: "系統關閉中。威脅等級改為：高。", fled: "電量不足。返回充電座。" } },
  { id: "alarm", name: "死線鬧鐘", side: "office", topic: "人資管理", title: "你一閉眼就響", honor: "死線剋星", frame: "死線鬧鐘框", look: "整個框變成鬧鐘，兩顆鈴鐺狂敲", color: "#ff5a4f",
    lines: { meet: "鈴鈴鈴！截止時間是昨天！", again: "鈴鈴鈴！又是你！又遲了！", taunt: "再睡五分鐘？我多響五十分鐘！", hurt: "怎、怎麼提早交了？那我要響什麼？", beat: "鈴…鈴…（終於安靜了）", fled: "貪睡模式啟動。下次再響！" } },
  { id: "shade", name: "月影刺客", side: "arena", topic: "日常溝通", title: "月光照不到的那一位", honor: "月下無影", frame: "月影雙刃框", look: "雙刀交叉在背後，手裡劍不停旋轉", color: "#ff4d6d",
    lines: { meet: "你看見我了？那就留不得你了。", again: "同一個月亮，同一個你。", taunt: "慢。你的影子都比你快。", hurt: "…被你碰到衣角了。", beat: "這把刀送你。別再找我。", fled: "天亮了。" } },
  { id: "hydra", name: "報表九頭蛇", side: "office", topic: "財務金融", title: "改完一張，長出兩張", honor: "真・最終版", frame: "報表九頭蛇框", look: "綠色蛇頭從長條圖裡鑽出來", color: "#4ccf6a",
    lines: { meet: "嘶…這份報表，九個人要九種版本。", again: "嘶…最終版＿最終＿真的最終＿3。", taunt: "砍掉一個頭，老闆又要兩張圖。", hurt: "嘶！數字居然對起來了？", beat: "嘶…存檔。真的是最終版了。", fled: "嘶…季底再來找你對帳。" } },
  { id: "chrono", name: "時空領主", side: "arena", topic: "人資管理", title: "撥動所有時鐘的手", honor: "時空旅人", frame: "時空齒輪框", look: "大小齒輪互相帶動，鐘擺左右搖", color: "#ffc83d",
    lines: { meet: "這一戰，我已經看過結局。", again: "這條時間線上，你又回來了。", taunt: "你的每一秒，都在我手裡。", hurt: "這…不在我看過的未來裡。", beat: "時間，從現在起歸你安排。", fled: "倒轉。我們下一輪再見。" } },
];
export const BOSS_BY_ID = new Map(BOSSES.map(boss => [boss.id, boss]));

// The Monday the calendar started, and the year whose January is its first month.
// Never move either: it would shuffle the themes players already see.
export const SEASON_START = "2026-12-28";
export const SEASON_YEAR = 2027;

export const TIERS = ["", "銅", "銀", "金"] as const;
export type Trophies = NonNullable<Progress["trophies"]>;
type Wins = Pick<Progress, "trophies" | "kings">;
/** Wins against one boss: under the old monthly calendar and in the duels since. */
const killsOf = (p: Wins, id: string) => (p.trophies?.[id]?.kills ?? 0) + (p.kings?.wins[id] ?? 0);
/** The wins that grade the frames of these twelve, wherever they were earned. */
export const trophiesOf = (p: Wins): Trophies =>
  Object.fromEntries(BOSSES.filter(({ id }) => killsOf(p, id)).map(({ id }) => [id, { kills: killsOf(p, id), last: p.trophies?.[id]?.last ?? "" }]));
/** How many different bosses were beaten: any at all, or of one side of these twelve. */
export const beaten = (p: Wins, side?: Boss["side"]) => side ? BOSSES.filter(boss => boss.side === side && killsOf(p, boss.id)).length
  : new Set([...Object.keys(p.trophies ?? {}), ...Object.keys(p.kings?.wins ?? {})]).size;
export const tierOf = (trophies: Progress["trophies"], id: string) =>
  Math.min(3, trophies?.[id]?.kills ?? 0) as 0 | 1 | 2 | 3;

const limited = { limited: true as const };
const sideTitle = (id: string, side: Boss["side"], name: string, label: string) => ({
  id, kind: "title" as const, name, rarity: "傳說", condition: `打倒全部 ${BOSSES.filter(boss => boss.side === side).length} 隻${label}`, ...limited,
  test: (p: Progress) => beaten(p, side) === BOSSES.filter(boss => boss.side === side).length });
const how = ({ id, name }: Boss) => `打倒${KING_BY_ID.has(id) ? "週王" : "活動魔王"}「${name}」`;
export const bossItems = [
  ...BOSSES.map(boss => ({ id: `frame-boss-${boss.id}`, kind: "frame" as const, name: boss.frame, rarity: "史詩",
    condition: how(boss), ...limited, test: (p: Progress) => killsOf(p, boss.id) > 0 })),
  ...BOSSES.map(boss => ({ id: `badge-boss-${boss.id}`, kind: "badge" as const, name: `${boss.name}徽章`, rarity: "稀有",
    condition: how(boss), ...limited, test: (p: Progress) => killsOf(p, boss.id) > 0 })),
  ...BOSSES.map(boss => ({ id: `title-boss-${boss.id}`, kind: "title" as const, name: boss.honor, rarity: "史詩",
    condition: how(boss), ...limited, test: (p: Progress) => killsOf(p, boss.id) > 0 })),
  sideTitle("title-boss-office", "office", "職場生存王", "職場魔王"),
  sideTitle("title-boss-arena", "arena", "討伐隊長", "電競魔王"),
];
