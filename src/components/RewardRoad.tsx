import { Children, Fragment, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Earnings, Progress } from "../types";
import { rankItems, rankRewards, nextReward } from "../engine/rankRewards";
import { ACHIEVEMENTS, CHEST_COST, chestPool, COLLECTION } from "../engine/duel";
import { closestAchievement } from "../engine/profile";
import { scoreRange } from "../engine/study";
import { READING_LP } from "../engine/adaptiveEngine";
import { GEAR } from "../engine/cat";
import { gearOwned } from "../engine/growth";
import { ItemArt } from "./ItemArt";
import { OutfitArt } from "./PaintedCat";
import { RankCrest } from "./RankCrest";
import { AvatarSkin } from "./AvatarSkin";
import "./rewards.css";

type Prize = typeof rankRewards[number]["items"][number];
const labels = {avatar:"頭像", theme:"背景", badge:"牌位圖", frame:"特效框"};

// What the matches at each rank are mostly made of.
const served: Record<string, string> = {
  iron:"看圖學單字、短句", bronze:"生活句子、簡單職場字", silver:"常見職場單字、基礎文法",
  gold:"Part 5 基礎、簡短對話", platinum:"Part 5／6 主力、情境對話", emerald:"商務用字、推論題",
  diamond:"同義替換、較難的聽力", master:"進階題、長聽力和閱讀文章", grandmaster:"高分陷阱題＋閱讀文章", challenger:"990 等級題＋閱讀文章",
};

function Thumbnail({item, size=48}:{item:Prize; size?:number}) {
  return <span className="road-art" style={{width:size,height:size}} aria-hidden="true">
    {item.kind==="avatar" ? <AvatarSkin id={item.id} size={size}/> :
      item.kind==="frame" ? <AvatarSkin frame={item.id} size={size*.76}/> :
      item.kind==="theme" ? <span className="swatch" data-theme={item.id}/> :
      <RankCrest tier={item.tier.id} className="reward-crest"/>}
  </span>;
}

