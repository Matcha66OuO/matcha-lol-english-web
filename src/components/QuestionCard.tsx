import { ArrowRight, AudioLines, BookOpen, Check, CircleHelp, Gauge, Lightbulb, Shield, Swords, Timer, Volume2, X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ITEM_BY_ID } from "../data/wordBank";
import { MODE_LABEL, questionPrompt, rankTimeLimit } from "../engine/adaptiveEngine";
import { signedLp } from "../engine/rankSystem";
import type { Accent, Challenge, RankedFeedback, StudyItem } from "../types";
import { resolveAccent, speak, speechAvailable } from "../engine/speech";
import { AccentPicker, Action, AudioControls, StarButton } from "./ui";
import { spring } from "./presentation";

const instructions = {
  enZh: "選出最貼切的中文意思",
  zhEn: "選出對應的英文單字或片語",
  cloze: "選出最適合填入空格的詞語",
  grammar: "選出最自然、正確的搭配",
  paraphrase: "選出最符合標示詞語在句中意思的選項",
  part2: "聽完考題，選出最合適的回應",
};

function Countdown({ from, duration, onTimeout }: { from: number; duration: number; onTimeout: () => void }) {
  const [at, setAt] = useState(Date.now);
  const remaining = Math.max(0, Math.min(duration, from + duration - at));
  useEffect(() => {
    const deadline = from + duration;
    function tick() {
      const now = Date.now();
      if (now >= deadline) onTimeout();
      else setAt(now);
    }
    const interval = window.setInterval(tick, 100);
    tick();
    return () => window.clearInterval(interval);
  }, [from, duration, onTimeout]);
  return <div className={`countdown ${remaining < 5000 ? "countdown-crimson" : remaining <= 10000 ? "countdown-amber" : ""}`}>
    <div className="countdown-track" role="progressbar" aria-label="作答倒數"
      aria-valuemin={0} aria-valuemax={duration / 1000} aria-valuenow={Math.ceil(remaining / 1000)}>
      <span style={{ width: `${remaining / duration * 100}%` }} />
    </div>
    <span className="countdown-label"><Timer size={13} />{Math.ceil(remaining / 1000)}s</span>
  </div>;
}

export function WordExample({ item, accent, text = item.exampleEn }: { item: StudyItem; accent: Accent; text?: string }) {
  if (!text) return null;
  return (
    <div className="example-block">
      <div><p lang="en">{text}</p>{text === item.exampleEn && item.exampleZh && <p>{item.exampleZh}</p>}</div>
      <AudioControls text={text} accent={accent} simple />
    </div>
  );
}

