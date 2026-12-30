import { useState, type CSSProperties } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Dumbbell, Heart, Swords } from "lucide-react";
import { growthStatus } from "../engine/growth";
import { FREE_BREAKS, SEAL_EVERY } from "../engine/kingFight";
import { INK, INK_RANK, KING_BY_ID, KINGS, type King } from "../engine/kingList";
import { kingStatus, SCROLLS, SEAL_POWER, type ScrollKind } from "../engine/kings";
import { catPower, sealCount } from "../engine/power";
import { predictedScore } from "../engine/predictedScore";
import { RANKS } from "../engine/rankSystem";
import type { Progress } from "../types";
import { KingFigure, KingThumb, painted } from "./KingFigure";
import { Sheet } from "./Sheet";
import { Action } from "./ui";
import "./boss.css";
import "../views/king.css";

const number = (value: number) => value.toLocaleString("en-US");
const paint = (king: King) => ({ "--king": king.color, "--king-deep": king.deep }) as CSSProperties;

const INKS: Record<ScrollKind, string> = { 100: "#5fc77a", 60: "#5aa6ff", 10: "#ff7bd0" };
export const Scroll = ({ kind, size = 30 }: { kind: ScrollKind; size?: number }) =>
  <svg className="king-scroll" width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={`${kind}% 卷軸`} stroke="#141a30" strokeWidth="2" strokeLinejoin="round">
    <path d="M8 8H32V30H8Z" fill="#fff1cf"/><path d="M5 5H35V11H5ZM5 28H35V34H5Z" fill="#d9a55a"/><path d="M20 13 25 19.5 20 26 15 19.5Z" fill={INKS[kind]}/></svg>;

/** How close a boss is to giving its seal. */
export function MarkBar({ king, marks, sealed, fresh = false }: { king: King; marks: number; sealed: boolean; fresh?: boolean }) {
  return <span className="king-marks" role="img" aria-label={sealed ? "王之印到手" : `印記 ${marks} / ${king.marks}`} data-sealed={sealed || undefined}>
    {Array.from({ length: king.marks }, (_, i) => <i key={i} data-on={sealed || i < marks || undefined} data-new={(fresh && i === marks - 1) || undefined}/>)}
    <b>{sealed ? "王之印到手" : `印記 ${marks}/${king.marks}`}</b></span>;
}

export function CatPower({ p, from }: { p: Progress; from?: number }) {
  const power = catPower(p), seals = sealCount(p);
  return <section className="cat-power" aria-label="貓咪戰力"><div><small>貓咪戰力</small><strong>{from !== undefined && from !== power && <s>{number(from)}</s>}{number(power)}</strong></div>
    <p>{seals ? `王之印 ${seals} 個，攻擊和體力 +${seals * SEAL_POWER}%。` : `等級越高越強，每個王之印再 +${SEAL_POWER}%。`}之後的打怪小遊戲會用到。</p></section>;
}

type Entry = ReturnType<typeof kingStatus>["list"][number];
/** How a boss's questions compare with the player's own predicted score. */
function matchUp(p: Progress, king: King) {
  const [low, high] = king.toeic.split("–").map(Number), { total } = predictedScore(p.abilities);
  return total > high ? "easy" as const : total >= low ? "even" as const : low - total <= 120 ? "hard" as const : "far" as const;
}
const FIT = { easy: "有把握", even: "勢均力敵", hard: "有點硬", far: "先練練" };
const remains = (entry: Entry) => Math.max(1, Math.ceil(100 * (entry.last?.hp ?? 0) / entry.king.hits));

function Row({ p, entry, days, open }: { p: Progress; entry: Entry; days: number; open: () => void }) {
  const { king, state, marks, sealed } = entry, fit = matchUp(p, king);
  const live = state === "new" || state === "going";
  return <li style={paint(king)} data-state={state}><button type="button" onClick={open} aria-label={`${king.name}，${state === "win" ? "這週已打贏" : state === "lose" ? "這週已挑戰過" : FIT[fit]}`}>
    <KingThumb id={king.id} size={82}/>
    <span><strong>{king.name}</strong>
      <small>多益 {king.toeic}{live && <b data-fit={fit}>{FIT[fit]}</b>}</small>
      {sealed ? <em>王之印到手</em> : <MarkBar king={king} marks={marks} sealed={false}/>}</span>
    <i className="king-go" data-quiet={!live || undefined}>{state === "win" ? <><Check size={18}/>打贏了</> : state === "lose" ? <><Clock size={16}/>{days > 1 ? `${days} 天後` : "明天"}</> : state === "clock" ? "看日期" : state === "going" ? "接著打" : <><Swords size={18}/>挑戰</>}</i>
  </button></li>;
}

