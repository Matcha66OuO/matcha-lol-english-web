import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Earnings, Progress } from "../types";
import { rankRewards, nextReward } from "../engine/rankRewards";
import { ACHIEVEMENTS, CHEST_COST, chestPool, COLLECTIBLES } from "../engine/duel";
import { closestAchievement } from "../engine/profile";
import { predictedScore } from "../engine/study";
import { RankCrest } from "./RankCrest";
import "./rewards.css";

export function RewardRoad({p}:{p:Progress}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const next = nextReward(p);
  const series = next && p.rank.promo?.targetStep === next.reward.step ? p.rank.promo : null;
  const item = next?.reward ?? rankRewards.at(-1)!;
  return <>
    <button type="button" className="reward-road" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
      <RankCrest tier={item.tier.id} className="reward-crest"/>
      <span><small>下一階獎勵預告 <b>獎勵之路 ›</b></small>
        <strong data-grade={item.rarity}>{item.name} · {item.rarity}</strong>
        {series ? <progress aria-label="晉級賽勝場" value={series.wins} max={2}/>
          : <progress aria-label="段位 LP 進度" value={next?.value ?? 1} max={next?.max ?? 1}/>}
        {next ? `${item.target} · ${next.requirement}` : "全套戰徽已解鎖"}</span>
    </button>
    <dialog ref={dialog} className="road-dialog" aria-label="獎勵之路">
      <header><strong>獎勵之路</strong><button type="button" onClick={()=>dialog.current?.close()}>關閉</button></header>
      <p>達到段位自動解鎖，掉段永久保留。<br/>可在「寶箱收藏 → 徽章」裝備。</p>
      {rankRewards.map(r => <div key={r.id} data-grade={r.rarity}>
        <RankCrest tier={r.tier.id} className="reward-crest"/>
        <span>{r.name} · {r.rarity}<small>{r.condition}</small></span>
        <b>{r.test(p) || p.inventory?.includes(r.id) ? "✓ 已取得" : r === item ? "下一階" : "未取得"}</b>
      </div>)}
    </dialog>
  </>;
}

export function MatchRewards({p, earned, skip=false, showDelta=true}:{p:Progress; earned:Earnings; skip?:boolean; showDelta?:boolean}) {
  const reduce = useReducedMotion();
  const near = closestAchievement(p);
  const coins = p.coins ?? 0;
  const pool = chestPool(p).length;
  const boxes = Math.min(pool,Math.floor(coins/CHEST_COST));
  const fill = (n:number) => n >= pool*CHEST_COST ? CHEST_COST : n%CHEST_COST;
  const old = Math.max(0,coins-earned.coins);
  const end = fill(coins);
  const frames = end < fill(old) ? [fill(old),CHEST_COST,0,end] : [fill(old),end];
  const names = earned.unlocks.map(id => COLLECTIBLES.find(i=>i.id===id)?.name ??
    ACHIEVEMENTS.find(([key])=>key===id)?.[1]).filter(Boolean);
  return <section className="earnings" role="status">
    <div><strong>金幣 +{earned.coins}</strong><b>TOEIC 預估 {predictedScore(p.abilities).total}{showDelta && `（${earned.score>=0?"+":""}${earned.score}）`}</b></div>
    <small>寶箱 · 持有 {coins} 金幣 {boxes>0 && ` · 可開 ${boxes} 箱`}
      {boxes < pool ? ` · 再 ${CHEST_COST-end} 枚開下一箱` : pool ? " · 足夠開完" : " · 已集滿"}</small>
    <div className="coin-track" role="progressbar" aria-label="下一箱進度" aria-valuenow={end} aria-valuemax={CHEST_COST}>
      <motion.i initial={{width:(skip || reduce ? end : fill(old))/CHEST_COST*100+"%"}} animate={{width:(skip || reduce ? [end] : frames).map(n=>n/CHEST_COST*100+"%")}}
        transition={{duration:skip || reduce ? 0 : .85, times:frames.length===4 && !skip && !reduce ? [0,.52,.53,1] : undefined}}/>
    </div>
    {!!names.length && <strong className="new-loot">✦ 新解鎖 · {names.join("、")}</strong>}
    {near && <small>最接近的成就 · {near.name}{near.id==="streak-10" ? "・連勝鳳凰頭像" : ""}（{near.value}/{near.goal}）</small>}
  </section>;
}
