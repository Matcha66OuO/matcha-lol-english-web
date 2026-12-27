import { useContext, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Lock, Sparkles } from "lucide-react";
import type { Progress } from "../types";
import { localDay } from "../engine/activity";
import { campaign } from "../engine/campaign";
import { FORMS, GEAR, SLOTS, type Slot } from "../engine/cat";
import { DAILY_FULL, gearOwned, growthOf, growthStatus, nextTreat, type LevelReward, XP } from "../engine/growth";
import { playSound } from "../engine/sfx";
import { AvatarSkin } from "./AvatarSkin";
import { JourneyActions } from "./journeyActions";
import { CatRoom, MatchaCat, type CatMood } from "./MatchaCat";
import { Sheet } from "./Sheet";
import { Action, Meter } from "./ui";
import "./cat.css";

const treatName = (reward: LevelReward) => reward.form ? `變身「${FORMS[reward.form].name}」`
  : reward.gear[0]?.name ?? reward.items[0]?.name ?? `第 ${reward.star} 顆覺醒星`;
const Stars = ({ count }: { count: number }) => count > 0 && <span className="cat-stars" role="img" aria-label={`覺醒 ${count} 星`}>
  {count > 5 ? `★×${count}` : "★".repeat(count)}</span>;

// Asleep until the first answer of the day, and pleased once the day is done.
function today(p: Progress, at: number) {
  const { day, today } = growthOf(p);
  const awake = day === localDay(at) && today > 0;
  const { step } = campaign(p, at);
  const mood: CatMood = !awake ? "asleep" : step === "done" ? "happy" : "calm";
  const line = !awake ? "呼嚕…答一題就會醒來" : step === "review" ? "先熱身，我陪你" : step === "battle" ? "換主戰了，上場！" : "今天練得真好，明天見";
  return { mood, line, used: awake ? today : 0 };
}

export function MatchaStrip({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions);
  const cat = growthStatus(p);
  const { mood, line } = today(p, at);
  const treat = nextTreat(cat.level);
  return <button type="button" className="cat-strip" data-ready={cat.waiting > 0 || undefined} aria-haspopup="dialog"
    onClick={() => actions?.openMatcha(cat.waiting > 0)}>
    <CatRoom scene={cat.wear.scene}><MatchaCat form={cat.form} wear={cat.wear} mood={cat.waiting ? "happy" : mood} size={92}/></CatRoom>
    <span className="cat-strip-text">
      <span className="cat-name"><b>Lv.{cat.level}</b><strong>Matcha</strong><Stars count={cat.stars}/></span>
      <em>{cat.waiting ? "升級了！快來看我" : line}</em>
      <Meter label="Matcha 經驗值" value={100 * cat.into / cat.need}/>
      <small>{cat.waiting ? <b className="cat-claim"><Sparkles size={14}/>領 {cat.waiting} 級獎勵</b>
        : <>還差 {cat.left} 經驗升級<br/>下個獎勵 Lv.{treat.level} {treatName(treat)}</>}</small>
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}

// Settlement and practice results: the level moves even when the rank does not.
export function MatchaGain({ p, xp }: { p: Progress; xp?: number }) {
  const actions = useContext(JourneyActions);
  const cat = growthStatus(p);
  return <section className="cat-gain">
    <MatchaCat form={cat.form} wear={cat.wear} mood={cat.waiting ? "happy" : "calm"} size={50}/>
    <div>
      <span><strong>Matcha Lv.{cat.level}</strong>{!!xp && <b>+{xp} 經驗</b>}</span>
      <Meter label="Matcha 經驗值" value={100 * cat.into / cat.need}/>
      <small>還差 {cat.left} 經驗升到 Lv.{cat.level + 1}</small>
    </div>
    {cat.waiting > 0 && actions && <button type="button" className="cat-claim" onClick={() => actions.claimLevels()}><Sparkles size={15}/>升級了！</button>}
  </section>;
}

const pages = ["換裝", "成長路線", "怎麼升級"] as const;
const slots = ["form", "hat", "neck", "fur", "scene"] as const;
const earn: [string, string][] = [
  ["每答一題", `+${XP.answer}`], ["答對再加", `+${XP.correct}`], ["打完一場對戰", `+${XP.match}`], ["贏了再加", `+${XP.win}`],
  ["完成今日戰役", `+${XP.campaign}`], ["弱點往前一步", `+${XP.step}`], ["攻克一個弱點", `+${XP.mastery}`], ["複習一張單字卡", `+${XP.card}`], ["單字亂鬥每答對兩個字", "+1"],
];