export type StartFight = (id: string, practice: boolean) => void;
export function KingsPage({ p, at, close, fight, first = "" }: { p: Progress; at: number; close: () => void; fight: StartFight; /** The boss to open on. */ first?: string }) {
  const { list, left, weekly, days, monthDays, seals, scrolls } = kingStatus(p, at);
  const [chosen, choose] = useState(first);
  const picked = list.find(({ king, open }) => open && king.id === chosen);
  if (picked) return <Sheet key="one" title={picked.monthly ? "月王" : "週王"} close={close}><Briefing p={p} entry={picked} days={picked.monthly ? monthDays : days} back={() => choose("")} fight={fight}/></Sheet>;
  const month = list.at(-1)!, soon = list.filter(entry => !entry.monthly && !entry.open);
  return <Sheet key="all" title="魔王對決" close={close}><div className="kings-page">
    <p className="kings-week"><strong>{left ? `這週還能挑戰 ${left} 隻` : "這週都打完了"}</strong><span>{days > 1 ? `${days} 天後重置` : "明天重置"}</span></p>
    <button type="button" className="king-final" style={paint(INK)} data-shut={!month.open || undefined} disabled={!month.open} onClick={() => choose(INK.id)}>
      <KingThumb hidden={!month.open} id={INK.id} size={112}/>
      <span><small>月王 · 一個月一次</small><strong>{month.open ? INK.name : "？？？"}</strong>
        <em>{!month.open ? `升到${RANKS[INK_RANK].zh}，牠才會現身` : month.state === "win" ? "這個月打贏了" : month.state === "lose" ? `還剩 ${remains(month)}% 的血，下個月再來` : month.state === "going" ? "打到一半，回來接著打" : month.state === "clock" ? "請確認裝置日期" : `這個月還有 ${monthDays} 天`}</em></span>
      {month.open && <ChevronRight size={20} aria-hidden="true"/>}</button>
    <ul className="kings-list">{list.filter(entry => !entry.monthly && entry.open).map(entry => <Row key={entry.king.id} p={p} entry={entry} days={days} open={() => choose(entry.king.id)}/>)}</ul>
    {!!soon.length && <section className="kings-soon"><h3>即將登場<small>{weekly} / {KINGS.length} 隻已開放</small></h3>
      <ul>{soon.map(({ king }) => <li key={king.id}><KingThumb hidden id={king.id} size={58}/><span>{king.name}</span></li>)}</ul></section>}
    <CatPower p={p}/>
    <p className="kings-bag"><span>王之印 <b>{seals}/{KINGS.length}</b></span>{SCROLLS.map(([kind]) => <span key={kind}><Scroll kind={kind} size={22}/><b>{scrolls[kind]}</b></span>)}<small>卷軸先幫你存著，打怪小遊戲開放就能用</small></p>
    <details className="kings-how"><summary>怎麼打？</summary>
      <p>答對，貓咪就攻擊；連對 {SEAL_EVERY} 題敲碎蠟封，多打一下。答錯或時間到會掉一顆心，心掉光就輸了。</p>
      <p>每隻魔王的題目程度固定，誰來打都一樣。週王每週四重置，每隻一週一次；月王每月 1 號重置。輸了不扣東西，等下次再來。</p>
      <p>打到一半可以離開，回來從下一題接著打，正在看的那題會換掉。離開 {FREE_BREAKS} 次以內不扣，之後每次算答錯一題。</p>
      <p>打贏有金幣、卷軸和 1 個印記，印記集滿換王之印；運氣好，5% 會直接掉。對決不影響牌位和預測分。</p></details>
  </div></Sheet>;
}

