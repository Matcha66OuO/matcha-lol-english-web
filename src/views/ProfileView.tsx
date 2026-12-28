import { SETS, setOwned } from "../engine/sets";
import { openModal } from "../components/modal";
import { RewardRoad } from "../components/RewardRoad";
import { BadgeArt } from "../components/BadgeArt";
import { AccountCard } from "../components/AccountCard";
import { JourneySettings } from "../components/Journey";
import { fitWords } from "../components/fitWords";
import { ChestCeremony } from "../components/ChestCeremony";
import { Activity, ArrowRight, Check, CloudOff, Copy, Crosshair, Download, Flame, History, Save, Settings, ShieldAlert, ShieldCheck, Target, Trash2, TrendingUp, Trophy, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackupButtons, BackupDialog } from "../components/BackupDialog";
import type { BackupMode } from "../components/BackupDialog";
import { DailyRing, TrainingBadges } from "../components/RankDisplay";
import { SkillRadar } from "../components/SkillRadar";
import { HexRadar } from "../components/HexRadar";
import { tierFor, exclusiveFor, achievementProgress, rewardFor, radarStats, weakDrills } from "../engine/profile";
import { Action, Meter, SectionTitle, SelectField } from "../components/ui";
import { accuracyLabel, dateLabel } from "../components/presentation";
import { BANK_LABEL, ITEM_BY_ID, TOPICS, matchesTopic } from "../data/wordBank";
import { dailyCount } from "../engine/activity";
import { mistakeMode } from "../engine/practice";
import { abilities, abilityLabels, abilityFor, aggregate, itemRank, matchLength, MODE_LABEL, percentage, setVerdictPending } from "../engine/adaptiveEngine";
import { scoreRange, targetGap } from "../engine/predictedScore";
import { RANKS, signedLp } from "../engine/rankSystem";
import { masteryOf } from "../engine/srsEngine";
import { clearSaveSlot, encodeSaveCode, parseSaveSlot, restoreSaveSlot, saveSlotInfo, saveSlotRaw, STORAGE_KEY } from "../engine/storage";
import type { SaveSlotId, SaveSlotInfo } from "../engine/storage";
import { exchangeCost, type Collectible, ACHIEVEMENTS, ACHIEVEMENT_GROUPS, CHEST_COST, CHEST_PITY_LIMIT, chestOdds, COLLECTIBLES, COLLECTION, duelMockMode, isRankBadge, unlockedCollectibles, wornBadge } from "../engine/duel";
import type { Counts, DailyGoal, Progress } from "../types";
import { AvatarSkin } from "../components/AvatarSkin";

function AccuracyRow({ label, counts }: { label: string; counts: Counts }) {
  return <div className={`accuracy-row ${counts.total ? "" : "unattempted"}`}>
    <div><span>{label}</span><span><small>{counts.total ? `${counts.wins} / ${counts.total}` : "尚未作答"}</small>{accuracyLabel(counts)}</span></div>
    <Meter value={percentage(counts)} label={`${label} 正確率`} className="meter-cyan" />
  </div>;
}

const SLOT_LABEL: Record<SaveSlotId, string> = { quarantine: "隔離存檔", backup: "還原前備份" };

function slotSizeLabel(bytes: number) {
  return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
}

// Whether a slot's own save holds a credited-but-unrevealed duel
// settlement. Mirrors App's duelRevealState (keep the two in sync):
// gating slot export only on the *current* save's mask was a bypass --
// import/restore while pending backs the pending save into the backup
// slot, after which the current save is revealed/fresh and the slot
// export handed out the credited duelStats/coins code. An unparseable
// slot cannot be judged here; it stays gated by the current mask only.
function slotRevealPending(slot: SaveSlotId) {
  const progress = parseSaveSlot(slot);
  if (!progress) return false;
  const raw = (progress as Progress & {
    duelRevealPending?: { key?: unknown; revealed?: unknown };
  }).duelRevealPending;
  const marker = raw && typeof raw === "object" && !Array.isArray(raw) &&
    typeof raw.key === "string" && raw.key && raw.key.length <= 200
    ? { key: raw.key, revealed: raw.revealed === true } : undefined;
  const MATCH_LENGTH = matchLength(progress);
  const answers = progress.matchRun.answers;
  if (answers.length < MATCH_LENGTH)
    return !!marker && !marker.revealed && setVerdictPending(progress);
  // Mirrors App's matchKeyOf exactly (base + settlement signature
  // hash), so a revealed tombstone for a same-ids earlier match does
  // not unmask this slot's unrevealed settlement for export.
  const key = (() => {
    const base = progress.matchRun.nonce || answers.map((entry) => entry.id).join("|");
    const signature = answers
      .map((entry) => `${entry.id}:${entry.mode}:${entry.correct ? 1 : 0}:${entry.responseMs}`).join("|");
    let hash = 2166136261;
    const text = `${progress.matchRun.opponentId ?? ""}:${duelMockMode(progress) ? 1 : 0}:${signature}`;
    for (let index = 0; index < text.length; index += 1)
      hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    return `${base}#${(hash >>> 0).toString(16).padStart(8, "0")}`;
  })();
  // Same rule as App: a scored final question has revealed the AI's turn.
  const elapsed = !!progress.round?.feedback;
  if (marker?.key === key) return !marker.revealed && !elapsed;
  if (marker && !marker.revealed && setVerdictPending(progress)) return true;
  const engineKey = progress.matchRun.nonce ?? answers.map((entry) => entry.id).join("|");
  return progress.duelStats?.lastMatchKey === engineKey && !elapsed;
}

/**
 * Quarantine / pre-restore backup slots. A quarantined save is one this
 * build could not read (newer version or corruption) and was set aside
 * instead of overwritten; it is never restored automatically. Restore
 * and clear are both two-step, restore parses + sanitizes first and
 * backs the current progress up before anything is replaced, and any
 * failure leaves current progress exactly as it was.
 */
