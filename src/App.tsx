import { BattleLobby } from "./views/BattleLobby";
import { creditBoss, openBossChest } from "./engine/boss";
import { trophiesOf } from "./engine/bosses";
import { settleBrawl } from "./engine/brawl";
import { settleExam } from "./engine/exam";
import { Brawl } from "./views/Brawl";
import { KingFight } from "./views/KingFight";
import { KingsPage } from "./components/Kings";
import { prizeFor, recordFight } from "./engine/kings";
import { answerGold, finishText, openText, scoreReading } from "./engine/reading";
import { Reading } from "./views/Reading";
import { themeSet } from "./engine/bossDrill";
import { BOSS_BY_ID } from "./engine/bosses";
import { creditRival } from "./engine/rivals";
import { BossPage } from "./components/Boss";
import { SummitContext, TrophyContext } from "./components/AvatarSkin";
import { openDailyChest } from "./engine/gifts";
import { newSets } from "./engine/sets";
import { ChestCeremony } from "./components/ChestCeremony";
import { LevelUp, MatchaPage } from "./components/Matcha";
import { buy, goodOf, makeWish, openShop, shopIsNew, wishArrived } from "./engine/shop";
import { claimLevels, creditGrowth, dress, growthStatus, waitingRewards, type LevelReward } from "./engine/growth";
import { earningsBetween, rewardFor, exclusiveFor } from "./engine/profile";
import { changed, connect, localWiped } from "./services/authSyncService";
import { track } from "./services/analyticsService";
import { JourneyActions } from "./components/journeyActions";
import { Guide } from "./components/Journey";
import { addReport, bonus, claimDaily, creditStreak, openDay } from "./engine/daily";
import { localDay } from "./engine/activity";
import { claimReward, type Drill } from "./engine/profile";
import { Cat, Medal, ChartNoAxesCombined, Download, Layers, Swords, Music2, Volume2, VolumeX, X } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { BackupDialog, type BackupMode } from "./components/BackupDialog";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { RankUpOverlay } from "./components/RankUpOverlay";
import { MatchSummaryModal } from "./components/MatchSummaryModal";
import { spring } from "./components/presentation";
import {
  scoreDrill, advancePlacement, DEFAULT_QUEUE, enqueue, enterVillage, matchLength, milestones, settleDuel, pauseRankedClock, rankedDeadline, repairPlacementOverlap, resumeRankedClock, scorePlacement, scoreRanked, setVerdictPending, openPlacement, startRankedClock,
  skipArticle,
} from "./engine/adaptiveEngine";
import { rankView } from "./engine/rankSystem";
import { answerSound, comboCount, controlSound, finishControlSound, playSound, setSoundMuted, setSoundPack } from "./engine/sfx";
import { setMusic, setMusicOn } from "./engine/music";
import { pauseSpeech, resumeSpeech, stopSpeech } from "./engine/speech";
import { reviewWeakPoint, reviewCard } from "./engine/srsEngine";
import { initialProgress, lastSeenSaveRaw, loadProgress, parseProgress, saveProgress, STORAGE_KEY } from "./engine/storage";
import type { Accent, Challenge, Progress, Queue, Tab } from "./types";
import { RankedView } from "./views/RankedView";
import { ITEM_BY_ID } from "./data/wordBank";
import { campaign, CAMPAIGN_GOLD, creditCampaign, reviewSet } from "./engine/campaign";
import { summitGems, ACHIEVEMENTS, CHEST_COST, CHEST_PITY_LIMIT, chestOdds, chooseChestPrize, COLLECTIBLES, duelMockMode, learningRewards, opponentFor, unlockedCollectibles, wornBadge, type Collectible } from "./engine/duel";
const loadCardsView = () => import("./views/CardsView");
const loadPlacementView = () => import("./views/PlacementView");
const loadProfileView = () => import("./views/ProfileView");
const loadMockExam = () => import("./views/MockExam");
// Built per generation: React.lazy caches a rejected import, so retrying a
// failed chunk requires fresh lazy components, not just resetting the
// error boundary.
function lazyViews() {
  return {
    CardsView: lazy(() => loadCardsView().then((module) => ({ default: module.CardsView }))),
    PlacementView: lazy(() => loadPlacementView().then((module) => ({ default: module.PlacementView }))),
    ProfileView: lazy(() => loadProfileView().then((module) => ({ default: module.ProfileView }))),
    MockExam: lazy(() => loadMockExam().then((module) => ({ default: module.MockExam }))),
  };
}
const iconPath = `${import.meta.env.BASE_URL}icon.svg`;
const INSTALL_BANNER_DISMISSED_KEY = "matcha_install_banner_dismissed_at_v1";
const INSTALL_BANNER_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
function deferredInstallPrompt() {
  return (window as Window & { __matchaInstallPrompt?: InstallPrompt }).__matchaInstallPrompt;
}
function installBannerDismissedAt() {
  try {
    const value = Number(window.localStorage.getItem(INSTALL_BANNER_DISMISSED_KEY));
    // A future timestamp (clock skew / restored backup) would snooze the
    // banner forever; treat it as never dismissed.
    return Number.isFinite(value) && value > 0 && value <= Date.now() ? value : 0;
  } catch { return 0; }
}
function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Chrome/Firefox/Edge and in-app webviews on iOS cannot add to the home
  // screen from their own share sheet the way Safari can; telling those
  // users to use "Safari 分享按鈕" while they are not in Safari is a dead end.
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line\//.test(ua);
}
const tabs = [
  { id: "ranked", label: "對戰", icon: Swords },
  { id: "cat", label: "養貓", icon: Cat },
  { id: "cards", label: "單字卡", icon: Layers },
  { id: "profile", label: "戰績", icon: ChartNoAxesCombined },
] as const;

// A formal match (990 mock snapshot or timed mode) is locked for its
// whole duration, not only while a question is unanswered: between
// questions the cards vault / SRS deck could be browsed for the known
// next blueprint section, a placement run could be started (its items
// then reappearing as free answers), and profile import/reset/drill
// jumps could abandon or replace the match. Untimed non-mock play keeps
// the vault as an open-book study aid, and a completed match unlocks.
function formalMatchActive(progress: Progress) {
  return progress.matchRun.answers.length < matchLength(progress)
    && (!!progress.round || progress.matchRun.answers.length > 0)
    && (progress.timedMode || duelMockMode(progress));
}
function hasPartialRun(progress: Progress) {
  const count = progress.matchRun.answers.length;
  return count > 0 && count < matchLength(progress);
}
function matchFinished(progress: Progress) {
  return progress.matchRun.answers.length >= matchLength(progress);
}
function resultsSeen(progress: Progress) {
  return progress.resultsSeen === matchKeyOf(progress);
}
// Placement likewise locks until the result is revealed (active cleared):
// browsing the vault or playing ranked between probes -- including after
// the final probe's feedback, whose items are not in `recent` yet --
// contaminates the measurement or hands back just-seen items.
function placementInProgress(progress: Progress) {
  return !!progress.active;
}
// The tab a locked state forces, or null when `tab` is allowed. Used by
// mount/deep link, storage sync, import (via commit) and navigate so no
// entry path lands on a lookup screen mid-set, mid-mock or mid-placement.
// Placement is a lookup risk for a formal ranked question (its feedback
// can reveal the same item, and starting it pauses the duel clock), and
// cards/profile/ranked are the same risk for an unanswered placement
// probe; navigate already blocked both, but sync/import/deep-link saves
// could land there directly. A ranked lock wins a (normally unreachable)
// both-unanswered save: the 990/timed question is the formal one.
function rankedLockedTab(progress: Progress, tab: Tab): Tab | null {
  // A formal/set lock wins outright, including when the save already
  // sits on ranked with a placement run also active (import/sync):
  // falling through to the placement lock there landed the player on
  // placement mid-formal-match, where probe feedback could disclose
  // the formal question. Placement waits until the formal match ends.
  if (setVerdictPending(progress) || formalMatchActive(progress))
    return tab === "ranked" ? null : "ranked";
  if (placementInProgress(progress)) return tab === "placement" ? null : "placement";
  return null;
}

// --- Pending 1v1 reveal gate (App level) ---------------------------------
// scoreRanked credits duelStats/coins/achievements/inventory the moment
// the 7th answer is scored, but the AI's final turn is only revealed
// after its thinking time (RankedView's aiAnswered timer). Between the
// two, every screen that renders the credited state -- profile wins /
// coins / collection / achievement wall, chest odds, save export, the
// achievement toast -- discloses the result early. The pending reveal
// therefore lives here, not in RankedView: commit() stamps an optional
// `duelRevealPending` marker (pre-match snapshot + deferred achievement
// names) into the save on the completing transition, RankedView reports
// the reveal back through onDuelReveal, and profile/summary render the
// snapshot (or a neutral mask) until then. The field is optional and
// unknown to older builds, which preserve unknown top-level fields on
// parse, so old saves and the storage key are untouched; a save written
// before this gate (reload/import/sync of a completed match with no
// marker) is recognised from lastMatchKey + the final round clock and
// masked neutrally until the AI time has elapsed or the summary opens.
export type DuelRevealSnapshot = {
  duelStats?: Progress["duelStats"]; coins: number;
  achievements: Record<string, number>; inventory: string[];
};
type DuelRevealMarker = {
  key: string; revealed?: true;
  snapshot?: DuelRevealSnapshot; deferredAchievements?: string[];
};
type ProgressWithReveal = Progress & { duelRevealPending?: DuelRevealMarker };
export type DuelRevealState = { key: string; snapshot?: DuelRevealSnapshot };

