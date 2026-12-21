import { ArrowRight, BookOpen, Check, CircleHelp, Lightbulb, Shield, Swords, X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { ITEM_BY_ID } from "../data/wordBank";
import { MODE_LABEL, questionPrompt } from "../engine/adaptiveEngine";
import { signedLp } from "../engine/rankSystem";
import type { Accent, Challenge, RankedFeedback, StudyItem } from "../types";
import { Action, AudioControls, StarButton } from "./ui";
import { spring } from "./presentation";

const instructions = {
  enZh: "選出最貼切的中文意思",
  zhEn: "選出對應的英文單字或片語",
  cloze: "選出最適合填入空格的詞語",
  grammar: "選出最自然、正確的搭配",
};

export function WordExample({ item, accent, text = item.exampleEn }: { item: StudyItem; accent: Accent; text?: string }) {
  if (!text) return null;
  return (
    <div className="example-block">
      <div><p lang="en">{text}</p>{text === item.exampleEn && item.exampleZh && <p>{item.exampleZh}</p>}</div>
      <AudioControls text={text} accent={accent} simple />
    </div>
  );
}

export function QuestionCard({ question, picked, feedback, accent, marked, onAccent, onStar, onPick, onNext, nextLabel = "下一題" }: {
  question: Challenge; picked: number | null; feedback?: RankedFeedback | null; accent: Accent; marked: boolean;
  onAccent: (accent: Accent) => void; onStar: () => void; onPick: (option: number) => void;
  onNext: () => void; nextLabel?: string;
}) {
  const item = ITEM_BY_ID.get(question.id)!;
  const mode = question.mode;
  const isSentence = mode === "cloze" || mode === "grammar";
  const prompt = questionPrompt(item, mode);
  const example = isSentence && prompt.includes("_____")
    ? prompt.replace("_____", () => question.answer) : item.exampleEn;
  const note = (mode === "grammar" || (mode === "cloze" && item.part)) ? item.grammar?.note : item.tip;
  const correct = picked !== null && question.options[picked] === question.answer;
  const feedbackRef = useRef<HTMLDivElement>(null);
  const scrollFeedback = useRef(false);
  const [prefix, suffix] = prompt.split("_____");

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
        document.querySelector("dialog[open]") || (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button, a, [contenteditable]"))) return;
      const index = "1234".indexOf(event.key);
      if (picked === null && event.key.length === 1 && index >= 0) {
        event.preventDefault();
        onPick(index);
      } else if (picked !== null && event.key === "Enter") {
        event.preventDefault();
        onNext();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onNext, onPick, picked]);

  useEffect(() => {
    if (picked === null || !scrollFeedback.current) return;
    scrollFeedback.current = false;
    const report = feedbackRef.current;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]")) return;
      report?.focus({ preventScroll: true });
      const top = report?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight - 140) report?.scrollIntoView({ block: "start", behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [picked]);

  return (
    <motion.section className="question-card panel framed" aria-label="目前題目" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="question-head">
        <div className="question-glyph" aria-hidden="true"><i /><i /><i /><Swords size={89} strokeWidth={0.65} /></div>
        <div className="question-meta">
          <div className="question-tags">
            <span className="mode-tag"><span className="tag-diamond" />{MODE_LABEL[mode]}</span>
            <span className="level-tag">{item.cefr}</span>
            <span className="topic-tag">{item.topic}</span>
            {item.part && <span className="topic-tag">Part {item.part}</span>}
          </div>
          <StarButton marked={marked} onClick={onStar} />
        </div>
        <p className="question-instructions">{instructions[mode]}</p>
        <div className="prompt-row">
          <div className="question-stem">
            <h2 className={`question-prompt ${isSentence ? "sentence-prompt" : ""} ${mode === "zhEn" ? "chinese-prompt" : ""} ${item.part === 6 ? "passage-prompt" : ""}`}
              lang={mode === "zhEn" ? "zh-Hant" : "en"}>
              {prefix}{suffix !== undefined && <><span className="cloze-blank" aria-label="空格">_____</span>{suffix}</>}
            </h2>
            {mode === "enZh" && <div className="prompt-ipa"><span>{item.ipa}</span><span>{item.pos}</span></div>}
          </div>
          <AudioControls text={prompt.replace("_____", " … ")} accent={accent} onAccent={onAccent} chinese={mode === "zhEn"} />
        </div>
      </div>

      <div className="question-options">
        <div className="answers-heading"><span>選擇答案</span><span className="keyboard-hint"><kbd>1</kbd> – <kbd>4</kbd> 鍵快速作答</span></div>
        <div className="answer-list">
          {question.options.map((option, index) => {
            const outcome = picked === null ? "" : option === question.answer ? "right" : picked === index ? "wrong" : "dimmed";
            return (
              <motion.button type="button" key={`${index}-${option}`} whileTap={picked === null ? { scale: .985 } : undefined} transition={spring}
                className={`answer-option ${outcome}`} disabled={picked !== null}
                onClick={() => { scrollFeedback.current = true; onPick(index); }}>
                <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                <span className="answer-text" lang={mode === "enZh" ? "zh-Hant" : "en"}>{option}</span>
                <span className="answer-indicator">
                  {outcome === "right" ? <Check size={17} aria-label="正解" /> : outcome === "wrong" ? <X size={17} aria-label="選錯" /> : <i />}
                </span>
              </motion.button>
            );
          })}
        </div>
        {picked !== null && (
          <motion.div ref={feedbackRef} tabIndex={-1} className={`feedback-panel ${correct ? "correct" : "incorrect"}`}
            initial={{ opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <div className="feedback-heading" role="status">
              <strong>{correct ? <Check size={20} /> : <CircleHelp size={20} />}{correct ? "答對了" : "再接再厲"}</strong>
              {feedback && <span className="lp-badge">{feedback.protected ? <><Shield size={14} />掉段保護</> : signedLp(feedback.delta)}</span>}
            </div>
            <div className="feedback-word"><strong lang="en">{item.term}</strong><span>{item.ipa}</span></div>
            <p className="feedback-answer">正解 <strong>{question.answer}</strong>{feedback?.bonusStreak ? <span> · {feedback.bonusStreak} 連勝獎勵</span> : null}</p>
            {example && <>
              <div className="feedback-caption"><BookOpen size={14} />{item.part === 6 ? "完整短文" : "例句"}</div>
              <WordExample item={item} accent={accent} text={example} />
            </>}
            {note && <p className="usage-tip"><Lightbulb size={17} /><span>{note}</span></p>}
            <Action className="action-primary next-action" onClick={onNext}>{nextLabel}<ArrowRight size={18} /></Action>
          </motion.div>
        )}
      </div>
    </motion.section>
  );
}
