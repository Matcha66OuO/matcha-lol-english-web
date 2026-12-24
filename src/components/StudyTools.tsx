import { useContext } from "react";
import { expressionCard, predictedScore } from "../engine/study";
import type { StudyItem, Progress } from "../types";
import { JourneyActions } from "./journeyActions";

export function SaveExpression({ item }: { item: StudyItem }) {
  const actions = useContext(JourneyActions);
  const card = expressionCard(item);
  if (!actions || !card) return null;
  const added = actions.cards.some(c => c.word.trim().toLowerCase() === card.word.toLowerCase());
  return <button type="button" className="training-chip save-expression" disabled={added}
    onClick={() => actions.addCard(card)}>{added ? "✓ 已加入單字卡" : "＋ 加入單字卡"}</button>;
}

export function Transcript({item}: {item: StudyItem}) {
  const text = item.part2?.question ?? (item.passage?.kind === "listening"
    ? [item.passage.passage, item.passage.question].join(" ") : "");
  if (!text) return null;
  const sentences = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("en", {granularity:"sentence"}).segment(text), s => s.segment)
    : text.split(/(?<=[.!?])\s+/);
  return <details className="listening-reveal"><summary>答後逐句逐字稿</summary>
    {sentences.map((segment,index) => <p key={index} lang="en">{segment}</p>)}
    <p>{item.part2?.questionZh ?? item.passage?.passageZh}</p>
  </details>;
}

export function ScoreEstimate({p}:{p:Progress}) {
  const score = predictedScore(p.abilities);
  return <div className="score-estimate">
    <span>預測多益分數　<b>{score.total}</b></span>
    <span>聽力 {score.listening}　閱讀 {score.reading}</span>
  </div>;
}
