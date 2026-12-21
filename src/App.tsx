import { ChartNoAxesCombined, Crosshair, Layers, Swords, Volume2, VolumeX } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { RankUpOverlay } from "./components/RankUpOverlay";
import { spring } from "./components/presentation";
import {
  advancePlacement, DEFAULT_QUEUE, enqueue, scorePlacement, scoreRanked, startPlacement,
} from "./engine/adaptiveEngine";
import { rankView } from "./engine/rankSystem";
import { playSound, setSoundMuted } from "./engine/sound";
import { stopSpeech } from "./engine/speech";
import { reviewCard } from "./engine/srsEngine";
import { initialProgress, loadProgress, parseProgress, saveProgress, STORAGE_KEY } from "./engine/storage";
import type { Accent, Progress, Queue, Tab } from "./types";
import { RankedView } from "./views/RankedView";

const CardsView = lazy(() => import("./views/CardsView").then((module) => ({ default: module.CardsView })));
const PlacementView = lazy(() => import("./views/PlacementView").then((module) => ({ default: module.PlacementView })));
const ProfileView = lazy(() => import("./views/ProfileView").then((module) => ({ default: module.ProfileView })));
const iconPath = `${import.meta.env.BASE_URL}icon.svg`;
const tabs = [
  { id: "ranked", label: "排位", icon: Swords },
  { id: "placement", label: "定級", icon: Crosshair },
  { id: "cards", label: "單字卡", icon: Layers },
  { id: "profile", label: "戰績", icon: ChartNoAxesCombined },
] as const;

