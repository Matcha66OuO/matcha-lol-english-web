import type { ReactNode } from "react";
import { KING_BY_ID } from "../engine/kingList";
import { painted } from "./KingFigure";
import "./king-strike.css";

// Every boss fights in the style it is drawn in. The mummy prints you a
// bill, the hydra throws error windows, the ghost gives you lines, the assassin cuts.
// The fox hands you your fortune, the gargoyle marks you in red, the kraken
// is a famous print, the lava giant hangs in a museum and the dragon breaks its window.
// The slime is a comic strip, the bookworm corrects your spelling, the vampire sends a
// contract with small print and the ink mage spills the bottle.
// Everything here is decoration: hidden from screen readers and when motion is off.

/** What the screen says when each of them goes down, instead of the usual words. */
export const FAREWELL: Record<string, string> = { mummy: "碎紙完成！", hydra: "強制關閉！", ghost: "下課！", shade: "一刀兩斷！",
  fox: "溜走了！", gargoyle: "變回石頭！", kraken: "沉下去了！", lava: "已售出！", storm: "碎碎平安！",
  slime: "鬧鐘響了！", worm: "全書完！", vampire: "合約到期！", ink: "墨水見底！" };
export const hasStrike = (id: string) => id in FAREWELL;

type Hit = { id: string; /** Hearts this answer cost. */ lost: number; late: boolean; charge: boolean; /** English to be written out as lines. */ word: string };

const Bill = ({ lost, late, charge }: Hit) => <div className="strike-bill">
  <b>木乃伊商行</b><small>統一編號 00000000</small><hr/>
  <p><span>{late ? "發呆太久" : "答錯"}</span><span>× 1</span></p>{charge && <p><span>蓄力服務費</span><span>× 1</span></p>}<hr/>
  <p className="strike-total"><span>應付</span><span>{lost} 滴血</span></p><i/><small>恕不退換　謝謝惠顧</small></div>;

const Crash = ({ lost, late, charge }: Hit) => <>{[
  ["報表.exe 沒有回應", late ? "等不到你的答案" : "發生 1 個錯誤：你的答案"], ["報表.exe", charge ? "蓄力完成，無法取消" : "錯誤的原因：錯誤"], ["資源回收筒", `已刪除 ${lost} 顆心`],
].map(([title, text], i) => <div className="strike-window" key={i}><b>{title}<i>×</i></b><p>{text}</p><span>{i === 2 ? "好吧" : "確定"}</span></div>)}</>;

const Lines = ({ word, late }: Hit) => <>
  <div className="strike-lines"><b>{late ? "上課不要發呆" : "罰寫一百遍"}</b>{[0, 1, 2, 3].map(i => <p key={i} lang="en">{Array.from({ length: Math.max(2, Math.ceil(30 / (word.length + 2))) }, () => word).join("  ")}</p>)}</div>
  {[0, 1, 2].map(i => <svg className="strike-chalk" key={i} viewBox="0 0 60 18"><path d="M5 3 52 1 58 9 53 17 6 16 2 9Z" fill={["#f3f1e8", "#f6d978", "#f29bb2"][i]} stroke="#25332f" strokeWidth="2"/></svg>)}
  <img className="strike-cross" src={painted("ghost", "blow")} alt="" draggable={false}/></>;

const Cut = () => <><img className="strike-cut" src={painted("shade", "blow")} alt="" draggable={false}/><b className="strike-seal">斬</b></>;

const Blow = ({ id }: { id: string }) => <img className={`strike-${id}`} src={painted(id, "blow")} alt="" draggable={false}/>;
/** One of her tails, thick at the right and curling to its dark tip at the left. */
const Tail = () => <svg className="strike-tail" viewBox="0 0 400 210"><g stroke="#170b22" strokeWidth="6" strokeLinejoin="round"><path d="M396 192C340 202 250 198 190 170 130 142 104 98 60 86 44 82 28 84 14 94 14 52 52 20 104 24 170 30 206 74 250 96 300 120 350 112 396 92Z" fill="#fff6ea"/>
    <path d="M132 132C106 104 84 92 60 86 44 82 28 84 14 94 14 52 52 20 104 24 126 26 144 32 160 41 152 46 150 51 152 57 161 56 170 60 176 68 165 68 159 72 158 79 167 82 173 88 176 97 165 94 157 96 152 103 158 108 160 114 159 122 151 117 140 120 132 132Z" fill="#a021b4"/></g>
  <path d="M393 189C340 198 254 194 196 168 176 158 164 148 154 138 190 152 212 166 262 168 300 170 350 166 393 152Z" fill="#cbb0e6"/><path d="M262 124C300 136 340 134 376 122M214 104C232 118 250 126 270 132" fill="none" stroke="#cbb0e6" strokeWidth="6" strokeLinecap="round"/><path d="M38 64C56 44 84 36 118 42" fill="none" stroke="#dd7bea" strokeWidth="8" strokeLinecap="round"/><path d="M40 84C62 78 88 86 112 104" fill="none" stroke="#6d1285" strokeWidth="6" strokeLinecap="round"/></svg>;
