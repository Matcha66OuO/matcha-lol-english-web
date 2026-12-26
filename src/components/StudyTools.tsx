import { useContext, useState } from "react";
import { expressionCard, scoreRange, targetGap } from "../engine/study";
import { MASTERY_STEPS } from "../engine/srsEngine";
import { dayNumber, localDay } from "../engine/activity";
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
  const score = scoreRange(p);
  return <div className="score-estimate">
    <span>預測多益　<b>{score.label}</b>{!score.needed && score.preliminary && <small className="score-early">初步估計</small>}</span>
    {!score.needed && <span>聽力 {score.listening}　閱讀 {score.reading}</span>}
    <small>{targetGap(p)}{score.preliminary && " · 答越多題，範圍越準"}</small>
  </div>;
}

// Where the answered item now stands in its spaced review.
export function ReviewStep({ id, correct }: { id: string; correct: boolean }) {
  const [today] = useState(() => dayNumber(localDay(Date.now())));
  const point = useContext(JourneyActions)?.weakPoints?.[id];
  if (!point) return null;
  const days = dayNumber(localDay(point.due)) - today;
  const next = !point.box ? "稍後會再出現" : days <= 0 ? "今天再複習" : days === 1 ? "明天再複習" : `${days} 天後再複習`;
  return <p className="review-step" data-mastered={point.box === MASTERY_STEPS || undefined}>
    <span aria-hidden="true">{Array.from({ length: MASTERY_STEPS }, (_, i) => <i key={i} data-on={i < point.box || undefined}/>)}</span>
    {!correct ? `已排入弱點複習，${next}` : point.box === MASTERY_STEPS ? `已牢記，${next}` : `弱點複習 ${point.box}/${MASTERY_STEPS}，${next}`}
  </p>;
}
