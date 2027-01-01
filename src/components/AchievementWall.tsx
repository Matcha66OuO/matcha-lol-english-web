import { Check, ChevronRight, Gift } from "lucide-react";
import { useState } from "react";
import { COLLECTIBLES, MODE_REWARDS, modesTried, SUMMITS, summitsReached, type GameMode } from "../engine/duel";
import { achievementPages, exclusiveFor, nextModeReward, rewardFor, summitOf, tierFor, type AchievementCard } from "../engine/profile";
import type { Equipped, Progress } from "../types";
import { ItemArt, KIND_LABEL } from "./ItemArt";
import { RewardRoad } from "./RewardRoad";
import { Action } from "./ui";
import "./collection.css";

const HINT: Record<string, string> = {
  "close-win": "以 10 分內的差距贏得對戰", "night-duel": "凌晨 0 至 3 點完成對戰", "perfect-duel": "整場答對並獲勝",
  "grammar-80": "各考點至少 5 題，正確率達 80%", "rise-100": "和第一次考的估分比；聽力或閱讀寫不到一半的不算",
  "final-comeback": "最後一題前落後，答對後反超",
};
const prizeOf = (id: string) => COLLECTIBLES.find(item => item.achievement === id);
const short = (goal: number) => goal.toLocaleString("en-US");

function Card({ card, gear, locked, onClaim }: { card: AchievementCard; gear?: Partial<Equipped>; locked: boolean; onClaim: (id: string) => void }) {
  const { awards, ready, now } = card;
  // A waiting reward is what the card is about, before the next goal.
  const shown = ready[0] ?? now;
  const prize = prizeOf(shown.id);
  const extra = exclusiveFor(shown.id);
  const gold = ready.reduce((sum, award) => sum + rewardFor(award.id), 0);
  return <article data-tier={tierFor(shown.id)} data-plain={!prize || undefined} className={`feat award ${ready.length ? "ready" : ""}`}>
    {prize && <span className="award-art" data-locked={!shown.done || undefined}><ItemArt item={prize} size={58} gear={gear} locked={!shown.done}/></span>}
    <div className="award-body">
      <strong>{shown.name}</strong>
      {HINT[shown.id] && <small>{HINT[shown.id]}</small>}
      {extra.map(label => <small className="exclusive" key={label}>{label}</small>)}
      {!shown.done && <div className="award-bar"><progress value={shown.ratio} max={1} aria-label={shown.name}/><span>{short(shown.value)} / {short(shown.goal)}</span></div>}
    </div>
    {!ready.length && <span className="reward">{shown.done ? "已領取" : `🪙 ${rewardFor(shown.id)}`}</span>}
    {awards.length > 1 && <ol className="award-steps" aria-label={`${card.name}：完成 ${card.done} / ${awards.length} 階`}>
      {awards.map(award => <li key={award.id} data-done={award.done || undefined} data-now={award.id === now.id && !award.done || undefined}>
        {award.done && <Check size={12}/>}{Number(award.id.split("-")[1]) ? short(Number(award.id.split("-")[1])) : award.name.replace("晉級", "")}</li>)}</ol>}
    {ready.length > 0 && <button type="button" disabled={locked} onClick={() => ready.forEach(award => onClaim(award.id))}>領取 +{gold} 金幣</button>}
  </article>;
}

// The two prizes for playing every mode at least a little.
const ALLROUND = COLLECTIBLES.filter(item => item.id === "title-allround" || item.id === "frame-hex");
const TICKET: Record<GameMode, string> = { ranked: "贏一場", drill: "答對 30 題", brawl: "玩 3 場", read: "讀懂 1 篇", exam: "考完 1 回", king: "打倒 1 隻" };

function AllRound({ p, open }: { p: Progress; open: (id: string) => void }) {
  const tried = modesTried(p);
  const names = new Map(achievementPages(p).map(page => [page.id, page.name]));
  return <section className="allround">
    <header><ItemArt item={ALLROUND.find(item => item.kind === "frame")!} size={92} gear={p.equipped}/>
      <div><strong>六個模式都玩過 {tried.length} / 6</strong><small>{tried.length === 6 ? "已經拿到" : "集滿送"}稱號「全能貓」和特效框「六芒全能框」</small></div></header>
    <ul>{(Object.keys(MODE_REWARDS) as GameMode[]).map(mode => {
      const done = tried.includes(mode);
      return <li key={mode} data-done={done || undefined}><button type="button" onClick={() => open(mode)}>
        {done ? <Check size={16}/> : <i/>}<span><b>{names.get(mode)}</b><small>{TICKET[mode]}</small></span></button></li>;
    })}</ul>
  </section>;
}