export function QuestionCard({ question, picked, feedback, accent, marked, onAccent, onStar, onPick, onNext, nextLabel = "下一題", timedFrom }: {
  question: Challenge; picked: number | null; feedback?: RankedFeedback | null; accent: Accent; marked: boolean;
  onAccent: (accent: Accent) => void; onStar: () => void; onPick: (option: number) => void;
  onNext: () => void; nextLabel?: string; timedFrom?: number | null;
}) {
  const item = ITEM_BY_ID.get(question.id)!;
  const mode = question.mode;
  const listening = mode === "part2" ? item.part2 : undefined;
  const isSentence = mode === "cloze" || mode === "grammar" || mode === "paraphrase";
  const prompt = questionPrompt(item, mode);
  const example = isSentence && prompt.includes("_____")
    ? prompt.replace("_____", () => question.answer) : mode === "paraphrase" ? undefined : item.exampleEn;
  const note = (mode === "grammar" || (mode === "cloze" && item.part)) ? item.grammar?.note : item.tip;
  const correct = picked !== null && question.options[picked] === question.answer;
  const feedbackRef = useRef<HTMLDivElement>(null);
  const scrollFeedback = useRef(false);
  const [prefix, suffix] = prompt.split("_____");
  const [peek, setPeek] = useState(false);
  const [slow, setSlow] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const available = speechAvailable();
  const resolved = resolveAccent(accent, question.id);
  const termStart = mode === "paraphrase" ? prompt.indexOf(item.term) : -1;
  const timeout = () => onPick(-1);

  function playListening(text: string) {
    setAudioError(false);
    speak(text, resolved, slow, false, () => setAudioError(true));
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
        document.querySelector("dialog[open]") || (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button, a, [contenteditable]"))) return;
      const index = "1234".indexOf(event.key);
      if (picked === null && event.key.length === 1 && index >= 0 && index < question.options.length) {
        event.preventDefault();
        onPick(index);
      } else if (picked !== null && event.key === "Enter") {
        event.preventDefault();
        onNext();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onNext, onPick, picked, question.options.length]);

  useEffect(() => {
    if (picked === null || (!scrollFeedback.current && !feedback?.timedOut)) return;
    scrollFeedback.current = false;
    const report = feedbackRef.current;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]")) return;
      report?.focus({ preventScroll: true });
      const top = report?.getBoundingClientRect().top ?? 0;
      if (top > window.innerHeight - 140) report?.scrollIntoView({ block: "start", behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [picked, feedback?.timedOut]);

  return (
    <motion.section className="question-card panel framed" aria-label="目前題目" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      {timedFrom != null && picked === null && <Countdown key={timedFrom} from={timedFrom} duration={rankTimeLimit(question)} onTimeout={timeout} />}
      <div className="question-head">
        <div className="question-glyph" aria-hidden="true"><i /><i /><i /><Swords size={89} strokeWidth={0.65} /></div>
        <div className="question-meta">
          <div className="question-tags">
            <span className="mode-tag"><span className="tag-diamond" />{MODE_LABEL[mode]}</span>
            <span className="level-tag">{item.cefr}</span>
            <span className="topic-tag">{item.topic}</span>
            {item.part && <span className="topic-tag">Part {item.part}</span>}
            {mode === "paraphrase" && <span className="topic-tag">Part 7</span>}
          </div>
          <StarButton marked={marked} onClick={onStar} />
        </div>
        <p className="question-instructions">{instructions[mode]}</p>
        {listening ? <div className="listening-player">
          <Action className="action-primary listening-play" disabled={!available} onClick={() => playListening(prompt)}>
            <AudioLines size={25} />播放考題
          </Action>
          <div className="listening-tools">
            <AccentPicker accent={accent} onAccent={onAccent} seed={question.id} />
            <button type="button" className="training-chip" aria-pressed={slow} onClick={() => setSlow(!slow)}>
              <Gauge size={15} />慢速 {slow ? "0.72×" : "1×"}
            </button>
            {picked === null && <button type="button" className="transcript-toggle" aria-expanded={peek}
              onClick={() => setPeek(!peek)}>{peek ? "收起逐字稿" : "偷看逐字稿"}</button>}
          </div>
          {picked === null && peek && <p className="listening-transcript" lang="en">{prompt}</p>}
          {(audioError || !available) && <p className="audio-error" role="status">目前無法播放發音，可查看逐字稿。</p>}
        </div> : <div className="prompt-row">
          <div className="question-stem">
            <h2 className={`question-prompt ${isSentence ? "sentence-prompt" : ""} ${mode === "zhEn" ? "chinese-prompt" : ""} ${item.part === 6 ? "passage-prompt" : ""}`}
              lang={mode === "zhEn" ? "zh-Hant" : "en"}>
              {termStart >= 0
                ? <>{prompt.slice(0, termStart)}<mark className="target-phrase">{item.term}</mark>{prompt.slice(termStart + item.term.length)}</>
                : <>{prefix}{suffix !== undefined && <><span className="cloze-blank" aria-label="空格">_____</span>{suffix}</>}</>}
            </h2>
            {mode === "enZh" && <div className="prompt-ipa"><span>{item.ipa}</span><span>{item.pos}</span></div>}
          </div>
          <AudioControls text={prompt.replace("_____", " … ")} accent={accent} onAccent={onAccent} chinese={mode === "zhEn"} />
        </div>}
      </div>

      <div className="question-options">
        <div className="answers-heading"><span>選擇答案</span><span className="keyboard-hint"><kbd>1</kbd> – <kbd>{question.options.length}</kbd> 鍵快速作答</span></div>
        <div className="answer-list">
          {question.options.map((option, index) => {
            const outcome = picked === null ? "" : option === question.answer ? "right" : picked === index ? "wrong" : "dimmed";
            return (
              <div className={listening ? "listening-option" : undefined} key={option}>
                <motion.button type="button" whileTap={picked === null ? { scale: .985 } : undefined} transition={spring}
                  className={`answer-option ${outcome}`} disabled={picked !== null}
                  onClick={() => { scrollFeedback.current = true; onPick(index); }}>
                  <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                  <span className="answer-text" lang={mode === "enZh" ? "zh-Hant" : "en"}>{option}</span>
                  <span className="answer-indicator">
                    {outcome === "right" ? <Check size={17} aria-label="正解" /> : outcome === "wrong" ? <X size={17} aria-label="選錯" /> : <i />}
                  </span>
                </motion.button>
                {listening && <button type="button" className="icon-button option-audio" disabled={!available}
                  aria-label={`播放選項 ${String.fromCharCode(65 + index)}`} onClick={() => playListening(option)}><Volume2 size={16} /></button>}
              </div>
            );
          })}
        </div>
        {picked !== null && (
          <motion.div ref={feedbackRef} tabIndex={-1} className={`feedback-panel ${correct ? "correct" : "incorrect"}`}
            initial={{ opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <div className="feedback-heading" role="status">
              <strong>{correct ? <Check size={20} /> : feedback?.timedOut ? <Timer size={20} /> : <CircleHelp size={20} />}
                {correct ? "答對了" : feedback?.timedOut ? "作答逾時" : "再接再厲"}</strong>
              {feedback && <span className="lp-badge">{feedback.protected
                ? <><Shield size={14} />{feedback.shieldUsed ? "保級護盾已使用" : "掉段保護"}</> : signedLp(feedback.delta)}</span>}
            </div>
            {listening
              ? <><div className="feedback-caption"><BookOpen size={14} />考題逐字稿</div>
                <div className="listening-reveal"><p lang="en">{prompt}</p><p>{listening.questionZh}</p></div>
                <span className="mode-tag"><i className="tag-diamond" />{listening.trap}</span></>
              : <div className="feedback-word"><strong lang="en">{item.term}</strong><span>{item.ipa}</span></div>}
            <p className="feedback-answer">正解 <strong>{question.answer}</strong>{feedback?.bonusStreak ? <span> · {feedback.bonusStreak} 連勝獎勵</span> : null}</p>
            {example && !listening && <>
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
