import { RewardRoad } from "../components/RewardRoad";
import { DailyEntry } from "../components/Journey";
import { Combo, CombatFlash, DuelHud } from "../components/Combo";
import { OpponentAvatar } from "../components/OpponentAvatar";
import { Activity, ChevronDown, CircleHelp, Crosshair, Shield, SlidersHorizontal, Swords, Timer, X, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScoreEstimate } from "../components/StudyTools";
import { Practice } from "./Practice";
import { GRAMMAR_CATEGORIES, ITEM_BY_ID, TIERS, TOPICS } from "../data/wordBank";
import { DEFAULT_QUEUE, matchLength, MODE_LABEL, setVerdictPending, weaknessDiagnosis } from "../engine/adaptiveEngine";
import { rankView, TIER_LABEL, TIER_TOEIC } from "../engine/rankSystem";
import { aiTurn, duelPoints, OPPONENTS, COLLECTIBLES, duelMockMode, duelScores } from "../engine/duel";
import { AvatarSkin } from "../components/AvatarSkin";
import type { Accent, Challenge, Difficulty, Mode, Progress, Queue, Topic } from "../types";
import { QuestionCard } from "../components/QuestionCard";
import { DailyOverview, RankShowcase, RankStrip, TrainingBadges } from "../components/RankDisplay";
import { Action, SectionTitle, SelectField } from "../components/ui";
import { spring } from "../components/presentation";
import { playSound, comboCount } from "../engine/sfx";

// AI thinking time left per question, kept across unmounts: switching to
// the profile tab and back must not hand the AI a fresh full clock while
// the player's clock was merely paused.
const aiRemainingByKey = new Map<string, number>();

type RankedProps = {
  onPracticeAnswer: (q: import("../engine/practice").Exercise, correct: boolean, combo: number) => import("../types").Earnings;
  drill?: import("../engine/profile").Drill;
  casual: boolean; onMode: (practice: boolean) => void; onMute: () => void;
  onDuelSettings: (length: 5 | 7, opponent: string) => void;
  progress: Progress; at: number; onQueue: (queue: Queue) => void;
  onAccent: (accent: Accent) => void; onStar: (id: string) => void;
  onPick: (question: Challenge, option: number) => void; onNext: () => void; onTimedMode: () => void; onMockMode: () => void;
  onListeningPlay: () => void; onListeningPlayFailed: (questionId: string) => void;
  // Reports the final AI reveal to App, which owns the pending-reveal
  // gate (profile mask, deferred achievements, summary). Keyed by the
  // match key so a stale report cannot clear a later match's gate.
  onDuelReveal: (matchKey: string) => void;
};

export function RankedView(props: RankedProps) {
  const { casual, progress, onMode, onMute } = props;
  return <>
    <div className="battle-switch">
      <div className="segmented panel">
        {["排位模式", "一般對戰"].map((label, i) =>
          <button key={label} aria-pressed={casual === !!i} onClick={() => onMode(!!i)}>{label}</button>)}
      </div>
      <button className="quiet-pill" aria-pressed={progress.muted} onClick={onMute}>{progress.muted ? "🔇 外出靜音" : "🔊 含聽力"}</button>
    </div>
    {!setVerdictPending(progress) && <DailyEntry p={progress} at={props.at}/>}
    {!setVerdictPending(progress) && <ScoreEstimate p={progress}/>}
    {casual && <Practice {...props} />}
    {!casual && !setVerdictPending(progress) && <RewardRoad compact p={progress}/>}
    {!casual && <Duel {...props} />}
  </>;
}