export function RewardRoad({p, compact=false}:{p:Progress; compact?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const next = nextReward(p);
  const series = next && p.rank.promo?.targetStep === next.reward.step ? p.rank.promo : null;
  const item = next?.reward ?? rankRewards.at(-1)!;
  const coins = p.coins ?? 0;
  const pool = compact ? chestPool(p).length : 0;
  const boxes = Math.min(pool, Math.floor(coins/CHEST_COST));
  const chest = !pool ? "寶箱已集滿" : boxes ? `可開 ${boxes} 箱` : `寶箱還差 ${CHEST_COST-coins} 金幣`;
  const progress = series ? {value:series.wins,max:2} : next ?? {value:1,max:1};
  const lead = item.items.find(i=>i.kind==="avatar") ?? item;
  return <>
    <button type="button" className={compact ? "reward-road compact" : "reward-road"} data-grade={item.rarity}
      onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" title="查看獎勵之路">
      {compact && <Thumbnail item={lead} size={38}/>}
      <span>
        <small><strong>{next ? (next.owed ? "待解鎖 " : "下一階 ") + item.target : "全獎勵已解鎖"} · {compact ? lead.name : item.rarity}</strong>
          <b>{compact ? chest : "獎勵之路"} ›</b>
        </small>
        {!compact && <span className="road-prizes">{item.items.map(i=><span key={i.id}>
          <Thumbnail item={i} size={56}/>{i.name}<small>{labels[i.kind]}</small>
        </span>)}</span>}
        {next && <small>{next.requirement}{!compact && !next.owed && <span>{progress.value}/{progress.max} {series ? "勝" : "喵力"}</span>}</small>}
        <progress aria-label={series ? "晉級賽勝場" : "段位喵力進度"} value={progress.value} max={progress.max}/>
      </span>
    </button>
    <dialog ref={dialog} className="road-dialog" aria-label="獎勵之路">
      <header><strong>獎勵之路</strong><button type="button" onClick={()=>dialog.current?.close()}>關閉</button></header>
      <p>達到段位自動解鎖，掉段永久保留。<br/>可在「戰績 → 收藏」換上。</p>
      {rankRewards.map(t => <Fragment key={t.id}><p className="road-tier">{t.tier.zh}<span>多益約 {t.tier.toeic} · {served[t.tier.id]}</span></p>
      {t.tier.id==="diamond" && <p className="road-long"><b>長聽力登場</b><br/>預測多益到 850 分，積分對戰開始出現一段三題的長聽力。</p>}
      {t.tier.id==="master" && <p className="road-long"><b>閱讀文章登場</b><br/>大師貓以下的積分對戰只出短題。到了大師貓開始出現文章，讀完每答對一題多 {READING_LP} 喵力；不想讀可以跳過，換一題短題，不扣分。想先練，主畫面的「閱讀模式」隨時可以讀。</p>}
      {t.items.map(r => <div key={r.id} data-grade={r.rarity}>
        <Thumbnail item={r} size={44}/>
        <span>{r.name} · {r.rarity}<small>{labels[r.kind]} · {r.condition}</small></span>
        <b>{r.test(p) || p.inventory?.includes(r.id) ? "✓ 已取得" : t === item ? "下一階" : "未取得"}</b>
      </div>)}
      {GEAR.filter(g => g.rank === t.step).map(g => <div key={g.id} data-grade={t.rarity}>
        <span className="road-art" style={{width:44,height:44}} aria-hidden="true"><OutfitArt id={g.id} size={44}/></span>
        <span>{g.name} · {t.rarity}<small>貓咪服裝 · {t.condition} · 在「養貓」換上</small></span>
        <b>{gearOwned(p, g.id) ? "✓ 已取得" : t === item ? "下一階" : "未取得"}</b>
      </div>)}</Fragment>)}
    </dialog>
  </>;
}

// Children are the buttons that open what was just earned.
export function MatchRewards({p, earned, skip=false, showDelta=true, children}:{p:Progress; earned:Earnings; skip?:boolean; showDelta?:boolean; children?:ReactNode}) {
  const reduce = useReducedMotion();
  const near = closestAchievement(p);
  const score = scoreRange(p);
  const coins = p.coins ?? 0;
  const pool = chestPool(p).length;
  const boxes = Math.min(pool,Math.floor(coins/CHEST_COST));
  const fill = (n:number) => n >= pool*CHEST_COST ? CHEST_COST : n%CHEST_COST;
  const old = Math.max(0,coins-earned.coins);
  const end = fill(coins);
  const frames = end < fill(old) ? [fill(old),CHEST_COST,0,end] : [fill(old),end];
  // Lead with the ones that have something to show.
  const pictured = (kind: string) => Number(kind==="avatar" || kind==="theme" || kind==="badge" || kind==="frame");
  const loot = earned.unlocks.flatMap(id => COLLECTION.find(i=>i.id===id) ?? [])
    .sort((a,b) => pictured(b.kind)-pictured(a.kind));
  const awards = earned.unlocks.flatMap(id => ACHIEVEMENTS.find(([key])=>key===id)?.[1] ?? []);
  return <section className="earnings" role="status">
    <div><strong>金幣 +{earned.coins}</strong><b>預測多益 {score.label}{score.needed ? "" : score.preliminary ? "（初估）" : showDelta && `（本場 ${earned.score>=0?"+":""}${earned.score}）`}</b></div>
    <small>{!pool ? `持有 ${coins} 金幣 · 寶箱已集滿` : boxes ? `可開 ${boxes} 個寶箱` : `再 ${CHEST_COST-end} 金幣開下一個寶箱`}</small>
    <div className="coin-track" role="progressbar" aria-label="下一箱進度" aria-valuenow={end} aria-valuemax={CHEST_COST}>
      <motion.i initial={{width:(skip || reduce ? end : fill(old))/CHEST_COST*100+"%"}} animate={{width:(skip || reduce ? [end] : frames).map(n=>n/CHEST_COST*100+"%")}}
        transition={{duration:skip || reduce ? 0 : .85, times:frames.length===4 && !skip && !reduce ? [0,.52,.53,1] : undefined}}/>
    </div>
    {Children.toArray(children).length > 0 && <div className="earn-actions">{children}</div>}
    {!!loot.length && <div className="new-loot"><strong>✦ 新收藏</strong>
      {loot.slice(0,4).map(i => { const prize = rankItems.find(r=>r.id===i.id);
        return <span key={i.id}>{prize ? <Thumbnail item={prize} size={44}/> : (i.kind==="avatar" || i.kind==="frame" || i.kind==="badge") && <ItemArt item={i} size={44} gear={p.equipped}/>}<small>{i.name}</small></span>; })}
      {loot.length>4 && <small>等 {loot.length} 件</small>}</div>}
    {!!awards.length && <small className="new-awards">🏅 達成成就 · {awards.slice(0,2).join("、")}{awards.length>2 && ` 等 ${awards.length} 項`}</small>}
    {!awards.length && near && <small>最接近的成就 · {near.name}（{near.value}/{near.goal}）</small>}
  </section>;
}
