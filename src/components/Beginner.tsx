import { Fragment, useState } from "react";
import { ArrowRight, AudioLines, Lightbulb, Sprout } from "lucide-react";
import { glossOf } from "../data/gloss";
import { ITEM_BY_ID } from "../data/wordBank";
import { pictureOf, themeOf } from "../engine/route";
import { speak } from "../engine/speech";
import { useHush } from "../engine/music";
import type { Accent, Progress } from "../types";
import { Action, AudioControls } from "./ui";
import "./beginner.css";
import "./route.css";

export type Gloss = { word: string; zh: string };

// English text whose words can be tapped for their Chinese.
export function TapText({ text, active, onTap }: { text: string; active?: string; onTap: (gloss: Gloss) => void }) {
  return <>{text.split(/([A-Za-z]+(?:['’][A-Za-z]+)?)/).map((part, index) => index % 2
    ? <button key={index} type="button" className="gloss-word" aria-pressed={active === part}
      onClick={() => onTap({ word: part, zh: glossOf(part) ?? "這個字還沒收錄" })}>{part}</button>
    : <Fragment key={index}>{part}</Fragment>)}</>;
}

export function GlossLine({ gloss }: { gloss: Gloss | null }) {
  return <p className="gloss-line" role="status">{gloss
    ? <><b lang="en">{gloss.word}</b>　{gloss.zh}</> : "點一下單字，看中文意思"}</p>;
}

export function HintBar({ used, text, onHint }: { used: boolean; text?: string; onHint: () => void }) {
  return used ? text ? <p className="hint-text"><Lightbulb size={16} />{text}</p> : <p className="hint-text"><Lightbulb size={16} />已經刪掉兩個錯的答案</p>
    : <button type="button" className="hint-button" onClick={onHint}><Lightbulb size={17} />{text ? "看中文提示" : "刪掉兩個錯的"}<small>不扣分</small></button>;
}

// A word that is only heard. Whoever cannot listen now may read it instead.
export function HeardWord({ text, accent, onShow }: { text: string; accent: Accent; onShow: () => void }) {
  const [failed, setFailed] = useState(false);
  useHush(true);
  return <div className="heard-word">
    <Action className="action-primary listening-play" onClick={() => { setFailed(false); speak(text, accent, false, false, () => setFailed(true)); }}><AudioLines size={25} />播放單字</Action>
    {failed && <p className="audio-error" role="status">目前無法播放發音，請改看單字。</p>}
    <button type="button" className="quiet-pill" onClick={onShow}>不方便聽，改看單字</button>
  </div>;
}

// Taught before the first question of a village match, then asked in it.
export function LessonPanel({ progress, onDone }: { progress: Progress; onDone: () => void }) {
  const words = (progress.matchRun.lesson ?? []).flatMap(id => ITEM_BY_ID.get(id) ?? []);
  const theme = themeOf(progress.matchRun.theme);
  return <section className="panel framed lesson-panel" aria-label="開場先學 3 個字">
    <header><Sprout size={22} /><div><h2>{theme && `${theme.name}：`}先學 {words.length} 個字</h2><p>看一看、聽一聽，等一下就會考。答錯不扣分。</p></div></header>
    <ul>{words.map(item => <li key={item.id}>
      <div className="lesson-word">{pictureOf(item.id) && <i className="lesson-picture" aria-hidden="true">{pictureOf(item.id)}</i>}<strong lang="en">{item.term}</strong><span>{item.zh}</span>
        {item.id in progress.mistakes && <small>上次答錯，再看一次</small>}</div>
      <AudioControls text={item.term} accent={progress.accent as Accent} simple />
      {item.exampleEn && <p><span lang="en">{item.exampleEn}</span><br />{item.exampleZh}</p>}
    </li>)}</ul>
    <Action className="action-primary" onClick={onDone}>記住了，開始對戰<ArrowRight size={18} /></Action>
  </section>;
}
