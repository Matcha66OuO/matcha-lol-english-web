import { Activity, ChevronDown, CircleHelp, Crosshair, Shield, SlidersHorizontal, Swords, Timer, X, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { BANK_LABEL, GRAMMAR_CATEGORIES, TIERS, TOPICS } from "../data/wordBank";
import { DEFAULT_QUEUE, MATCH_LENGTH, MODE_LABEL } from "../engine/adaptiveEngine";
import { rankView, TIER_LABEL, TIER_TOEIC } from "../engine/rankSystem";
import type { Accent, Challenge, Difficulty, Mode, Progress, Queue, Topic } from "../types";
import { QuestionCard } from "../components/QuestionCard";
import { DailyOverview, RankShowcase, RankStrip, TrainingBadges } from "../components/RankDisplay";
import { Action, SectionTitle, SelectField } from "../components/ui";
import { spring } from "../components/presentation";

type RankedProps = {
  progress: Progress; at: number; onQueue: (queue: Queue) => void;
  onAccent: (accent: Accent) => void; onStar: (id: string) => void;
  onPick: (question: Challenge, option: number) => void; onNext: () => void; onTimedMode: () => void;
};

export function RankedView({ progress, at, onQueue, onAccent, onStar, onPick, onNext, onTimedMode }: RankedProps) {
  const [expanded, setExpanded] = useState(false);
  const { round, queue } = progress;
  const completed = progress.matchRun.answers.length === MATCH_LENGTH;

  return (
    <>
      <div className="view-intro">
        <p className="overline"><Swords size={15} /> 英語競技模式</p>
        <h1>排位訓練場</h1>
        <p>{BANK_LABEL}</p>
      </div>
      <div className="ranked-layout">
        <div className="training-column">
          <RankStrip progress={progress} />
          <TrainingBadges progress={progress} at={at} />
          <section className="queue-panel panel" aria-label="配對設定">
            <button type="button" className="queue-toggle" aria-expanded={expanded} aria-controls="match-filters" onClick={() => setExpanded(!expanded)}>
              <span className="queue-left"><span className="queue-icon"><SlidersHorizontal size={16} /></span><strong>配對設定</strong>
                <span className="queue-divider" /><span className="queue-mode">{MODE_LABEL[queue.mode]}</span></span>
              <span className="queue-right"><span className="queue-pill"><i />{queue.difficulty === "auto" ? "自適應" : TIER_LABEL[queue.difficulty].split(" ")[0]}</span>
                <ChevronDown size={17} className={expanded ? "chevron-open" : ""} /></span>
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div id="match-filters" className="queue-drawer" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                  <SelectField label="難度" value={queue.difficulty} onChange={(event) => onQueue({ ...queue, difficulty: event.target.value === "auto" ? "auto" : Number(event.target.value) as Difficulty })}>
                    <option value="auto">自動調整難度</option>
                    {TIERS.map((tier) => <option key={tier} value={tier}>{TIER_LABEL[tier]} · {TIER_TOEIC[tier]}</option>)}
                  </SelectField>
                  <SelectField label="題型" value={queue.mode} onChange={(event) => onQueue({ ...queue, mode: event.target.value as Mode, revengeIds: undefined })}>
                    {Object.entries(MODE_LABEL).map(([value, label]) => <option key={value} value={value}>{value === "revenge" ? "🔥 " : ""}{label}</option>)}
                  </SelectField>
                  <SelectField label="主題" value={queue.topic} onChange={(event) => onQueue({ ...queue, topic: event.target.value as Topic | "all" })}>
                    <option value="all">所有主題</option>
                    {TOPICS.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
                  </SelectField>
                  {queue.mode === "grammar" && <SelectField label="文法考點" value={queue.grammarCat ?? "all"}
                    onChange={(event) => onQueue({ ...queue, grammarCat: event.target.value })}>
                    <option value="all">全部考點</option>
                    {GRAMMAR_CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
                  </SelectField>}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="queue-training">
              <span className="match-progress" aria-live="polite"><Swords size={15} />本場 {progress.matchRun.answers.length} / {MATCH_LENGTH} 題</span>
              <button type="button" className="training-chip" aria-pressed={progress.timedMode} onClick={onTimedMode}><Timer size={15} />考場限時 20s</button>
              {queue.mode === "grammar" && queue.grammarCat && queue.grammarCat !== "all" &&
                <button type="button" className="training-chip" data-active="true" aria-label={`清除${queue.grammarCat}專攻篩選`}
                  onClick={() => onQueue({ ...queue, grammarCat: "all" })}>專攻：{queue.grammarCat}<X size={14} /></button>}
            </div>
          </section>
          {round ? (
            <QuestionCard key={`${round.question.id}-${round.question.mode}-${progress.played - Number(!!round.feedback)}`}
              question={round.question} picked={round.feedback?.picked ?? null} feedback={round.feedback}
              accent={progress.accent} marked={progress.bookmarks.includes(round.question.id)}
              timedFrom={progress.timedMode ? round.timedFrom : null}
              onAccent={onAccent} onStar={() => onStar(round.question.id)} onPick={(option) => onPick(round.question, option)}
              onNext={onNext} nextLabel={completed ? "查看賽後結算" : "下一題"} />
          ) : (
            <section className="panel framed empty-panel">
              <CircleHelp size={33} />
              <h2>{queue.mode === "revenge" && !Object.keys(progress.mistakes).length ? "目前沒有待複習的錯題" : "找不到符合條件的題目"}</h2>
              <p>調整配對設定，或返回綜合排位。</p>
              <Action className="action-primary" onClick={() => onQueue(DEFAULT_QUEUE)}>返回綜合排位<Swords size={16} /></Action>
            </section>
          )}
        </div>
        <aside className="ranked-aside" aria-label="排位概覽">
          <RankShowcase rank={rankView(progress.rank)} />
          <DailyOverview progress={progress} at={at} />
          <section className="panel rules-panel">
            <SectionTitle title="排位規則" icon={<Crosshair size={17} />} />
            <ul>
              <li><Activity size={15} /><span>題目難度會隨表現調整</span></li>
              <li><Zap size={15} /><span>連續答對 3 題起可獲得額外積分</span></li>
              <li><Shield size={15} /><span>積分歸零後首敗享掉段保護</span></li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
