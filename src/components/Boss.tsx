import { useContext, useEffect, useRef, useState } from "react";
import { ChevronRight, Crosshair, Gift, Lock, Swords } from "lucide-react";
import type { Progress } from "../types";
import { BOSS_GOLD, BOSS_HP, bossStatus, DAILY_FULL, HALF_GOLD, HIT, nextVisit } from "../engine/boss";
import { THEME_SIZE } from "../engine/bossDrill";
import { BOSS_BY_ID, BOSSES, beaten, TIERS, tierOf } from "../engine/bosses";
import { GEAR } from "../engine/cat";
import type { Collectible } from "../engine/duel";
import { scoreRange } from "../engine/predictedScore";
import { playSound } from "../engine/sfx";
import { weekReview } from "../engine/weekly";
import { AvatarSkin } from "./AvatarSkin";
import { BossArt } from "./BossArt";
import { JourneyActions } from "./journeyActions";
import { MatchaCat } from "./MatchaCat";
import { Sheet } from "./Sheet";
import { Action, Meter } from "./ui";
import "./cat.css";
import "./boss.css";

const number = (value: number) => value.toLocaleString("en-US");
const Health = ({ percent, name }: { percent: number; name: string }) =>
  <Meter className="boss-hp" label={`${name}的血量`} value={percent}/>;
const clock = (days: number) => days > 1 ? `本週剩 ${days} 天` : "本週最後一天";

export function BossStrip({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions);
  const { boss, dead, chest, line, left, percent, days, active, again, met, then } = bossStatus(p, at);
  return <button type="button" className="boss-strip" data-side={boss.side} data-ready={!!chest || undefined} aria-haspopup="dialog"
    onClick={() => chest ? actions?.openGift("weekly") : actions?.openBoss()}>
    <span className="boss-frame"><BossArt id={boss.id} size={92} mood={dead ? "down" : undefined}/></span>
    <span className="boss-strip-text">
      <span className="boss-name"><strong>{boss.name}</strong><b>{!active ? "請確認裝置日期" : dead ? "本週已打倒" : `本月魔王 · ${clock(days)}`}</b></span>
      <em>「{line}」</em>
      <Health percent={percent} name={boss.name}/>
      <small>{chest ? <b className="boss-claim"><Gift size={15}/>{chest.id === boss.id ? "打倒了！開每週寶箱" : `開上次「${BOSS_BY_ID.get(chest.id)?.name}」的寶箱`}</b>
        : dead ? !again ? `下週一換「${then.name}」登場` : met < 2 ? `下週一再打倒，升${TIERS[met + 2]}框` : "下週一補滿血再來" : `血量 ${number(left)} / ${number(BOSS_HP)}`}</small>
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}

// Results: what this round took off the boss. Shown win or lose.
export function BossHit({ p, at, hit = 0 }: { p: Progress; at: number; hit?: number }) {
  const actions = useContext(JourneyActions);
  const { boss, dead, chest, left, percent, tired } = bossStatus(p, at);
  if (dead && !hit && !chest) return null;
  return <section className="boss-hit" data-side={boss.side}>
    <BossArt id={boss.id} size={50} mood={dead ? "down" : hit ? "hurt" : undefined} still={!hit}/>
    <div>
      <span><strong>{boss.name}{dead ? "倒下了！" : ""}</strong>{hit > 0 && <b>−{number(hit)}</b>}</span>
      <Health percent={percent} name={boss.name}/>
      <small>{dead ? "每週寶箱和特效框到手" : `還剩 ${number(left)}${tired ? " · 今天打夠了，之後傷害剩三分之一" : ""}`}</small>
    </div>
    {chest && actions && <button type="button" className="boss-claim" onClick={() => actions.openGift("weekly")}><Gift size={15}/>開寶箱</button>}
  </section>;
}

const hits: [string, number][] = [
  ["當天第一場對戰", HIT.match + HIT.opener], ["之後每場對戰", HIT.match], ["完成今日戰役", HIT.campaign], ["答對一題", HIT.right],
  ["答對本月主題，再加", HIT.theme], ["弱點往前一步", HIT.step], ["攻克一個弱點", HIT.mastery], ["複習一張單字卡", HIT.card], ["單字亂鬥答對一個字", HIT.brawl],
];
const pages = ["這一隻", "魔王圖鑑", "怎麼打"] as const;

