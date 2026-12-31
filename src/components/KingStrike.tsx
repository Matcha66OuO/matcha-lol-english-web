import type { ReactNode } from "react";
import { KING_BY_ID } from "../engine/kingList";
import { painted } from "./KingFigure";
import "./king-strike.css";

// The hand-made bosses fight in the style they are drawn in. The mummy prints you a
// bill, the hydra throws error windows, the ghost gives you lines, the assassin cuts.
// The yeti turns the air conditioning down, the gargoyle marks you in red, the kraken
// is a famous print, the lava giant hangs in a museum and the dragon breaks its window.
// Everything here is decoration: hidden from screen readers and when motion is off.

/** What the screen says when each of them goes down, instead of the usual words. */
export const FAREWELL: Record<string, string> = { mummy: "碎紙完成！", hydra: "強制關閉！", ghost: "下課！", shade: "一刀兩斷！",
  yeti: "融化了！", gargoyle: "變回石頭！", kraken: "沉下去了！", lava: "已售出！", storm: "碎碎平安！" };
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
const Cold = ({ late, charge }: Hit) => <><i className="strike-frost"/>{[0, 1, 2, 3, 4].map(i => <Blow key={i} id="yeti"/>)}
  <div className="strike-remote"><small>{charge ? "超強風" : "強風"}</small><b>16°C</b><span>{late ? "發呆容易著涼" : "答錯再降十度"}</span><em>遙控器在牠手上</em></div></>;
const Marked = ({ lost, late }: Hit) => <><Blow id="gargoyle"/><div className="strike-note"><b>{late ? "空白卷" : "退回重寫"}</b><span>扣 {lost} 顆心</span></div></>;
const Print = ({ late }: Hit) => <><Blow id="kraken"/><div className="strike-title"><b>{late ? "發呆沖浪裏" : "答錯沖浪裏"}</b><i>海妖</i></div></>;
const Museum = ({ lost, late }: Hit) => <><Blow id="lava"/><div className="strike-plaque"><b>{late ? "《發呆的人》" : "《你又答錯了》"}</b><span>熔岩巨像 作</span><span>油彩、畫布、{lost} 顆心</span></div></>;
const Broken = ({ lost, late }: Hit) => <><i className="strike-flash"/><Blow id="storm"/><div className="strike-fine"><b>{late ? "看太久，玻璃裂了" : "打破玻璃，照價賠償"}</b><span>收您 {lost} 顆心</span></div></>;

const HIT: Record<string, (hit: Hit) => ReactNode> = { mummy: Bill, hydra: Crash, ghost: Lines, shade: Cut, yeti: Cold, gargoyle: Marked, kraken: Print, lava: Museum, storm: Broken };
/** The boss hits you. It is gone well before the answer has to be read. */
export const KingStrike = (hit: Hit) => {
  const Own = HIT[hit.id];
  return <div className="strike" data-by={hit.id} aria-hidden="true"><Own {...hit}/></div>;
};

const SAYS: Record<string, { big: string; hits: string[] }> = {
  yeti: { big: "改成 28°C", hits: ["脫線了", "棉花漏了", "掉毛了"] }, gargoyle: { big: "滿分", hits: ["通順", "時態正確", "有主詞"] },
  kraken: { big: "整隻下鍋", hits: ["章魚燒一份", "章魚燒兩份", "章魚燒三份"] }, lava: { big: "鎮館之寶掉漆", hits: ["油漆未乾", "請勿觸摸", "顏料掉了"] },
  storm: { big: "整片都裂了", hits: ["易碎品", "小心玻璃", "又裂一塊"] } };
const ERRORS = ["#REF!", "#N/A", "#NAME?", "#VALUE!"];
/** You hit the boss. `turn` picks among the jokes, so they do not repeat at once. */
export function KingStruck({ id, big, turn }: { id: string; big: boolean; turn: number }) {
  return <div className="struck" data-by={id} data-big={big || undefined} aria-hidden="true">{
    id === "mummy" ? <b>{big ? "全額退費" : ["作廢", "退貨", "已過期"][turn % 3]}</b>
    : id === "hydra" ? <><b>{big ? "#DIV/0!" : ERRORS[turn % 4]}</b><i/><i/><i/></>
    : SAYS[id] ? <><b>{big ? SAYS[id].big : SAYS[id].hits[turn % 3]}</b>{id === "yeti" && [0, 1, 2].map(i => <Blow key={i} id={id}/>)}
      {id === "kraken" && <Blow id={id}/>}{id === "lava" && <i/>}{id === "gargoyle" && <svg viewBox="0 0 100 100"><path d="M52 4 47 27 62 41 44 55 57 70 41 96 48 71 34 57 51 42 38 28Z"/></svg>}
      {id === "storm" && <svg viewBox="0 0 100 100"><path d="M50 50 12 20M50 50 44 4M50 50 88 22M50 50 97 58M50 50 66 95M50 50 26 92M50 50 3 60M33 37 47 26 67 37 76 54 58 74 39 71 26 56Z"/></svg>}</>
    : id === "ghost" ? <img src={painted("ghost", "eraser")} alt="" draggable={false}/>
    : <svg viewBox="0 0 100 100"><path d="M50 8C60 26 68 34 68 46A18 18 0 0 1 32 46C32 34 40 26 50 8Z"/><ellipse cx="50" cy="62" rx="34" ry="13"/><ellipse cx="50" cy="62" rx="20" ry="7"/></svg>}</div>;
}
/** Three of them come apart when they fall, so the picture is there twice. */
export const splits = (id: string) => ["shade", "mummy", "storm"].includes(id);
export const farewell = (id: string) => FAREWELL[id] ?? (KING_BY_ID.has(id) ? "打倒了！" : "");