function matchKeyOf(progress: Progress) {
  // `||`, not `??`: an imported empty-string nonce would otherwise make
  // the marker key "" (rejected as junk) while scoreRanked recorded
  // lastMatchKey as "" too -- engineMatchKeyOf mirrors that recording.
  // The signature suffix closes the same-ids collision: a revenge replay
  // (or a mixed-version tab's older build preserving the unknown marker
  // field) can complete a second legacy match over the identical seven
  // ids, and a revealed tombstone keyed on ids alone then unmasked that
  // match's credited settlement before its AI turn revealed. Answers'
  // mode/correct/responseMs + opponent + mock snapshot determine both
  // scores, so identical keys now imply an identical settlement.
  // RankedView's matchKey and ProfileView's slot key mirror this formula
  // exactly -- keep the three in sync. Markers stamped by older builds
  // (no suffix) simply miss and fall through to the legacy mask below,
  // which is the safe direction.
  const base = progress.matchRun.nonce || progress.matchRun.answers.map((entry) => entry.id).join("|");
  const signature = progress.matchRun.answers
    .map((entry) => `${entry.id}:${entry.mode}:${entry.correct ? 1 : 0}:${entry.responseMs}`).join("|");
  let hash = 2166136261;
  const text = `${progress.matchRun.opponentId ?? ""}:${duelMockMode(progress) ? 1 : 0}:${signature}`;
  for (let index = 0; index < text.length; index += 1)
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return `${base}#${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
function engineMatchKeyOf(progress: Progress) {
  return progress.matchRun.nonce ?? progress.matchRun.answers.map((entry) => entry.id).join("|");
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function nonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
// The marker rides in the save as an unknown field, so parse does not
// validate it: a hand-edited/imported marker must degrade to a neutral
// mask, never render junk numbers or crash the profile.
function revealMarker(progress: Progress): DuelRevealMarker | undefined {
  const raw = (progress as ProgressWithReveal).duelRevealPending;
  if (!isRecord(raw) || typeof raw.key !== "string" || !raw.key || raw.key.length > 200) return undefined;
  const marker: DuelRevealMarker = { key: raw.key };
  if (raw.revealed === true) marker.revealed = true;
  if (Array.isArray(raw.deferredAchievements))
    marker.deferredAchievements = raw.deferredAchievements.slice(0, 32)
      .filter((name): name is string => typeof name === "string" && name.length <= 80);
  const snapshot = raw.snapshot;
  // Size caps before the every() scans: revealMarker runs on every
  // render/commit, so a hand-edited marker carrying a huge achievements
  // record or inventory array would jank the whole app; an oversized
  // snapshot degrades to the neutral mask instead.
  if (isRecord(snapshot) && nonNegative(snapshot.coins) &&
      isRecord(snapshot.achievements) &&
      Object.keys(snapshot.achievements).length <= 128 &&
      Object.values(snapshot.achievements).every(nonNegative) &&
      Array.isArray(snapshot.inventory) && snapshot.inventory.length <= 500 &&
      snapshot.inventory.every((id) => typeof id === "string" && id.length <= 60)) {
    const duel = snapshot.duelStats;
    const duelOk = duel === undefined || (isRecord(duel) &&
      nonNegative(duel.matches) && nonNegative(duel.wins) && nonNegative(duel.losses) &&
      nonNegative(duel.draws) && nonNegative(duel.bestScore) &&
      Array.isArray(duel.bossWins) && duel.bossWins.length <= 32 &&
      duel.bossWins.every((id) => typeof id === "string" && id.length <= 40));
    if (duelOk) marker.snapshot = {
      duelStats: duel as Progress["duelStats"], coins: snapshot.coins,
      achievements: snapshot.achievements as Record<string, number>,
      inventory: (snapshot.inventory as string[]).slice(0, 400),
    };
  }
  return marker;
}
// Answering the final question reveals the AI's turn at once: the player has
// committed, so there is nothing left to protect. Only a completed match
// without its feedback round (legacy or imported) stays masked until the
// summary opens.
function finalAiElapsed(progress: Progress) {
  return !!progress.round?.feedback;
}
// The unrevealed settlement to mask, or null when nothing is pending.
// A marker for a stranded passage set stays pending while the companion
// is carried into the next match (setVerdictPending); any other stale
// marker (already revealed, or a match abandoned before this gate
// existed) does not mask a later match forever.
function duelRevealState(progress: Progress): DuelRevealState | null {
  const marker = revealMarker(progress);
  if (progress.matchRun.answers.length < matchLength(progress)) {
    return marker && !marker.revealed && setVerdictPending(progress)
      ? { key: marker.key, snapshot: marker.snapshot } : null;
  }
  const key = matchKeyOf(progress);
  if (marker?.key === key) {
    if (marker.revealed || finalAiElapsed(progress)) return null;
    return { key, snapshot: marker.snapshot };
  }
  if (marker && !marker.revealed && setVerdictPending(progress))
    return { key: marker.key, snapshot: marker.snapshot };
  // Legacy completed match, no marker: settlement was credited by an
  // older build (or the marker was pruned as an unknown field). Mask
  // neutrally -- reconstructing a pre-match snapshot would mean
  // subtracting the very outcome being hidden.
  if (progress.duelStats?.lastMatchKey === engineMatchKeyOf(progress) && !finalAiElapsed(progress))
    return { key };
  return null;
}
function withoutRevealMarker(progress: Progress): Progress {
  const { duelRevealPending: _dropped, ...rest } = progress as ProgressWithReveal;
  return rest as Progress;
}
// Equipped skins are an inventory display too: a legacy/imported save can
// arrive with a boss/achievement skin already equipped that this very
// match unlocked (an older build let the player equip it before the AI
// revealed), and storage sanitize keeps it because it is owned in the
// credited state. While the settlement is unrevealed only snapshot-owned
// slots render (neutral mask: defaults, no badges); the saved equipped
// state itself is untouched and returns at the reveal.
function maskedEquipped(progress: Progress, reveal: DuelRevealState) {
  const equipped = progress.equipped;
  if (!equipped) return equipped;
  const owned = reveal.snapshot
    ? new Set(unlockedCollectibles({ ...progress,
        duelStats: reveal.snapshot.duelStats,
        achievements: reveal.snapshot.achievements,
        inventory: reveal.snapshot.inventory }).map((item) => item.id))
    : new Set<string>();
  const keep = (id: string | undefined, fallback: string) =>
    id && owned.has(id) ? id : fallback;
  return {
    title: keep(equipped.title, "title-rookie"),
    frame: keep(equipped.frame, "frame-blackgold"),
    badges: (equipped.badges ?? []).filter((id) => owned.has(id)),
    avatar: keep(equipped.avatar, "avatar-matcha"),
    cardSkin: keep(equipped.cardSkin, "card-classic"),
    theme: keep(equipped.theme, "theme-obsidian"),
    victory: keep(equipped.victory, "victory-confetti"),
    soundPack: keep(equipped.soundPack, "sound-classic"),
  };
}

function scrollPageToTop() {
  const options = { top: 0, behavior: "instant" } as const;
  document.querySelector("main")?.scrollTo(options);
  window.scrollTo(options);
}

function scrollToQuestion() {
  requestAnimationFrame(() => {
    const question = document.querySelector<HTMLElement>(".question-card");
    if (!question) return;
    const top = question.getBoundingClientRect().top;
    const page = question.closest("main")?.getBoundingClientRect();
    if (top < Math.max(0, page?.top ?? 0) || top > Math.min(window.innerHeight, page?.bottom ?? Infinity) - 280) {
      question.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });
}

function AchievementBanner({ names }: { names: string[] }) {
  const awards = ACHIEVEMENTS.filter(([, name]) => names.includes(name));
  const coins = awards.reduce((sum, [id]) => sum + rewardFor(id), 0);
  const exclusive = awards.flatMap(([id]) => exclusiveFor(id));
  return <div className="achievement-toast unlock-banner" role="status">
    <Medal size={34} aria-hidden="true"/>
    <div><small>{awards.length ? "成就解鎖" : "弱點攻克"}{names.includes("✦ 已攻克弱點！") && awards.length > 0 && " · 已攻克弱點"}</small>
      <strong>{awards[0]?.[1] ?? "已攻克弱點！"}{awards.length > 1 && ` 等 ${awards.length} 項`}</strong>
      <span>{coins ? `🪙 +${coins} 待領取` : "下次複習 · 30 天後"}{exclusive.length > 0 && " · "+exclusive[0]}</span>
    </div>
  </div>;
}

export default function App() {
  // Apply the tab lock before the first paint, not only in the mount
  // effect below: a save landing on cards/profile mid-set or mid-formal
  // match otherwise rendered that lookup screen for one frame (longer
  // if the lazy chunk was already warm) before the effect forced it
  // back to ranked.
  const [progress, setProgress] = useState(() => {
    const loaded = loadProgress();
    const forced = rankedLockedTab(loaded, loaded.tab);
    if (!placementInProgress(loaded) && (duelRevealState(loaded) || loaded.matchRun.pendingLp ||
        hasPartialRun(loaded))) {
      return { ...loaded, tab: "ranked" as const };
    }
    return forced ? { ...loaded, tab: forced } : loaded;
  });
  const MATCH_LENGTH = matchLength(progress);
  const current = useRef(progress);
  const [replay, setReplay] = useState(false);
  const [page, setPage] = useState(0);
  // Set by the lobby avatar and badge: the profile page opens at that list.
  const [wardrobe, setWardrobe] = useState<"avatar" | "badge">();
  const [drill, setDrill] = useState<Drill>();
  const [casual, setCasual] = useState(false);
  const [battleScreen, setBattleScreen] = useState<"auto" | "lobby" | "match">("auto");
  const practicing = useRef(false);
  // Results opened from the lobby close back to it, not onto the last question.
  const openedFromLobby = useRef(false);
  const inLobby = useRef(false);
  const [brawling, setBrawling] = useState(false);
  // Empty means the list; otherwise the boss whose page is open.
  const [kingsOpen, setKingsOpen] = useState<string | null>(null);
  const [facing, setFacing] = useState<{ id: string; practice: boolean; turn: number } | null>(null);
  const [reading, setReading] = useState(false);
  const [examining, setExamining] = useState(false);
  function switchBattle(practice: boolean) {
    if (practice && (formalMatchActive(current.current) || setVerdictPending(current.current) ||
        duelRevealBlocked() || current.current.matchRun.pendingLp)) {
      showToast("請先完成目前的對戰與結算");
      return;
    }
    stopSpeech();
    setBattleScreen("match");
    // A finished match has no question left to return to: show its results
    // once, and from then on the way in starts the next match.
    const done = !practice && matchFinished(current.current) && !setVerdictPending(current.current);
    practicing.current = practice;
    setCasual(practice);
    if (done && resultsSeen(current.current)) return startNextMatch(false);
    if (battleScreen !== "match" || practice !== practicing.current) void playSound("battle");
    if (done) {
      const pending = duelRevealBlocked();
      if (pending) revealDuel(pending.key);
      setInstallBreakReady(true);
      openedFromLobby.current = true;
      return setSummaryDismissed(false);
    }
    commit(old => practice ? pauseRankedClock(old, Date.now()) : resumeRankedClock(old, Date.now()));
  }
  function openReading() {
    stopSpeech();
    setReading(true);
    scrollPageToTop();
  }
  function toggleListening() {
    stopSpeech();
    commit(old => ({ ...old, muted: !old.muted }));
  }
  const [at, setAt] = useState(Date.now);
  const duelReveal = duelRevealState(progress);
  const locked = formalMatchActive(progress) || setVerdictPending(progress) ||
    !!duelReveal || !!progress.matchRun.pendingLp;
  const unfinished = hasPartialRun(progress);
  // Remember a restored match through its final answer and reveal, until
  // the player explicitly leaves. Never persist the lobby in the save.
  const resumeMatch = progress.tab === "ranked" && (locked || (unfinished && battleScreen === "auto"));
  useEffect(() => {
    if (resumeMatch) setBattleScreen("match");
  }, [resumeMatch]);
  const lobby = progress.tab === "ranked" && battleScreen !== "match" && !resumeMatch && !casual && !drill;

  // 單字亂鬥 sits on top of the lobby, so a paused match behind it stays paused.
  const brawl = brawling && lobby;
  if (brawling && !lobby) setBrawling(false);
  const versus = facing && lobby && !brawl ? facing : null;
  if (facing && !versus) setFacing(null);
  const exam = examining && lobby;
  if (examining && !lobby) setExamining(false);
  const reads = reading && lobby && !brawl && !exam;
  if (reading && !reads) setReading(false);
  // A live question owns the whole screen: no tab bar and no status strips.
  const inBattle = brawl || !!versus || exam || reads || (progress.tab === "ranked" && !lobby) || (progress.tab === "placement" && !!progress.active);
  // 閱讀模式 and 模擬考 stay silent, like a real exam room.
  const settled = !casual && !drill && matchFinished(progress) && !setVerdictPending(progress);
  const scene = exam || reads ? null : progress.tab === "cat" ? "cat" : inBattle && !brawl && !settled ? "battle" : "theme";
  useEffect(() => setMusic(scene), [scene]);
  useEffect(() => setMusicOn(!!progress.music), [progress.music]);

  function beginReview() {
    const ids = reviewSet(current.current);
    if (!ids.length) return switchBattle(false);
    if (formalMatchActive(current.current) || setVerdictPending(current.current) ||
        duelRevealBlocked() || current.current.matchRun.pendingLp) return switchBattle(false);
    setDrill({ source: 0, ids, campaign: true });
    switchBattle(true);
    scrollPageToTop();
  }
  // The warm-up leads straight into the match that completes the day.
  function finishReview() {
    setDrill(undefined);
    switchBattle(false);
    scrollPageToTop();
  }
  function noteResultsSeen() {
    commit(old => matchFinished(old) ? { ...old, resultsSeen: matchKeyOf(old) } : old);
  }
  function returnToLobby() {
    stopSpeech();
    practicing.current = false;
    setCasual(false);
    setDrill(undefined);
    setBattleScreen("lobby");
    setSummaryDismissed(true);
    scrollPageToTop();
    main.current?.focus({ preventScroll: true });
  }
  const persisted = useRef(true);
  const [saved, setSaved] = useState(true);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [preSettlement, setPreSettlement] = useState<{ match: Progress["matchRun"]; rank: Progress["rank"] }>();
  const [promotion, setPromotion] = useState(false);
  const [summaryDismissed, setSummaryDismissed] = useState(true);
  // Install banner latch: it may only enter the ranked view behind the
  // match-summary modal (or on a relaunch into a completed match), never
  // by inserting above the final question's feedback on the last pick.
  const [installBreakReady, setInstallBreakReady] = useState(
    () => progress.matchRun.answers.length >= MATCH_LENGTH);
  const [toast, setToast] = useState<string | string[]>("");
  const [gift, setGift] = useState<{ item?: Collectible; coins: number; title: string } | null>(null);
  const [bossOpen, setBossOpen] = useState(false);
  const trophies = useMemo(() => trophiesOf({ trophies: progress.trophies, kings: progress.kings }), [progress.trophies, progress.kings]);
  const [vault, setVault] = useState<BackupMode | null>(null);
  const [grown, setGrown] = useState<LevelReward[] | null>(null);
  const [canInstall, setCanInstall] = useState(() => !!deferredInstallPrompt());
  const [installDismissedAt, setInstallDismissedAt] = useState(installBannerDismissedAt);
  const [standalone, setStandalone] = useState(() =>
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const iosInstall = isIosSafari();
  const toastTimer = useRef(0);
  const chestOpenedAt = useRef(0);
  const pendingAchievementNames = useRef<string[]>([]);
  const pendingPromotion = useRef(false);
  function showToast(text: string | string[]) {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 4000);
  }
  const [chunkGeneration, setChunkGeneration] = useState(0);
  const { CardsView, MockExam, PlacementView, ProfileView } = useMemo(() => {
    void chunkGeneration; // generation bump = recreate lazy views for retry
    return lazyViews();
  }, [chunkGeneration]);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    // A restored save (or ?tab= deep link) must not land on profile/cards
    // while a passage set's verdict is still deferred: those screens show
    // history, weakness, mistakes and achievements that disclose Q1.
    const forcedTab = rankedLockedTab(current.current, current.current.tab);
    if (forcedTab) {
      current.current = { ...current.current, tab: forcedTab };
      setProgress(current.current);
    } else if (requestedTab === "ranked" || requestedTab === "placement" || requestedTab === "cards" || requestedTab === "profile") {
      if (!rankedLockedTab(current.current, requestedTab)) {
        if (requestedTab === "ranked" && params.get("mode") === "ranked" && !matchFinished(current.current)) setBattleScreen("match");
        current.current = { ...current.current, tab: requestedTab };
        setProgress(current.current);
      } else {
        showToast("目前題目還沒答完，先答完這一題再切換分頁");
      }
    }
    persisted.current = saveProgress(current.current);
    setSaved(persisted.current);
    setSoundMuted(!current.current.sound);
    // A pending settlement's equipped sound pack may be a skin this match
    // unlocked (legacy/imported); play the masked pack until the reveal.
    const mountReveal = duelRevealState(current.current);
    setSoundPack(mountReveal
      ? maskedEquipped(current.current, mountReveal)?.soundPack
      : current.current.equipped?.soundPack);
    const refreshClock = () => setAt(Date.now());
    const timer = window.setInterval(refreshClock, 30_000);
    function adopt(incoming: Progress) {
      {
        // Cross-tab adopt stops stale narration: audio started for this
        // tab's overwritten round (possibly a counted formal listening
        // passage, or a set's first question) must not keep playing over
        // the synced round, where it would be an uncounted extra listen.
        stopSpeech();
        // Another tab's save can land on profile/cards mid-set or
        // mid-mock; the mount-time guard does not rerun for sync.
        const forced = rankedLockedTab(incoming, incoming.tab);
        const landed = forced ? { ...incoming, tab: forced } : incoming;
        current.current = landed;
        setProgress(landed);
        if (formalMatchActive(landed) || setVerdictPending(landed) || landed.matchRun.pendingLp || duelRevealState(landed)) {
          practicing.current = false;
          setCasual(false);
          setDrill(undefined);
        }
        setSoundMuted(!landed.sound);
        const landedReveal = duelRevealState(landed);
        setSoundPack(landedReveal
          ? maskedEquipped(landed, landedReveal)?.soundPack
          : landed.equipped?.soundPack);
        persisted.current = true;
        setSaved(true);
        setPromotion(false);
        // The synced save replaces this tab's state wholesale: a toast or
        // deferred achievement/promotion from the overwritten state would
        // read as feedback on the synced question (and could disclose a
        // deferred set verdict the sync just landed in).
        setToast(""); window.clearTimeout(toastTimer.current);
        pendingAchievementNames.current = [];
        pendingPromotion.current = false;
        // A synced save never opens the summary by itself: a deferred
        // set verdict or an unrevealed duel settlement must not pop it
        // over the feedback, and even a revealed completed match (the
        // other tab's equip/star/sound commit, or its reveal tombstone)
        // used to pop it -- with the victory sound -- over this tab's
        // feedback or on the next ranked visit. Opening the summary is
        // this tab's own next/queue action.
        setSummaryDismissed(true);
        setInstallBreakReady(landed.matchRun.answers.length >= matchLength(landed));
      }
    }
    function sync(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      const incoming = parseProgress(event.newValue);
      if (incoming) adopt(incoming);
    }
    // Storage events can be missed while a tab is frozen or parked in
    // the back/forward cache (the normal mobile tab-switch), and
    // saveProgress now refuses to overwrite a save this tab never saw --
    // so re-read storage whenever the tab resurfaces and adopt anything
    // newer than what this tab last saw. Comparing against lastSeen (not
    // against in-memory state) keeps unsaved local progress safe: when
    // storage still holds exactly what this tab last saw, nothing is
    // adopted even if a quota failure left newer state only in memory.
    function syncFromStorage() {
      let raw: string | null = null;
      try { raw = window.localStorage.getItem(STORAGE_KEY); } catch { return; }
      if (!raw || raw === lastSeenSaveRaw()) return;
      const incoming = parseProgress(raw);
      if (incoming) adopt(incoming);
    }
    const onResurface = () => { refreshClock(); syncFromStorage(); };
    window.addEventListener("storage", sync);
    window.addEventListener("focus", onResurface);
    window.addEventListener("pageshow", onResurface);
    syncFromStorage();
    const syncOnline = () => setOnline(navigator.onLine);
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    // Warm the small lazy tab chunks while idle so the first tab switch on a
    // phone does not stall; respect Data Saver / very slow connections.
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    let idleId = 0;
    let fallbackId = 0;
    if (!connection?.saveData && connection?.effectiveType !== "slow-2g" && connection?.effectiveType !== "2g") {
      // Connection-graded preload: on 3G only warm the profile chunk
      // (weakness/collection entry); the rest load on first tap instead
      // of competing with the question bank for a thin link.
      const preload = () => { void Promise.allSettled(connection?.effectiveType === "3g"
        ? [loadProfileView()] : [loadCardsView(), loadPlacementView(), loadProfileView(), loadMockExam()]); };
      if (typeof window.requestIdleCallback === "function") idleId = window.requestIdleCallback(preload, { timeout: 4000 });
      else fallbackId = window.setTimeout(preload, 1500);
    }
    return () => {
      if (idleId) window.cancelIdleCallback(idleId);
      if (fallbackId) window.clearTimeout(fallbackId);
      window.clearInterval(timer);
      window.removeEventListener("focus", onResurface);
      window.removeEventListener("pageshow", onResurface);
      window.removeEventListener("storage", sync);
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    const ready = () => setCanInstall(!!deferredInstallPrompt());
    const installed = () => { setCanInstall(false); setStandalone(true); };
    const media = window.matchMedia("(display-mode: standalone)");
    const onMedia = () => setStandalone(media.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
    window.addEventListener("matcha-install-ready", ready);
    window.addEventListener("appinstalled", installed);
    media.addEventListener?.("change", onMedia);
    return () => {
      window.removeEventListener("matcha-install-ready", ready);
      window.removeEventListener("appinstalled", installed);
      media.removeEventListener?.("change", onMedia);
    };
  }, []);

  function dismissInstallBanner() {
    const now = Date.now();
    setInstallDismissedAt(now);
    try { window.localStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, String(now)); } catch { /* private mode: hide for this session */ }
  }

  async function installApp() {
    const prompt = deferredInstallPrompt();
    if (!prompt) { setCanInstall(false); return; }
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" }));
      // Accepted: hide now instead of waiting for appinstalled (which some
      // browsers fire late or not at all in the installing tab).
      if (choice.outcome === "accepted") setStandalone(true);
      else dismissInstallBanner();
    } catch {
      // A consumed/expired prompt throws; drop it and snooze rather than
      // leaving a dead install button on screen.
      dismissInstallBanner();
    } finally {
      delete (window as Window & { __matchaInstallPrompt?: InstallPrompt }).__matchaInstallPrompt;
      setCanInstall(false);
      window.dispatchEvent(new Event("matcha-install-ready"));
    }
  }

  useEffect(() => {
    inLobby.current = lobby;
    if (!progress.onboarded) return;
    if (lobby || practicing.current) {
      commit(old => pauseRankedClock(old, Date.now()));
      return;
    }
    if (localWiped()) return;
    const next = startRankedClock(current.current, Date.now());
    if (next === current.current) return;
    current.current = next;
    setProgress(next);
    persisted.current = saveProgress(next);
    setSaved(persisted.current);
  }, [progress.onboarded, progress.round, progress.tab, progress.timedMode, progress.mockMode, casual, lobby]);

  useEffect(() => connect({
    read: () => {
      if (!persisted.current) throw new Error("本機存檔尚未寫入");
      return current.current;
    },
    apply: merged => {
      commit(merged, true, true);
      return persisted.current;
    },
  }), []);

  function commit(update: Progress | ((old: Progress) => Progress), quietAchievements = false, fromCloud = false) {
    const before = current.current;
    if (localWiped()) return before;
    const rawUpdated = typeof update === "function" ? update(before) : update;
    if (before === rawUpdated) return before;
    // Repair placement/ranked overlap on every state transition, not
    // only on parse: a formal match finishing ahead of a waiting
    // placement run can contaminate the probe mid-play (the formal
    // answers reveal it), and the redraw must land before placement
    // becomes reachable again.
    const repaired = repairPlacementOverlap(rawUpdated);
    // Stamp the pending-reveal marker on the completing transition,
    // with the pre-match snapshot profile will show until the AI's
    // final turn is revealed. Wholesale replacements (import/reset,
    // quietAchievements) skip this: their snapshot would be the
    // overwritten save's, and an imported pending match already
    // carries its own marker (or is masked by the legacy rule).
    const completedNow = !quietAchievements &&
      before.matchRun.answers.length < matchLength(before) &&
      repaired.matchRun.answers.length >= matchLength(repaired) &&
      repaired.duelStats?.lastMatchKey === engineMatchKeyOf(repaired);
    const updated: Progress = completedNow
      ? { ...repaired, duelRevealPending: {
          key: matchKeyOf(repaired),
          snapshot: {
            // Copy, not alias: the snapshot must stay pre-match even if
            // a later transition mutates the shared stats object/array.
            duelStats: before.duelStats
              ? { ...before.duelStats, bossWins: [...before.duelStats.bossWins] }
              : undefined,
            coins: before.coins ?? 0,
            achievements: { ...(before.achievements ?? {}) },
            inventory: [...(before.inventory ?? [])],
          },
          deferredAchievements: [],
        } } as ProgressWithReveal
      : repaired;
    // Central tab guard: import, drill jumps and any future commit path
    // cannot land on a lookup screen while a set verdict is deferred or
    // a formal (mock/timed) question is unanswered. A pending duel
    // reveal deliberately does not lock the tab: profile/cards stay
    // browsable behind the snapshot mask instead.
    const now = Date.now();
    const settled = duelRevealState(updated) ? updated : settleDuel(updated);
    if (settled.rank.step > updated.rank.step && !quietAchievements) {
      setPromotion(true);
      if (settled.sound) void playSound("rankUp");
    }
    let enriched = quietAchievements ? settled
      : creditRival(before, learningRewards(creditBoss(before, creditGrowth(before, creditCampaign(creditStreak(milestones(before, settled, now), now), now), now), now), now));
    const justSettled = updated.matchRun.pendingLp && !settled.matchRun.pendingLp;
    const answered = enriched.matchRun.answers.length > before.matchRun.answers.length;
    // A deferred reveal can coincide with an unrelated action. Only count
    // the rank settlement itself in that case, never a claim or chest spend.
    if (!quietAchievements && (answered || (justSettled && updated.matchRun.earnings))) {
      const earnings = earningsBetween(answered ? before : updated, enriched,
        before.matchRun.answers.length ? before.matchRun.earnings : undefined);
      enriched = { ...enriched, matchRun: { ...enriched.matchRun, earnings } };
    }
    if (justSettled) setPreSettlement({ match: enriched.matchRun, rank: updated.rank });
    const forced = rankedLockedTab(enriched, enriched.tab);
    let next = forced ? { ...enriched, tab: forced } : enriched;
    // A match-winning answer can unlock several achievements at once;
    // aggregate their coin value in one banner. showToast also clears the
    // previous timer so an earlier toast cannot cut this one short.
    // Import/reset replace the whole save: achievements already present in
    // the imported save are not newly unlocked here, and diffing them
    // against the overwritten save toasted (and chimed) every one.
    const newAchievements = quietAchievements ? []
      : ACHIEVEMENTS.filter(([id]) => next.achievements?.[id] && !before.achievements?.[id]);
    // A passage-set first question defers its verdict until the companion
    // is answered; an achievement toast/sound here would reveal that the
    // hidden answer was correct (fast/streak achievements) before Q2.
    // The pending checks below are the gate, not the commit kind: while
    // either verdict is pending names defer, and once neither is pending
    // the verdict has been revealed (companion scored, AI time elapsed,
    // or the tombstone landed), so any commit may flush. Gating the
    // flush on scored/completed commits stranded the marker when the AI
    // time elapsed while the player waited on profile: the next drill
    // jump carried the stale unrevealed marker into a fresh match, where
    // a later passage set re-masked the profile behind the old snapshot
    // and the next completion overwrote the deferred names unflushed.
    // Pending takes precedence over completion: a legacy set stranded on
    // the final question completes the match before its companion, and
    // flushing achievements then (or on any later star/sound commit)
    // disclosed the deferred verdict. A pending duel reveal defers the
    // same way: first-duel-win / boss-win / final-comeback toasts on
    // the final pick announced the result before the AI's thinking
    // time elapsed. Names ride in the marker as well as the ref, so a
    // reload or cross-tab reveal still flushes them exactly once.
    let announced = false;
    const cleared = !quietAchievements && next.masteredWeakPoints > before.masteredWeakPoints
      ? ["✦ 已攻克弱點！"] : [];
    const revealPending = duelRevealState(next);
    if (setVerdictPending(next) || revealPending) {
      // A toast from the previous question still on screen when the set
      // verdict defers reads as feedback on Q1; clear it on entry.
      if (!setVerdictPending(before) && !duelRevealState(before)) {
        setToast(""); window.clearTimeout(toastTimer.current);
      }
      const names = [...cleared, ...newAchievements.map(([, name]) => name)];
      pendingAchievementNames.current.push(...names);
      const marker = revealMarker(next);
      if (marker && names.length) {
        next = { ...next, duelRevealPending: {
          ...marker,
          deferredAchievements: [...(marker.deferredAchievements ?? []), ...names],
        } } as ProgressWithReveal;
      }
    } else {
      // Wholesale replacement (import/reset) must not flush the
      // overwritten save's deferred names: importing a revealed/completed
      // save while this save's settlement was still unrevealed toasted
      // (and chimed) its boss-win/first-win achievements over the
      // imported profile -- the exact early disclosure the marker
      // exists to defer, for a match the import just replaced.
      const markerNames = quietAchievements ? [] : revealMarker(before)?.deferredAchievements ?? [];
      const names = quietAchievements ? [] : [...new Set([...pendingAchievementNames.current, ...markerNames, ...cleared,
        ...newAchievements.map(([, name]) => name)])];
      pendingAchievementNames.current = [];
      // Nothing is pending any more (revealed, AI time elapsed, or the
      // stranded companion just resolved): drop the marker so its
      // snapshot/deferred names cannot flush twice or mask a later
      // match. A revealed tombstone on the completed match stays: with
      // a missing round clock the legacy rule cannot prove the AI time
      // elapsed, and dropping it would re-mask a revealed settlement.
      const nextMarker = revealMarker(next);
      if (nextMarker && (!nextMarker.revealed || next.matchRun.answers.length < matchLength(next)))
        next = withoutRevealMarker(next);
      announced = names.length > 0;
      if (announced) { showToast(names); if (next.sound) void playSound("achievement"); }
    }
    if (!quietAchievements && next.lastActiveDate !== before.lastActiveDate) {
      const reward = next.currentStreak % 7 === 0;
      const text = `今日完成 · 連續 ${next.currentStreak} 天${reward ? ` · +${bonus} 金幣與護盾` : ""}`;
      // An achievement banner wins; the lobby still shows the streak.
      if (!announced) showToast(text);
      if (reward && !announced && next.sound) void playSound("achievement");
    }
    if (!quietAchievements && !announced && campaign(next, now).credited && !campaign(before, now).credited)
      showToast(`今日戰役完成 · +${CAMPAIGN_GOLD} 金幣，還有一個每日寶箱`);
    const sets = quietAchievements ? [] : newSets(before, next);
    if (sets.length) showToast(`集滿「${sets.map(set => set.name).join("、")}」，解鎖專屬特效框！`);
    if (next.equipped?.soundPack !== before.equipped?.soundPack) setSoundPack(next.equipped?.soundPack);
    // The reveal restores the real equipped pack masked at mount/adopt;
    // the equipped field itself never changed, so the diff above misses it.
    else if (duelRevealState(before) && !revealPending)
      setSoundPack(next.equipped?.soundPack);
    // A fresh completion never auto-opens the summary: a stale
    // summaryDismissed=false (summary opened last match, then a drill
    // jump / replay / import) used to pop the masked modal over the
    // final feedback and unmask it with the victory sound at the AI
    // reveal, without the player asking for the summary.
    if (completedNow) setSummaryDismissed(true);
    current.current = next;
    setProgress(next);
    persisted.current = saveProgress(next);
    setSaved(persisted.current);
    if (!fromCloud && persisted.current) changed();
    if (!quietAchievements) {
      if (!before.onboarded && next.onboarded) track("onboarding_completed");
      if (!before.active && next.active) track("placement_started");
      if (before.active && next.placements[0]?.date !== before.placements[0]?.date) track("placement_completed");
      if (!before.matchRun.answers.length && next.matchRun.answers.length === 1) track("match_started");
      if (completedNow) track("match_completed");
      if (next.reports.length > before.reports.length) track("question_reported");
    }
    setAt(Date.now());
    if (next.sound !== before.sound) setSoundMuted(!next.sound);
    return next;
  }

  // The reveal itself, reported by RankedView when the AI's final
  // thinking time elapses (or by the summary opening for a round-less
  // legacy match). Writing a revealed tombstone through commit
  // persists the reveal, so other tabs unmask on sync and a reload
  // cannot re-mask -- including when the round clock is missing and
  // the legacy rule could never prove the AI time elapsed. Commit
  // flushes the deferred achievement toast from the old marker. Only
  // a still-masked match is tombstoned, never every summary visit.
  function revealDuel(key: string) {
    // Tombstone whenever the currently-masked settlement is this key,
    // whatever marker rides along: a stale marker for an earlier match
    // (revealed tombstone preserved by an older build that then
    // completed this match, or an unrevealed marker from an abandoned
    // match) used to veto the tombstone, and a round-less legacy match
    // then stayed masked forever -- chest/export/drill blocked, summary
    // masked -- because no clock could ever prove the AI time elapsed.
    // Also tombstone when the AI time elapsed while the player was on
    // another tab: duelRevealState already reads unmasked then, so the
    // masked check alone left the unrevealed marker (and its deferred
    // achievement names) in the save for a later match to inherit.
    const marker = revealMarker(current.current);
    if (duelRevealState(current.current)?.key === key ||
        (marker?.key === key && !marker.revealed &&
         current.current.matchRun.answers.length >= matchLength(current.current) &&
         finalAiElapsed(current.current))) {
      commit((old) => ({ ...old, duelRevealPending: { key, revealed: true } } as ProgressWithReveal));
    }
  }
  function duelRevealBlocked() {
    return duelRevealState(current.current);
  }

  // Background pause: hiding the page freezes the ranked clock (persisted,
  // so an OS-killed PWA also resumes fairly) and pauses narration; showing
  // it shifts the clock anchors past the hidden span. The AI timer and the
  // countdown display pause in their own components.
  useEffect(() => {
    function onVisibility() {
      if (document.hidden) {
        pauseSpeech();
        commit((old) => pauseRankedClock(old, Date.now()));
      } else {
        commit((old) => practicing.current || inLobby.current ? old : resumeRankedClock(old, Date.now()));
        resumeSpeech();
        setAt(Date.now());
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    // Reload / OS kill may skip visibilitychange-hidden; pagehide is the
    // last chance to freeze the ranked clock so an update reload cannot
    // eat a timed question, and to pause narration before bfcache so it
    // does not play (or silent-drop) behind the frozen clock.
    function onPageHide() { pauseSpeech(); commit((old) => pauseRankedClock(old, Date.now())); }
    window.addEventListener("pagehide", onPageHide);
    // Back/forward-cache restore may not fire visibilitychange-visible
    // (iOS Safari especially): without this the clock stayed frozen at
    // pausedAt and narration stayed paused after returning via history.
    // Both resumes are no-ops when nothing is paused, so the initial
    // pageshow is harmless.
    function onPageShow() {
      if (document.hidden) return;
      commit((old) => practicing.current || inLobby.current ? old : resumeRankedClock(old, Date.now()));
      resumeSpeech();
      setAt(Date.now());
    }
    window.addEventListener("pageshow", onPageShow);
    return () => { document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", onPageHide); window.removeEventListener("pageshow", onPageShow); };
    // commit only reads refs and setState, so the first-render closure is safe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A save that was paused when written (relaunch after background kill, an
  // imported save code, or another tab's storage sync) resumes as soon as
  // this page is visible.
  const pausedAt = progress.round?.pausedAt ?? null;
  useEffect(() => {
    if (pausedAt != null && !document.hidden) commit((old) => practicing.current || inLobby.current ? old : resumeRankedClock(old, Date.now()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pausedAt, lobby]);

  const calendarDay = localDay(at);
  useEffect(() => {
    function refreshDay() {
      if (document.hidden) return;
      commit(old => openDay(old));
    }
    refreshDay();
    const midnight = new Date();
    midnight.setHours(24,0,0,0);
    const timer = window.setTimeout(refreshDay, Math.max(1, midnight.getTime() - Date.now()));
    document.addEventListener("visibilitychange", refreshDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshDay);
    };
  }, [calendarDay, progress.quests.date]);

  function navigate(tab: Tab) {
    if (current.current.tab === tab) {
      scrollPageToTop();
      return;
    }
    // Profile/cards/placement all render state Q1 already updated
    // (history, weakness, mistakes, achievements, rank): leaving ranked
    // mid-set disclosed the deferred verdict before Q2 was answered.
    if (tab !== "ranked" && setVerdictPending(current.current)) {
      showToast("題組還沒完成，先答完下一題再切換分頁");
      return;
    }
    // Mock/timed questions and placement probes are formal conditions:
    // the vault/profile lookup screens would hand over the answer while
    // the clock is paused. Answer first, then browse.
    if (tab !== "ranked" && formalMatchActive(current.current)) {
      showToast("990 模擬／限時進行中不能切換分頁查題庫，先完成這場");
      return;
    }
    // Returning to a formal ranked match outranks a waiting placement
    // run (both-active imported/synced save): blocking it here would
    // strand the player on placement with the formal clock paused.
    if (tab !== "placement" && placementInProgress(current.current) &&
        !(tab === "ranked" && (setVerdictPending(current.current) || formalMatchActive(current.current)))) {
      showToast("定級賽進行中不能切換分頁查題庫，先完成定級賽");
      return;
    }
    stopSpeech();
    // Leaving ranked closes any open summary for good: returning used
    // to re-pop it (and replay its sound on remount) unasked.
    if (tab !== "ranked") {
      setBattleScreen("auto");
      practicing.current = false;
      setCasual(false);
      setDrill(undefined);
      setSummaryDismissed(true);
    }
    // Leaving the ranked tab freezes the duel clock exactly like
    // backgrounding does; otherwise the countdown kept running behind
    // the profile/cards screens and timed the player out on return,
    // while the AI timer restarted from zero on remount.
    commit((old) => {
      const moved = { ...old, tab };
      return tab === "ranked" ? resumeRankedClock(moved, Date.now())
        : old.tab === "ranked" ? pauseRankedClock(moved, Date.now()) : moved;
    });
    scrollPageToTop();
    main.current?.focus({ preventScroll: true });
  }

  function setAccent(accent: Accent) {
    // Never stop narration here: the accent picker sits in the 990
    // listening tools row, and cancelling a counted play mid-utterance
    // burned it with no refund (canceled errors are not refunded). The
    // next play uses the new accent and supersedes any current speech.
    commit((old) => ({ ...old, accent }));
  }

  function star(id: string) {
    commit(old => {
      if (old.bookmarks.includes(id)) return { ...old, bookmarks: old.bookmarks.filter(value => value !== id) };
      const schedule = old.weakPoints[id] ? {} : reviewWeakPoint(old, id, false, Date.now());
      return { ...old, ...schedule, lastStudyId: old.lastStudyId, bookmarks: [...old.bookmarks, id] };
    });
  }

  function queue(filters: Queue) {
    // Filter changes mid-set either abandon the companion or reroll it;
    // both break the deferred reveal. Finish the set first.
    if (setVerdictPending(current.current)) {
      showToast("題組還沒完成，先答完下一題再換配對設定");
      return;
    }
    // Pool-exhaustion escape: a niche timed/revenge filter can run out of
    // unanswered questions mid-match (round === null), and with tab,
    // toggle and filter changes all locked that soft-locked the save.
    // Returning to the default mixed queue draws the next question under
    // the same formal conditions (blueprint slot for a valid mock, timed
    // mixed otherwise) without rerolling any question already seen;
    // picking a new niche/easy filter mid-match stays blocked below.
    const poolExhaustedEscape = !current.current.round &&
      current.current.matchRun.answers.length > 0 &&
      current.current.matchRun.answers.length < matchLength(current.current) &&
      filters.mode === "mixed" && filters.difficulty === "auto" && filters.topic === "all" &&
      !filters.weaknessLabel && !filters.revengeIds?.length &&
      (!filters.grammarCat || filters.grammarCat === "all");
    // A valid 990 mock cannot reroll its current question by changing
    // filters; the blueprint match must be answered as drawn.
    if (!poolExhaustedEscape && current.current.matchRun.mockValid &&
        current.current.matchRun.answers.length < matchLength(current.current)) {
      showToast("990 模擬進行中不能換題，先完成這場");
      return;
    }
    // A formal (990/timed) question already on screen cannot be rerolled
    // by changing filters: that escaped its deadline and, for a legacy
    // mock snapshot without mockValid, swapped a blueprint slot for an
    // easy off-blueprint question under mock timing. Between questions
    // (feedback showing) filter changes stay allowed outside a valid mock.
    if (!poolExhaustedEscape && formalMatchActive(current.current)) {
      showToast(current.current.round
        ? "990 模擬／限時進行中不能換題，先完成這場"
        : "這場題池已用完，請按「返回綜合排位」以原正式條件繼續");
      return;
    }
    if (current.current.matchRun.answers.length === matchLength(current.current)) {
      // App-level summary gate (RankedView also disables its queue
      // controls): opening the summary before the AI's final turn is
      // revealed would disclose the credited result early. A round-less
      // legacy match has no timer left to wait for, so opening the
      // summary there IS the reveal.
      const pending = duelRevealBlocked();
      if (pending && current.current.round?.feedback) {
        showToast("對手還在思考，先等 1v1 結算揭曉再看賽後結算");
        return;
      }
      if (pending) revealDuel(pending.key);
      setInstallBreakReady(true);
      openedFromLobby.current = false;
      setSummaryDismissed(false);
      return;
    }
    if (current.current.round?.feedback) {
      // Filter changes during feedback apply to the next draw only:
      // enqueueing here replaced the feedback panel and revealed the AI
      // score before its thinking time elapsed, bypassing the next-button
      // gate. nextRanked enqueues with this queue when the player moves on.
      commit((old) => ({ ...old,
        mockMode: old.mockMode && (filters.mode !== "mixed" || filters.difficulty !== "auto" || filters.topic !== "all")
          ? false : old.mockMode,
        queue: filters }));
      return;
    }
    stopSpeech();
    // Changing mode/difficulty/topic away from the mock composition ends
    // the 990 mock instead of leaving the chip lit over a non-blueprint
    // match whose summary would still claim to be a mock.
    commit((old) => enqueue(old.mockMode && (filters.mode !== "mixed" || filters.difficulty !== "auto" || filters.topic !== "all")
      ? { ...old, mockMode: false } : old, filters));
  }

  function pickRanked(question: Challenge, index: number) {
    const before = current.current;
    if (before.tab !== "ranked" || before.round?.question !== question) return;
    const now = Date.now();
    // Do not start the clock here: stamping startedAt=now at pick time
    // made responseMs 0 (max speed points + fast-answer) whenever the
    // round clock had not started yet. scoreRanked handles a null clock.
    const next = commit((old) => scoreRanked(old, index, now));
    const feedback = next.round?.feedback;
    if (before === next || !feedback) return;
    stopSpeech();
    const correct = next.round?.question.options[feedback.picked] === next.round?.question.answer;
    const item = ITEM_BY_ID.get(question.id);
    const companionPending = !!item?.passage &&
      (item.passage.questionIndex ?? 1) < (item.passage.questionCount ?? 1);
    // Neutral tick only while a companion remains: correct/wrong, combo
    // and rank-up sounds (and the promotion overlay) would disclose the
    // deferred Q1 verdict before Q2 is answered.
    if (companionPending) {
      if (feedback.promotion) pendingPromotion.current = true;
      if (next.sound) void playSound("tick");
      return;
    }
    if (feedback.promotion || pendingPromotion.current) setPromotion(true);
    pendingPromotion.current = false;
    if (next.sound && !feedback.promotion) answerSound(correct ? comboCount(next.matchRun.answers) : 0);
  }

  // Puts a text aside for a short question. Nothing is lost by it.
  function passArticle() {
    const before = current.current;
    if (commit(skipArticle) === before) return;
    void playSound("next");
    scrollToQuestion();
  }

  function noteListeningPlay() {
    commit((old) => old.round && !old.round.feedback
      ? { ...old, round: { ...old.round, listeningPlays: Math.min(99, (old.round.listeningPlays ?? 0) + 1) } }
      : old);
  }

  function finishLesson() {
    stopSpeech();
    void playSound("battle");
    commit(old => startRankedClock({ ...old, matchRun: { ...old.matchRun, lessonDone: true } }, Date.now()));
    scrollToQuestion();
  }

  function noteHint() {
    commit(old => old.round && !old.round.feedback && !old.round.hinted ? { ...old, round: { ...old.round, hinted: true } } : old);
  }

  // TTS failure refund: only the same still-unanswered round gets its
  // counted play back, so a late speech error cannot grant an extra
  // play on the next question.
  function refundListeningPlay(questionId: string) {
    commit((old) => old.round && !old.round.feedback && old.round.question.id === questionId
      ? { ...old, round: { ...old.round, listeningPlays: Math.max(0, (old.round.listeningPlays ?? 0) - 1) } }
      : old);
  }

  function nextRanked() {
    if (!current.current.round?.feedback) return;
    if (current.current.matchRun.answers.length === matchLength(current.current)) {
      // Legacy stranded set: the match completed before the companion.
      // The summary stays suppressed (it would reveal the deferred
      // verdict/score) and "next" carries the companion into a fresh
      // non-mock match, where the continuation serves it first. The
      // completed match's summary is the price of not leaking Q1.
      if (setVerdictPending(current.current)) {
        stopSpeech();
        setInstallBreakReady(false);
        setSummaryDismissed(true);
        commit((old) => {
          const cleared = { ...old, mockMode: false, matchRun: { answers: [], firstWinBonus: 0 } };
          const next = enqueue(cleared, old.queue);
          return next.round ? next : enqueue(cleared, DEFAULT_QUEUE);
        });
        scrollToQuestion();
        return;
      }
      // The next button is disabled until the AI reveals, but the gate
      // belongs here too: any other caller opening the summary early
      // would disclose the credited duel result.
      if (duelRevealBlocked()) {
        showToast("對手還在思考，先等 1v1 結算揭曉再看賽後結算");
        return;
      }
      setInstallBreakReady(true);
      openedFromLobby.current = false;
      setSummaryDismissed(false);
      return;
    }
    stopSpeech();
    void playSound("next");
    commit((old) => enqueue(old));
    scrollToQuestion();
  }

  function toggleMockMode() {
    // A set carried into a fresh match has answers.length === 0, so the
    // mid-match lock below would not catch a redraw that abandons the
    // companion for a blueprint question and unmasks Q1.
    if (setVerdictPending(current.current)) {
      showToast("題組還沒完成，先答完下一題再切換 990 模擬");
      return;
    }
    const enabling = !current.current.mockMode;
    // A formal Q1 is already drawn and locked even though answers is
    // still 0: toggling 990 off/on (or converting a timed Q1 into a
    // mock) used to enqueue a fresh blueprint question, so the player
    // could repeat the toggle until an easy Q1 appeared. Refuse before
    // stopSpeech so a refused tap cannot burn a counted listening play.
    // Entering 990 from a non-formal Q1 below still redraws once into
    // the blueprint slot; from that draw on, the match is locked.
    if (formalMatchActive(current.current)) {
      showToast("990 模擬／限時已抽題鎖定，先完成這場再切換");
      return;
    }
    // Toggling mid-match would instantly change the current question's
    // deadline, AI clock and duel scoring (mock limits are shorter), and
    // could time the player out on the spot. The mock state is locked
    // for the match, like the opponent; toggle between matches.
    if ((current.current.matchRun.answers.length > 0 &&
        current.current.matchRun.answers.length < matchLength(current.current)) ||
        // An answered round with a reset match record (imported/legacy)
        // is still mid-match: toggling here changed the remaining
        // questions' timing/composition after one was already played.
        (current.current.matchRun.answers.length === 0 && !!current.current.round?.feedback)) {
      showToast("本場進行中不能切換 990 模擬，先完成這場");
      return;
    }
    // Stop narration only once the toggle will actually happen: stopping
    // before the guards above burned a counted 990 listening play when a
    // mid-match tap was refused and the audio died with it.
    stopSpeech();
    commit((old) => startRankedClock({ ...old, mockMode: enabling, timedMode: enabling ? true : old.timedMode,
      queue: enabling ? { ...old.queue, mode: "mixed", difficulty: "auto", topic: "all" } : old.queue }, Date.now()));
    // Replace the unanswered question with this match's blueprint slot; if
    // feedback is showing, keep it and let "next" draw the blueprint slot.
    // Disabling before answering likewise redraws: the blueprint question
    // (tier 5-6) must not linger under relaxed non-mock timing.
    if (current.current.matchRun.answers.length === 0 && !current.current.round?.feedback) {
      commit((old) => enqueue(old, old.queue));
    }
  }

  function toggleTimedMode() {
    if (setVerdictPending(current.current)) {
      showToast("題組還沒完成，先答完下一題再切換限時");
      return;
    }
    // Same Q1 lock as toggleMockMode: a drawn 990/timed question
    // (answers still 0) cannot be rerolled by flipping timed mode off
    // and back on, nor escaped by turning timed mode off under a mock
    // snapshot. Refuse before stopSpeech so a refused tap cannot burn
    // a counted listening play. Entering timed mode from a non-formal
    // Q1 below still redraws once for a fresh full countdown.
    if (formalMatchActive(current.current)) {
      showToast("990 模擬／限時已抽題鎖定，先完成這場再切換");
      return;
    }
    // The deadline is part of the match snapshot: switching timed mode
    // mid-match either hid the countdown while the 990 snapshot still
    // timed the player out, or restarted the clock on a read question.
    if ((current.current.matchRun.answers.length > 0 &&
        current.current.matchRun.answers.length < matchLength(current.current)) ||
        // An answered round with a reset match record (imported/legacy)
        // is still mid-match: toggling here changed the remaining
        // questions' timing/composition after one was already played.
        (current.current.matchRun.answers.length === 0 && !!current.current.round?.feedback)) {
      showToast("本場進行中不能切換限時，先完成這場");
      return;
    }
    // As in toggleMockMode: a refused mid-match tap must not kill (and
    // burn) a counted 990 listening play.
    stopSpeech();
    const { round, timedMode } = current.current;
    const deadline = timedMode ? rankedDeadline(round, duelMockMode(current.current)) : null;
    if (round && deadline !== null && Date.now() >= deadline) pickRanked(round.question, -1);
    commit((old) => startRankedClock({ ...old, timedMode: !old.timedMode, mockMode: old.timedMode ? false : old.mockMode }, Date.now()));
    // Q1 toggle redraws like the mock toggle: otherwise a player reads the
    // question untimed, then flips timed mode on for a fresh full countdown
    // (repeatable), while responseMs still counts the untimed reading.
    if (current.current.matchRun.answers.length === 0 && !current.current.round?.feedback) {
      commit((old) => enqueue(old, old.queue));
    }
  }

  function startNextMatch(revenge: boolean) {
    // Defensive: summary buttons are unreachable while a verdict is
    // deferred, but a fresh match here would abandon the companion.
    if (setVerdictPending(current.current)) {
      showToast("題組還沒完成，先答完下一題再開始下一場");
      return;
    }
    // Starting fresh would strand the unrevealed settlement: the next
    // profile visit would then show its credited wins/coins with no
    // reveal moment. Reveal first (summary buttons are post-reveal).
    if (duelRevealBlocked()) {
      showToast("先等 1v1 結算揭曉，再開始下一場");
      return;
    }
    stopSpeech();
    setInstallBreakReady(false);
    void playSound("battle");
    commit((old) => {
      const missed = [...new Set(old.matchRun.answers.filter((answer) => !answer.correct).map((answer) => answer.id))]
        .filter((id) => Object.hasOwn(old.mistakes, id));
      const cleared = { ...old, mockMode: revenge ? false : old.mockMode, matchRun: { answers: [], firstWinBonus: 0 } };
      const filters: Queue = revenge ? { ...DEFAULT_QUEUE, mode: "revenge", revengeIds: missed } : old.queue;
      const next = enqueue(cleared, filters);
      return next.round ? next : enqueue(cleared, DEFAULT_QUEUE);
    });
    scrollToQuestion();
  }

  function pickPlacement(index: number) {
    const before = current.current;
    const next = commit((old) => scorePlacement(old, index, Date.now()));
    if (before === next) return;
    // Like pickRanked: prompt narration must not run on into the feedback
    // (and compete with the example audio) once the probe is answered.
    stopSpeech();
    if (next.sound) answerSound(comboCount(next.active?.answers ?? []));
  }

  function nextPlacement() {
    const before = current.current;
    if (before.active?.picked == null) return;
    stopSpeech();
    const next = commit((old) => advancePlacement(old, Date.now()));
    if (next.active) { void playSound("next"); scrollToQuestion(); }
    else {
      scrollPageToTop();
      if (next.sound) void playSound("reveal");
    }
  }

  // Shell theme/card skin and the ranked avatar/frame/title render the
  // masked equipped state while pending (see maskedEquipped); handlers
  // keep working on the real save in current.current.
  const displayEquipped = duelReveal
    ? maskedEquipped(progress, duelReveal) : progress.equipped;
  // Wake the render clock when the AI's thinking time genuinely elapses
  // while the player waits on profile/cards: the mask is derived from
  // `at`, which otherwise only ticks every 30s, so chest/export/drill
  // stayed blocked (and the snapshot stayed up) long after the reveal
  // was due unless the player went back to ranked. No timer while the
  // round clock is paused or missing -- those never elapse on their own.
  const treats = duelReveal ? 0 : growthStatus(progress).waiting;
  const balance = duelReveal ? duelReveal.snapshot?.coins : progress.coins ?? 0;
  const duelRevealKey = duelReveal?.key ?? null;
  useEffect(() => {
    if (!duelRevealKey && progress.matchRun.pendingLp && current.current === progress)
      commit(old => ({ ...old }));
  }, [duelRevealKey, progress]);

  const equip = (id: string, kind: Collectible["kind"]) => commit((old) => {
    const item = COLLECTIBLES.find((entry) => entry.id === id);
    if (!item || item.kind !== kind || !unlockedCollectibles(old).some((entry) => entry.id === id)) return old;
    // While the settlement is unrevealed only snapshot-owned
    // items may be equipped; wearing a just-unlocked boss
    // skin would announce the result. A neutral (legacy)
    // mask has no snapshot, so equipping waits for reveal.
    const pending = duelRevealState(old);
    if (pending && !(pending.snapshot && unlockedCollectibles({
      ...old, duelStats: pending.snapshot.duelStats,
      achievements: pending.snapshot.achievements,
      inventory: pending.snapshot.inventory,
    }).some((entry) => entry.id === id))) return old;
    const next = { ...old, equipped: {
      title: old.equipped?.title ?? "title-rookie",
      frame: old.equipped?.frame ?? "frame-blackgold",
      avatar: old.equipped?.avatar ?? "avatar-matcha",
      cardSkin: old.equipped?.cardSkin ?? "card-classic",
      theme: old.equipped?.theme ?? "theme-obsidian",
      victory: old.equipped?.victory ?? "victory-confetti",
      soundPack: old.equipped?.soundPack ?? "sound-classic",
      // One badge at a time; tapping the worn one takes it off.
      badges: kind !== "badge" ? old.equipped?.badges ?? [] : wornBadge(old.equipped) === id ? [] : [id],
      ...(kind !== "badge" ? { [kind]: id } : {}),
    } };
    if (kind === "soundPack") setSoundPack(id);
    void playSound("equip");
    if (kind === "theme") showToast(`已套用背景：${item.name}`);
    return next;
  });
  // Free chests. The prize is whatever the save gained, so a stale or repeated
  // tap (another tab already opened it) shows nothing.
  function openGift(kind: "daily" | "weekly") {
    if (duelRevealBlocked()) return;
    const before = current.current;
    const next = commit(old => kind === "daily" ? openDailyChest(old) : openBossChest(old));
    const item = COLLECTIBLES.find(entry => next.inventory?.includes(entry.id) && !before.inventory?.includes(entry.id));
    const coins = (next.coins ?? 0) - (before.coins ?? 0);
    if (!item && coins <= 0) return;
    if (next.sound) void playSound("shake");
    track("chest_opened");
    setBossOpen(false);
    setGift({ item, coins, title: kind === "daily" ? "每日寶箱" : "每週寶箱" });
  }

  function startDrill(next: Drill) {
    if (setVerdictPending(current.current)) return showToast("題組還沒完成，先答完下一題再開始專練");
    if (formalMatchActive(current.current) || placementInProgress(current.current) ||
        duelRevealBlocked() || current.current.matchRun.pendingLp) return showToast("請先完成目前的對戰與結算");
    setBattleScreen("match");
    stopSpeech();
    void playSound("battle");
    setDrill(next);
    practicing.current = true;
    setCasual(true);
    setSummaryDismissed(true);
    commit(old => pauseRankedClock({ ...old, tab: "ranked" }, Date.now()));
    scrollPageToTop();
    main.current?.focus({ preventScroll: true });
  }

  // Restoring from the lobby or the welcome guide lands in the lobby; from
  // settings it stays on the profile.
  function importSave(imported: Progress, tab: Tab) {
    // Wholesale state replacement: narration from the replaced
    // save must not play over the imported round.
    stopSpeech();
    // Imported mid-set/formal saves land on ranked via the
    // commit tab guard instead of disclosing on profile.
    // An imported credited-but-unrevealed settlement stays
    // on profile behind the snapshot/neutral mask. The
    // summary never auto-opens for an imported match --
    // revealed or not -- on the next ranked visit.
    setSummaryDismissed(true);
    setInstallBreakReady(imported.matchRun.answers.length >= matchLength(imported));
    const importedReveal = duelRevealState(imported);
    setSoundPack(importedReveal
      ? maskedEquipped(imported, importedReveal)?.soundPack
      : imported.equipped?.soundPack);
    setPromotion(false);
    setToast(""); window.clearTimeout(toastTimer.current);
    pendingAchievementNames.current = [];
    pendingPromotion.current = false;
    commit({ ...imported, tab }, true);
    if (setVerdictPending(imported)) showToast("匯入的存檔有未完成的題組，先答完下一題");
    else if (formalMatchActive(imported)) showToast("匯入的存檔有進行中的 990／限時場次，先完成這場");
    else if (placementInProgress(imported)) showToast("匯入的存檔有進行中的定級賽，先完成定級賽");
    else if (duelRevealState(imported))
      showToast("匯入的存檔有未揭曉的 1v1 結算，戰績先顯示賽前快照，回排位揭曉後更新");
    else if (tab === "ranked") showToast("進度已還原，接著玩吧！");
  }

  // Matcha's level rewards. The save is paid first, then the ceremony plays.
  function levelUp() {
    if (duelRevealBlocked()) return false;
    const rewards = waitingRewards(current.current);
    if (!rewards.length || commit(claimLevels).growth?.claimed !== rewards.at(-1)!.level) return false;
    setGrown(rewards);
    return true;
  }

  return (
    <MotionConfig reducedMotion="user" transition={spring}><TrophyContext value={trophies}><SummitContext value={summitGems(duelReveal?.snapshot ?? progress)}>
      <JourneyActions value={{
        cards: progress.customCards,
        weakPoints: progress.weakPoints,
        addCard: card => commit(old => old.customCards.some(c => c.word.toLowerCase() === card.word.toLowerCase())
          ? old : { ...old, customCards: [card, ...old.customCards] }),
        replay: () => setReplay(true),
        target: targetScore => commit(old => ({ ...old, targetScore })),
        report: report => {
          commit(old => addReport(old, report));
          showToast("已加入題目回報紀錄");
          void playSound("spark");
        },
        openGift,
        openBoss: () => setBossOpen(true),
        themeDrill: boss => {
          setBossOpen(false);
          startDrill({ source: 0, ids: themeSet(current.current, boss), label: `本月主題・${BOSS_BY_ID.get(boss)?.topic}` });
        },
        openMatcha: claim => { if (!claim || !levelUp()) navigate("cat"); },
        claimLevels: levelUp,
        dress: (slot, choice) => commit(old => dress(old, slot, choice)),
        claim: date => {
          const before = current.current;
          const next = commit(old => claimDaily(old, date));
          const amount = (next.coins ?? 0) - (before.coins ?? 0);
          if (next.quests.claimed.length > before.quests.claimed.length) track("quest_claimed");
          if (amount > 0) void playSound("achievement");
          return amount;
        },
      }}>
      <div className="app-shell min-h-[100dvh] pb-28" data-battle={inBattle || undefined} data-theme={displayEquipped?.theme ?? "theme-obsidian"}
        data-card-skin={displayEquipped?.cardSkin ?? "card-classic"}
        onClickCapture={event => controlSound(event.nativeEvent)}
        onClick={event => finishControlSound(event.nativeEvent)}
        onChangeCapture={event => { if (event.target instanceof HTMLSelectElement) void playSound("toggle"); }}>
        {(!progress.onboarded || replay) && <Guide p={progress} onRestore={progress.onboarded ? undefined : () => setVault("import")} finish={(targetScore, goal, route) => {
          setReplay(false);
          commit(old => ({ ...old, goal, targetScore, onboarded: true }));
          if (!route) return;
          if (duelRevealBlocked() || formalMatchActive(current.current) || setVerdictPending(current.current)) {
            navigate("ranked");
            showToast("請先完成目前的對戰與結算");
            return;
          }
          if (route === "practice") {
            navigate("ranked");
            switchBattle(true);
          } else {
            navigate("placement");
            if (current.current.tab !== "placement") {
              navigate("ranked");
              return;
            }
          }
        }}/>}
        <header className="top-bar">
          <div className="top-inner">
            <button type="button" className="brand" aria-label="喵上王者，回到對戰" onClick={() => navigate("ranked")}>
              <img src={iconPath} alt="" width="48" height="48" />
              <span><strong>喵上王者</strong><small>對戰學英文</small></span>
            </button>
            <div className="header-tools">
              <span className={`header-status ${saved ? "" : "status-off"}`}><span className="status-light" /><span>{saved ? online ? "本機進度已儲存" : "離線可玩・進度已儲存" : "本機儲存失敗"}</span></span>
              <button className="coin-bank" data-ready={(balance ?? 0)>=CHEST_COST} data-fresh={!duelReveal && progress.played > 0 && shopIsNew(progress, at)} data-wish={!duelReveal && wishArrived(progress, at) || undefined}
                aria-label={`金幣 ${balance ?? "結算中"}，${!duelReveal && wishArrived(progress, at) ? "許願的東西到貨了，" : ""}前往商城`}
                onClick={() => { navigate("profile"); if (current.current.tab==="profile") setPage(3); }}>
                <span aria-hidden="true">🪙</span>{balance ?? "—"}</button>
              <button type="button" className="icon-button sound-toggle" aria-label={progress.sound ? "關閉遊戲音效" : "開啟遊戲音效"} aria-pressed={progress.sound}
                title={progress.sound ? "關閉遊戲音效" : "開啟遊戲音效"}
                onClick={() => {
                  const next = commit((old) => ({ ...old, sound: !old.sound }));
                  if (next.sound) void playSound("toggle");
                }}>
                {progress.sound ? <Volume2 size={19} /> : <VolumeX size={19} />}音效
              </button>
              <button type="button" className="icon-button sound-toggle music-toggle" aria-label={progress.music ? "關閉背景音樂" : "開啟背景音樂"} aria-pressed={progress.music}
                title={progress.music ? "關閉背景音樂" : "開啟背景音樂"} onClick={() => commit(old => ({ ...old, music: !old.music }))}>
                <Music2 size={19} />音樂
              </button>
            </div>
          </div>
        </header>

        <main className="page-container" ref={main} tabIndex={-1}>
          {!standalone && progress.played >= 3 && !promotion &&
            // Natural breaks only: an in-flow banner above a live timed
            // question shifts the layout mid-answer. Offer install after a
            // completed match or while browsing flashcards, never during
            // placement or an unfinished duel.
            ((progress.tab === "ranked" && installBreakReady && progress.matchRun.answers.length >= MATCH_LENGTH && !setVerdictPending(progress) && !duelReveal) || progress.tab === "cards") &&
            (canInstall || iosInstall) && at - installDismissedAt >= INSTALL_BANNER_SNOOZE_MS && (
            <section className="install-banner" aria-label="安裝喵上王者">
              <img src={iconPath} alt="" width="44" height="44" />
              <div>
                <strong>安裝到主畫面，離線也能練</strong>
                <p>{canInstall ? "進度保存在此裝置，斷網也能繼續排位與複習。"
                  : "iPhone 先到首頁最下面按「備份進度」，再用 Safari 分享按鈕加入主畫面，打開後選「還原進度」。"}</p>
              </div>
              {canInstall && <button type="button" className="install-banner-action" onClick={() => void installApp()}>
                <Download size={17} />安裝</button>}
              <button type="button" className="install-banner-close" aria-label="稍後再提醒安裝" onClick={dismissInstallBanner}>
                <X size={18} /></button>
            </section>
          )}
          <motion.div key={progress.tab} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }}>
            {reads && <Reading p={progress} at={at} onLeave={() => { setReading(false); scrollPageToTop(); }} onAccent={setAccent} onStar={star}
              onOpen={text => commit(old => openText(old, text))}
              onAnswer={(question, correct, combo, picked) => {
                const before = current.current, now = Date.now();
                const after = commit(old => scoreReading(old, question, correct, now, combo, picked));
                return { gold: answerGold(before, question.id, correct, now), earned: earningsBetween(before, after) };
              }}
              onFinish={answers => {
                const before = current.current;
                return earningsBetween(before, commit(old => finishText(old, answers)));
              }} />}
            {lobby && !brawl && !versus && !exam && !reads && <BattleLobby progress={progress} at={at} onKings={() => { stopSpeech(); setKingsOpen(""); }} owed={matchFinished(progress) && !resultsSeen(progress)} onBrawl={() => { stopSpeech(); setBrawling(true); }}
              onReading={openReading} onExam={() => { stopSpeech(); setExamining(true); }} onBackup={setVault}
              onName={playerName => commit(old => ({ ...old, playerName }))}
              onMode={practice => { switchBattle(practice); scrollPageToTop(); }}
              onReview={beginReview} onPlacement={() => navigate("placement")}
              onWardrobe={kind => { navigate("profile"); if (current.current.tab === "profile") { setPage(1); setWardrobe(kind); } }} />}
            {progress.tab === "cat" && <MatchaPage p={progress} at={at}/>}
            {progress.tab === "ranked" && !lobby && !reads && <>
              <RankedView onSkip={passArticle} onCampaignNext={finishReview} onLeave={locked ? undefined : returnToLobby} onPracticeAnswer={(q, ok, combo) => {
              const before = current.current;
              const after = commit(old => scoreDrill(old, q, ok, Date.now(), combo, drill?.campaign, !!drill?.ids));
              return earningsBetween(before, after);
            }} drill={drill} casual={casual} onMute={toggleListening} progress={duelReveal ? { ...progress, equipped: displayEquipped } : progress} at={at} onDuelSettings={(duelLength, preferredOpponent) => {
              commit(old => {
                const updated = { ...old, duelLength, preferredOpponent };
                if (!old.matchRun.answers.length && !formalMatchActive(old))
                  return { ...updated, matchRun: { ...old.matchRun, length: duelLength,
                    opponentId: opponentFor({ ...updated, matchRun: { ...old.matchRun, opponentId: undefined } }).id } };
                return updated;
              });
            }} onQueue={queue} onAccent={setAccent} onStar={star}
              onPick={pickRanked} onNext={nextRanked} onTimedMode={toggleTimedMode} onMockMode={toggleMockMode} onLesson={finishLesson} onHint={noteHint} onListeningPlay={noteListeningPlay} onListeningPlayFailed={refundListeningPlay} onDuelReveal={revealDuel} />
            </>}
            {/* Keyed by tab + chunk generation: switching tabs or retrying
                clears a failed chunk instead of pinning the fallback. */}
            <ErrorBoundary key={`${progress.tab}:${chunkGeneration}`} label="這個分頁載入失敗"
              onRetry={() => setChunkGeneration((generation) => generation + 1)}>
            <Suspense fallback={<p className="loading-view" role="status">讀取中…</p>}>
              {progress.tab === "placement" && <PlacementView onMute={toggleListening} progress={progress} onRanked={() => { navigate("ranked"); switchBattle(false); }} onStart={prior => {
                if (setVerdictPending(current.current) || formalMatchActive(current.current)) {
                  showToast("正式場次進行中，先完成這場再定級");
                  return;
                }
                // Placement would strand the unrevealed settlement the
                // same way a drill jump does; reveal it first.
                if (duelRevealBlocked()) {
                  showToast("本場 1v1 結算還沒揭曉，先回排位等對手作答揭曉再定級");
                  return;
                }
                void playSound("battle");
                commit((old) => openPlacement(old, prior));
                scrollPageToTop();
              }} onVillage={() => {
                if (setVerdictPending(current.current) || formalMatchActive(current.current)) {
                  showToast("正式場次進行中，先完成這場再進新手村");
                  return;
                }
                if (duelRevealBlocked()) {
                  showToast("本場 1v1 結算還沒揭曉，先回排位等對手作答揭曉");
                  return;
                }
                stopSpeech();
                void playSound("battle");
                commit(old => enterVillage(old, Date.now()));
                setBattleScreen("match");
                navigate("ranked");
              }} onPick={pickPlacement} onNext={nextPlacement} onAccent={setAccent} onStar={star} />}
              {progress.tab === "cards" && <CardsView onCards={customCards => commit(old => ({ ...old, customCards }))} progress={progress} at={at} onAccent={setAccent} onStar={star}
                onReview={(id, rating, recall) => { stopSpeech(); commit((old) => reviewCard(old, id, rating, Date.now(), recall)); }} />}
              {progress.tab === "profile" && <ProfileView onPlacement={() => navigate("placement")} page={page} setPage={setPage} wardrobe={wardrobe} onWardrobeShown={() => setWardrobe(undefined)} progress={progress} at={at} saved={saved} duelReveal={duelReveal}
                onGoal={(goal) => commit((old) => ({ ...old, goal }))}
                onClaim={id => {
                  if (duelRevealBlocked()) return;
                  const before = current.current;
                  if (commit(old => claimReward(old, id)) !== before) void playSound("achievement");
                }}
                onClaimAll={() => {
                  if (duelRevealBlocked()) return;
                  const before = current.current.coins ?? 0;
                  const after = commit(old => (Object.keys(old.achievements ?? {})).reduce(claimReward, old)).coins ?? 0;
                  if (after === before) return;
                  void playSound("achievement");
                  showToast(`已領取全部獎勵 · +${after - before} 金幣`);
                }}
                onDrill={(source,cat,ids) => startDrill(ids ? {source, ids} : cat ? {source, weaknessLabel: `文法：${cat}`} : {source})}
                onReading={() => {
                  navigate("ranked");
                  if (current.current.tab !== "ranked") return;
                  setBattleScreen("lobby");
                  openReading();
                }}
                onImport={imported => importSave(imported, "profile")}
                onEquip={equip}
                onOpenChest={() => {
                  // Spending coins that include the unrevealed reward
                  // (or rolling against a pool the settlement changed)
                  // leaks through the balance/odds; wait for reveal.
                  if (duelRevealBlocked()) return null;
                  const now = Date.now();
                  if (now - chestOpenedAt.current < 900) return null;
                  chestOpenedAt.current = now;
                  const old = current.current;
                  if ((old.coins ?? 0) < CHEST_COST) return null;
                  // Achievement/Boss-limited items are not in the chest pool,
                  // and owned items never repeat.
                  const odds = chestOdds(old);
                  const prize = chooseChestPrize(old);
                  if (!prize) return null;
                  if (unlockedCollectibles(old).some(item => item.id === prize.id)) {
                    // Defensive duplicate path. Keep the full balance and pity.
                    return { ...prize, duplicate: true };
                  }
                  const epic = prize.rarity === "史詩" || prize.rarity === "傳說";
                  // Once no epic-or-better collectible remains, pity can no
                  // longer trigger; reset it instead of leaving a permanent
                  // "next chest guaranteed" promise the pool cannot honour.
                  const epicLeftAfter = odds.epicRemaining - Number(epic);
                  commit({ ...old, coins: (old.coins ?? 0) - CHEST_COST,
                    chestPity: epic || epicLeftAfter === 0 ? 0
                      : Math.min(CHEST_PITY_LIMIT, (old.chestPity ?? 0) + 1),
                    inventory: [...new Set([...(old.inventory ?? []), prize.id])] });
                  if (old.sound) void playSound("shake");
                  track("chest_opened");
                  return prize;
                }}
                onShopVisit={() => commit(old => openShop(old))}
                onBuy={id => {
                  if (duelRevealBlocked()) return false;
                  const before = current.current;
                  if (commit(old => buy(old, id)) === before) return false;
                  void playSound("buy");
                  return true;
                }}
                onWish={id => {
                  if (duelRevealBlocked()) return;
                  const before = current.current;
                  if (commit(old => makeWish(old, id)) === before) return;
                  void playSound("wish");
                  showToast(`許願成功：${goodOf(id)?.name}`);
                }}
                onReset={() => {
                  stopSpeech();
                  setSummaryDismissed(true);
                  setPromotion(false);
                  setToast(""); window.clearTimeout(toastTimer.current);
                  pendingAchievementNames.current = [];
                  pendingPromotion.current = false;
                  commit({ ...initialProgress(), tab: "profile" }, true);
                  scrollPageToTop();
                }} />}
            </Suspense>
            </ErrorBoundary>
          </motion.div>
        </main>

        {brawl && <Brawl p={progress} at={at} onLeave={() => { setBrawling(false); scrollPageToTop(); }} onSettle={round => {
          const before = current.current;
          return earningsBetween(before, commit(old => settleBrawl(old, round)));
        }}/>}
        {versus && <KingFight key={`${versus.id}:${versus.turn}`} p={progress} at={at} id={versus.id} practice={versus.practice} onLeave={() => { setFacing(null); setKingsOpen(versus.id); scrollPageToTop(); }}
          onPractice={() => setFacing({ id: versus.id, practice: true, turn: versus.turn + 1 })} onRecord={fight => {
            const before = current.current, next = commit(old => recordFight(old, fight));
            const won = (next.kings?.wins[fight.king] ?? 0) > (before.kings?.wins[fight.king] ?? 0);
            return won ? prizeFor(before, fight.king, fight.key) : null;
          }}/>}
        {exam && <ErrorBoundary key={`exam:${chunkGeneration}`} label="模擬考載入失敗" onRetry={() => { setExamining(false); setChunkGeneration(generation => generation + 1); }}><Suspense fallback={<div className="exam-loading" role="status">準備考卷中…</div>}>
          <MockExam p={progress} at={at} onLeave={() => { setExamining(false); scrollPageToTop(); }}
            onDrill={source => { setExamining(false); startDrill({ source }); }}
            onSettle={result => {
              const before = current.current;
              return earningsBetween(before, commit(old => settleExam(old, result)));
            }}/>
        </Suspense></ErrorBoundary>}

        {/* Mid-battle unlocks wait for the settlement, which lists them. */}
        {Array.isArray(toast) ? !inBattle && <AchievementBanner names={toast}/> : toast && <div className="achievement-toast" role="status">{toast}</div>}
        {!inBattle && <div className="bottom-dock">
          <nav className="bottom-nav backdrop-blur-xl" aria-label="主要導覽">
            {tabs.map(({ id, label, icon: Icon }) => (
              <motion.button key={id} type="button" aria-current={progress.tab === id ? "page" : undefined}
                whileTap={{ scale: .93 }} onClick={() => navigate(id)}>
                {progress.tab === id && <motion.span layoutId="selected-tab" className="nav-active" transition={spring} />}
                <Icon size={20} /><span>{label}</span>
                {id === "cat" && treats > 0 && <i className="nav-dot" role="img" aria-label="有獎勵可以領"/>}
              </motion.button>
            ))}
          </nav>
        </div>}

        {vault && !(vault === "export" && duelReveal) && <BackupDialog key={vault} mode={vault} progress={progress} onClose={() => setVault(null)}
          onImport={imported => { setVault(null); setBattleScreen("lobby"); importSave(imported, "ranked"); }} onReset={() => setVault(null)} />}
        {gift && !promotion && <ChestCeremony title={gift.title} item={gift.item} coins={gift.coins} progress={progress} closeLabel="收下"
          onEquip={gift.item && (() => equip(gift.item!.id, gift.item!.kind))} onClose={() => setGift(null)} />}
        {kingsOpen !== null && lobby && !versus && <KingsPage p={progress} at={at} first={kingsOpen} close={() => setKingsOpen(null)} fight={(id, practice) => { setKingsOpen(null); setFacing({ id, practice, turn: 0 }); }}/>}
        {bossOpen && <BossPage p={progress} at={at} close={() => setBossOpen(false)}/>}
        {grown && !promotion && <LevelUp rewards={grown} p={progress} close={() => setGrown(null)}
          onWardrobe={() => { setGrown(null); navigate("cat"); }}/>}
        {promotion && <RankUpOverlay rank={rankView(progress.rank)} onClose={() => {
          setPromotion(false);
          requestAnimationFrame(() => {
            const feedback = document.querySelector<HTMLElement>(".feedback-panel");
            feedback?.focus({ preventScroll: true });
            feedback?.scrollIntoView({ block: "nearest" });
          });
        }} />}
        {progress.tab === "ranked" && !promotion && !summaryDismissed && !setVerdictPending(progress) && progress.matchRun.answers.length >= MATCH_LENGTH &&
          <MatchSummaryModal match={progress.matchRun}
            startingRank={preSettlement?.match === progress.matchRun ? preSettlement.rank : undefined}
            rank={progress.rank} progress={progress} duelMasked={!!duelReveal} onClose={() => {
            noteResultsSeen();
            if (openedFromLobby.current) return returnToLobby();
            setSummaryDismissed(true);
            requestAnimationFrame(() => {
              const feedback = document.querySelector<HTMLElement>(".feedback-panel");
              feedback?.focus({ preventScroll: true });
              feedback?.scrollIntoView({ block: "nearest" });
            });
          }} onReward={page => { noteResultsSeen(); navigate("profile"); setPage(page); }} onHome={() => { noteResultsSeen(); returnToLobby(); }} onReplay={() => startNextMatch(false)} onRevenge={() => startNextMatch(true)} />}
      </div>
      </JourneyActions>
    </SummitContext></TrophyContext></MotionConfig>
  );
}