function Fight({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions)!;
  const status = bossStatus(p, at);
  const { boss, dead, next, met, today, tired, fled, again, then } = status;
  const grade = dead ? Math.max(1, tierOf(p.trophies, boss.id)) as 1 | 2 | 3 : next;
  const week = weekReview(p, at);
  // About what one match a day takes off.
  const pace = Math.ceil(status.left / 2900), days = status.days;
  const change = (n: number, unit: string) => n ? (n > 0 ? "+" : "") + n + " " + unit : "持平";
  return <>
    <article className="boss-prize">
      <AvatarSkin id={p.equipped?.avatar} frame={`frame-boss-${boss.id}`} size={74} tier={grade} label={`${boss.frame}預覽`}/>
      <div><strong>{boss.frame} · {TIERS[grade]}</strong>
        {!dead && !met && <small>還有稱號「{boss.honor}」和徽章</small>}
        <small>{dead ? "已經到手，到「戰績 → 收藏」換上" : met >= 3 ? "已經是金框，打倒仍有每週寶箱" : met ? `再打倒一次，從${TIERS[met]}升${TIERS[met + 1]}` : boss.look}</small></div>
    </article>
    <ul className="boss-loot">
      <li data-done={dead || status.run.hurt * 2 >= BOSS_HP || undefined}><b>打掉一半</b>{HALF_GOLD} 金幣</li>
      <li data-done={dead || undefined}><b>打倒</b>每週寶箱：{BOSS_GOLD} 金幣＋1 件稀有以上收藏</li>
    </ul>
    {!dead && <Action className="boss-drill" onClick={() => actions.themeDrill(boss.id)}><Crosshair size={17}/>練本月主題「{boss.topic}」{THEME_SIZE} 題</Action>}
    <p className="boss-note">{dead ? again ? `下週一牠會補滿血再來，這個月還能打倒 ${again} 次。${met < 2 ? "再打倒一次，框會升級。" : ""}` : `這個月打完了，下週一換「${then.name}」。${boss.name}${nextVisit(boss.id, at)}再來。` : <>今天打掉 {number(today)}。{tired ? "今天打夠了，之後傷害剩三分之一，明天再來。" : pace <= days ? `每天打一場，大約 ${pace} 天後會倒。` : again ? "這週有點趕。沒打倒也沒關係，下週一牠補滿血再來。" : "這是牠這個月最後一週，多練幾場還有機會。"}</>}
      {fled && <> 上個月的{fled.name}逃走了，{nextVisit(fled.id, at)}會再來。</>}</p>
    <p className="boss-week"><strong>本週進步</strong>答題 {week.played} 題，攻克 {week.mastered} 個弱點。預測分{scoreRange(p).preliminary ? "初步估計中" : change(week.score, "分")}，排位{change(week.step, "階")}。</p>
  </>;
}

function Album({ p, at }: { p: Progress; at: number }) {
  const total = beaten(p.trophies);
  const { run } = bossStatus(p, at);
  const gear = GEAR.filter(item => item.bosses);
  return <>
    <p className="boss-note">打倒過 {total} / {BOSSES.length} 隻。一個月一隻，同一隻打倒第二次升銀框，第三次升金框。</p>
    <div className="boss-album">{BOSSES.map(boss => {
      const tier = tierOf(p.trophies, boss.id), now = run.id === boss.id;
      return <article key={boss.id} data-tier={tier} data-now={now || undefined}>
        {tier ? <AvatarSkin id={p.equipped?.avatar} frame={`frame-boss-${boss.id}`} size={62}/> : <BossArt still id={boss.id} size={76}/>}
        <strong>{boss.name}</strong>
        <small>{now ? "本月登場" : tier === 3 ? "金框達成" : `${nextVisit(boss.id, at)}登場`}</small></article>;
    })}</div>
    <strong>打倒不同的魔王，Matcha 有新造型</strong>
    <ul className="boss-gear">{gear.map(item => <li key={item.id} data-locked={total < item.bosses! || undefined}>
      <MatchaCat still form={1} wear={item.slot === "scene" ? {} : { [item.slot]: item.id }} size={46}/>
      <span>{item.name}</span><small>{total >= item.bosses! ? "已解鎖" : <><Lock size={11}/>{item.bosses} 隻</>}</small></li>)}</ul>
    <small>打倒全部 6 隻職場魔王得到稱號「職場生存王」，全部 6 隻電競魔王得到「討伐隊長」。</small>
  </>;
}

function How() {
  return <>
    <p className="boss-note">不用另外找時間打。你平常的練習都會扣魔王的血，答錯和輸掉都不會補血。</p>
    <dl className="cat-earn boss-hits">{hits.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>−{number(value)}</dd></div>)}</dl>
    <p className="boss-note">每天前 {number(DAILY_FULL)} 點傷害全算，之後算三分之一。每天來一下，比一次衝完有用。</p>
    <p className="boss-note">魔王一個月一隻。每週一牠會補滿血，所以每週都能打倒一次、開一個寶箱。沒打倒不會扣你任何東西，錯過的明年同一個月再來。寶箱忘了開也會幫你留著。</p>
  </>;
}

