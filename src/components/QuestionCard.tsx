import { AnswerKey, OptionList } from "./AnswerMeaning";
import { ReviewStep, SaveExpression, Transcript } from "./StudyTools";
import { ReportButton } from "../components/Journey";
import { fitWords } from "./fitWords";
import { useBattleFit } from "./useBattleFit";
import { ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, ListTree, Lightbulb, Shield, Swords, Timer, Volume2, X } from "lucide-react";
import { motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ITEM_BY_ID, LISTENING34_ITEMS, READING_MODE_ITEMS } from "../data/wordBank";
import { itemRank, MODE_LABEL, questionPrompt, rankTimeLimit, weaknessLabels } from "../engine/adaptiveEngine";
import { pictureOptions } from "../engine/route";
import { POINTS, signedLp } from "../engine/rankSystem";
import type { Accent, Challenge, QuestionMode, RankedFeedback, StudyItem } from "../types";
import { listeningClip } from "../engine/listeningClip";
import { useHush } from "../engine/music";
import { resolveAccent, speakListening, speechAvailable, speechBusy, stopSpeech } from "../engine/speech";
import { AccentPicker, Action, AudioControls, StarButton } from "./ui";
import { GlossLine, HeardWord, HintBar, TapText, type Gloss } from "./Beginner";
import { hintRemoves, hintText } from "../engine/village";
import { spring } from "./presentation";

const instructions = {
  enZh: "選出最貼切的中文意思",
  zhEn: "選出對應的英文單字或片語",
  cloze: "選出最適合填入空格的詞語",
  grammar: "選出最自然、正確的搭配",
  paraphrase: "選出最符合標示詞語在句中意思的選項",
  part2: "聽完考題，選出最合適的回應",
  part34: "聽完對話或廣播，依內容選出正確答案",
  reading7: "閱讀短文，依內容選出正確答案",
  wordSkill: "依搭配、詞形與情境選出正確答案",
};