function SaveSlotPanel({ progress, at, duelMasked = false, onImport }: {
  progress: Progress; at: number;
  // Exporting a slot while a duel settlement is unrevealed could hand
  // out the credited save code -- either the current save's (duelMasked)
  // or the slot's own, backed up there by an import/restore made while
  // pending (slotRevealPending). Restore/clear stay available, export
  // waits for the reveal.
  duelMasked?: boolean;
  onImport: (progress: Progress) => void;
}) {
  const slotPanel = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<{ slot: SaveSlotId; action: "restore" | "clear" } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const refresh = () => setRefreshTick((tick) => tick + 1);
  // Same-tab import/reset/restore create or replace the backup slot
  // without a storage event (those only fire in other tabs), and the
  // panel kept claiming "no backup" right after an import promised
  // one. Progress identity changes on every commit, so re-read the
  // slots then; sameAsCurrent also tracks the main save this way.
  const infos = useMemo(() => [saveSlotInfo("quarantine"), saveSlotInfo("backup")]
    .map((info) => ({ ...info, revealPending: info.exists && slotRevealPending(info.slot) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress, refreshTick, at]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY ||
          event.key.includes("_quarantine") || event.key.includes("_pre_restore_backup")) {
        // Another tab replacing a slot invalidates a pending confirm:
        // confirming would restore/clear contents whose summary the
        // user never saw. Main-save writes only refresh the panel.
        if (event.key === null || event.key.includes("_quarantine") ||
            event.key.includes("_pre_restore_backup")) setConfirm(null);
        setRefreshTick((tick) => tick + 1);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const existing = infos.filter((info) => info.exists);
  if (!existing.length) {
    return <p className="panel-note"><ShieldCheck size={14} /> 目前沒有隔離存檔或還原前備份；讀不懂的存檔會先被隔離保留，不會直接覆蓋你的進度。</p>;
  }
  async function exportSlot(info: SaveSlotInfo, download: boolean) {
    // Recheck at click time, not only the render-time disabled state: a
    // sync/import landing between render and tap can replace the slot
    // (or the current save) with an unrevealed settlement.
    if (duelMasked || slotRevealPending(info.slot)) {
      setMessage(`${SLOT_LABEL[info.slot]}裡有未揭曉的 1v1 結算，先還原並回排位揭曉後再匯出。`);
      refresh();
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const parsed = parseSaveSlot(info.slot);
      const text = parsed ? await encodeSaveCode(parsed) : saveSlotRaw(info.slot);
      if (!text) { setMessage(`${SLOT_LABEL[info.slot]}已不存在，請重新整理頁面。`); refresh(); return; }
      if (download) {
        const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
        const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `matcha-${info.slot}-save-${stamp}.txt`;
        link.click();
        // Revoking after 1s can cancel a slow blob download (large raw
        // slot on a busy phone) before the browser has taken the file.
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        setMessage(parsed ? `已下載${SLOT_LABEL[info.slot]}的備份碼檔案，可用「匯入存檔碼」還原。`
          : `已下載${SLOT_LABEL[info.slot]}的原始內容；此版本讀不懂它，請保留檔案、更新 App 後再試還原。`);
      } else {
        // navigator.clipboard is absent on older iOS / non-secure
        // contexts and rejects without focus/permission on some
        // Android browsers; the textarea path is the only copy route
        // there, and this slot may be the sole copy of the progress.
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.top = "0";
          area.style.left = "0";
          area.style.opacity = "0";
          // 16px: iOS Safari zooms the page when a smaller field is
          // focused/selected, and stays zoomed after the copy.
          area.style.fontSize = "16px";
          // The body outside a modal is inert, so select inside the active dialog.
          if (!slotPanel.current) return;
          slotPanel.current.append(area);
          area.select();
          const copied = document.execCommand("copy");
          area.remove();
          if (!copied) throw new Error("copy failed");
        }
        setMessage(parsed ? `已複製${SLOT_LABEL[info.slot]}的備份碼，可用「匯入存檔碼」還原。`
          : `已複製${SLOT_LABEL[info.slot]}的原始內容；此版本讀不懂它，請先保存、更新 App 後再試還原。`);
      }
    } catch {
      setMessage(download
        ? "下載失敗，請改用「複製備份碼」保存。"
        : "複製失敗，請改用「下載備份檔」保存。");
    } finally {
      setBusy(false);
    }
  }
  function restoreSlot(info: SaveSlotInfo) {
    setConfirm(null);
    const result = restoreSaveSlot(info.slot, progress);
    if (!result.ok) {
      setMessage(result.reason === "unparseable"
        ? `${SLOT_LABEL[info.slot]}此版本讀不懂（可能是新版存檔或已損壞），未覆蓋目前進度。請先匯出保留，更新 App 後再試。`
        : result.reason === "unseen"
          ? "另一分頁剛更新了進度，未覆蓋任何進度。請等畫面同步到最新進度後，再試還原。"
          : result.reason === "backup-failed"
            ? "無法先備份目前進度（本機儲存空間不足），未覆蓋任何進度。請先匯出目前存檔碼，再試還原。"
            : result.reason === "same"
              ? `${SLOT_LABEL[info.slot]}與目前進度相同，不需要還原。`
              : `${SLOT_LABEL[info.slot]}已不存在，未覆蓋目前進度。`);
      refresh();
      return;
    }
    onImport(result.progress);
    refresh();
    // Only quarantine may be suggested for clearing afterwards: the
    // backup slot now holds the undo copy (swap), and telling the user
    // to clear it would destroy exactly that. An empty current profile
    // was not backed up, so say what actually happened to the backup.
    setMessage(result.backedUp
      ? `已還原${SLOT_LABEL[info.slot]}。還原前的進度已存入「還原前備份」，想換回來可再還原該備份${info.slot === "quarantine" ? "；確認無誤後可清除隔離存檔" : ""}。`
      : `已還原${SLOT_LABEL[info.slot]}。目前是空進度，未另行備份${infos.some((entry) => entry.slot === "backup" && entry.exists) ? "，既有的「還原前備份」保留不動" : ""}；確認無誤後可清除隔離存檔。`);
  }
  function clearSlot(info: SaveSlotInfo) {
    setConfirm(null);
    setMessage(clearSaveSlot(info.slot)
      ? `已清除${SLOT_LABEL[info.slot]}，目前進度不受影響。`
      : `無法清除${SLOT_LABEL[info.slot]}，請重新整理後再試。`);
    refresh();
  }
  return <div ref={slotPanel}>
    {existing.map((info) => <div key={info.slot}>
      <p className="panel-note" role="status">
        <ShieldAlert size={14} /> 發現{SLOT_LABEL[info.slot]}：
        {info.writtenAt ? `${new Date(info.writtenAt).toLocaleString("zh-TW")} 寫入` : "寫入時間未知（舊版寫入，無時間紀錄）"}
        ・{slotSizeLabel(info.bytes)}
        {info.summary
          ? `・答題 ${info.summary.played} 題、答對 ${info.summary.wins} 題、MMR ${info.summary.mmr}`
          : "・此版本讀不懂（可能是新版存檔或已損壞），不會自動覆蓋目前進度"}
        {info.sameAsCurrent ? "・與目前存檔相同" : ""}
      </p>
      {confirm?.slot === info.slot ? <div>
        <p className="panel-note" role="alert">{confirm.action === "restore"
          ? `確定還原${SLOT_LABEL[info.slot]}${info.summary ? `（答題 ${info.summary.played} 題、MMR ${info.summary.mmr}）` : ""}？將覆蓋目前進度（答題 ${progress.played} 題、MMR ${progress.mmr}）；${info.slot === "backup"
            ? "目前進度會寫回「還原前備份」與它交換，想換回來可再還原該備份。"
            : progress.played === 0
              ? `目前是空進度，不會另行備份${infos.some((entry) => entry.slot === "backup" && entry.exists) ? "，既有的「還原前備份」保留不動" : ""}。`
              : `還原前會自動把目前進度備份到「還原前備份」，可再換回來。${infos.some((entry) => entry.slot === "backup" && entry.exists) ? "注意：現有的「還原前備份」會被這次備份取代。" : ""}`}`
          : `確定清除${SLOT_LABEL[info.slot]}${info.summary ? `（答題 ${info.summary.played} 題、MMR ${info.summary.mmr}）` : ""}？清除後無法復原，目前進度不受影響。建議先匯出備份。`}</p>
        <div className="backup-buttons">
          <Action onClick={() => setConfirm(null)}>取消</Action>
          {confirm.action === "restore"
            ? <Action className="action-primary" onClick={() => restoreSlot(info)}><Upload size={16} />確認還原</Action>
            : <Action className="action-danger" onClick={() => clearSlot(info)}><Trash2 size={16} />確認清除</Action>}
        </div>
      </div> : <div className="backup-buttons">
        <Action disabled={busy || duelMasked || info.revealPending} onClick={() => void exportSlot(info, false)}><Copy size={16} />{info.parseable ? "複製備份碼" : "複製原始內容"}</Action>
        <Action disabled={busy || duelMasked || info.revealPending} onClick={() => void exportSlot(info, true)}><Download size={16} />下載備份檔</Action>
        <Action disabled={!info.parseable || info.sameAsCurrent}
          onClick={() => { setMessage(""); setConfirm({ slot: info.slot, action: "restore" }); }}>
          <Upload size={16} />嘗試還原</Action>
        <Action className="action-reset" onClick={() => { setMessage(""); setConfirm({ slot: info.slot, action: "clear" }); }}>
          <Trash2 size={16} />清除</Action>
      </div>}
    </div>)}
    {message && <p className="panel-note" role="status">{message}</p>}
  </div>;
}

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
function installPrompt() {
  return (window as Window & { __matchaInstallPrompt?: InstallPrompt }).__matchaInstallPrompt;
}

// Mirrors App's DuelRevealState without importing App (cycle): a
// credited-but-unrevealed 1v1 settlement, with the pre-match snapshot
// when App stamped one. No snapshot (legacy save) = neutral mask.
export type DuelRevealView = {
  key: string;
  snapshot?: {
    duelStats?: Progress["duelStats"]; coins: number;
    achievements: Record<string, number>; inventory: string[];
  };
} | null;

export function ProfileView({ onPlacement, progress, at, saved, duelReveal = null, onGoal, page, setPage, wardrobe, onWardrobeShown, onDrill, onClaim, onClaimAll, onImport, onReset, onEquip, onExchange, onOpenChest }: {
  onPlacement?: () => void;
  progress: Progress; at: number; saved: boolean; duelReveal?: DuelRevealView;
  onGoal: (goal: DailyGoal) => void;
  page:number; setPage:(page:number)=>void; wardrobe?:"avatar"|"badge"; onWardrobeShown?:()=>void; onDrill:(source:number,cat?:string,ids?:string[])=>void; onClaim:(id:string)=>void; onClaimAll:()=>void;
  onEquip: (id: string, kind: Collectible["kind"]) => void;
  onExchange: (id: string) => void;
  onOpenChest: () => (Pick<Collectible, "id" | "kind"> & { duplicate?: boolean }) | null;
  onImport: (progress: Progress) => void; onReset: () => void;
}) {

  const [radar, setRadar] = useState(false);
  const [settings, setSettings] = useState(false);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!settings) return;
    const trigger = settingsButton.current;
    const close = openModal(dialog.current);
    return () => {
      close();
      trigger?.focus({ preventScroll: true });
    };
  }, [settings]);

  const [backup, setBackup] = useState<BackupMode | null>(null);
  const [notice, setNotice] = useState("");
  // An unrevealed settlement landing (sync/import) while the export
  // dialog is open closes it for good; the render guard below covers
  // the same-render DOM, this stops it reopening after the reveal.
  // Render-time state adjustment (React's derived-state pattern), keyed
  // by the pending match so a later reveal does not resurrect it.
  const duelRevealKey = duelReveal?.key ?? null;
  const [seenDuelRevealKey, setSeenDuelRevealKey] = useState(duelRevealKey);
  if (duelRevealKey !== seenDuelRevealKey) {
    setSeenDuelRevealKey(duelRevealKey);
    if (backup === "export" && duelReveal) {
      setBackup(null);
      setNotice("本場 1v1 結算還沒揭曉，先回排位揭曉後再匯出存檔碼。");
    }
  }
  const [canInstall, setCanInstall] = useState(() => !!installPrompt());
  const standalone = window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  useEffect(() => {
    const ready = () => setCanInstall(!!installPrompt());
    window.addEventListener("matcha-install-ready", ready);
    return () => window.removeEventListener("matcha-install-ready", ready);
  }, []);
  const offlineDownloadTimer = useRef(0);
  // Only a download this tab asked for may drive the notice: the worker
  // replies to the requesting page, but a forced download tapped in
  // another tab of the same PWA also lands here and used to overwrite
  // this tab's notice (and cancel its timeout) unasked. The flag stays
  // set past the timeout so a late status still replaces that notice.
  const offlineDownloadPending = useRef(false);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "DEFERRED_CACHE_STATUS" || !offlineDownloadPending.current) return;
      offlineDownloadPending.current = false;
      window.clearTimeout(offlineDownloadTimer.current);
      setNotice(event.data.complete
        ? `離線包已下載完成（${event.data.cached}/${event.data.total}），斷網也能玩。`
        : `離線包尚未完整（${event.data.cached}/${event.data.total}），請保持連線後再按一次下載。`);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.clearTimeout(offlineDownloadTimer.current);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);
  const [collectionKind, setCollectionKind] = useState<"all" | Collectible["kind"]>(wardrobe || "avatar");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const filters = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!wardrobe) return;
    filters.current?.scrollIntoView({ block: "start" });
    filters.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    onWardrobeShown?.();
  }, [wardrobe, onWardrobeShown]);
  // An exchange spends a lot at once, so it takes a second tap.
  const [wanted, setWanted] = useState("");
  const [dropInfo, setDropInfo] = useState({ guaranteed: false, duplicate: false, sequence: 0 });
  const [lastPrizeId, setLastPrizeId] = useState("");
  // Mounting every collectible (80 cards, dozens of avatar SVGs) at once
  // is the heaviest phone paint in the app; reveal in pages instead.
  const score = scoreRange(progress);
  const count = dailyCount(progress, at);
  const [skill, filterSkill] = useState("all");
  const mistakes = Object.keys(progress.mistakes);
  const filtered = mistakes.filter(id => skill === "all" ||
    abilityFor(mistakeMode(ITEM_BY_ID.get(id)!, progress)) === skill);
  // Diagnosis scans every answered item; memoise so unrelated re-renders
  // (install prompt, offline notice, the 30s clock) do not redo it while
  // the player is scrolling the collection grid.
  const mastered = useMemo(() => Object.keys(progress.items).filter((id) => ["已精通", "已攻克"].includes(masteryOf(progress, id))).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress.items]);
  const axes = useMemo(() => radarStats(progress), [progress]);
  const weaknesses = weakDrills(progress,axes);
  // The collection grid is the heaviest phone view (dozens of avatar
  // SVGs): resolve ownership once into a Set instead of scanning the
  // unlocked list for every card, and keep the odds/visible list stable
  // across unrelated re-renders (install prompt, backup dialog, notices).
  // Duel-derived displays (wins/matches, coins, collection, chest odds,
  // achievement wall) render the pre-match snapshot while the settlement
  // is unrevealed, so the credited increment is absent from the DOM and
  // aria tree -- not merely blurred. Without a snapshot (legacy save)
  // those sections render a neutral mask instead of any number.
  const duelSnapshot = duelReveal?.snapshot;
  const duelNeutralMask = !!duelReveal && !duelSnapshot;
  const duelView: Progress = duelSnapshot
    ? { ...progress, duelStats: duelSnapshot.duelStats, coins: duelSnapshot.coins,
        achievements: duelSnapshot.achievements, inventory: duelSnapshot.inventory }
    : progress;
  const unlocked = useMemo(() => duelNeutralMask ? [] : unlockedCollectibles(duelView),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [duelNeutralMask, duelView.rank, duelView.placements, duelView.peakStep, duelView.inventory, duelView.achievements, duelView.duelStats, duelView.growth]);
  const found = useMemo(() => unlocked.filter((item) => !isRankBadge(item.id)), [unlocked]);
  const unlockedIds = useMemo(() => new Set(unlocked.map((item) => item.id)), [unlocked]);
  // Equipped display follows the same mask: a legacy/imported save can
  // arrive wearing a skin this match unlocked, and the
  // collection sort order and "裝備中" button would announce
  // it. Snapshot-owned slots keep rendering; anything else falls back
  // to defaults (neutral mask: unlocked is empty, so all defaults).
  // The saved equipped state is untouched and returns at the reveal.
  const hasDuelReveal = !!duelReveal;
  const displayEquipped = useMemo(() => {
    const equipped = progress.equipped;
    if (!hasDuelReveal || !equipped) return equipped;
    const keep = (id: string | undefined, fallback: string) =>
      id && unlockedIds.has(id) ? id : fallback;
    return {
      title: keep(equipped.title, "title-rookie"),
      frame: keep(equipped.frame, "frame-blackgold"),
      badges: (equipped.badges ?? []).filter((id) => unlockedIds.has(id)),
      avatar: keep(equipped.avatar, "avatar-matcha"),
      cardSkin: keep(equipped.cardSkin, "card-classic"),
      theme: keep(equipped.theme, "theme-obsidian"),
      victory: keep(equipped.victory, "victory-confetti"),
      soundPack: keep(equipped.soundPack, "sound-classic"),
    };
  }, [hasDuelReveal, progress.equipped, unlockedIds]);
  const odds = useMemo(() => chestOdds(duelView),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unlocked, progress.chestPity]);
  const pool = odds.pool;
  // One-decimal display via largest remainder so the four rarities always
  // sum to exactly 100.0% instead of 100.1% from independent rounding.
  const oddsPercents = useMemo(() => {
    const tenths = odds.rows.map(({ percent }) => Math.floor(percent * 10));
    let left = odds.rows.some(({ percent }) => percent > 0) ? 1000 - tenths.reduce((a, b) => a + b, 0) : 0;
    const order = odds.rows.map(({ percent }, index) => ({ index, frac: percent * 10 - tenths[index] }))
      .filter(({ index }) => odds.rows[index].percent > 0).sort((a, b) => b.frac - a.frac);
    for (const { index } of order) { if (left <= 0) break; tenths[index] += 1; left -= 1; }
    return tenths.map((value) => (value / 10).toFixed(1).replace(/\.0$/, ""));
  }, [odds]);
  const freshPrizeId = unlockedIds.has(lastPrizeId) ? lastPrizeId : "";
  const [collectionLimit, setCollectionLimit] = useState(16);
  const visibleCollectibles = useMemo(() => {
    const equippedIds = new Set([displayEquipped?.title, displayEquipped?.frame, displayEquipped?.avatar,
      displayEquipped?.cardSkin, displayEquipped?.theme, displayEquipped?.victory,
      displayEquipped?.soundPack, wornBadge(displayEquipped)]);
    // Equipped, then owned, then locked (stable within each group): with
    // paged rendering a fresh chest drop used to land beyond page one,
    // behind locked cards, and look like it never arrived.
    const rarityRank: Record<string, number> = { "傳說": 3, "史詩": 2, "稀有": 1, "普通": 0 };
    return COLLECTION
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => (collectionKind === "all" || item.kind === collectionKind) &&
        (!ownedOnly || unlockedIds.has(item.id)))
      // A fresh drop leads the grid even when it is common and the player
      // already owns a page of higher-rarity items in this kind.
      .sort((a, b) => Number(b.item.id === freshPrizeId) - Number(a.item.id === freshPrizeId)
        || Number(equippedIds.has(b.item.id)) - Number(equippedIds.has(a.item.id))
        || Number(unlockedIds.has(b.item.id)) - Number(unlockedIds.has(a.item.id))
        // Locked items the player can buy come before those only play unlocks.
        || Number(!!a.item.limited) - Number(!!b.item.limited)
        // Rarity next: a fresh legendary drop must not sit behind a page
        // of commons in the paged grid, and locked legendaries are the
        // chase targets players scan for first.
        || (rarityRank[b.item.rarity] ?? 0) - (rarityRank[a.item.rarity] ?? 0)
        || a.index - b.index)
      .map(({ item }) => item);
  }, [collectionKind, ownedOnly, unlockedIds, displayEquipped, freshPrizeId]);

  // Tier/topic accuracy in one pass over answered items instead of
  // rescanning the whole item record for every row on each render.
  const tierCounts = useMemo(() => RANKS.map((rank) => aggregate(progress, (item) => itemRank(item) === rank)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress.items]);
  const shownCollectibles = visibleCollectibles.slice(0, collectionLimit);
  const topicCounts = useMemo(() => TOPICS.map((topic) => aggregate(progress, (item) => matchesTopic(item, topic))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress.items]);
  const rewards = ACHIEVEMENTS.map(([id,name]) => ({id,name,...achievementProgress(duelView,id)}));
  const claimable = rewards.filter(r=>r.done && !progress.claimed?.includes(r.id));
  const pending = claimable.length;
  const near = rewards.filter(r=>!r.done)
    .sort((a,b)=>b.ratio-a.ratio || a.goal-a.value-(b.goal-b.value)).slice(0,2);
  function achievementCard({id,name,done,ratio,value,goal}:typeof rewards[number]) {
    const claimed = progress.claimed?.includes(id);
    return <article key={id} data-tier={tierFor(id)} className={`collectible feat ${done && !claimed ? "ready":""}`}>
      <b className="feat-tier">◆ {tierFor(id)}</b>
      <strong>{name}</strong>
      {id==="close-win" && <small>以 10 分內的差距贏得對戰</small>}
      {id==="night-duel" && <small>凌晨 0 至 3 點完成對戰</small>}
      {id==="perfect-duel" && <small>整場答對並獲勝</small>}
      {id==="grammar-80" && <small>各考點至少 5 題，正確率達 80%</small>}
      <small>目前進度 {value} / {goal} {done && " · "+new Date(duelView.achievements![id]).toLocaleDateString("zh-TW")}</small>
      <progress value={ratio} max={1} aria-label={name}/>
      {exclusiveFor(id).map(label => <small className="exclusive" key={label}>{label}</small>)}
      {done && !claimed ? <button disabled={!!duelReveal} onClick={()=>onClaim(id)}>領取 +{rewardFor(id)} 金幣</button>
        : <span className="reward">{claimed ? "已領取" : "獎勵"} · 🪙 {rewardFor(id)}</span>}
    </article>;
  }
  function openChest() {
    const drop = onOpenChest();
    if (!drop) return;
    setDropInfo(prev => ({ guaranteed: odds.pityReady && !drop.duplicate, duplicate: !!drop.duplicate, sequence: prev.sequence + 1 }));
    setLastPrizeId(drop.id);
    setCollectionKind(drop.kind);
    setOwnedOnly(false);
    setCollectionLimit(16);
  }
  const prize = COLLECTIBLES.find(item=>item.id===freshPrizeId);
  return (
    <>
      <div className="profile-toolbar">
        <div className="segmented panel triple profile-tabs">
          {["戰績","寶箱收藏","成就"].map((label,i) => <button key={label} aria-pressed={page === i}
            onClick={() => { setPage(i); }}>{i===0 && <TrendingUp size={16}/>}{label}{i===2 && !duelNeutralMask && pending>0 && <b className="claim-count">{pending}</b>}</button>)}
        </div>
        <button ref={settingsButton} className="panel settings-trigger" aria-haspopup="dialog"
          onClick={() => setSettings(true)}><Settings size={17}/>設定</button>
      </div>
      {duelReveal && <p className="panel-note" role="status">
        本場 1v1 結算尚未揭曉：{duelSnapshot
          ? "1v1 勝場、金幣、圖鑑與成就先顯示賽前快照"
          : "1v1 勝場、金幣、圖鑑與成就先遮罩"}
        ，回排位等對手作答揭曉後自動更新；揭曉前不能開寶箱、開始專練／定級或匯出存檔碼。
      </p>}
      <div className="profile-layout">
        {page === 0 && <>
        <section className="panel profile-section core-stats">
          <SectionTitle title="核心數據" icon={<TrendingUp size={18}/>}>
            {onPlacement && <button className="quiet-pill" disabled={!!duelReveal} onClick={onPlacement}>重新定級 <ArrowRight size={14}/></button>}
          </SectionTitle>
          <div className="profile-stats">
            <article className="stat-card"><span><Target size={15}/>排位正確率</span>
              <strong>{accuracyLabel({ wins: progress.wins, total: progress.played })}</strong>
              <small>答對 {progress.wins} / {progress.played} 題</small></article>
            <article className="stat-card"><span><Trophy size={15}/>預測多益{!score.needed && score.preliminary && "（初估）"}</span>
              <strong>{score.label}</strong>
              <small>{targetGap(progress)}</small></article>
            <article className="stat-card"><span><Activity size={15}/>平均作答速度</span>
              <strong>{progress.timedCount ? (progress.totalResponseMs / progress.timedCount / 1000).toFixed(1) : "—"} 秒</strong>
              <small>目標 ≤ 20 秒／題</small></article>
            <article className="stat-card"><span><Flame size={15}/>目前連對</span>
              <strong>{progress.streak}</strong><small>最高 {progress.best} 連對</small></article>
          </div>
        </section>
        <section className="panel profile-section radar-panel">
          <SectionTitle title="能力分析" icon={<Activity size={18}/>}/>
          <div className="segmented" role="group" aria-label="能力分析圖表">
            <button aria-pressed={!radar} onClick={() => setRadar(false)}>五科數值</button>
            <button aria-pressed={radar} onClick={() => setRadar(true)}>能力雷達</button>
          </div>
          {radar ? <>
            <HexRadar axes={axes}/>
            <p className="panel-note">五項能力依答對比例計算。速度取最近最多 30 題，按各題模擬時限剩餘比例評分，滿分 100。</p>
          </> : <SkillRadar progress={progress} at={at}/>}
        </section>
        <section className="panel profile-section breakdown">
          <SectionTitle title="弱點診斷與錯題專練" icon={<Crosshair size={18}/>}/>
          {weaknesses.length ? weaknesses.map(w=><div key={w.source} className="drill-row">
            <div><strong>{w.label}</strong><small>{w.total<5 ? "初步觀察 · ":""}{w.total} 題中錯 {w.total-w.wins} 題</small></div>
            <button disabled={!!duelReveal} onClick={()=>onDrill(w.source,w.cat)}>專練 <ArrowRight size={15}/></button>
          </div>) : <p className="panel-note">{axes.some(a=>a.total) ? "目前沒有答錯的項目，繼續保持！":"完成排位或定級題目後，這裡會推薦專練項目。"}</p>}
          <details className="mistake-notes">
            <summary>錯題筆記 <span className="small-count">{mistakes.length} 題</span></summary>
            {mistakes.length ? <>
              <p className="panel-note">連續答對同一題兩次，即可移出筆記。</p>
              <div className="skill-filters">{["all", ...abilities].map(key =>
                <button key={key} className="training-chip" aria-pressed={skill === key} onClick={() => filterSkill(key)}>
                  {key === "all" ? "全部" : abilityLabels[key as keyof typeof abilityLabels]}</button>)}</div>
              <Action className="action-primary" disabled={!filtered.length || !!duelReveal}
                onClick={() => onDrill(0, undefined, filtered)}><Flame size={17}/>開始錯題特訓 · {filtered.length} 題</Action>
              <ul className="mistake-list">
                {filtered.map((id) => {
                  const item = ITEM_BY_ID.get(id)!;
                  return <li key={id}><strong ref={fitWords} lang="en">{item.term}</strong><span>{item.zh} · {progress.mistakes[id]}/2</span></li>;
                })}
              </ul>
            </> : <p className="panel-note">目前沒有錯題。答錯的題目會自動收錄在這裡。</p>}
          </details>
        </section>
        <details className="panel profile-section breakdown">
          <summary>詳細紀錄與分析</summary>
          <TrainingBadges progress={progress} at={at} />
          <p className="panel-note">已精通 {mastered} 題 · {BANK_LABEL}</p>
          <section className="panel profile-section">
            <SectionTitle title="近期答題紀錄" icon={<History size={18} />} />
            {progress.history.length ? <ul className="history-list">{progress.history.map((match, index) => {
              const item = ITEM_BY_ID.get(match.id)!;
              return <li key={`${match.at}-${index}`} className={match.correct ? "win" : "loss"}>
                <span className="history-mark">{match.correct ? <Check size={17} /> : <X size={17} />}</span>
                <span className="history-word"><strong ref={fitWords} lang="en">{item.term}</strong><small>{MODE_LABEL[match.mode]}{match.revenge ? " · 復仇" : ""}</small></span>
                <time dateTime={new Date(match.at).toISOString()}>{dateLabel(match.at)}</time>
                <strong className="mono">{signedLp(match.delta)}</strong>
              </li>;
            })}</ul> : <p className="panel-note">完成第一題排位練習後，對局紀錄會顯示在這裡。</p>}
          </section>

          <section className="panel profile-section">
            <SectionTitle title="分級正確率" icon={<Trophy size={17} />} />
            {RANKS.map(({ id, zh, toeic }, index) => <AccuracyRow key={id} label={`${zh} ${toeic}`} counts={tierCounts[index]} />)}
          </section>
          <section className="panel profile-section">
            <SectionTitle title="主題正確率" icon={<Crosshair size={18} />} />
            {TOPICS.map((topic, index) => <AccuracyRow key={topic} label={topic} counts={topicCounts[index]} />)}
          </section>
        </details>
        </>}
        {page === 1 && <>
        <RewardRoad p={duelView}/>
        <section className="panel profile-section">
          <SectionTitle title="收集圖鑑" icon={<Trophy size={18} />}>{!duelNeutralMask &&
            <span className="small-count">{Math.round(found.length / COLLECTION.length * 100)}%</span>}</SectionTitle>
          {duelNeutralMask
            ? <p className="panel-note" role="status">1v1 結算揭曉中，金幣、寶箱與圖鑑會在揭曉後公布。</p>
            : <>
          <div className="vault-total"><strong>收藏進度 · {found.length} / {COLLECTION.length}</strong>
            <progress max={COLLECTION.length} value={found.length} aria-label="收藏進度"/>
            <div>{odds.rows.map(({rarity})=><span data-rarity={rarity} key={rarity}>{rarity} {found.filter(i=>i.rarity===rarity).length}/{COLLECTION.filter(i=>i.rarity===rarity).length}</span>)}</div>
          </div>
          <p className="panel-note">持有 {duelView.coins ?? 0} 金幣。{CHEST_COST} 金幣開一個寶箱，已擁有的不會重複；也可以在下方多花金幣，直接兌換想要的那一件。</p>
          <details className="odds-detail"><summary>寶箱機率</summary><div className="chest-odds" aria-label="下一個寶箱機率與剩餘收藏">
            {odds.rows.map(({ rarity, remaining }, index) => <span key={rarity}>
              <strong>{rarity} {oddsPercents[index] ? `${oddsPercents[index]}%` : "0%"}</strong>
              <small>剩 {remaining} 件</small></span>)}
          </div></details>
          <div className="chest-pity">
            <span>{odds.epicRemaining === 0
              ? "史詩以上寶箱收藏已全數取得，保底不再適用。"
              : `距離史詩以上保底還差 ${CHEST_PITY_LIMIT+1-(progress.chestPity ?? 0)} 抽${odds.pityReady ? " · 下一抽保底！":""}`}</span>
            <span className="chest-pity-track" role="progressbar" aria-label="寶箱保底進度"
              aria-valuemin={0} aria-valuemax={CHEST_PITY_LIMIT}
              aria-valuenow={odds.epicRemaining ? Math.min(CHEST_PITY_LIMIT, progress.chestPity ?? 0) : 0}>
              <i style={{ width: `${odds.epicRemaining ? Math.min(100, (progress.chestPity ?? 0) / CHEST_PITY_LIMIT * 100) : 0}%` }} />
            </span>
          </div>
          <Action className="action-primary" disabled={!!duelReveal || (duelView.coins ?? 0) < CHEST_COST || !pool.length} onClick={openChest}>
            {duelReveal ? "結算揭曉後開寶箱" : pool.length ? `開寶箱（${CHEST_COST} 金幣）` : "寶箱收藏已全數取得"}</Action>
          {prize && !duelReveal && <ChestCeremony key={dropInfo.sequence} item={prize} guaranteed={dropInfo.guaranteed} duplicate={dropInfo.duplicate} progress={duelView}
            onClose={() => setLastPrizeId("")} onEquip={() => onEquip(prize.id, prize.kind)}
            again={pool.length && (duelView.coins ?? 0) >= CHEST_COST ? openChest : undefined} />}
          <details className="odds-detail" open><summary>收藏套組 · 集滿送專屬特效框</summary><div className="set-list">
            {SETS.map(set => {
              const owned = setOwned(duelView, set);
              const done = owned === set.items.length;
              return <article key={set.id} className="set-card" data-done={done || undefined}>
                <div><strong>{set.name} {owned}/{set.items.length}</strong><small>{done ? "已解鎖" : "集滿解鎖"}：{COLLECTIBLES.find(item => item.id === set.frame)?.name}</small></div>
                <AvatarSkin id={displayEquipped?.avatar} frame={set.frame} size={62} label={`${set.name}特效框預覽`} />
                <div className="set-items">{set.items.map(id => {
                  const item = COLLECTIBLES.find(entry => entry.id === id)!;
                  return <span key={id} title={item.name} data-missing={!duelView.inventory?.includes(id) || undefined}>
                    {item.kind === "avatar" ? <AvatarSkin id={id} size={42} label={item.name} />
                      : item.kind === "theme" ? <span className="swatch" data-theme={id} role="img" aria-label={item.name} />
                      : <span className="set-glyph" role="img" aria-label={item.name}>{item.kind === "soundPack" ? "♫" : "✦"}</span>}</span>;
                })}</div>
              </article>;
            })}
          </div></details>
          <div ref={filters} className="collection-filters" role="group" aria-label="收藏分類">
            {([["all", "全部"], ["avatar", "頭像造型"], ["frame", "特效框"], ["cardSkin", "題卡皮膚"], ["theme", "背景主題"],
              ["victory", "勝利特效"], ["soundPack", "音效包"], ["title", "稱號"], ["badge", "徽章"]] as const)
              .map(([kind, label]) => <button key={kind} type="button" className="training-chip"
                data-active={collectionKind === kind || undefined} aria-pressed={collectionKind === kind}
                onClick={() => { setCollectionKind(kind); setCollectionLimit(16); }}>{label}</button>)}
            <button type="button" className="training-chip" data-active={ownedOnly || undefined}
              aria-pressed={ownedOnly} onClick={() => { setOwnedOnly(!ownedOnly); setCollectionLimit(16); }}>只看已擁有</button>
          </div>
          <p className="panel-note" role="status">{{all:"全部收藏",avatar:"頭像造型",frame:"特效框",badge:"徽章",title:"稱號",cardSkin:"題卡皮膚",theme:"背景主題",victory:"勝利特效",soundPack:"音效包"}[collectionKind]}{ownedOnly && "（已擁有）"}：顯示 {shownCollectibles.length} / {visibleCollectibles.length} 件（圖鑑共 {COLLECTION.length} 件）</p>
          {collectionKind === "badge" && <p className="panel-note">徽章一次戴一個，會顯示在首頁、對戰和結算畫面的名字旁邊。</p>}
          <div className="collection-grid">{shownCollectibles.map((item) => {
            const has = unlockedIds.has(item.id);
            const cost = duelReveal ? null : exchangeCost(duelView, item.id);
            const equipped = item.kind === "badge" ? wornBadge(displayEquipped) === item.id : displayEquipped?.[item.kind] === item.id;
            return <article key={item.id} data-rarity={item.rarity} className={`collectible loot-card ${has ? "" : "locked"}`}>
              {item.kind === "badge" && <BadgeArt id={item.id} size={84} locked={!has} />}
              {item.kind === "theme" && <div className="swatch" data-theme={item.id} aria-hidden="true" />}
              {item.kind === "avatar" && <AvatarSkin id={item.id} frame={displayEquipped?.frame} size={112} label={item.name} />}
              {item.kind === "frame" && <AvatarSkin id={displayEquipped?.avatar} frame={item.id} size={64} label={item.name} />}
              <strong>{item.name}{item.id === freshPrizeId ? "・剛獲得" : ""}</strong><small>{item.rarity}・{{ title: "稱號", badge: "徽章", frame: "特效框", avatar: "頭像造型", cardSkin: "題卡皮膚", theme: "背景主題", victory: "勝利特效", soundPack: "音效包" }[item.kind]}</small>
              <span>{!has && "未解鎖 · "}{cost !== null ? "寶箱或兌換取得" : item.condition}</span>
              {cost !== null ? <button type="button" className="exchange" disabled={(duelView.coins ?? 0) < cost}
                onClick={() => wanted === item.id ? (setWanted(""), onExchange(item.id)) : setWanted(item.id)}>
                {(duelView.coins ?? 0) < cost ? `兌換需 ${cost} 金幣` : wanted === item.id ? `確定 −${cost}？` : `兌換 · ${cost} 金幣`}</button>
              : <button type="button" aria-pressed={!!equipped} disabled={!has} onClick={() => onEquip(item.id, item.kind)}>
                {equipped ? item.kind === "badge" ? "配戴中 · 點一下拿掉" : "裝備中"
                  : has ? item.kind === "badge" ? "戴上" : "裝備" : "未解鎖"}</button>}
            </article>;
          })}</div>
          {shownCollectibles.length < visibleCollectibles.length &&
            <Action onClick={() => setCollectionLimit((limit) => limit + 16)}>
              顯示更多收藏（還有 {visibleCollectibles.length - shownCollectibles.length} 件）</Action>}
          {!visibleCollectibles.length && <p className="panel-note">這個分類還沒有已擁有的收藏。</p>}
          </>}
        </section>
        </>}
        {page === 2 && (
        <section className="panel profile-section">
          <SectionTitle title="成就牆" icon={<Flame size={18} />} />
          {duelNeutralMask
            ? <p className="panel-note" role="status">1v1 結算揭曉中，成就會在揭曉後公布。</p>
            : <>
              {pending > 0 && <div className="spotlight"><h3>🎁 待領獎勵 · {pending}</h3>
                {pending > 1 && <Action className="action-primary" onClick={onClaimAll}>全部領取 · +{claimable.reduce((sum, r) => sum + rewardFor(r.id), 0)} 金幣</Action>}
                <div className="collection-grid">{claimable.map(achievementCard)}</div></div>}
              {!!near.length && <div className="spotlight"><h3>即將解鎖</h3>
                <div className="collection-grid">{near.map(achievementCard)}</div></div>}
              {Object.entries(ACHIEVEMENT_GROUPS).map(([group,entries])=><div key={group}>
                <h3 className="achievement-group">{group} · {entries.filter(([id])=>Object.hasOwn(duelView.achievements ?? {},id)).length} / {entries.length}</h3>
                <div className="collection-grid">{rewards.filter(r=>entries.some(([id])=>r.id===id)).map(achievementCard)}</div>
              </div>)}
            </>}
        </section>
        )}
      </div>

      {settings && <dialog ref={dialog} className="panel profile-settings" aria-modal="true" aria-labelledby="settings-title"
        onCancel={() => setSettings(false)}
        onClick={event => { if (event.target === event.currentTarget) setSettings(false); }}>
        <header>
          <h2 id="settings-title"><Settings size={19}/>設定</h2>
          <button aria-label="關閉設定" onClick={() => setSettings(false)}><X size={21}/></button>
        </header>
        <div className="settings-body">
          <JourneySettings p={progress}>
            <SectionTitle title="學習偏好與目標" icon={<Target size={18}/>}/>
            <div className="goal-row">
              <SelectField label="每日目標題數" value={progress.goal} onChange={(event) => onGoal(Number(event.target.value) as DailyGoal)}>
                {[10, 15, 20, 30].map((value) => <option key={value} value={value}>{value} 題／張</option>)}
              </SelectField>
              <DailyRing count={count} goal={progress.goal} />
            </div>
          </JourneySettings>
          <AccountCard />
          <section className="panel profile-section backup-panel">
            <SectionTitle title="進度與備份" icon={<Save size={18} />} />
            <p className={`save-state ${saved ? "" : "save-failed"}`}>{saved ? <ShieldCheck size={17} /> : <CloudOff size={17} />}{saved ? "已自動儲存至此裝置" : "無法寫入本機儲存，請匯出存檔碼"}</p>
            <BackupButtons onChoose={(mode) => {
              // The export code encodes the credited duelStats/coins, so
              // exporting (or reading the code in the dialog) before the
              // reveal discloses the result; import/reset stay available.
              if (mode === "export" && duelReveal) {
                setNotice("本場 1v1 結算還沒揭曉，先回排位揭曉後再匯出存檔碼。");
                return;
              }
              setNotice(""); setBackup(mode);
            }} />
            <SaveSlotPanel progress={progress} at={at} duelMasked={!!duelReveal} onImport={onImport} />
            <div className="install-row">
              {standalone ? <p className="panel-note">已以 App 模式開啟（進度存在此裝置）。離線能否開啟取決於離線包是否完整，可用下方「下載離線包」確認。</p>
                : canInstall ? <Action onClick={() => { const prompt = installPrompt(); if (!prompt) { setCanInstall(false); return; } void prompt.prompt().then(() => prompt.userChoice).catch(() => undefined).finally(() => { delete (window as Window & { __matchaInstallPrompt?: InstallPrompt }).__matchaInstallPrompt; setCanInstall(false); window.dispatchEvent(new Event("matcha-install-ready")); }); }}>
                    安裝到主畫面，離線也能玩</Action>
                : <p className="panel-note">想離線玩：iPhone 先匯出存檔碼，再用 Safari 分享按鈕 →「加入主畫面」，安裝後在 App 內匯入（iOS 主畫面 App 與 Safari 進度分開）；Android 用 Chrome 選單 →「安裝應用程式」。題庫會在首次開啟時自動快取供離線使用；下方按鈕可補齊背景圖等剩餘離線檔案。</p>}
            </div>
            <Action onClick={() => {
              if (!("serviceWorker" in navigator)) { setNotice("此瀏覽器不支援離線包。"); return; }
              offlineDownloadPending.current = true;
              setNotice("離線包下載中，完成後會顯示結果。");
              // serviceWorker.ready never rejects and may never resolve
              // (registration failed / unsupported origin), and a worker
              // terminated mid-download never replies: without a timeout
              // the button sat on "下載中" forever with no next step. A
              // late status message still replaces this notice.
              window.clearTimeout(offlineDownloadTimer.current);
              offlineDownloadTimer.current = window.setTimeout(() => {
                setNotice("離線包下載尚未回報結果，可能仍在下載或離線功能未啟用；請保持連線，稍後再按一次確認。");
              }, 90000);
              void navigator.serviceWorker.ready.then((registration) => {
                const worker = registration.active ?? registration.waiting ?? registration.installing ?? navigator.serviceWorker.controller;
                if (!worker) {
                  offlineDownloadPending.current = false;
                  window.clearTimeout(offlineDownloadTimer.current);
                  setNotice("離線功能尚未啟用，請重新整理後再試。");
                  return;
                }
                worker.postMessage({ type: "CACHE_DEFERRED_FORCE" });
              }).catch(() => {
                offlineDownloadPending.current = false;
                window.clearTimeout(offlineDownloadTimer.current);
                setNotice("離線包下載失敗，請保持連線後再試。");
              });
            }}>下載離線包（省流量模式也適用）</Action>
          </section>
        </div>
        {notice && <p className="panel-note settings-notice" role="status">{notice}</p>}
      </dialog>}

      {/* Render guard, not only the choose-time check above: a sync
          landing an unrevealed settlement while the export dialog is
          open re-encoded the credited save into the dialog textarea. */}
      {backup && !(backup === "export" && duelReveal) && <BackupDialog key={backup} mode={backup} progress={progress} onClose={() => setBackup(null)} onImport={(value) => {
        onImport(value);
        setBackup(null);
        setNotice("已匯入訓練進度。");
      }} onReset={() => {
        onReset();
        setBackup(null);
        setNotice("訓練進度已重置。");
      }} />}
    </>
  );
}
