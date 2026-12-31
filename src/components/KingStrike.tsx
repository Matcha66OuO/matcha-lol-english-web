import type { ReactNode } from "react";
import { KING_BY_ID } from "../engine/kingList";
import { painted } from "./KingFigure";
import "./king-strike.css";

// The hand-made bosses fight in the style they are drawn in. The mummy prints you a
// bill, the hydra throws error windows, the ghost gives you lines, the assassin cuts.
// Everything here is decoration: hidden from screen readers and when motion is off.

/** What the screen says when each of them goes down, instead of the usual words. */
export const FAREWELL: Record<string, string> = { mummy: "碎紙完成！", hydra: "強制關閉！", ghost: "下課！", shade: "一刀兩斷！" };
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

const HIT: Record<string, (hit: Hit) => ReactNode> = { mummy: Bill, hydra: Crash, ghost: Lines, shade: Cut };
/** The boss hits you. It is gone well before the answer has to be read. */
export const KingStrike = (hit: Hit) => {
  const Own = HIT[hit.id];
  return <div className="strike" data-by={hit.id} aria-hidden="true"><Own {...hit}/></div>;
};

const ERRORS = ["#REF!", "#N/A", "#NAME?", "#VALUE!"];
/** You hit the boss. `turn` picks among the jokes, so they do not repeat at once. */
export function KingStruck({ id, big, turn }: { id: string; big: boolean; turn: number }) {
  return <div className="struck" data-by={id} data-big={big || undefined} aria-hidden="true">{
    id === "mummy" ? <b>{big ? "全額退費" : ["作廢", "退貨", "已過期"][turn % 3]}</b>
    : id === "hydra" ? <><b>{big ? "#DIV/0!" : ERRORS[turn % 4]}</b><i/><i/><i/></>
    : id === "ghost" ? <img src={painted("ghost", "eraser")} alt="" draggable={false}/>
    : <svg viewBox="0 0 100 100"><path d="M50 8C60 26 68 34 68 46A18 18 0 0 1 32 46C32 34 40 26 50 8Z"/><ellipse cx="50" cy="62" rx="34" ry="13"/><ellipse cx="50" cy="62" rx="20" ry="7"/></svg>}</div>;
}
/** Two of them come apart when they fall, so the picture is there twice. */
export const splits = (id: string) => id === "shade" || id === "mummy";
export const farewell = (id: string) => FAREWELL[id] ?? (KING_BY_ID.has(id) ? "打倒了！" : "");