export function BossPage({ p, at, close }: { p: Progress; at: number; close: () => void }) {
  const actions = useContext(JourneyActions)!;
  const [page, turn] = useState(0);
  const { boss, dead, chest, line, left, percent, days, active } = bossStatus(p, at);
  return <Sheet title="每月魔王" close={close}>
    <div className="boss-page" data-side={boss.side}>
      <div className="boss-stage">
        <span className="cat-bubble">{line}</span>
        <BossArt id={boss.id} size={176} mood={dead ? "down" : undefined}/>
      </div>
      <div className="boss-title"><span><strong>{boss.name}</strong><small>{boss.title}</small></span><b>{!active ? "請確認裝置日期" : dead ? "本週已打倒" : clock(days)}</b></div>
      <Health percent={percent} name={boss.name}/>
      <small className="boss-count"><span>{number(left)} / {number(BOSS_HP)}</span>{boss.side === "office" ? "職場魔王" : "電競魔王"}</small>
      {chest && <Action className="action-primary claim-glow" onClick={() => actions.openGift("weekly")}><Gift size={18}/>開每週寶箱</Action>}
      <div className="quest-tabs cat-tabs" role="group" aria-label="魔王頁面">{pages.map((label, i) =>
        <button key={label} type="button" aria-pressed={page === i} onClick={() => turn(i)}>{label}</button>)}</div>
      {page === 0 ? <Fight p={p} at={at}/> : page === 1 ? <Album p={p} at={at}/> : <How/>}
    </div>
  </Sheet>;
}

// Plays after the save already holds everything, so closing early loses nothing.
export type BossWin = { id: string; coins: number; item?: Collectible };
export function BossDown({ win, p, close, onEquip }: { win: BossWin; p: Progress; close: () => void; onEquip: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, reveal] = useState(false);
  const boss = BOSS_BY_ID.get(win.id)!;
  const trophy = p.trophies?.[win.id];
  const tier = Math.max(1, tierOf(p.trophies, win.id)) as 1 | 2 | 3;
  const total = beaten(p.trophies);
  const gear = trophy?.kills === 1 ? GEAR.find(item => item.bosses === total) : undefined;
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    void playSound("battle");
    const timer = window.setTimeout(() => { reveal(true); void playSound("rankUp"); },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1300);
    return () => { window.clearTimeout(timer); node?.close(); };
  }, []);
  return <dialog ref={dialog} className="cat-ceremony boss-down" data-side={boss.side} aria-label={`打倒${boss.name}`} data-shown={shown || undefined}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="cat-rays" aria-hidden="true"/>
    <div className="cat-ceremony-body">
      <p className="cat-ceremony-tag">{shown ? `打倒${boss.name}！` : "最後一擊…"}</p>
      {!shown ? <div className="boss-falling"><BossArt id={win.id} size={210} mood="hurt"/></div> : <>
        <div className="boss-won"><AvatarSkin id={p.equipped?.avatar} frame={`frame-boss-${win.id}`} size={150} label={boss.frame}/></div>
        <h2><b>{boss.frame} · {TIERS[tier]}</b></h2>
        <p className="cat-ceremony-name">「{boss.lines.beat}」</p>
        <ul className="cat-loot">
          <li><span aria-hidden="true">🪙</span>+{win.coins} 金幣</li>
          {win.item && <li>{win.item.kind === "avatar" ? <AvatarSkin id={win.item.id} size={50}/> : win.item.kind === "frame" ? <AvatarSkin id={p.equipped?.avatar} frame={win.item.id} size={40}/>
            : <span aria-hidden="true">🎁</span>}{win.item.name}</li>}
          {trophy?.kills === 1 && <li><BossArt still id={win.id} size={50}/>{boss.name}徽章</li>}
          {trophy?.kills === 1 && <li><span aria-hidden="true">🏅</span>稱號「{boss.honor}」</li>}
          {gear && <li><MatchaCat still form={1} wear={gear.slot === "scene" ? {} : { [gear.slot]: gear.id }} size={46}/>{gear.name}</li>}
        </ul>
        <div className="cat-ceremony-actions"><Action onClick={close}>收下</Action>
          <Action className="action-primary" onClick={onEquip}><Swords size={17}/>換上這個框</Action></div>
      </>}
    </div>
  </dialog>;
}
