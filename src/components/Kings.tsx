import type { CSSProperties } from "react";
import { Check, ChevronRight, Lock, Swords } from "lucide-react";
import { growthStatus } from "../engine/growth";
import { INK, KINGS, type King } from "../engine/kingList";
import { kingStatus, MODE_NAMES, PRIZES_PER_WEEK, SCROLLS, SEAL_POWER, type ScrollKind } from "../engine/kings";
import { catPower, sealCount } from "../engine/power";
import { RANKS } from "../engine/rankSystem";
import type { Progress } from "../types";
import { KingArt } from "./KingArt";
import { Sheet } from "./Sheet";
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

export function KingsPage({ p, at, close, fight }: { p: Progress; at: number; close: () => void; fight: (id: string) => void }) {
  const { list, left, days, active, kings, seals, scrolls } = kingStatus(p, at);
  const final = list.at(-1)!, weekly = list.slice(0, -1);
  // The strongest one that can be fought leads; the next one to open follows.
  const open = weekly.filter(entry => entry.open).reverse(), shut = weekly.filter(entry => !entry.open);
  const bonus = kings.modes.length * 5;
  return <Sheet title="魔王對決" close={close}><div className="kings-page">
    <p className="kings-week"><strong>{!active ? "請確認裝置日期" : left ? `這週還能領 ${left} 隻` : "這週的獎勵領完了"}</strong><span>{days > 1 ? `剩 ${days} 天重置` : "明天重置"}</span></p>
    <ul className="kings-list">{[...open, ...shut].map(({ king, open: ready, won, marks, sealed, pays }) => <li key={king.id} style={paint(king)} data-shut={!ready || undefined} data-won={won || undefined}>
      <KingArt still hidden={!ready} id={king.id} size={74}/>
      <div><strong>{king.name}{ready && <em>{sealed ? "王之印到手" : `印記 ${marks}/${king.marks}`}</em>}</strong>{ready ? <><MarkBar king={king} marks={marks} sealed={sealed}/><small>{won ? "這週已打贏" : pays ? `打贏：${king.coins} 金幣、卷軸` : "這週領完了，可以當練習"}</small></>
        : <small>升到{RANKS[king.rank].zh}就開放</small>}</div>
      {ready ? <button type="button" className="king-go" data-quiet={!pays || undefined} onClick={() => fight(king.id)} aria-label={`挑戰${king.name}`}>{won ? <Check size={18}/> : <Swords size={18}/>}{won ? "再打" : "挑戰"}</button> : <Lock size={18} aria-hidden="true"/>}
    </li>)}</ul>
    <button type="button" className="king-final" style={paint(INK)} data-shut={!final.open || undefined} disabled={!final.open} onClick={() => fight(INK.id)}>
      <KingArt still hidden={!final.open} id={INK.id} size={112}/>
      <span><small>終極魔王</small><strong>{final.open ? INK.name : "？？？"}</strong>
        <em>{!final.open ? `升到${RANKS[INK.rank].zh}，牠才會現身` : final.won ? "這週已打贏，還能再練" : final.sealed ? `${INK.coins} 金幣和 2 張卷軸` : "第一次打贏：專屬框、稱號、傳說武器"}</em></span>
      {final.open && <ChevronRight size={20} aria-hidden="true"/>}</button>
    <section className="kings-bonus"><strong>這週玩越多模式，打得越痛<b>攻擊 +{bonus}%</b></strong>
      <ul>{MODE_NAMES.map(({ id, label }) => <li key={id} data-on={kings.modes.includes(id) || undefined}>{kings.modes.includes(id) && <Check size={13}/>}{label}</li>)}</ul></section>
    <CatPower p={p}/>
    <p className="kings-bag"><span>王之印 <b>{seals}/{KINGS.length}</b></span>{SCROLLS.map(([kind]) => <span key={kind}><Scroll kind={kind} size={22}/><b>{kings.scrolls[kind]}</b></span>)}<small>卷軸 {scrolls} 張，先幫你存著</small></p>
    <details className="kings-how"><summary>怎麼打？</summary><p>題目都是你自己牌位的單字和短句，每題 6 到 9 秒。答對，貓咪就攻擊，越快越痛；答錯或時間到，就會被打掉一顆心。</p>
      <p>每 5 題魔王會蓄力一次：答對能打斷牠，傷害加倍；答錯會掉兩顆心。</p>
      <p>每隻每週打贏一次有獎勵，一週最多 {PRIZES_PER_WEEK} 隻。每次給 1 個印記，集滿就換王之印；運氣好，5% 會直接掉。沒打贏不扣東西，也不影響牌位和預測分。</p></details>
  </div></Sheet>;
}

/** The way in from the home screen. */
export function KingButton({ p, at, onClick }: { p: Progress; at: number; onClick: () => void }) {
  const { list, left } = kingStatus(p, at);
  const top = list.findLast(entry => entry.open) ?? list[0];
  const { form } = growthStatus(p);
  return <button type="button" className="king-mode" style={paint(top.king)} data-form={form} onClick={onClick}><Swords/><span><strong>魔王對決</strong>
    <small>{left ? `這週還能領 ${left} 隻的獎勵` : "這週領完了，下週一重置"}</small></span><KingArt still id={top.king.id} size={58}/></button>;
}