function Briefing({ p, entry, days, back, fight }: { p: Progress; entry: Entry; days: number; back: () => void; fight: StartFight }) {
  const { king, monthly, state, marks, sealed, wins, last } = entry, fit = matchUp(p, king);
  const live = state === "new" || state === "going", span = monthly ? "這個月" : "這週";
  // What a win took in the simulation: the burst saves about one question in eight.
  const asks = Math.round(king.hits * .88), scene = painted(king.id, "scene");
  return <div className="king-brief" style={paint(king)}>
    <div className="king-poster">{scene && <img src={scene} alt="" draggable={false}/>}<KingFigure id={king.id} mood={state === "win" ? "sweat" : "smug"} down={state === "win"}/>
      <button type="button" className="icon-button" onClick={back} aria-label="回魔王清單"><ChevronLeft size={22}/></button></div>
    <div className="king-names"><small>{king.title}</small><h3>{king.name}</h3></div>
    <dl className="king-facts"><div><dt>題目程度</dt><dd>多益 {king.toeic}</dd></div><div><dt>大約</dt><dd>{asks} 題 · {Math.ceil(asks / 12)} 分鐘</dd></div><div><dt>你的心</dt><dd><Heart size={15} fill="currentColor"/>{king.hearts}</dd></div></dl>
    {live ? <p className="king-chance" data-fit={fit}><b>{state === "going" ? "打到一半" : `${span}只有一次機會`}</b>{state === "going" ? `魔王還剩 ${remains(entry)}% 的血，你還有 ${last!.hearts} 顆心。${span}結束前都能接著打。`
        : fit === "easy" ? "題目比你的預測分簡單，照平常打就好。" : fit === "even" ? "程度剛好是你的對手，準備好再上。" : fit === "hard" ? "題目比你的預測分難一點，建議先去練習場暖身。" : "題目比你的預測分難很多，先練習也不錯，練習不用機會。"}</p>
      : <p className="king-chance" data-state={state}><b>{state === "win" ? `${span}打贏了` : state === "lose" ? `${span}的機會用完了` : "請確認裝置日期"}</b>{state === "clock" ? "手機日期比上次打的時候還早，調回來就能打。" : `${state === "lose" ? `牠還剩 ${remains(entry)}% 的血。` : ""}${days > 1 ? `${days} 天後` : "明天"}再來挑戰。`}</p>}
    <ul className="king-pays"><li><span aria-hidden="true">🪙</span>{king.coins} 金幣</li><li><Scroll kind="60" size={24}/>{monthly ? 2 : 1} 張卷軸</li>
      {monthly ? !wins && <li>框和稱號</li> : <li>{sealed ? "王之印到手" : <MarkBar king={king} marks={marks} sealed={false}/>}</li>}</ul>
    <div className="king-actions">{live && <Action className="action-primary" onClick={() => fight(king.id, false)}><Swords size={19}/>{state === "going" ? "接著打" : "開始挑戰"}</Action>}
      <Action onClick={() => fight(king.id, true)}><Dumbbell size={18}/>練習場</Action><small>練習不限次數，沒有獎勵，也不會出{span}正式場的題目</small></div>
  </div>;
}

/** The way in from the home screen. */
export function KingButton({ p, at, onClick }: { p: Progress; at: number; onClick: () => void }) {
  const { list, left, days } = kingStatus(p, at);
  const going = list.find(({ open, state }) => open && state === "going");
  const ready = list.filter(({ open, monthly, state }) => open && !monthly && state === "new");
  // The strongest one within reach stands at the door.
  const king = (going ?? ready.findLast(entry => !["hard", "far"].includes(matchUp(p, entry.king))) ?? ready[0])?.king ?? KING_BY_ID.get("slime")!;
  const { form } = growthStatus(p);
  return <button type="button" className="king-mode" style={paint(king)} data-form={form} onClick={onClick}><Swords/><span><strong>魔王對決</strong>
    <small>{going ? `${king.name}打到一半，回來接著打` : left ? `這週還能挑戰 ${left} 隻` : `這週打完了，${days > 1 ? `${days} 天後` : "明天"}重置`}</small></span><KingThumb id={king.id} size={58}/></button>;
}