function Wardrobe({ p }: { p: Progress }) {
  const actions = useContext(JourneyActions)!;
  const [slot, select] = useState<Slot | "form">("form");
  const cat = growthStatus(p);
  const { claimed, wear } = growthOf(p);
  const newest = FORMS.findLastIndex(form => form.level <= claimed);
  const options = slot === "form"
    ? FORMS.map((form, i) => ({ key: i as number | string | undefined, name: form.name, level: form.level as number, bosses: undefined as number | undefined, on: cat.form === i, choice: i === newest ? undefined : i }))
    : [{ key: undefined, name: SLOTS[slot].plain, level: 1, bosses: undefined, on: !wear[slot], choice: undefined },
      ...GEAR.filter(item => item.slot === slot).map(item => ({ key: item.id, name: item.name, level: item.level, bosses: item.bosses, on: wear[slot] === item.id, choice: item.id }))];
  return <>
    <div className="cat-slots" role="group" aria-label="換裝部位">{slots.map(id =>
      <button key={id} type="button" aria-pressed={slot === id} onClick={() => select(id)}>{id === "form" ? "造型" : SLOTS[id].name}</button>)}</div>
    <div className="cat-options">{options.map(option => {
      const owned = option.bosses ? gearOwned(p, String(option.key)) : option.level <= claimed;
      const look = slot === "form" ? {} : { [slot]: option.key };
      return <button key={option.key ?? "plain"} type="button" aria-pressed={option.on} disabled={!owned} data-locked={!owned || undefined}
        onClick={() => { actions.dress(slot, option.choice); void playSound("equip"); }}>
        {slot === "scene" ? <CatRoom scene={option.key as string | undefined}/>
          : <MatchaCat still form={slot === "form" ? option.key as number : cat.form} wear={look} size={68}/>}
        <span>{option.name}</span>
        <small>{owned ? option.on ? "使用中" : "可換" : <><Lock size={12}/>{option.bosses ? `打倒 ${option.bosses} 隻魔王` : `Lv.${option.level}`}</>}</small>
      </button>;
    })}</div>
  </>;
}

function Road({ p }: { p: Progress }) {
  const { level } = growthStatus(p);
  const { claimed } = growthOf(p);
  const ahead: LevelReward[] = [];
  for (let at = level; ahead.length < 6;) { const reward = nextTreat(at); ahead.push(reward); at = reward.level; }
  return <>
    <ol className="cat-forms">{FORMS.map((form, i) => <li key={form.level} data-locked={form.level > claimed || undefined}>
      <MatchaCat still form={i} size={52}/><b>Lv.{form.level}</b><small>{form.name}</small></li>)}</ol>
    <ul className="cat-road">{ahead.map(reward => <li key={reward.level}><b>Lv.{reward.level}</b>
      <span>{[...reward.form ? [treatName(reward)] : [], ...reward.star ? [`第 ${reward.star} 顆覺醒星`] : [], ...reward.gear.map(item => `${SLOTS[item.slot].name}・${item.name}`),
        ...reward.items.map(item => `${item.kind === "avatar" ? "頭像" : "特效框"}・${item.name}`)].join("、")}</span></li>)}</ul>
    <small>每升一級拿 20 金幣，每 10 級拿 200 金幣。這些造型只有升級拿得到，寶箱不會開出來。等級沒有上限：Lv.100 之後，每 50 級點亮一顆覺醒星。</small>
  </>;
}