const MODES = Object.keys(SUMMITS) as GameMode[];
const PEAK = COLLECTIBLES.find(item => item.id === "frame-summit")!;
// While a duel result is hidden, a new streak must not give it away.
const bestOf = (p: Progress, mode: GameMode, locked: boolean) => locked && mode === "ranked" ? "結算後顯示" : summitOf(p, mode).best;

// The hardest goal of every mode at a glance.
function Summits({ p, locked, open }: { p: Progress; locked: boolean; open: (id: string) => void }) {
  const lit = summitsReached(p), names = new Map(achievementPages(p).map(page => [page.id, page.name]));
  const count = lit.filter(Boolean).length;
  return <section className="summits">
    <header><ItemArt item={PEAK} size={92} gear={p.equipped}/>
      <div><strong>最高挑戰 {count} / 6</strong><small>完成一個就拿到「{PEAK.name}」，每多完成一個再亮一顆寶石，六顆全亮會升起太陽。</small></div></header>
    <ul>{MODES.map((mode, i) => <li key={mode} data-done={lit[i] || undefined}><button type="button" onClick={() => open(mode)}>
      <i data-gem={i}/><span><b>{names.get(mode)}</b><small>{SUMMITS[mode].short}</small><small className="summit-best">最佳：{bestOf(p, mode, locked)}</small></span></button></li>)}</ul>
  </section>;
}

function Summit({ p, mode, locked, onClaim }: { p: Progress; mode: GameMode; locked: boolean; onClaim: (id: string) => void }) {
  const { id, name, rule, done, ratio, ready, prize } = summitOf(p, mode);
  const secret = locked && mode === "ranked";
  return <section className="summit" data-done={done || undefined} aria-label="最高挑戰">
    <header><i data-gem={MODES.indexOf(mode)} aria-hidden="true"/><div><small>最高挑戰{done && "・已完成"}</small><strong>{name}</strong></div>
      <span className="reward">{done && !ready ? "已領取" : `🪙 ${rewardFor(id)}`}</span></header>
    <p>{rule}</p>
    <div className="summit-record"><span>我的最佳紀錄<b>{bestOf(p, mode, locked)}</b></span>{!secret && <progress value={ratio} max={1} aria-label={name}/>}</div>
    <p className="summit-prize">獎勵：傳說稱號「{prize.name}」，並點亮「{PEAK.name}」的一顆寶石</p>
    {ready && <button type="button" disabled={locked} onClick={() => onClaim(id)}>領取 +{rewardFor(id)} 金幣</button>}
  </section>;
}

// What a mode gives apart from gold, earned or not.
function Shelf({ p, mode, ids }: { p: Progress; mode?: GameMode; ids: string[] }) {
  const items = COLLECTIBLES.filter(item => item.achievement && ids.includes(item.achievement));
  if (!items.length) return null;
  const owned = items.filter(item => item.test(p) || p.inventory?.includes(item.id));
  const next = mode && mode !== "ranked" && nextModeReward(p, mode);
  const title = <><strong>{mode ? "這個模式送的收藏" : "養成習慣送的收藏"}</strong><small>{owned.length} / {items.length}</small></>;
  const list = <ul>{items.map(item => <li key={item.id} data-locked={!owned.includes(item) || undefined}>
      <ItemArt item={item} size={54} gear={p.equipped} locked={!owned.includes(item)}/><small>{item.name}<span>{KIND_LABEL[item.kind]}</span></small></li>)}</ul>;
  // Sixteen pictures would push the goals off the screen.
  if (items.length > 8) return <details className="award-shelf"><summary>{title}</summary>{list}</details>;
  return <section className="award-shelf"><header>{title}</header>{list}
    {next && <p>下一個獎勵：{next.name ? `${next.kind}「${next.name}」` : `${rewardFor(next.id)} 金幣`}，{short(next.value)} / {short(next.goal)} {next.unit}</p>}
    {mode === "king" && <p>每隻魔王另外有自己的收藏，在「魔王對決」裡打倒牠就能慢慢集齊。</p>}
  </section>;
}

