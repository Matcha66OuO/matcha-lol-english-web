import { useContext, useState } from "react";
import { ChevronRight, Crosshair, Gift } from "lucide-react";
import type { Progress } from "../types";
import { BOSS_GOLD, BOSS_HP, bossStatus, DAILY_FULL, HALF_GOLD, HIT } from "../engine/boss";
import { THEME_SIZE } from "../engine/bossDrill";
import { scoreRange } from "../engine/predictedScore";
import { weekReview } from "../engine/weekly";
import { HexChest } from "./HexChest";
import { JourneyActions } from "./journeyActions";
import { Sheet } from "./Sheet";
import { Action, Meter } from "./ui";
import "./cat.css";
import "./boss.css";

// 每週寶箱進度: what everyday practice adds up to. The numbers come from engine/boss.ts.
const NAME = "每週寶箱進度";
const number = (value: number) => value.toLocaleString("en-US");
const Fill = ({ percent }: { percent: number }) => <Meter className="boss-hp" label={NAME} value={percent}/>;
const clock = (days: number) => days > 1 ? `剩 ${days} 天` : "最後一天";

export function BossStrip({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions);
  const { run, full, chest, percent, days, active } = bossStatus(p, at);
  return <button type="button" className="boss-strip" data-ready={!!chest || undefined} aria-haspopup="dialog"
    onClick={() => chest ? actions?.openGift("weekly") : actions?.openBoss()}>
    <span className="boss-frame"><HexChest/></span>
    <span className="boss-strip-text">
      <span className="boss-name"><strong>{NAME}</strong><b>{!active ? "請確認裝置日期" : full ? "這週集滿了" : clock(days)}</b></span>
      <Fill percent={percent}/>
      <small>{chest ? <b className="boss-claim"><Gift size={15}/>{chest.key === run.key ? "集滿了！開每週寶箱" : "上次的寶箱還沒開"}</b>
        : full ? "下週一重新開始" : `平常練習就會累積，${number(run.hurt)} / ${number(BOSS_HP)}`}</small>
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}

// Results: what this round added. Shown win or lose.
export function BossHit({ p, at, hit = 0 }: { p: Progress; at: number; hit?: number }) {
  const actions = useContext(JourneyActions);
  const { full, chest, left, percent, tired } = bossStatus(p, at);
  if (full && !hit && !chest) return null;
  return <section className="boss-hit">
    <span className="boss-chest"><HexChest/></span>
    <div>
      <span><strong>{NAME}</strong>{hit > 0 && <b>+{number(hit)}</b>}</span>
      <Fill percent={percent}/>
      <small>{full ? "集滿了，每週寶箱到手" : `還差 ${number(left)}${tired ? " · 今天夠了，之後只算三分之一" : ""}`}</small>
    </div>
    {chest && actions && <button type="button" className="boss-claim" onClick={() => actions.openGift("weekly")}><Gift size={15}/>開寶箱</button>}
  </section>;
}

const hits: [string, number][] = [
  ["當天第一場對戰", HIT.match + HIT.opener], ["之後每場對戰", HIT.match], ["完成今日戰役", HIT.campaign], ["答對一題", HIT.right],
  ["答對本月主題，再加", HIT.theme], ["弱點往前一步", HIT.step], ["攻克一個弱點", HIT.mastery], ["複習一張單字卡", HIT.card], ["單字亂鬥答對一個字", HIT.brawl],
];
const pages = ["這一週", "怎麼累積"] as const;

function Week({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions)!;
  const { run, topic, full, today, tired, left, days } = bossStatus(p, at);
  const week = weekReview(p, at);
  // About what one match a day adds.
  const pace = Math.ceil(left / 2900);
  const change = (n: number, unit: string) => n ? (n > 0 ? "+" : "") + n + " " + unit : "持平";
  return <>
    <ul className="boss-loot">
      <li data-done={run.hurt * 2 >= BOSS_HP || undefined}><b>集到一半</b>{HALF_GOLD} 金幣</li>
      <li data-done={full || undefined}><b>集滿</b>每週寶箱：{BOSS_GOLD} 金幣＋1 件稀有以上收藏</li>
    </ul>
    {!full && <Action className="boss-drill" onClick={() => actions.themeDrill(run.id)}><Crosshair size={17}/>練本月主題「{topic}」{THEME_SIZE} 題</Action>}
    <p className="boss-note">{full ? "下週一重新開始，再集滿一次就有下一個寶箱。" : <>今天累積 {number(today)}。{tired ? "今天夠了，之後只算三分之一，明天再來。" : pace <= days ? `每天打一場，大約 ${pace} 天後會滿。` : "這週有點趕。沒集滿也沒關係，下週一重新開始。"}</>}</p>
    <p className="boss-week"><strong>本週進步</strong>答題 {week.played} 題，攻克 {week.mastered} 個弱點。預測分{scoreRange(p).preliminary ? "初步估計中" : change(week.score, "分")}，排位{change(week.step, "階")}。</p>
  </>;
}

function How() {
  return <>
    <p className="boss-note">不用另外找時間打。你平常的練習都會累積，答錯和輸掉都不會倒扣。</p>
    <dl className="cat-earn boss-hits">{hits.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>+{number(value)}</dd></div>)}</dl>
    <p className="boss-note">每天前 {number(DAILY_FULL)} 點全算，之後算三分之一。每天來一下，比一次衝完有用。</p>
    <p className="boss-note">每週一重新開始，沒集滿不會扣你任何東西。寶箱忘了開也會幫你留著。</p>
    <p className="boss-note">以前每月魔王的特效框、稱號和徽章都還在你的收藏裡。魔王現在改到「魔王對決」，在那裡直接跟牠打。</p>
  </>;
}

export function BossPage({ p, at, close }: { p: Progress; at: number; close: () => void }) {
  const actions = useContext(JourneyActions)!;
  const [page, turn] = useState(0);
  const { run, full, chest, percent, days, active } = bossStatus(p, at);
  return <Sheet title={NAME} close={close}>
    <div className="boss-page">
      <div className="boss-stage" data-full={full || undefined}><HexChest/></div>
      <div className="boss-title"><strong>{number(run.hurt)}<small> / {number(BOSS_HP)}</small></strong><b>{!active ? "請確認裝置日期" : full ? "這週集滿了" : clock(days)}</b></div>
      <Fill percent={percent}/>
      {chest && <Action className="action-primary claim-glow" onClick={() => actions.openGift("weekly")}><Gift size={18}/>開每週寶箱</Action>}
      <div className="quest-tabs cat-tabs" role="group" aria-label="每週寶箱頁面">{pages.map((label, i) =>
        <button key={label} type="button" aria-pressed={page === i} onClick={() => turn(i)}>{label}</button>)}</div>
      {page === 0 ? <Week p={p} at={at}/> : <How/>}
    </div>
  </Sheet>;
}