function scrollToQuestion() {
  requestAnimationFrame(() => {
    const question = document.querySelector<HTMLElement>(".question-card");
    if (question && (question.getBoundingClientRect().top < 0 || question.getBoundingClientRect().top > window.innerHeight - 280)) {
      question.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });
}

export default function App() {
  const [progress, setProgress] = useState(loadProgress);
  const current = useRef(progress);
  const [at, setAt] = useState(Date.now);
  const [saved, setSaved] = useState(true);
  const [promotion, setPromotion] = useState(false);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    setSaved(saveProgress(current.current));
    setSoundMuted(!current.current.sound);
    const refreshClock = () => setAt(Date.now());
    const timer = window.setInterval(refreshClock, 30_000);
    window.addEventListener("focus", refreshClock);
    function sync(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      const incoming = parseProgress(event.newValue);
      if (incoming) {
        current.current = incoming;
        setProgress(incoming);
        setSoundMuted(!incoming.sound);
        setSaved(true);
        setPromotion(false);
      }
    }
    window.addEventListener("storage", sync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshClock);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function commit(update: Progress | ((old: Progress) => Progress)) {
    const before = current.current;
    const next = typeof update === "function" ? update(before) : update;
    if (before === next) return before;
    current.current = next;
    setProgress(next);
    setSaved(saveProgress(next));
    setAt(Date.now());
    if (next.sound !== before.sound) setSoundMuted(!next.sound);
    return next;
  }

  function navigate(tab: Tab) {
    if (current.current.tab === tab) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    stopSpeech();
    commit((old) => ({ ...old, tab }));
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.focus({ preventScroll: true });
  }

  function setAccent(accent: Accent) {
    commit((old) => ({ ...old, accent }));
  }

  function star(id: string) {
    commit((old) => ({ ...old, bookmarks: old.bookmarks.includes(id) ? old.bookmarks.filter((value) => value !== id) : [...old.bookmarks, id] }));
  }

  function queue(filters: Queue) {
    stopSpeech();
    commit((old) => enqueue(old, filters));
  }

  function pickRanked(index: number) {
    const before = current.current;
    const next = commit((old) => scoreRanked(old, index, Date.now()));
    const feedback = next.round?.feedback;
    if (before === next || !feedback) return;
    const correct = next.round?.question.options[feedback.picked] === next.round?.question.answer;
    if (feedback.promotion) setPromotion(true);
    if (next.sound) void playSound(feedback.promotion ? "rankUp" : feedback.bonusStreak ? "combo" : correct ? "correct" : "wrong");
  }

  function nextRanked() {
    if (!current.current.round?.feedback) return;
    stopSpeech();
    commit((old) => enqueue(old));
    scrollToQuestion();
  }

  function pickPlacement(index: number) {
    const before = current.current;
    const next = commit((old) => scorePlacement(old, index, Date.now()));
    if (before !== next && next.sound) void playSound(next.active?.answers.at(-1)?.correct ? "correct" : "wrong");
  }

  function nextPlacement() {
    const before = current.current;
    if (before.active?.picked == null) return;
    stopSpeech();
    const next = commit((old) => advancePlacement(old, Date.now()));
    if (next.active) scrollToQuestion();
    else {
      window.scrollTo({ top: 0, behavior: "instant" });
      if (next.sound) void playSound("reveal");
    }
  }

  return (
    <MotionConfig reducedMotion="user" transition={spring}>
      <div className="app-shell min-h-[100dvh] pb-28">
        <header className="top-bar">
          <div className="top-inner">
            <button type="button" className="brand" aria-label="Matcha 英文排位訓練機，回到排位" onClick={() => navigate("ranked")}>
              <img src={iconPath} alt="" width="48" height="48" />
              <span><strong lang="en">MATCHA</strong><small>英文排位訓練機</small></span>
            </button>
            <div className="header-tools">
              <span className={`header-status ${saved ? "" : "status-off"}`}><span className="status-light" /><span>{saved ? "本機進度已儲存" : "本機儲存失敗"}</span></span>
              <button type="button" className="icon-button sound-toggle" aria-label={progress.sound ? "關閉遊戲音效" : "開啟遊戲音效"} aria-pressed={progress.sound}
                title={progress.sound ? "關閉遊戲音效" : "開啟遊戲音效"}
                onClick={() => commit((old) => ({ ...old, sound: !old.sound }))}>
                {progress.sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
              </button>
            </div>
          </div>
        </header>

        <main className="page-container" ref={main} tabIndex={-1}>
          <motion.div key={progress.tab} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }}>
            {progress.tab === "ranked" && <RankedView progress={progress} at={at} onQueue={queue} onAccent={setAccent} onStar={star} onPick={pickRanked} onNext={nextRanked} />}
            <Suspense fallback={<p className="loading-view" role="status">讀取中…</p>}>
              {progress.tab === "placement" && <PlacementView progress={progress} onRanked={() => navigate("ranked")} onStart={() => {
                commit((old) => ({ ...old, active: startPlacement() }));
                window.scrollTo({ top: 0, behavior: "instant" });
              }} onPick={pickPlacement} onNext={nextPlacement} onAccent={setAccent} onStar={star} />}
              {progress.tab === "cards" && <CardsView progress={progress} at={at} onAccent={setAccent} onStar={star}
                onReview={(id, rating) => commit((old) => reviewCard(old, id, rating, Date.now()))} />}
              {progress.tab === "profile" && <ProfileView progress={progress} at={at} saved={saved}
                onGoal={(goal) => commit((old) => ({ ...old, goal }))}
                onRevenge={() => {
                  queue({ ...DEFAULT_QUEUE, mode: "revenge" });
                  navigate("ranked");
                }} onImport={(imported) => commit({ ...imported, tab: "profile" })}
                onReset={() => {
                  commit({ ...initialProgress(), tab: "profile" });
                  window.scrollTo({ top: 0, behavior: "instant" });
                }} />}
            </Suspense>
          </motion.div>
        </main>

        <div className="bottom-dock">
          <nav className="bottom-nav backdrop-blur-xl" aria-label="主要導覽">
            {tabs.map(({ id, label, icon: Icon }) => (
              <motion.button key={id} type="button" aria-current={progress.tab === id ? "page" : undefined}
                whileTap={{ scale: .93 }} onClick={() => navigate(id)}>
                {progress.tab === id && <motion.span layoutId="selected-tab" className="nav-active" transition={spring} />}
                <Icon size={20} /><span>{label}</span>
              </motion.button>
            ))}
          </nav>
        </div>

        {promotion && <RankUpOverlay rank={rankView(progress.rank)} onClose={() => {
          setPromotion(false);
          requestAnimationFrame(() => {
            const feedback = document.querySelector<HTMLElement>(".feedback-panel");
            feedback?.focus({ preventScroll: true });
            feedback?.scrollIntoView({ block: "nearest" });
          });
        }} />}
      </div>
    </MotionConfig>
  );
}