/** One page per mode. `locked` holds the claims back while a duel result is still hidden. */
export function AchievementWall({ p, locked = false, start = "all", onClaim, onClaimAll }: {
  p: Progress; locked?: boolean; start?: string; onClaim: (id: string) => void; onClaimAll: () => void;
}) {
  const [open, setOpen] = useState(start);
  const pages = achievementPages(p);
  const page = pages.find(entry => entry.id === open);
  const cards = pages.flatMap(entry => entry.cards);
  const ready = cards.flatMap(card => card.ready);
  const total = pages.reduce((sum, entry) => sum + entry.total, 0), done = pages.reduce((sum, entry) => sum + entry.done, 0);
  // The hardest goals have their own list, and 700 of 860 points is not nearly there.
  const top: string[] = Object.values(SUMMITS).map(goal => goal.id);
  const near = cards.filter(card => !top.includes(card.now.id) && !card.ready.length && !card.now.done && card.now.value > 0)
    .sort((a, b) => b.now.ratio - a.now.ratio || a.now.goal - a.now.value - (b.now.goal - b.now.value)).slice(0, 3);
  const mode = page && page.id in MODE_REWARDS ? page.id as GameMode : undefined;
  // The hardest goal has its own place above the list.
  const listed = (page?.cards ?? []).filter(entry => !mode || entry.now.id !== SUMMITS[mode].id);
  const card = (entry: AchievementCard) => <Card key={entry.name} card={entry} gear={p.equipped} locked={locked} onClaim={onClaim}/>;
  const left = listed.filter(entry => !entry.finished), over = listed.filter(entry => entry.finished);
  // A long page folds the feats that need one special match and have not begun.
  const feats = left.filter(entry => entry.awards.length === 1 && !entry.ready.length && !entry.now.value);
  const folded = feats.length > 6 ? feats : [], live = left.filter(entry => !folded.includes(entry));
  return <div className="award-wall">
    {ready.length > 0 && <Action className="action-primary award-all" disabled={locked} onClick={onClaimAll}>
      <Gift size={18}/>待領獎勵 {ready.length} 項 · 全部領取 +{ready.reduce((sum, award) => sum + rewardFor(award.id), 0)} 金幣</Action>}
    <div className="award-pages" role="group" aria-label="成就分類">
      {[{ id: "all", name: "總覽", done, total, ready: 0 }, ...pages].map(entry => <button type="button" key={entry.id} aria-pressed={open === entry.id}
        onClick={() => setOpen(entry.id)}><strong>{entry.name}</strong><small>{entry.done} / {entry.total}</small>
        {entry.ready > 0 && <i aria-label={`${entry.ready} 項可領`}>{entry.ready}</i>}</button>)}
    </div>
    {!page ? <>
      <AllRound p={p} open={setOpen}/>
      <Summits p={p} locked={locked} open={setOpen}/>
      {near.length > 0 && <><h3 className="achievement-group">快完成了</h3><div className="award-list">{near.map(card)}</div></>}
      {!near.length && <p className="panel-note">選一個模式，看看可以拿到什麼。<ChevronRight size={13}/></p>}
    </> : <>
      {page.id === "ranked" && <RewardRoad p={p}/>}
      {mode && <Summit p={p} mode={mode} locked={locked} onClaim={onClaim}/>}
      <Shelf key={page.id} p={p} mode={mode} ids={page.cards.flatMap(entry => entry.awards.map(award => award.id))}/>
      <div className="award-list">{live.map(card)}</div>
      {folded.length > 0 && <details className="odds-detail"><summary>單場挑戰 {folded.length} 項</summary><div className="award-list">{folded.map(card)}</div></details>}
      {over.length > 0 && <details className="odds-detail"><summary>已完成 {over.length} 項</summary><div className="award-list">{over.map(card)}</div></details>}
    </>}
  </div>;
}