const Fortune = ({ lost, late, charge }: Hit) => <><Tail/><Tail/><Tail/>
  <div className="strike-slip"><small>妖狐神社　御神籤</small><b>{charge ? "大大凶" : "大凶"}</b><span><i>考運</i>{late ? "想太久了" : "這題答錯"}</span><span><i>戀愛</i>她在騙你</span><span><i>失物</i>{lost} 顆心</span></div></>;
const Marked = ({ lost, late }: Hit) => <><Blow id="gargoyle"/><div className="strike-note"><b>{late ? "空白卷" : "退回重寫"}</b><span>扣 {lost} 顆心</span></div></>;
const Print = ({ late }: Hit) => <><Blow id="kraken"/><div className="strike-title"><b>{late ? "發呆沖浪裏" : "答錯沖浪裏"}</b><i>海妖</i></div></>;
const Museum = ({ lost, late }: Hit) => <><Blow id="lava"/><div className="strike-plaque"><b>{late ? "《發呆的人》" : "《你又答錯了》"}</b><span>熔岩巨像 作</span><span>油彩、畫布、{lost} 顆心</span></div></>;
const Broken = ({ lost, late }: Hit) => <><i className="strike-flash"/><Blow id="storm"/><div className="strike-fine"><b>{late ? "看太久，玻璃裂了" : "打破玻璃，照價賠償"}</b><span>收您 {lost} 顆心</span></div></>;

const STAR = "M100 6 118 44 154 16 150 58 194 52 164 84 196 108 154 114 170 156 128 138 116 184 94 146 58 180 62 136 14 152 42 114 4 96 46 80 16 42 62 52 64 14Z";
const Snooze = ({ late, charge }: Hit) => <>
  <svg className="strike-goo" viewBox="0 0 400 304"><path d="M8 292C-12 210 20 150 74 128 96 52 168 18 226 30 300 38 336 84 340 134 396 158 414 222 392 272 366 306 330 270 296 288 262 306 236 292 204 282 168 270 150 300 112 294 76 288 48 308 8 292Z" fill="#35c3f7" stroke="#0f1a33" strokeWidth="9"/>
    <path d="M52 176C66 118 112 74 168 62" fill="none" stroke="#dff7ff" strokeWidth="15" strokeLinecap="round"/><path d="M118 176q26 20 52 0M230 176q26 20 52 0" fill="none" stroke="#0f1a33" strokeWidth="10" strokeLinecap="round"/><ellipse cx="200" cy="222" rx="22" ry="17" fill="#0f1a33"/></svg>
  <div className="strike-bang"><svg viewBox="0 0 200 190"><path d={STAR} fill="#ffe14a" stroke="#0f1a33" strokeWidth="6" strokeLinejoin="round"/></svg><b>{charge ? "壓扁！" : "啪嘰！"}</b></div>
  <p className="strike-balloon">{late ? "你也睡著了？一起睡。" : "吵到我了，翻個身。"}</p></>;
/** The word with one letter in the middle missing, as the bookworm likes it. */
const gap = (word: string) => { const at = Math.floor(word.split(" ")[0].length / 2); return <>{word.slice(0, at)}<u>?</u>{word.slice(at + 1)}</>; };
const Spelling = ({ word, late, lost }: Hit) => <><div className="strike-leaf"><small>書蟲改錯簿</small><b lang="en">{gap(word)}</b><span>{late ? "整格空白，重抄" : "少一個字母，重抄"}</span><em>－{lost} 顆心</em></div>
  {["q", "z", "x", "e"].map(letter => <i className="strike-letter" key={letter}>{letter}</i>)}</>;
const Contract = ({ lost, late, charge }: Hit) => <div className="strike-contract"><b>違約通知書</b><i/><p>{late ? "逾期未答，視同同意" : "答錯一題，視同違約"}</p><i/>{charge && <p>蓄力手續費另計</p>}<strong>違約金　{lost} 滴血</strong><small>小字請自備放大鏡</small><em>吸</em></div>;
const Spill = ({ late, charge }: Hit) => <><svg className="strike-spill" viewBox="0 0 400 420"><path d="M34 60C74 8 150 34 196 22 262 4 330 10 366 66 396 116 372 160 382 206 392 262 354 262 350 330 348 378 324 380 320 332 316 282 286 300 280 262 262 250 254 300 252 360 250 412 222 412 220 362 218 300 204 276 176 284 150 290 152 330 148 352 142 384 118 380 118 344 118 296 92 292 66 262 20 214 40 176 24 138 14 108 18 82 34 60Z"/><circle cx="372" cy="374" r="15"/><circle cx="60" cy="330" r="20"/><circle cx="88" cy="384" r="9"/><circle cx="296" cy="398" r="8"/></svg>
  <div className="strike-verse"><b>{late ? "墨都乾了" : charge ? "整瓶打翻" : "這題塗黑"}</b><span>{late ? "你還在想" : "看不見，就不算會"}</span></div></>;