function Countdown({ from, duration, onTimeout }: { from: number; duration: number; onTimeout: () => void }) {
  const [at, setAt] = useState(Date.now);
  const timeoutRef = useRef(onTimeout);
  useEffect(() => { timeoutRef.current = onTimeout; }, [onTimeout]);
  const remaining = Math.max(0, Math.min(duration, from + duration - at));
  useEffect(() => {
    const deadline = from + duration;
    let lastTick = Date.now();
    let wasHidden = false;
    function tick() {
      // Background time never counts: App freezes the round clock while
      // hidden and shifts `from` on return (remounting this countdown), so
      // a throttled background tick must not fire the timeout.
      if (document.hidden) { wasHidden = true; return; }
      const now = Date.now();
      // The return tick itself still carries the pre-background `from`:
      // App's resume commit shifts the anchors synchronously in its own
      // visibility listener, but this closure's deadline has not been
      // remounted yet, so firing here scored a spurious timeout -- and
      // pick() cleared the counted listening play's pending/playing
      // guards, letting the next tap burn the second formal play over
      // the resumed first one. The gap heuristic alone missed short
      // backgrounding (notification shade, call banner): hidden for
      // under a second with the deadline inside that span, the return
      // tick's gap stayed under 1000ms and the timeout fired anyway.
      // Any tick that saw the page hidden therefore disarms the next
      // visible tick outright; a tick gap far beyond the 250ms interval
      // (throttling/sleep without a hidden tick) does the same. The
      // remounted countdown (or the next tick, if the deadline
      // genuinely passed while visible) decides instead.
      if (wasHidden) { wasHidden = false; lastTick = now; setAt(now); return; }
      const gap = now - lastTick;
      lastTick = now;
      if (now >= deadline && gap <= 1000) timeoutRef.current();
      else setAt(now);
    }
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    tick();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [from, duration]);
  return <div className={`countdown ${remaining < 5000 ? "countdown-crimson" : remaining <= 10000 ? "countdown-amber" : ""}`}>
    <div className="countdown-track" role="progressbar" aria-label="作答倒數"
      aria-valuemin={0} aria-valuemax={duration / 1000} aria-valuenow={Math.ceil(remaining / 1000)}>
      <span style={{ width: `${remaining / duration * 100}%` }} />
    </div>
    <span className="countdown-label"><Timer size={13} />{Math.ceil(remaining / 1000)}s</span>
  </div>;
}

// The question's sentence in Chinese, right or wrong, before any explanation.
function SentenceZh({ item, label }: { item: StudyItem; label: string }) {
  // A Part 2 reply is the right option: its Chinese is on the line below.
  const lines = [item.passage ? item.passage.passageZh : item.part2 ? item.part2.questionZh : item.sentenceZh ?? item.exampleZh];
  if (!lines[0]) return null;
  return <div className="sentence-zh"><small>{label}</small>
    {lines.map((line, index) => line && <p key={index}>{line}</p>)}</div>;
}

export function WordExample({ item, accent, text = item.exampleEn ?? item.usage?.en, translated = false }: { item: StudyItem; accent: Accent; text?: string; translated?: boolean }) {
  // translated: the Chinese is already on screen, above the explanation.
  const zh = !translated && (text === item.usage?.en ? item.usage?.zh : text === item.exampleEn && (item.exampleZh ?? item.sentenceZh));
  if (!text) return null;
  return (
    <div className="example-block">
      <div><p lang="en">{text}</p>{zh && <p>{zh}</p>}</div>
      <AudioControls text={text} accent={accent} simple />
    </div>
  );
}

function ReadingPair({ first, second }: { first: string; second: string }) {
  const [page, setPage] = useState(0);
  return <div className="reading-pair">
    <div className="reading-switch" role="group" aria-label="切換文章">
      {[0, 1].map(index => <button key={index} type="button" aria-pressed={page === index}
        onClick={() => setPage(index)}>文章 {index + 1}</button>)}
    </div>
    <Passage page={page}>{page ? second : first}</Passage>
  </div>;
}

// A text that does not fit fades out at the bottom and offers the rest, so a
// line that happens to end on the edge never looks like the end of the text.
function Passage({ children, page = 0 }: { children: ReactNode; page?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [end, setEnd] = useState(false);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    node.scrollTop = 0;
    const measure = () => {
      setMore(node.scrollHeight > node.clientHeight + 4);
      setEnd(node.scrollTop + node.clientHeight >= node.scrollHeight - 6);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [page]);
  return <div className="passage-box" data-open={open || undefined} data-more={(more && !open) || undefined} data-end={end || undefined}>
    <div ref={box} className="reading-passage" lang="en" tabIndex={0}
      onScroll={({ currentTarget: node }) => setEnd(node.scrollTop + node.clientHeight >= node.scrollHeight - 6)}>{children}</div>
    {(more || open) && <button type="button" className="passage-more" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span>{open ? "收合文章" : "展開全文"}<ChevronDown size={15} aria-hidden="true" /></span></button>}
  </div>;
}

function Why({ title, children }: { title: string; children: ReactNode }) {
  return <div className="usage-tip"><Lightbulb size={17} aria-hidden="true" /><span>
    <strong>{title}</strong><span className="usage-note">{children}</span></span></div>;
}

export type SetVerdict = { correct: boolean; picked?: string };
// The earlier questions of a set were answered without a verdict, to keep the
// text from giving the next one away. The last answer pays all of them back,
// in full view, before its own. The reasons are with the rest of 看詳解.
function SetAnswers({ items, mode, verdicts }: { items: StudyItem[]; mode: QuestionMode; verdicts?: Readonly<Record<string, SetVerdict>> }) {
  return <>{items.map(item => {
    const { id, passage } = item;
    const verdict = verdicts?.[id];
    return <section key={id} className="set-answer" data-correct={verdict?.correct}>
      <h3>{verdict && (verdict.correct ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />)}
        第 {passage!.questionIndex ?? 1} 題{verdict && (verdict.correct ? "答對了" : "答錯了")}</h3>
      <p className="set-question" lang="en">{passage!.question}</p>
      <AnswerKey item={item} mode={mode} picked={verdict?.correct ? undefined : verdict?.picked} answer={passage!.answer} />
    </section>;
  })}</>;
}

// Exam-length texts get most of the screen; the page scrolls to the answers.
function LongPassage({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return <div className="reading-long" data-open={open || undefined}>
    <div className="reading-passage" lang="en" tabIndex={0}>
      {text.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
    <button type="button" className="quiet-pill" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? "收合文章" : "展開全文"}</button>
  </div>;
}

export function QuestionCard({ standalone = false, deferStudy = false, onMute, question, picked, feedback, lpPending, accent, marked, onAccent, onStar, onPick, onNext, nextLabel = "下一題", timedFrom, mockMode = false, examMode = false, diagnosedWeaknesses = [], listeningPlays, onListeningPlay, onListeningPlayFailed, earlier, helpful = false, hinted = false, onHint, level }: {
  // level: how hard the text is, in place of the rank it belongs to.
  level?: string;
  // helpful: words can be tapped for their Chinese and a hint is offered.
  // hinted: help was already used on this question (kept in the save).
  helpful?: boolean; hinted?: boolean; onHint?: () => void;
  standalone?: boolean; deferStudy?: boolean; onMute?: () => void; question: Challenge; picked: number | null; feedback?: RankedFeedback | null; lpPending?: boolean; accent: Accent; marked: boolean;
  onAccent: (accent: Accent) => void; onStar: () => void; onPick: (option: number) => void;
  onNext: () => void; nextLabel?: string; timedFrom?: number | null; mockMode?: boolean;
  // Timed play is a formal condition (tabs lock, filters lock), so its
  // listening runs exam rules too -- two plays, no transcript peek, no
  // slow speed, masked Part 2 options. Keying those rules off mockMode
  // alone left the transcript one tap away in a timed match. mockMode
  // still selects the shorter 990 countdown limits.
  examMode?: boolean;
  diagnosedWeaknesses?: readonly string[];
  // Verdicts of the set's earlier questions by id, read only on the final
  // question's feedback. An id is missing when it was answered elsewhere.
  earlier?: Readonly<Record<string, SetVerdict>>;
  // Ranked rounds persist the play count in the save (990 two-play budget
  // must survive tab switches / relaunch); placement keeps local state.
  listeningPlays?: number; onListeningPlay?: () => void;
  // A TTS failure must refund the counted play: the 990 two-play budget
  // measures listening, and a browser speech error the player never heard
  // otherwise burned half the budget with no transcript fallback.
  onListeningPlayFailed?: (questionId: string) => void;
}) {
  const item = ITEM_BY_ID.get(question.id)!;
  const cardRef = useBattleFit(question.id, picked === null && !ITEM_BY_ID.get(question.id)?.passage?.long && !ITEM_BY_ID.get(question.id)?.passage?.medium);
  const mode = question.mode;
  const listening = mode === "part2" ? item.part2 : undefined;
  const passage = mode === "part34" || mode === "reading7" ? item.passage : undefined;
  const isSentence = mode === "cloze" || mode === "grammar" || mode === "paraphrase" || mode === "wordSkill" || !!passage;
  const prompt = questionPrompt(item, mode);
  const detail = item.grammar ?? item.wordSkill ?? item.paraphrase ?? listening ?? passage ?? item;
  const selected = picked !== null && picked >= 0 ? question.options[picked] : "";
  const example = detail.completed ?? (isSentence && prompt.includes("_____")
    ? prompt.replace("_____", () => question.answer) : mode === "paraphrase" || passage ? undefined : item.exampleEn ?? item.usage?.en);
  const note = (mode === "grammar" || (mode === "cloze" && item.part)) ? item.grammar?.note ?? item.tip : item.tip;
  const correct = picked !== null && question.options[picked] === question.answer;
  const companionPending = !standalone && !!passage && (passage.questionIndex ?? 1) < (passage.questionCount ?? 1);
  // Until the
  // final companion is answered, the transcript / passageZh / analysis
  // stay masked in general play exactly as in formal play.
  const setIncomplete = !standalone && !!passage && (passage.questionCount ?? 1) > 1 &&
    (companionPending || picked === null);
  // The deferred explanations are repaid on the set's final question so the
  // anti-leak delay does not cost the learner the earlier questions' why.
  const setSoFar = !standalone && picked !== null && passage && (passage.questionCount ?? 1) > 1 && (passage.questionIndex ?? 1) === passage.questionCount
    ? (passage.kind === "listening" ? LISTENING34_ITEMS : READING_MODE_ITEMS).filter(entry =>
      entry.passage?.groupId === passage.groupId && (entry.passage?.questionIndex ?? 1) < (passage.questionIndex ?? 1)) : [];
  const extended = !!(passage?.long || passage?.medium);
  const [gloss, setGloss] = useState<Gloss | null>(null);
  const [asked, setAsked] = useState(false);
  // A beginner word shown as pictures or only heard; without pictures or a
  // voice the plain question is asked instead.
  const pictures = pictureOptions(question, item);
  const [shown, showWord] = useState(false);
  const heard = question.view === "sound" && speechAvailable() && !shown && picked === null;
  const rank = itemRank(item);
  const translation = hintText(item);
  // Tapping a word is help too, but only the button takes options away.
  const removed = helpful && asked && hinted && !translation ? hintRemoves(question.id, question.options, question.answer) : [];
  function tapped(next: Gloss) {
    setGloss(next);
    if (picked === null) onHint?.();
  }
  // A single word is the question itself; tapping it would give the answer.
  const tappable = helpful && (!!item.phrase || (mode !== "enZh" && mode !== "zhEn"));
  const text = (value: string) => tappable ? <TapText text={value} active={gloss?.word} onTap={tapped} /> : value;
  const feedbackRef = useRef<HTMLDivElement>(null);
  const scrollFeedback = useRef(false);
  const [prefix, suffix] = prompt.split("_____");
  const [speed, setSpeed] = useState(() => {
    try {
      const rate = Number(localStorage.getItem("listening-speed"));
      if ([.8, 1, 1.2].includes(rate)) return rate;
    } catch { /* Storage can be disabled. */ }
    return 1;
  });
  const [audioState, setAudioState] = useState({ id: "", error: false, partial: false });
  const audioError = audioState.id === question.id && audioState.error;
  const audioPartial = audioState.id === question.id && audioState.partial;
  const setAudioError = (value: boolean, partial = false) => setAudioState(
    { id: question.id, error: value, partial: value && partial });
  const [playState, setPlayState] = useState({ key: "", count: 0 });
  const playKey = `${question.id}:${mode}`;
  const plays = listeningPlays ?? (playState.key === playKey ? playState.count : 0);
  // A counted formal play whose audio has not provably started yet: the
  // button shows 準備播放中 and further taps are ignored until started /
  // failed / ended settles it, however long a network voice buffers.
  const [pendingKey, setPendingKey] = useState("");
  const pendingPlay = pendingKey === playKey && picked === null;
  // A counted formal play that has provably started and not yet ended:
  // re-taps during it are ignored (see playListening), so the button
  // says 播放中 instead of inviting a second tap that would burn the
  // other formal play on an accidental double-tap.
  const [playingKey, setPlayingKey] = useState("");
  const playingPlay = playingKey === playKey && picked === null;
  const clip = listening || mode === "part34" ? listeningClip(question.id) : null;
  const resolved = clip?.accent ?? resolveAccent(accent, question.id);
  const termStart = mode === "paraphrase" ? prompt.indexOf(item.term) : -1;

  // In a formal match the Part 2 options are masked, so one counted play must
  // speak the question and all three options (as the real exam audio
  // does); counting each option button against the 2-play limit made it
  // impossible to hear every option even once.
  const formalListening = mockMode || examMode;
  // Only practice permits a post-answer peek before deferred review.
  const reviewReady = picked !== null && !companionPending;
  const peek = reviewReady && deferStudy;
  const studyReady = (reviewReady && !deferStudy) || (peek && !formalListening);
  // Exam-length readings keep theirs folded: it is a page of its own.
  useHush((!!listening || mode === "part34") && !studyReady);
  const translated = !companionPending && (listening || mode === "part34" ? studyReady : passage ? !extended : isSentence);
  // Exam listening keeps its Chinese back until the match is reviewed.
  const explained = !companionPending && (!(listening || mode === "part34") || studyReady);
  const answerGloss = detail.gloss && <span className="feedback-gloss" lang="en">[={detail.gloss}]</span>;
  // A passage set's non-final question must not be replayable from its
  // feedback screen, formal or general: the companion shares the
  // passage, so feedback replays leaked extra listening before Q2 (and
  // broke the formal two-play budget). Replay opens again on the final
  // companion's feedback, when the set is complete. picked !== null is
  // load-bearing: companionPending is also true while Q1 is still
  // unanswered, and locking then disabled its first (counted) play.
  const replayLocked = companionPending && picked !== null;
  const optionText = listening && formalListening
    ? question.options.map((option, index) =>
        `Option ${String.fromCharCode(65 + index)}. ${/[.!?]$/.test(option) ? option : `${option}.`}`).join(" ")
    : null;
  const mockPart2Text = optionText ? `${prompt} ${optionText}` : null;
  const available = speechAvailable() || (!!clip?.url && !optionText && typeof Audio !== "undefined");

  const lastCountedPlayAt = useRef(0);
  const lastCountedKey = useRef("");
  // The counted play still waiting for proof of audible start, and the
  // optimistic count of plays already charged on this question (the
  // persisted count re-renders asynchronously, so a fast re-tap right
  // after started must not slip past the two-play budget on stale props).
  const pendingRef = useRef<{ token: number; key: string; at: number; expiresAt: number } | null>(null);
  const playingRef = useRef<{ token: number; key: string } | null>(null);
  const countedRef = useRef({ key: "", count: 0 });
  // Speech callbacks settle long after the tap, possibly after answering
  // or moving to the companion: they must judge the live screen, not the
  // closure at tap time, or a buffered play starting during Q1 feedback
  // would be charged to (or leak into) the wrong round.
  const liveRef = useRef({ key: playKey, picked, companionPending });
  useEffect(() => { liveRef.current = { key: playKey, picked, companionPending }; });
  // Returning from background: extend a pending counted play's
  // anti-brick expiry past the resume, synchronously on the
  // visibilitychange -- background timers are throttled, so the
  // expiry timer in playListening may not have run while hidden and
  // a tap in the first moments back could otherwise supersede the
  // resumed play and burn the second formal play.
  useEffect(() => {
    function onVisible() {
      if (document.hidden) return;
      const pending = pendingRef.current;
      if (pending) pending.expiresAt = Math.max(pending.expiresAt, Date.now() + 5000);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  // A speech callback can arrive after this card unmounted (answered, next
  // question -- possibly the same item redrawn): charging or refunding
  // then would move the new round's play count. The token is invalidated
  // on unmount and superseded by each new play.
  const playToken = useRef(0);
  useEffect(() => () => { playToken.current += 1; pendingRef.current = null; playingRef.current = null; }, []);
  // Answering stops speech in the parent, which suppresses the pending
  // play's callbacks: without clearing at pick time, the stale pending
  // entry (and its 準備播放中 label) survived into feedback and could
  // block a later formal play of this same card -- e.g. a cross-tab
  // sync adopting this question unanswered again -- for up to the 30s
  // anti-brick expiry, with taps silently ignored.
  const removedRef = useRef<readonly string[]>([]);
  useEffect(() => { removedRef.current = removed; });
  const pick = useCallback((option: number) => {
    // The keyboard must respect an option the hint took away.
    if (removedRef.current.includes(question.options[option])) return;
    pendingRef.current = null;
    playingRef.current = null;
    setPendingKey("");
    setPlayingKey("");
    onPick(option);
  }, [onPick, question.options]);
  const timeout = () => pick(-1);
  function playListening(text: string, main = false) {
    if (replayLocked) return;
    // A formal (990 mock / timed) question measures listening, not
    // transcript reading: two plays, no slow speed, no peeking
    // (enforced in the tools row below). Only those plays are guarded
    // and budget-checked; training/option audio stays freely tappable.
    const guarded = formalListening && picked === null;
    if (guarded) {
      const now = Date.now();
      const pending = pendingRef.current;
      // Until started/failed/ended settles the previous tap, re-taps are
      // the same intended listen: a network voice buffering past the old
      // 600ms guard used to let a second tap supersede the first and
      // burn both formal plays on one actual listen. The 30s expiry is
      // only an anti-brick fallback for a play superseded outside this
      // card (the speech watchdog settles a live play well before that);
      // the 600ms floor still catches a double-tap whose audio started
      // almost instantly.
      if (pending && pending.key === playKey && now < pending.expiresAt) return;
      // A counted play already speaking: a re-tap (accidental
      // double-tap past the 600ms floor, or tapping again because the
      // passage is long) used to supersede it and burn the second
      // formal play on one intended listen. Ignore re-taps until it
      // ends/fails; the next tap after that is the real second play.
      // speechBusy() distinguishes a live play from one superseded
      // outside this card (cross-tab stopSpeech), whose end callback
      // will never arrive to clear playingRef -- that stale entry is
      // dropped here instead of bricking the button.
      if (playingRef.current?.key === playKey) {
        if (speechBusy()) return;
        playingRef.current = null;
        setPlayingKey("");
      }
      if (lastCountedKey.current === playKey && now - lastCountedPlayAt.current < 600) return;
      const charged = countedRef.current.key === playKey ? countedRef.current.count : 0;
      if (Math.max(plays, charged) >= 2) return;
      lastCountedKey.current = playKey;
      lastCountedPlayAt.current = now;
    }
    setAudioError(false);
    const token = ++playToken.current;
    // Charge at proof of start, not at tap: an unstarted failure then
    // costs nothing and needs no refund, and buffering time is free.
    // Only guarded formal plays are countable: training and per-option
    // listens used to charge the persisted listeningPlays too, so two
    // free training listens (or option taps) silently burned the formal
    // two-play budget if the round later became formal (cross-tab sync
    // adopting a mock/timed snapshot of this same question).
    const countable = guarded;
    let chargedThisPlay = false;
    let refunded = false;
    const clearPending = () => {
      if (pendingRef.current?.token !== token) return;
      pendingRef.current = null;
      setPendingKey("");
    };
    const clearPlaying = () => {
      if (playingRef.current?.token !== token) return;
      playingRef.current = null;
      setPlayingKey("");
    };
    if (guarded) {
      const at = Date.now();
      pendingRef.current = { token, key: playKey, at, expiresAt: at + 30000 };
      setPendingKey(playKey);
      // The 30s anti-brick expiry must not run while the page is
      // hidden: backgrounding pauses narration, so a player who
      // returns after a minute found the pending guard gone and the
      // resumed play unlabelled -- one tap then superseded it and
      // burned the second formal play. While hidden nobody can tap,
      // so defer; on return, give the resumed audio a few seconds to
      // prove its start (onStarted clears pending) before expiring.
      const expirePending = () => {
        const pending = pendingRef.current;
        if (pending?.token !== token) return;
        if (document.hidden) {
          pending.expiresAt = Date.now() + 5000;
          window.setTimeout(expirePending, 1000);
          return;
        }
        if (Date.now() < pending.expiresAt) {
          window.setTimeout(expirePending, pending.expiresAt - Date.now());
          return;
        }
        clearPending();
      };
      window.setTimeout(expirePending, 30000);
    }
    const chargeOnce = () => {
      if (!countable || chargedThisPlay) return;
      const live = liveRef.current;
      // Answered or moved on while buffering: the parent only charges an
      // unanswered round anyway, and charging local state now could
      // inflate a later redraw of this item.
      if (live.key !== playKey || live.picked !== null) return;
      chargedThisPlay = true;
      const charged = countedRef.current.key === playKey ? countedRef.current.count : 0;
      countedRef.current = { key: playKey, count: Math.max(plays, charged) + 1 };
      if (onListeningPlay) onListeningPlay();
      else setPlayState((state) => ({ key: playKey, count: (state.key === playKey ? state.count : 0) + 1 }));
    };
    speakListening(main ? clip?.url : undefined, text, resolved, guarded ? 1 : speed, main ? optionText : null, {
      onStarted: () => {
        if (token !== playToken.current) return;
        clearPending();
        const live = liveRef.current;
        // Buffered audio surfacing on the companion question, or during
        // Q1's deferred feedback, is an uncharged extra listen the
        // replay lock exists to prevent (answering normally stops
        // speech first; this covers sync/races that bypass that).
        if (guarded && (live.key !== playKey || (live.picked !== null && live.companionPending))) {
          stopSpeech();
          return;
        }
        if (guarded) {
          playingRef.current = { token, key: playKey };
          setPlayingKey(playKey);
        }
        chargeOnce();
      },
      onEnded: () => {
        if (token !== playToken.current) return;
        clearPending();
        clearPlaying();
        // Finished at a plausible speaking duration without ever proving
        // start (engines with no onstart/onboundary): it did play, so
        // charge it now. Instant silent ends never reach here -- the
        // speech layer reports those as unstarted failures.
        chargeOnce();
      },
      onFailed: (partial) => {
        if (token !== playToken.current) return;
        clearPending();
        clearPlaying();
        if (liveRef.current.key === playKey) setAudioError(true, partial);
        // Unstarted failure: never charged, nothing to refund. Partial
        // failure: the heard part was real listening and stays charged.
        // The refund below is only a safety net for a charge that somehow
        // landed without a start, kept exactly-once and same-question;
        // the parent re-checks the id against the live round.
        if (partial || refunded || !chargedThisPlay) return;
        refunded = true;
        if (countedRef.current.key === playKey)
          countedRef.current = { key: playKey, count: Math.max(0, countedRef.current.count - 1) };
        if (onListeningPlayFailed) onListeningPlayFailed(question.id);
        else if (!onListeningPlay) setPlayState((state) =>
          state.key === playKey ? { ...state, count: Math.max(0, state.count - 1) } : state);
      },
    });
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey ||
        document.querySelector("dialog[open]") || (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, button, a, summary, [contenteditable]"))) return;
      const index = Math.max("1234".indexOf(event.key), "abcd".indexOf(event.key.toLowerCase()));
      if (picked === null && event.key.length === 1 && index >= 0 && index < question.options.length) {
        event.preventDefault();
        pick(index);
      } else if (picked !== null && event.key === "Enter") {
        event.preventDefault();
        onNext();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onNext, pick, picked, question.options.length]);

  useEffect(() => {
    if (picked === null || (!scrollFeedback.current && !feedback?.timedOut)) return;
    scrollFeedback.current = false;
    const report = feedbackRef.current;
    const frame = requestAnimationFrame(() => {
      if (document.querySelector("dialog[open]")) return;
      report?.focus({ preventScroll: true });
      const top = report?.getBoundingClientRect().top ?? 0;
      const pageBottom = report?.closest("main")?.getBoundingClientRect().bottom ?? window.innerHeight;
      if (!report) return;
      // The end of a set reveals the earlier answers too; bring them into view.
      const setDone = !!report.querySelector(".set-answer") && window.innerWidth <= 640;
      if (!setDone && top <= Math.min(window.innerHeight, pageBottom) - 140) {
        // On a phone the next button floats over the panel: lift the
        // meanings and 看詳解 clear of it, but never push the verdict off the top.
        const zh = report.querySelector(".explain > summary")?.getBoundingClientRect().bottom ?? 0;
        const edge = Math.min(window.innerHeight, report.querySelector(".next-action")?.getBoundingClientRect().top ?? window.innerHeight);
        const lift = Math.min(zh + 20 - edge, top - Number.parseFloat(getComputedStyle(report).scrollMarginTop));
        if (zh && lift > 0) window.scrollBy({ top: lift, behavior: "auto" });
        return;
      }
      // Keep the marked answers with the explanation whenever both fit
      // between the pinned score strip and the bottom navigation.
      const answers = report.closest(".training-column")?.querySelector(".answer-list");
      const dock = document.querySelector(".bottom-nav")?.getBoundingClientRect().top ?? window.innerHeight;
      const inset = Number.parseFloat(getComputedStyle(report).scrollMarginTop);
      const reviewFits = answers && window.innerWidth <= 640 &&
        report.getBoundingClientRect().bottom - answers.getBoundingClientRect().top + inset + 14 <= dock;
      (answers && (reviewFits || setDone) ? answers : report).scrollIntoView({ block: "start", behavior: "auto" });
    });
    return () => cancelAnimationFrame(frame);
  }, [picked, feedback?.timedOut]);

  return (
    <motion.section ref={cardRef} className="question-card panel framed" data-long={extended || undefined} aria-label="目前題目" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      {timedFrom != null && picked === null && <Countdown key={timedFrom} from={timedFrom} duration={rankTimeLimit(question, mockMode)} onTimeout={timeout} />}
      <div className="question-head">
        <div className="question-glyph" aria-hidden="true"><i /><i /><i /><Swords size={89} strokeWidth={0.65} /></div>
        <div className="question-meta">
          <div className="question-tags">
            <span className="mode-tag"><span className="tag-diamond" />{MODE_LABEL[mode]}{question.tag && <small>{question.tag === "review" ? "🔁 弱點複習" : "⚡ 進階挑戰"}</small>}</span>
            {level ? <span className="level-tag">{level}</span>
              : <span className="level-tag" title={`這題是${rank.zh}的程度，多益約 ${rank.toeic} 分`}>{rank.zh} · {rank.toeic}</span>}
            <span className="topic-tag tag-extra">{item.topic}</span>
            {item.part && <span className="topic-tag tag-extra">Part {item.part}</span>}
            {mode === "paraphrase" && <span className="topic-tag tag-extra">Part 7</span>}
            {passage?.long && <span className="topic-tag long-tag">{level ? "長篇" : "金色長篇"}</span>}
            {passage?.medium && <span className="topic-tag">中篇</span>}
            {passage && (passage.questionCount ?? 1) > 1 && <span className="topic-tag">題組 {passage.questionIndex ?? 1}/{passage.questionCount}</span>}
          </div>
          <div className="journey-tools"><StarButton marked={marked} onClick={onStar} /><ReportButton question={question}/></div>
        </div>
        <p className="question-instructions">{heard ? "聽發音，選出中文意思" : pictures ? "看單字，選出對的圖片" : instructions[mode]}</p>
        {listening || mode === "part34" ? <div className="listening-player">
          {/* Not disabled while pending/playing: the second formal play
              charges at onStarted, so plays>=2 disabled the button
              mid-play, dropping keyboard focus to <body> and silencing
              aria-busy. Re-taps are already ignored by the pending /
              playing guards in playListening; aria-disabled carries
              the state. */}
          <Action className="action-primary listening-play" disabled={!available || replayLocked || (formalListening && picked === null && plays >= 2 && !pendingPlay && !playingPlay)}
            aria-busy={pendingPlay || playingPlay} aria-disabled={pendingPlay || playingPlay || undefined}
            onClick={() => playListening(mockPart2Text ?? (passage ? `${passage.passage} ${passage.question}` : prompt), true)}>
            <AudioLines size={25} />{replayLocked ? "題組完成後可重播" : pendingPlay ? "準備播放中…" : playingPlay ? "播放中…" : formalListening && picked === null && plays >= 2 ? "播放次數已用完" : mockPart2Text && picked === null ? "播放考題與選項" : picked !== null ? "重播考題" : "播放考題"}
          </Action>
          <div className="listening-tools">
            {picked === null && onMute && <button className="quiet-pill" onClick={onMute}>🔇 現在不方便聽</button>}
            {/* Disabled during a counted formal play: an accidental tap
                opened the native picker over the screen while the
                passage (and countdown) kept running behind it, burning
                the listen. Between plays it stays enabled so the
                second play can use another accent. pending/playing are
                only set for guarded formal plays, so training audio
                keeps the picker live. */}
            <AccentPicker accent={clip && !clip.url ? resolved : accent} recordedAccent={clip?.url ? clip.accent : undefined} onAccent={onAccent} seed={question.id} disabled={pendingPlay || playingPlay} />
            {formalListening && (picked === null || companionPending)
              ? <span className="training-chip" aria-label={mockMode ? "990 模擬聽力規則" : "考場限時聽力規則"}>{mockMode ? "990 模擬" : "考場限時"}：可播 2 次{listening ? "（含選項）" : ""}・已播 {plays} 次・無逐字稿{replayLocked ? "・題組完成後可重播" : ""}</span>
              : <>
                <div className="speed-options" role="group" aria-label="聽力播放速度">
                  {[.8, 1, 1.2].map(rate => <button type="button" key={rate} aria-pressed={rate === speed}
                    onClick={() => {
                      setSpeed(rate);
                      try { localStorage.setItem("listening-speed", String(rate)); } catch { /* Session only. */ }
                    }}>{rate.toFixed(1)}×</button>)}
                </div>
                {setIncomplete && <span className="training-chip">題組完成後公布逐字稿與解析</span>}
              </>}
          </div>
          {passage && <h2 className="passage-question" lang="en">{text(prompt)}</h2>}
          {(audioError || !available) && <p className="audio-error" role="status">{formalListening && (picked === null || companionPending)
            // Mid-match the mock toggle is locked, so "turn the mock off
            // first" was an action the UI itself refuses. A play that
            // never started is refunded, so retrying is the first step,
            // not guessing; one that started counts as heard.
            ? audioPartial
              ? `播放中斷，已播出的部分計入播放次數；${mockMode ? "990 模擬" : "考場限時"}不開放逐字稿，若持續失敗請換瀏覽器，完成本場後再關閉${mockMode ? "模擬" : "限時"}練習。`
              : `播放失敗，這次不扣播放次數，可再按一次播放；${mockMode ? "990 模擬" : "考場限時"}不開放逐字稿，若持續失敗請換瀏覽器，完成本場後再關閉${mockMode ? "模擬" : "限時"}練習。`
            : setIncomplete
              ? `目前無法播放發音；逐字稿與解析會在題組完成後公布${available ? "，可再按一次播放" : "，請換支援語音播放的瀏覽器"}。`
              : "目前無法播放發音，請稍後重試。"}</p>}
        </div> : heard ? <HeardWord text={prompt} accent={accent} onShow={() => showWord(true)} /> : <div className="prompt-row">
          <div className="question-stem">
            {mode === "reading7" && passage && (passage.passage2
              ? <ReadingPair key={passage.groupId} first={passage.passage ?? ""} second={passage.passage2} />
              : extended ? <LongPassage text={passage.passage ?? ""} />
              : <Passage>{text(passage.passage ?? "")}</Passage>)}
            <h2 ref={fitWords} className={`question-prompt ${isSentence ? "sentence-prompt" : ""} ${mode === "zhEn" ? "chinese-prompt" : ""} ${item.part === 6 ? "passage-prompt" : ""}`}
              lang={mode === "zhEn" ? "zh-Hant" : "en"}>
              {termStart >= 0
                ? <>{text(prompt.slice(0, termStart))}<mark className="target-phrase">{text(item.term)}</mark>{text(prompt.slice(termStart + item.term.length))}</>
                : <>{text(prefix)}{suffix !== undefined && <><span className="cloze-blank" aria-label="空格">_____</span>{text(suffix)}</>}</>}
            </h2>
            {mode === "enZh" && item.ipa && <div className="prompt-ipa"><span>{item.ipa}</span><span>{item.pos}</span></div>}
          </div>
          {mode !== "reading7" && <AudioControls text={prompt.replace("_____", " … ")} accent={accent} onAccent={onAccent} chinese={mode === "zhEn"} />}
        </div>}
      </div>

      <div className="question-options">
        {tappable && !listening && <GlossLine gloss={gloss} />}
        {helpful && picked === null && <HintBar used={asked && hinted} text={translation} onHint={() => { setAsked(true); onHint?.(); }} />}
        <div className="answers-heading"><span>選擇答案</span><span className="keyboard-hint"><kbd>1</kbd>–<kbd>{question.options.length}</kbd> / <kbd>A</kbd>–<kbd>{String.fromCharCode(64 + question.options.length)}</kbd> 快速作答</span></div>
        <div className={pictures ? "answer-list pictures" : "answer-list"}>
          {question.options.map((option, index) => {
            const outcome = picked === null ? "" : companionPending ? "dimmed" : option === question.answer ? "right" : picked === index ? "wrong" : "dimmed";
            return (
              <div className={listening ? "listening-option" : undefined} key={option}>
                <motion.button type="button" whileTap={picked === null ? { scale: .985 } : undefined} transition={spring}
                  className={`answer-option ${outcome}${picked === null && removed.includes(option) ? " removed" : ""}`} disabled={picked !== null || removed.includes(option)}
                  onClick={() => { scrollFeedback.current = true; pick(index); }}>
                  <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                  <span ref={fitWords} className="answer-text" lang={mode === "enZh" ? "zh-Hant" : "en"}>{formalListening && listening && picked === null ? `選項 ${String.fromCharCode(65 + index)}（按上方播放聽選項）`
                    : pictures ? <><i role="img" aria-label={`圖片 ${index + 1}`}>{pictures[index]}</i>{picked !== null && option}</> : option}</span>
                  <span className="answer-indicator">
                    {outcome === "right" ? <Check size={17} aria-label="正解" /> : outcome === "wrong" ? <X size={17} aria-label="選錯" /> : <i />}
                  </span>
                </motion.button>
                {listening && !(formalListening && picked === null) && <button type="button" className="icon-button option-audio" disabled={!speechAvailable()}
                  aria-label={`播放選項 ${String.fromCharCode(65 + index)}`} onClick={() => playListening(option)}><Volume2 size={16} /></button>}
              </div>
            );
          })}
        </div>
        {picked !== null && (
          <motion.div ref={feedbackRef} tabIndex={-1} className={`feedback-panel ${companionPending ? "pending" : correct ? "correct" : "incorrect"}`}
            initial={{ opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <div className="feedback-heading" role="status">
              <strong>{companionPending ? <BookOpen size={20} /> : correct ? <Check size={20} /> : feedback?.timedOut ? <Timer size={20} /> : <CircleHelp size={20} />}
                {companionPending ? "已記下你的答案" : correct ? "答對了" : feedback?.timedOut ? "作答逾時" : "再接再厲"}
                {!companionPending && !!feedback?.bonusStreak && <small>{feedback.bonusStreak} 連對</small>}</strong>
              {feedback && !companionPending && <span className="lp-badge">{lpPending ? `賽後結算${POINTS}` : feedback.protected
                ? <><Shield size={14} />{feedback.shieldUsed ? "保級護盾已使用" : "掉段保護"}</> : signedLp(feedback.delta)}</span>}
            </div>
            {translated && <SentenceZh item={item} label={passage ? "中文大意" : listening ? "中文翻譯" : "句子翻譯"} />}
            {setSoFar.length > 0 && <>
              <SetAnswers items={setSoFar} mode={mode} verdicts={earlier} />
              <h3 className="set-current" data-correct={correct}>{correct ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                第 {passage!.questionIndex} 題{correct ? "答對了" : "答錯了"}（這一題）</h3>
            </>}
            {companionPending
              ? <p className="feedback-answer">題組還有 {(passage!.questionCount ?? 1) - (passage!.questionIndex ?? 1)} 題。答完最後一題，會一次公布每一題的正解和解說。</p>
              : <>
                <AnswerKey item={item} mode={mode} picked={selected} answer={question.answer} hidden={!explained} />
                <details className="explain" onToggle={event => {
                  // Opening it at the bottom of a phone would look like nothing happened.
                  if (event.target === event.currentTarget && event.currentTarget.open) event.currentTarget.scrollIntoView({ block: "start", behavior: "auto" });
                }}>
                  <summary><ListTree size={17} aria-hidden="true" /><span className="explain-closed">看詳解</span><span className="explain-open">收起詳解</span><ChevronDown size={17} aria-hidden="true" /></summary>
                  {[...setSoFar, item].map(entry => <section key={entry.id}>
                    {setSoFar.length > 0 && <h4>第 {entry.passage!.questionIndex ?? 1} 題</h4>}
                    {explained && <OptionList item={entry} mode={mode} answer={entry === item ? question.answer : entry.passage!.answer}
                      options={entry === item ? question.options : [entry.passage!.answer, ...entry.passage!.distractors]}
                      picked={entry === item ? selected : earlier?.[entry.id]?.picked} />}
                    {entry !== item ? entry.tip && <Why title="證據與解析">{entry.tip}</Why>
                      : note ? <Why title={passage ? "證據與解析" : listening ? "聽力解析" : "為什麼是這個答案"}>{note}{answerGloss}</Why> : answerGloss}
                  </section>)}
                  {!isSentence && !listening && <div className="feedback-word"><strong ref={fitWords} lang="en">{item.term}</strong><span>{item.ipa}</span></div>}
                  {example && !listening && <>
                    <div className="feedback-caption"><BookOpen size={14} />{item.part === 6 ? "完整短文" : "例句"}</div>
                    <WordExample item={item} accent={accent} text={example} translated={translated} />
                  </>}
                  {listening || mode === "part34"
                    ? studyReady && <Transcript item={item}/>
                    : extended && passage
                    ? <details className="listening-reveal"><summary>中文翻譯</summary><p>{passage.passageZh}</p></details>
                    : passage && !passage.passage2 && <div className="listening-reveal"><p lang="en">{passage.passage}</p></div>}
                  <div className="weakness-tags">{weaknessLabels(item).map((label) => {
                    const diagnosed = diagnosedWeaknesses.includes(label);
                    return <span key={label} className={`topic-tag${diagnosed ? " weakness-diagnosed" : ""}`}>
                      {diagnosed ? `弱點・${label}` : label}</span>;
                  })}</div>
                  <ReviewStep id={question.id} correct={correct}/>
                  {studyReady && <SaveExpression item={item}/>}
                </details>
              </>}
            <Action className="action-primary next-action" onClick={onNext}>{nextLabel}<ArrowRight size={18} /></Action>
          </motion.div>
        )}
      </div>
    </motion.section>
  );
}