function How({ used }: { used: number }) {
  return <>
    <dl className="cat-earn">{earn.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <p className="cat-today"><strong>今天 {Math.min(used, DAILY_FULL)} / {DAILY_FULL}</strong>每天前 {DAILY_FULL} 點全拿，之後算五分之一；攻克弱點永遠全拿。每天來一下，比一次衝很多划算。</p>
    <div className="cat-versus">
      <p><strong>Matcha 等級</strong>代表你練了多少。輸贏都會漲，永遠不會掉。</p>
      <p><strong>段位</strong>代表你現在多強。贏了上升，輸了可能下降。</p>
    </div>
    <small>等級不影響配對和題目難度，練得多不會讓題目突然變難。</small>
  </>;
}

export function MatchaPage({ p, at, close }: { p: Progress; at: number; close: () => void }) {
  const actions = useContext(JourneyActions)!;
  const [page, turn] = useState(0);
  const [pets, pet] = useState(0);
  const [petted, setPetted] = useState(false);
  const cat = growthStatus(p);
  const { mood, line, used } = today(p, at);
  useEffect(() => {
    if (!pets) return;
    const timer = window.setTimeout(() => setPetted(false), 1500);
    return () => window.clearTimeout(timer);
  }, [pets]);
  return <Sheet title="Matcha" close={close}>
    <div className="cat-page">
      <button type="button" className="cat-stage" aria-label="摸摸 Matcha" onClick={() => { pet(pets + 1); setPetted(true); void playSound("spark"); }}>
        <CatRoom scene={cat.wear.scene}>
          <span className="cat-bubble">{petted ? ["喵～", "再摸一下嘛", "呼嚕呼嚕"][pets % 3] : line}</span>
          <MatchaCat form={cat.form} wear={cat.wear} mood={petted ? "happy" : mood} size={158}/>
          {petted && <span key={pets} className="cat-hearts" aria-hidden="true"><i>♥</i><i>♥</i><i>♥</i></span>}
        </CatRoom>
      </button>
      <div className="cat-level"><b>Lv.{cat.level}</b><span><strong>{FORMS[cat.form].name}<Stars count={cat.stars}/></strong><small>{FORMS[cat.form].line}</small></span></div>
      <Meter label="Matcha 經驗值" value={100 * cat.into / cat.need}/>
      <small className="cat-need"><span>{cat.into} / {cat.need}</span>還差 {cat.left} 經驗升到 Lv.{cat.level + 1}</small>
      {cat.waiting > 0 && <Action className="action-primary claim-glow" onClick={() => actions.claimLevels()}><Sparkles size={18}/>領取 {cat.waiting} 級的獎勵</Action>}
      <div className="quest-tabs cat-tabs" role="group" aria-label="Matcha 頁面">{pages.map((label, i) =>
        <button key={label} type="button" aria-pressed={page === i} onClick={() => turn(i)}>{label}</button>)}</div>
      {page === 0 ? <Wardrobe p={p}/> : page === 1 ? <Road p={p}/> : <How used={used}/>}
    </div>
  </Sheet>;
}

// Plays after the save already holds the rewards, so closing early loses nothing.
export function LevelUp({ rewards, p, close, onWardrobe }: {
  rewards: LevelReward[]; p: Progress; close: () => void; onWardrobe: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const level = rewards.at(-1)!.level;
  const evolved = rewards.findLast(reward => reward.form)?.form;
  const { wear, form, stars } = growthStatus(p);
  const [shown, reveal] = useState(evolved === undefined);
  const gear = rewards.flatMap(reward => reward.gear), items = rewards.flatMap(reward => reward.items);
  const starred = rewards.some(reward => reward.star);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  useEffect(() => {
    if (evolved === undefined) return void playSound("achievement");
    void playSound("shake");
    const timer = window.setTimeout(() => { reveal(true); void playSound("rankUp"); },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1500);
    return () => window.clearTimeout(timer);
  }, [evolved]);
  return <dialog ref={dialog} className="cat-ceremony" aria-label="Matcha 升級" data-shown={shown || undefined}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="cat-rays" aria-hidden="true"/>
    <div className="cat-ceremony-body">
      <p className="cat-ceremony-tag">{evolved !== undefined ? shown ? "變身！" : "Matcha 的樣子不太對勁…" : starred ? "覺醒" : "升級"}</p>
      <div className="cat-ceremony-cat" data-charging={!shown || undefined}>
        <MatchaCat form={shown ? form : FORMS.findLastIndex(entry => entry.level < rewards[0].level)} wear={wear} mood={shown ? "happy" : "asleep"} size={190}/></div>
      {shown && <>
        <h2>Lv.{rewards[0].level - 1}<ArrowRight size={22} aria-label="升到"/><b>Lv.{level}</b></h2>
        <p className="cat-ceremony-name">{evolved !== undefined ? `${FORMS[evolved].name}・${FORMS[evolved].line}` : <>Matcha 又長大了一點 <Stars count={starred ? stars : 0}/></>}</p>
        <ul className="cat-loot">
          <li><span aria-hidden="true">🪙</span>+{rewards.reduce((sum, reward) => sum + reward.coins, 0)} 金幣</li>
          {gear.map(item => <li key={item.id}>{item.slot === "scene" ? <CatRoom scene={item.id}/> : <MatchaCat still form={form} wear={{ [item.slot]: item.id }} size={50}/>}{item.name}</li>)}
          {items.map(item => <li key={item.id}>{item.kind === "avatar" ? <AvatarSkin id={item.id} size={50}/> : <AvatarSkin id={p.equipped?.avatar} frame={item.id} size={40}/>}{item.name}</li>)}
        </ul>
        <div className="cat-ceremony-actions">
          {gear.length + items.length > 0 && <Action onClick={onWardrobe}>{gear.length ? "去換裝" : "看 Matcha"}</Action>}
          <Action className="action-primary" onClick={close}>收下</Action>
        </div>
      </>}
    </div>
  </dialog>;
}