const HIT: Record<string, (hit: Hit) => ReactNode> = { slime: Snooze, worm: Spelling, vampire: Contract, ink: Spill, mummy: Bill, hydra: Crash, ghost: Lines, shade: Cut, fox: Fortune, gargoyle: Marked, kraken: Print, lava: Museum, storm: Broken };
/** The boss hits you. It is gone well before the answer has to be read. */
export const KingStrike = (hit: Hit) => {
  const Own = HIT[hit.id];
  return <div className="strike" data-by={hit.id} aria-hidden="true"><Own {...hit}/></div>;
};

const SAYS: Record<string, { big: string; hits: string[] }> = {
  slime: { big: "起床！！", hits: ["ㄉㄨㄞ～", "彈！", "ㄉㄨㄞㄉㄨㄞ～"] }, worm: { big: "整頁撕掉", hits: ["錯字", "漏一個 e", "拼對了"] },
  vampire: { big: "合約作廢", hits: ["條款無效", "看到小字了", "塗改無效"] }, ink: { big: "拔掉筆蓋", hits: ["筆尖歪了", "斷水", "寫錯字"] },
  fox: { big: "狐狸尾巴露出來了", hits: ["掉毛了", "妝花了", "面具歪了"] }, gargoyle: { big: "滿分", hits: ["通順", "時態正確", "有主詞"] },
  kraken: { big: "整隻下鍋", hits: ["章魚燒一份", "章魚燒兩份", "章魚燒三份"] }, lava: { big: "鎮館之寶掉漆", hits: ["油漆未乾", "請勿觸摸", "顏料掉了"] },
  storm: { big: "整片都裂了", hits: ["易碎品", "小心玻璃", "又裂一塊"] } };
const ERRORS = ["#REF!", "#N/A", "#NAME?", "#VALUE!"];
/** You hit the boss. `turn` picks among the jokes, so they do not repeat at once. */
export function KingStruck({ id, big, turn }: { id: string; big: boolean; turn: number }) {
  return <div className="struck" data-by={id} data-big={big || undefined} aria-hidden="true">{
    id === "mummy" ? <b>{big ? "全額退費" : ["作廢", "退貨", "已過期"][turn % 3]}</b>
    : id === "hydra" ? <><b>{big ? "#DIV/0!" : ERRORS[turn % 4]}</b><i/><i/><i/></>
    : SAYS[id] ? <><b>{big ? SAYS[id].big : SAYS[id].hits[turn % 3]}</b>{id === "fox" && [0, 1, 2].map(i => <svg key={i} viewBox="0 0 60 60"><path d="M6 50C4 30 16 10 52 6 44 14 46 20 50 24 42 24 40 30 42 36 34 34 30 40 32 46 24 42 16 46 6 50Z"/></svg>)}
      {id === "slime" && <svg viewBox="0 0 200 190"><path d={STAR}/></svg>}{id === "ink" && <svg viewBox="0 0 100 100"><path d="M50 22C60 30 74 20 76 36 78 48 92 48 86 60 80 72 70 66 62 76 54 88 44 82 40 74 32 64 16 72 14 58 12 46 26 46 28 34 32 20 42 16 50 22Z"/><circle cx="88" cy="26" r="5"/><circle cx="14" cy="84" r="6"/><circle cx="78" cy="88" r="4"/></svg>}
      {id === "kraken" && <Blow id={id}/>}{id === "lava" && <i/>}{id === "gargoyle" && <svg viewBox="0 0 100 100"><path d="M52 4 47 27 62 41 44 55 57 70 41 96 48 71 34 57 51 42 38 28Z"/></svg>}
      {id === "storm" && <svg viewBox="0 0 100 100"><path d="M50 50 12 20M50 50 44 4M50 50 88 22M50 50 97 58M50 50 66 95M50 50 26 92M50 50 3 60M33 37 47 26 67 37 76 54 58 74 39 71 26 56Z"/></svg>}</>
    : id === "ghost" ? <img src={painted("ghost", "eraser")} alt="" draggable={false}/>
    : <svg viewBox="0 0 100 100"><path d="M50 8C60 26 68 34 68 46A18 18 0 0 1 32 46C32 34 40 26 50 8Z"/><ellipse cx="50" cy="62" rx="34" ry="13"/><ellipse cx="50" cy="62" rx="20" ry="7"/></svg>}</div>;
}
/** Three of them come apart when they fall, so the picture is there twice. */
export const splits = (id: string) => ["shade", "mummy", "storm"].includes(id);
export const farewell = (id: string) => FAREWELL[id] ?? (KING_BY_ID.has(id) ? "打倒了！" : "");
