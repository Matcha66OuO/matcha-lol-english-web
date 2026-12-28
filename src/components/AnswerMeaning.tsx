import { Check, X } from "lucide-react";
import { optionGloss } from "../engine/study";
import type { QuestionMode, StudyItem } from "../types";

// The answer screen in two steps (V2.24). First only what the player picked and
// what was right, each with its meaning; every option waits behind 看詳解.

// `hidden`: exam listening keeps its Chinese back until the match is reviewed.
export function AnswerKey({ item, mode, picked, answer, hidden = false }: {
  item: StudyItem; mode: QuestionMode; picked?: string; answer: string; hidden?: boolean;
}) {
  const lang = mode === "enZh" ? "zh-Hant" : "en";
  const rows = [...(picked && picked !== answer ? [{ text: picked, right: false }] : []), { text: answer, right: true }];
  return <dl className="answer-key">{rows.map(({ text, right }) => {
    const gloss = hidden ? undefined : optionGloss(item, mode, text);
    return <div key={text} data-right={right}>
      <dt>{right ? "正解" : "你選的"}</dt>
      <dd><strong lang={lang}>{text}</strong>{gloss && <span lang={mode === "enZh" ? "en" : "zh-Hant"}>{gloss}</span>}</dd>
    </div>;
  })}</dl>;
}

// Every option with its meaning, plus why it is right or wrong where the bank has it.
export function OptionList({ item, mode, options, picked, answer }: {
  item: StudyItem; mode: QuestionMode; options: readonly string[]; picked?: string; answer: string;
}) {
  const notes = (item.grammar ?? item.wordSkill ?? item.paraphrase ?? item.part2 ?? item.passage ?? item).optionNotes;
  const lang = mode === "enZh" ? "zh-Hant" : "en";
  return <ul className="option-list">{options.map(option => {
    const right = option === answer;
    const gloss = optionGloss(item, mode, option);
    return <li key={option} data-right={right || undefined} data-picked={(option === picked && !right) || undefined}>
      {right ? <Check size={16} aria-label="正解" /> : option === picked ? <X size={16} aria-label="你選的" /> : <i aria-hidden="true" />}
      <div><strong lang={lang}>{option}</strong>
        {gloss && <span lang={mode === "enZh" ? "en" : "zh-Hant"}>{gloss}</span>}
        {notes?.[option] && <small>{notes[option]}</small>}</div>
    </li>;
  })}</ul>;
}
