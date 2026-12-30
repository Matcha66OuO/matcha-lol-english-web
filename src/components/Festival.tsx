import { useContext, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import type { Progress } from "../types";
import type { Festival } from "../data/festivals";
import { AVATAR_AT, festivalChoices, festivalStatus, FRAME_AT, TODAY_GOAL, TOKEN_GOLD } from "../engine/festival";
import { COLLECTIBLES } from "../engine/duel";
import { playSound } from "../engine/sfx";
import { AvatarSkin } from "./AvatarSkin";
import { JourneyActions } from "./journeyActions";
import { MatchaCat } from "./MatchaCat";
import { growthStatus } from "../engine/growth";
import { Sheet } from "./Sheet";
import { Action, AudioControls, Meter } from "./ui";
import "./festival.css";

const paint = ({ colors }: Festival) => ({ "--fest": colors.main, "--fest-deep": colors.deep }) as CSSProperties;
const clock = (left: number) => left > 1 ? `剩 ${left} 天` : "最後一天";
const nameOf = (id: string) => COLLECTIBLES.find(item => item.id === id)?.name ?? "";

export function FestivalStrip({ p, at }: { p: Progress; at: number }) {
  const actions = useContext(JourneyActions);
  const status = festivalStatus(p, at);
  if (!status) return null;
  const { festival, tokens, got, right, next, left, known, total } = status;
  return <button type="button" className="fest-strip" style={paint(festival)} aria-haspopup="dialog" onClick={() => actions?.openFestival()}>
    <span className="fest-token" data-got={got || undefined} aria-hidden="true">{festival.emoji}</span>
    <span className="fest-strip-text">
      <span><strong>{festival.name}活動</strong><b>{clock(left)}</b></span>
      <Meter className="fest-meter" label={`今天的${festival.token}`} value={right * 100 / TODAY_GOAL}/>
      <small>{got ? next ? `今天的${festival.token}到手，再 ${next.at - tokens} 個換「${nameOf(next.id)}」` : known.size < total ? `${festival.token}集滿了，節日單字還差 ${total - known.size} 個` : "全部拿到了，新年快樂！"
        : `答對 ${right} / ${TODAY_GOAL} 題，拿今天的${festival.token}`}</small>
    </span>
    <ChevronRight size={18} aria-hidden="true"/>
  </button>;
}

function Lesson({ festival, group, accent, got, back }: { festival: Festival; group: number; accent: Progress["accent"]; got: boolean; back: () => void }) {
  const actions = useContext(JourneyActions)!;
  const { words, name } = festival.groups[group];
  const [card, setCard] = useState(0);
  // Words still to answer. A miss goes to the back of the line.
  const [queue, setQueue] = useState(words);
  const [round, setRound] = useState(0);
  const [picked, pick] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  const turn = (step: () => void) => { step(); top.current?.scrollIntoView({ block: "nearest" }); };
  const learning = card < words.length, word = learning ? words[card] : queue[0];
  const head = <div className="fest-lesson-head" ref={top}><strong>{name}</strong>
    <small>{learning ? `先看 ${card + 1} / ${words.length}` : word ? `答對 ${words.length - queue.length} / ${words.length}` : "完成"}</small></div>;
  if (!word) return <div className="fest-lesson">{head}
    <p className="fest-done">這組 {words.length} 個字學會了！{got && <small>今天的{festival.token}也到手了 {festival.emoji}</small>}</p>
    <ul className="fest-words">{words.map(entry => <li key={entry.term}><Check size={15}/><b>{entry.term}</b><span>{entry.zh}</span></li>)}</ul>
    <Action className="action-primary" onClick={back}>回活動</Action></div>;
  if (learning) return <div className="fest-lesson">{head}
    <article className="fest-card"><h3>{word.term}</h3><small>{word.ipa} · {word.pos}</small>
      <AudioControls text={word.term} accent={accent} simple/>
      <strong>{word.zh}</strong><p>{word.en}</p><p>{word.example}</p></article>
    <Action className="action-primary" onClick={() => turn(() => setCard(card + 1))}>{card + 1 < words.length ? "下一個" : "開始小測驗"}</Action></div>;
  const right = picked === word.zh;
  return <div className="fest-lesson">{head}
    <article className="fest-card"><h3>{word.term}</h3><small>{word.ipa} · {word.pos}</small><AudioControls text={word.term} accent={accent} simple/></article>
    <div className="fest-choices">{festivalChoices(festival, word.term, round).map(zh =>
      <button key={zh} type="button" disabled={!!picked} data-state={!picked ? undefined : zh === word.zh ? "right" : zh === picked ? "wrong" : undefined}
        onClick={() => { pick(zh); void playSound(zh === word.zh ? "correct" : "wrong"); if (zh === word.zh) actions.learnFestival(word.term); }}>
        {zh}{picked && zh === word.zh ? <Check size={18}/> : picked === zh ? <X size={18}/> : null}</button>)}</div>
    {picked && <><p className="fest-note" role="status">{right ? "答對了！" : `「${word.term}」是「${word.zh}」，等一下會再問一次。`}<br/>{word.en}</p>
      <Action className="action-primary" onClick={() => turn(() => { setQueue(right ? queue.slice(1) : [...queue.slice(1), word]); setRound(round + 1); pick(undefined); })}>繼續</Action></>}
  </div>;
}

export function FestivalPage({ p, at, close }: { p: Progress; at: number; close: () => void }) {
  const [lesson, study] = useState<number>();
  const status = festivalStatus(p, at);
  if (!status) return <Sheet title="節日活動" close={close}><p className="fest-note">活動結束了，拿到的東西都會留著。沒集滿的明年接著集。</p></Sheet>;
  const { festival, tokens, got, right, left, known, total, open } = status, { rewards, token } = festival;
  const cat = growthStatus(p);
  const prize = (id: string, at: number) => <li data-done={tokens >= at || undefined}>
    {id === rewards.avatar ? <AvatarSkin id={id} size={58}/> : <AvatarSkin id={p.equipped?.avatar} frame={id} size={50} label={nameOf(id)}/>}
    <span><strong>{nameOf(id)}</strong><small>{tokens >= at ? "拿到了，到「戰績 → 收藏」換上" : `集滿 ${at} 個${token}，還差 ${at - tokens} 個`}</small></span></li>;
  return <Sheet title={`${festival.name}活動`} close={close}>
    <div className="fest-page" style={paint(festival)}>
      {lesson !== undefined ? <Lesson key={lesson} festival={festival} group={lesson} accent={p.accent} got={got} back={() => study(undefined)}/> : <>
        <div className="fest-stage"><span className="cat-bubble">{festival.hello}</span><MatchaCat form={cat.form} wear={cat.wear} mood="happy" size={128}/><b>{clock(left)}</b></div>
        <section><h3>今天的{token}<small>{got ? "拿到了，明天再來" : `${right} / ${TODAY_GOAL} 題`}</small></h3>
          <Meter className="fest-meter" label={`今天的${token}`} value={right * 100 / TODAY_GOAL}/>
          <p className="fest-note">{open ? `任何模式答對 ${TODAY_GOAL} 題就有一個，裡面有 ${TOKEN_GOLD} 金幣。` : "手機日期比你上次玩的還早，今天先不計算。請確認裝置日期。"}</p></section>
        <section><h3>集{token}<small>{Math.min(tokens, FRAME_AT)} / {FRAME_AT}</small></h3>
          <ol className="fest-slots" aria-label={`已經有 ${tokens} 個${token}`}>{Array.from({ length: FRAME_AT }, (_, i) =>
            <li key={i} data-got={i < tokens || undefined} data-prize={i + 1 === AVATAR_AT || i + 1 === FRAME_AT || undefined}>{i < tokens ? festival.emoji : i + 1}</li>)}</ol>
          <ul className="fest-prizes">{prize(rewards.avatar, AVATAR_AT)}{prize(rewards.frame, FRAME_AT)}</ul></section>
        <section><h3>節日單字<small>{known.size} / {total}</small></h3>
          <p className="fest-note">{known.size >= total ? `稱號「${nameOf(rewards.title)}」拿到了。` : `學會 ${total} 個字，拿稱號「${nameOf(rewards.title)}」。新學會的字也算進今天的題數。`}</p>
          <div className="fest-groups">{festival.groups.map((group, i) => { const done = group.words.filter(word => known.has(word.term)).length;
            return <button key={group.name} type="button" data-done={done === group.words.length || undefined} onClick={() => study(i)}>
              <strong>{group.name}</strong><small>{done === group.words.length ? <><Check size={14}/>學會了，可再複習</> : `${done} / ${group.words.length} 個字`}</small></button>; })}</div></section>
        <p className="fest-note">活動每年都會回來。沒集滿的明年接著集，拿到的不會收回。</p>
      </>}
    </div>
  </Sheet>;
}
