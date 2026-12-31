import { BookOpen, Headphones, Languages, PenLine } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { LEVELS } from "../engine/skillLevel";
import { SKILLS, skillView, weakest, type SkillView } from "../engine/skillView";
import type { Progress, SkillKey } from "../types";
import { Action } from "./ui";
import "./skill-level.css";

// 各科程度 in the colours of the TOEIC certificate. Never a rank name: those
// belong to ranked matches alone.
const ICONS = { vocab: Languages, grammar: PenLine, listening: Headphones, reading: BookOpen };
const color = (value: string) => ({ "--c": value }) as CSSProperties;

function Track({ view }: { view: SkillView }) {
  const { band, part, needed } = view;
  return <div className="skill-track" aria-hidden="true">
    {LEVELS.map((level, i) => <i key={level.zh} style={{ "--c": level.color, "--f": needed ? 0 : i < band ? 1 : i === band ? part : 0 } as CSSProperties}/>)}
    {!needed && <b style={{ left: `${(band + part) / LEVELS.length * 100}%`, ...color(view.level.color) }}/>}
  </div>;
}
function Name({ view, suffix = "" }: { view: SkillView; suffix?: string }) {
  const Icon = ICONS[view.key];
  return <><Icon size={20} aria-hidden="true"/><strong>{view.name}{suffix}</strong>
    {view.needed ? <small className="skill-wait">再{view.key === "reading" ? `讀 ${view.needed} 篇` : `答 ${view.needed} 題`}就知道</small>
      : <><em style={color(view.level.color)}>{view.level.zh}</em><small>多益 {view.level.toeic}</small></>}</>;
}

/** The stats page: all four, and the one to practise first. */
export function SkillLevels({ p, at, disabled, onPractise }: { p: Progress; at: number; disabled?: boolean; onPractise: (skill: SkillView) => void }) {
  const low = weakest(p);
  return <div className="skill-levels">
    <p>看你答對多難的題目，和積分對戰的輸贏無關。</p>
    <ul>{SKILLS.map(({ key }) => {
      const view = skillView(p, key, at);
      return <li key={key} data-unknown={!!view.needed || undefined}><Name view={view}/>
        {!view.needed && view.fresh ? <span data-fresh>新程度</span> : low?.key === key && <span>最弱</span>}<Track view={view}/></li>;
    })}</ul>
    <div className="skill-scale" aria-hidden="true">{LEVELS.map(level => <span key={level.zh}>{level.zh}</span>)}</div>
    {low && <Action disabled={disabled} onClick={() => onPractise(low)}>先練{low.name}</Action>}
    <small>顏色和多益證書一樣，金色是 860 分以上。這是練習用的估計，不是正式成績。</small>
  </div>;
}

/** Inside a mode: the one skill it is about. `slim` leaves the room to the question below it. */
export function SkillStrip({ p, skill, slim, children }: { p: Progress; skill: SkillKey; slim?: boolean; children?: ReactNode }) {
  const view = skillView(p, skill);
  return <div className="skill-strip" data-slim={slim || undefined} data-unknown={!!view.needed || undefined}><Name view={view} suffix="程度"/><Track view={view}/>
    {children && <p>{children}</p>}</div>;
}

/** On a result: a new best colour. Going down is never announced. */
export function SkillUp({ p, levels }: { p: Progress; levels?: SkillKey[] }) {
  // Skipped where the same round already took it away again.
  return <>{[...new Set(levels)].filter(key => p.levels?.[key]?.top === p.levels?.[key]?.band).map(key => {
    const view = skillView(p, key), Icon = ICONS[key];
    return <div key={key} className="skill-up" role="status" style={color(view.level.color)}><Icon size={26} aria-hidden="true"/>
      <span><strong>{view.name}程度到{view.level.zh}了！</strong><small>約多益 {view.level.toeic} 分</small></span><Track view={view}/></div>;
  })}</>;
}