function Duel({ onMute, onDuelSettings, progress, at, onQueue, onAccent, onStar, onPick, onNext, onTimedMode, onMockMode, onListeningPlay, onListeningPlayFailed, onDuelReveal }: RankedProps) {
  const [expanded, setExpanded] = useState(false);
  const { round, queue } = progress;
  const MATCH_LENGTH = matchLength(progress);
  const completed = progress.matchRun.answers.length >= MATCH_LENGTH;
  const duel = duelScores(progress);
  const index = Math.min(MATCH_LENGTH - 1, progress.matchRun.answers.length - Number(!!round?.feedback));
  const nonce = progress.matchRun.nonce ?? "";
  const aiStreak = progress.matchRun.answers.slice(0, index).reduce((streak, answer, answerIndex) =>
    aiTurn(duel.opponent, answer, answerIndex, streak + 1, nonce, duelMockMode(progress), MATCH_LENGTH).correct ? streak + 1 : 0, 0);
  const ai = round ? aiTurn(duel.opponent, round.question, index, aiStreak + 1, nonce, duelMockMode(progress), MATCH_LENGTH) : null;
  // nonce + played distinguish the same question redrawn by a filter change
  // or in a later match, so a stale "AI answered" badge cannot carry over.
  // Opponent + the answers signature close the wholesale-replacement hole:
  // a synced/imported legacy save (no nonce) landing on the same final
  // question at the same played count used to inherit this tab's
  // aiAnswered state and reveal its AI score -- and tombstone the gate --
  // before its own thinking time elapsed. The signature must carry mode
  // and responseMs, not only id/correct: player points are speed-scored,
  // so the same seven ids answered at different speeds are a different
  // settlement (possibly a different winner) and inheriting the reveal
  // disclosed it early. Mock snapshot likewise rescales AI points.
  // Identical keys now imply an identical AI turn and player score, so
  // nothing new is disclosed.
  const answersKey = progress.matchRun.answers
    .map((entry) => `${entry.id}:${entry.mode}:${entry.correct ? 1 : 0}:${entry.responseMs}`).join("|");
  const aiKey = round && ai ? `${nonce}:${duel.opponent.id}:${duelMockMode(progress) ? 1 : 0}:${answersKey}:${round.question.id}:${round.question.mode}:${index}:${progress.played - Number(!!round.feedback)}:${ai.responseMs}` : "";
  // Never reveal merely because a feedback view remounted (tab switch or
  // PWA relaunch): the effect below derives the AI time still remaining
  // from the persisted round clock / session map and fires immediately
  // only when that thinking time has genuinely elapsed.
  const [aiAnsweredKey, setAiAnsweredKey] = useState("");
  const aiAnswered = aiAnsweredKey === aiKey && !!aiKey;
  // Remaining-time bookkeeping: backgrounding (or any re-render) freezes the
  // AI's thinking clock instead of letting it answer while the page is
  // hidden or restarting it from zero.
  const aiClock = useRef({ key: "", remaining: 0 });
  const aiResponseMs = ai?.responseMs ?? 0;
  const roundPaused = round?.pausedAt != null;
  useEffect(() => {
    // The AI clock keeps running after the player answers: revealing the
    // AI result/score before its thinking time elapses breaks the
    // simultaneous-reveal rule and leaks its streak for free.
    if (!round || !aiKey) return;
    if (aiClock.current.key !== aiKey) {
      for (const key of aiRemainingByKey.keys()) if (key !== aiKey) aiRemainingByKey.delete(key);
      // Derive elapsed thinking from the persisted round clock (startedAt
      // shifts on resume, pausedAt freezes it), so a PWA relaunch mid-duel
      // does not hand the AI a fresh full clock while the player's
      // remaining time was preserved. The map only covers tab switches
      // within this session, where it is at least as precise.
      const clockElapsed = round.startedAt == null ? 0
        : Math.max(0, (round.pausedAt ?? Date.now()) - round.startedAt);
      const derived = Math.max(0, aiResponseMs - clockElapsed);
      aiClock.current = { key: aiKey, remaining: Math.min(aiRemainingByKey.get(aiKey) ?? derived, derived) };
    }
    if (aiAnsweredKey === aiKey) return;
    let timer = 0;
    let startedAt = 0;
    let running = false;
    const freeze = () => {
      if (!running) return;
      running = false;
      window.clearTimeout(timer);
      aiClock.current.remaining = Math.max(0, aiClock.current.remaining - (Date.now() - startedAt));
      aiRemainingByKey.set(aiKey, aiClock.current.remaining);
    };
    const schedule = () => {
      if (running || document.hidden || roundPaused) return;
      running = true;
      startedAt = Date.now();
      timer = window.setTimeout(() => {
        running = false;
        aiClock.current.remaining = 0;
        aiRemainingByKey.delete(aiKey);
        setAiAnsweredKey(aiKey);
        if (progress.sound && !round.feedback) void playSound("tick");
      }, round.feedback ? Math.min(900, aiClock.current.remaining) : aiClock.current.remaining);
    };
    const onVisibility = () => { if (document.hidden) freeze(); else schedule(); };
    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      freeze();
    };
  }, [round, aiKey, aiResponseMs, aiAnsweredKey, roundPaused, progress.sound]);
  const title = COLLECTIBLES.find((item) => item.id === progress.equipped?.title)?.name ?? "初出茅廬";
  // Only the feedback panel uses this, to mark which of the item's labels
  // are actually diagnosed weaknesses instead of implying every tag is one.
  const diagnosedWeaknesses = useMemo(
    () => weaknessDiagnosis(progress).slice(0, 5).map(({ label }) => label),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress.items, progress.history, progress.mistakes]);
  const aiRevealed = !round?.feedback || aiAnswered;
  const displayAi = aiRevealed || !ai ? duel.ai : duel.ai - ai.points;
  const roundItem = round ? ITEM_BY_ID.get(round.question.id) : undefined;
  // Pending covers Q1 feedback AND answering the companion: masking only
  // the feedback screen revealed Q1 through the score/LP/streak the
  // moment the player moved on to Q2.
  const companionPending = setVerdictPending(progress);
  const streak = companionPending ? 0 : comboCount(progress.matchRun.answers);
  const last = progress.matchRun.answers.at(-1);
  const hit = round?.feedback && streak && last
    ? duelPoints(true, last.responseMs, index, streak, last.mode, last.id, duelMockMode(progress), MATCH_LENGTH) : 0;
  const rivalHit = !companionPending && round?.feedback && aiAnswered && ai?.points;
  const scale = Math.max(200, duel.player, displayAi);
  function bar(points: number) {
    return <span className="score-track"><i style={{ width: companionPending ? 0 : points / scale * 100 + "%" }} /></span>;
  }
  // On the final companion's feedback, repay the deferred Q1 verdict
  // explicitly instead of leaving the player to infer it from the score
  // jump. Only when Q1 was answered in this same match.
  const previousAnswer = progress.matchRun.answers.at(-2);
  const previousItem = previousAnswer ? ITEM_BY_ID.get(previousAnswer.id) : undefined;
  const companionCorrect = round?.feedback && roundItem?.passage
    && (roundItem.passage.questionCount ?? 1) > 1
    && (roundItem.passage.questionIndex ?? 1) === roundItem.passage.questionCount
    && previousItem?.passage?.groupId === roundItem.passage.groupId
    ? previousAnswer!.correct : null;
  // Chips show the conditions this match is actually played under, not
  // only the live toggles: an imported/legacy mock snapshot (mockValid
  // with the toggle off) runs 990 timing and exam listening rules while
  // both chips read off, so the countdown and two-play limit looked
  // unannounced. Once the match completes the chips go back to the
  // toggles, which are what the next match will use.
  const effectiveMock = !completed && duelMockMode(progress);
  const effectiveTimed = progress.timedMode || effectiveMock;
  // The queue controls are a summary bypass on the final feedback: any
  // filter change at the last answer opens the match-summary modal (App's
  // queue handler), revealing the AI score/result before its thinking
  // time elapsed -- the exact reveal the next button's aiAnswered gate
  // exists to delay. Lock the onQueue controls until the AI reveals;
  // mid-match feedback keeps them usable for preparing the next draw.
  const summaryGatePending = completed && !!round?.feedback && !aiAnswered;
  // Lift the reveal to App exactly when this view stops masking the AI
  // score on a completed match. Reporting only the completed match
  // (not every question) keeps a mid-match reveal from clearing the
  // settlement gate. No reported-key latch: App tombstones only a
  // still-masked settlement, so re-reporting is a no-op -- while a latch
  // stranded the mask when a sync re-landed the same match unrevealed
  // (another tab's pre-reveal save) after this tab had already reported
  // it, leaving chest/export/drill blocked until the clock elapsed.
  // Mirrors App's matchKeyOf exactly (base + settlement signature hash):
  // a same-ids revenge/legacy match must not inherit a revealed
  // tombstone, and the reveal report must name the key App is masking.
  const matchKey = (() => {
    const base = nonce || progress.matchRun.answers.map((entry) => entry.id).join("|");
    let hash = 2166136261;
    const text = `${progress.matchRun.opponentId ?? ""}:${duelMockMode(progress) ? 1 : 0}:${answersKey}`;
    for (let index = 0; index < text.length; index += 1)
      hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    return `${base}#${(hash >>> 0).toString(16).padStart(8, "0")}`;
  })();
  useEffect(() => {
    if (!completed || !round?.feedback || !aiAnswered) return;
    onDuelReveal(matchKey);
  }, [completed, round?.feedback, aiAnswered, matchKey, onDuelReveal]);
  // The 990 chip must describe the match being played, not the raw
  // toggle: an imported/legacy save can carry mockMode lit over a
  // non-mock snapshot (duelMockMode false), and the lit chip claimed
  // 990 conditions the countdown/listening rules were not enforcing.
  // After completion the chip goes back to the toggle, which is what
  // the next match will use.
  const mockChipActive = completed ? !!progress.mockMode : effectiveMock;

  return (
    <>
      <div className="ranked-layout">
        <div className="training-column">
          {/* Neutral placeholders, not blurred values: the masked strip
              still carried LP/streak/promotion pips in the DOM and aria
              labels, readable by screen readers (and barely blurred
              large streak numerals) before the companion was answered. */}
          {companionPending
            ? <section className="panel framed" aria-label="目前排位" style={{ minHeight: 104, display: "grid", placeItems: "center", padding: "11px 18px" }}>
                <span className="training-chip"><Shield size={15} />題組完成後公布段位與連勝</span>
              </section>
            : <RankStrip progress={progress} />}
          {round?.feedback && !companionPending && <CombatFlash points={hit} streak={streak} />}
          <DuelHud hit={!!hit} rival={!!rivalHit}>
            <div className="duel-player"><AvatarSkin id={progress.equipped?.avatar} frame={progress.equipped?.frame} size={52} label="你的頭像造型" /><strong>{progress.playerName}</strong><small>{title}</small><b>{companionPending ? "—" : duel.player}</b>{bar(duel.player)}</div>
            <div className="duel-center">{streak < 2 && <em className="vs-seal">VS</em>}
              <Combo count={streak} /><span>第 {Math.min(MATCH_LENGTH, progress.matchRun.answers.length + Number(!round?.feedback))} / {MATCH_LENGTH} 題{index === MATCH_LENGTH - 1 ? "・決勝加倍 ×2" : ""}</span>
              <small>{!companionPending && round?.feedback && ai && aiAnswered ? `對手${ai.correct ? "答對" : "答錯"} +${ai.points}` : aiAnswered ? "對手已作答" : "對手思考中…"}</small></div>
            <div className="duel-player duel-rival"><OpponentAvatar opponent={duel.opponent} /><strong>{duel.opponent.name}</strong><small>{duel.opponent.title}</small><b>{companionPending ? "—" : displayAi}</b>{bar(displayAi)}</div>
          </DuelHud>
          {companionPending
            ? <div className="training-badges" aria-label="每日訓練狀態">
                <span className="training-chip"><Shield size={15} />題組完成後公布訓練狀態</span>
              </div>
            : <TrainingBadges progress={progress} at={at} />}
          <section className="queue-panel panel" data-open={expanded} aria-label="配對設定">
            <button type="button" className="queue-toggle" aria-expanded={expanded} aria-controls="match-filters" onClick={() => setExpanded(!expanded)}>
              <span className="queue-left"><span className="queue-icon"><SlidersHorizontal size={16} /></span><strong>配對設定</strong>
                <span className="queue-divider" /><span className="queue-mode">{MODE_LABEL[queue.mode]}</span></span>
              <span className="queue-right"><span className="queue-pill"><i />{queue.difficulty === "auto" ? "自適應" : TIER_LABEL[queue.difficulty].split(" ")[0]}</span>
                <ChevronDown size={17} className={expanded ? "chevron-open" : ""} /></span>
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div id="match-filters" className="queue-drawer" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                  <div className="duel-settings">
                    <div role="group" aria-label="對決題數">{([7, 5] as const).map(n =>
                      <button type="button" className="training-chip" key={n} disabled={mockChipActive}
                        data-active={(mockChipActive ? 7 : progress.duelLength ?? 7) === n}
                        aria-pressed={(mockChipActive ? 7 : progress.duelLength ?? 7) === n}
                        onClick={() => onDuelSettings(n, progress.preferredOpponent ?? "")}>{n === 7 ? "標準 7 題" : "快打 5 題"}</button>)}</div>
                    <SelectField label="指定對手" value={progress.preferredOpponent ?? ""}
                      onChange={e => onDuelSettings(progress.duelLength ?? 7, e.target.value)}>
                      <option value="">依牌位自動配對</option>
                      {OPPONENTS.map(o => <option key={o.id} value={o.id}>{o.name}・{o.title}</option>)}
                    </SelectField>
                    <div className="opponent-roster" role="group" aria-label="指定對手頭像">
                      {OPPONENTS.map(o => <button key={o.id} type="button" title={o.name} aria-label={o.name}
                        aria-pressed={progress.preferredOpponent === o.id}
                        onClick={() => onDuelSettings(progress.duelLength ?? 7, o.id)}>
                        <OpponentAvatar opponent={o} size={38} />
                      </button>)}
                    </div>
                    <small>{progress.matchRun.answers.length || (effectiveTimed && round) ? "本場已鎖定，變更將於下一場生效" : "最後一題得分加倍"}</small>
                  </div>
                  <SelectField label="難度" disabled={summaryGatePending} value={queue.difficulty} onChange={(event) => onQueue({ ...queue, difficulty: event.target.value === "auto" ? "auto" : Number(event.target.value) as Difficulty })}>
                    <option value="auto">自動調整難度</option>
                    {TIERS.map((tier) => <option key={tier} value={tier}>{TIER_LABEL[tier]} · {TIER_TOEIC[tier]}</option>)}
                  </SelectField>
                  <SelectField label="題型" disabled={summaryGatePending} value={queue.mode} onChange={(event) => onQueue({ ...queue, mode: event.target.value as Mode, revengeIds: undefined })}>
                    {Object.entries(MODE_LABEL).map(([value, label]) => <option key={value} value={value}>{value === "revenge" ? "🔥 " : ""}{label}</option>)}
                  </SelectField>
                  <SelectField label="主題" disabled={summaryGatePending} value={queue.topic} onChange={(event) => onQueue({ ...queue, topic: event.target.value as Topic | "all" })}>
                    <option value="all">所有主題</option>
                    {TOPICS.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
                  </SelectField>
                  {(queue.mode === "grammar" || queue.mode === "cloze") && <SelectField label="文法考點" disabled={summaryGatePending} value={queue.grammarCat ?? "all"}
                    onChange={(event) => onQueue({ ...queue, grammarCat: event.target.value })}>
                    <option value="all">全部考點</option>
                    {GRAMMAR_CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}
                  </SelectField>}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="queue-training">
              <span className="match-progress" aria-live="polite"><Swords size={15} />本場 {progress.matchRun.answers.length} / {MATCH_LENGTH} 題</span>
              <button type="button" className="training-chip" data-active={effectiveTimed || undefined} aria-pressed={effectiveTimed} onClick={onTimedMode}><Timer size={15} />考場限時</button>
              <button type="button" className="training-chip" data-active={mockChipActive || undefined} aria-pressed={mockChipActive} onClick={onMockMode}
                title="每場固定 7 題 tier 6（950–990 訓練深度）：Part 2 聽力・文法・字彙・Part 3/4 聽力・Part 7 閱讀・單字專練・Part 6 情境；7 題粗估，非正式考試比例，不保證滿分"><Zap size={15} />990 限時模擬</button>
              {queue.mode === "revenge" && queue.weaknessLabel &&
                <button type="button" className="training-chip" data-active="true" disabled={summaryGatePending} aria-label={`清除${queue.weaknessLabel}專練`}
                  onClick={() => onQueue({ ...queue, weaknessLabel: undefined })}>專練：{queue.weaknessLabel}<X size={14} /></button>}
              {(queue.mode === "grammar" || queue.mode === "cloze") && queue.grammarCat && queue.grammarCat !== "all" &&
                <button type="button" className="training-chip" data-active="true" disabled={summaryGatePending} aria-label={`清除${queue.grammarCat}專攻篩選`}
                  onClick={() => onQueue({ ...queue, grammarCat: "all" })}>專攻：{queue.grammarCat}<X size={14} /></button>}
            </div>
          </section>
          {round ? (
            <QuestionCard onMute={onMute} key={`${round.question.id}-${round.question.mode}-${progress.played - Number(!!round.feedback)}`}
              question={round.question} picked={round.feedback?.picked ?? null} feedback={round.feedback} lpPending={!completed || progress.matchRun.pendingLp}
              accent={progress.accent} marked={progress.bookmarks.includes(round.question.id)}
              timedFrom={(progress.timedMode || duelMockMode(progress)) && round.pausedAt == null ? round.timedFrom : null} deferStudy={!completed || !aiAnswered} mockMode={duelMockMode(progress)} examMode={progress.timedMode || duelMockMode(progress)} diagnosedWeaknesses={diagnosedWeaknesses}
              listeningPlays={round.listeningPlays ?? 0} onListeningPlay={onListeningPlay} onListeningPlayFailed={onListeningPlayFailed} companionCorrect={companionCorrect}
              onAccent={onAccent} onStar={() => onStar(round.question.id)} onPick={(option) => onPick(round.question, option)}
              onNext={onNext} nextDisabled={!!round.feedback && !aiAnswered}
              nextLabel={round.feedback && !aiAnswered ? "對手思考中…" : completed ? "查看賽後結算" : "下一題"} />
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
          {/* The showcase was never masked: on desktop its LP meter and
              rank name disclosed the deferred Q1 verdict (including a
              promotion) while the companion was still unanswered. */}
          {companionPending
            ? <section className="panel framed empty-panel" style={{ minHeight: 326, alignContent: "center" }}>
                <Shield size={33} />
                <h2>題組進行中</h2>
                <p>完成題組後公布段位與積分。</p>
              </section>
            : <RankShowcase rank={rankView(progress.rank)} />}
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
