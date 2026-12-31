import { snapshot, startWeek, weekKey } from "./weekly";
// Deferred-sanitize invariant: this module statically imports the whole
// bank, and its only entry path is App, which main.tsx loads via dynamic
// import behind the Boot shell. load/parse/save therefore cannot execute
// before ITEM_BY_ID is complete -- sanitize never sees a partially loaded
// bank, so it can never delete unloaded IDs or overwrite the save with a
// fresh profile during lazy load. Keep it that way: never import this
// module (or wordBank) from the entry shell. Audit guards the boundary.
import { GRAMMAR_CATEGORIES, ITEM_BY_ID, TIERS, TOPICS } from "../data/wordBank";
import type { Challenge, Difficulty, Progress, Srs, Topic } from "../types";
import { issues, scores } from "./daily";
import { emptyQuests, localDay } from "./activity";
import { aboveRank, seedAbilities, DEFAULT_QUEUE, emptySkills, enqueue, fixedQuestionChoices, MATCH_LENGTH, matchLength, MAX_READING_LP, MAX_SAVED_RESPONSE_MS, MIXED_MODES, MODE_LABEL, MAX_PLACEMENT_LENGTH, PLACEMENT_LENGTH, PROBE_MIN, QUESTION_MODES, repairPlacementOverlap, SKILL_LABELS } from "./adaptiveEngine";
import { LEGACY_TOPICS } from "../data/legacyWordBank";
import { isVocabChoiceSet } from "../data/vocabChoices";
import { giftSeedOf } from "./gifts";
import { cleanShop } from "./shop";
import { cleanBoss, cleanTrophies } from "./boss";
import { beaten } from "./bosses";
import { cleanRivals } from "./rivals";
import { cleanBrawl } from "./brawl";
import { cleanKings } from "./kings";
import { cleanLevels } from "./skillLevel";
import { cleanExams } from "./exam";
import { cleanGrowth, newGrowth, pastXp } from "./growth";
import { cleanLog, emptyLog } from "./playLog";
import { peakStep, roadStep } from "./rankRewards";
import { LESSON_SIZE } from "./village";
import { cleanRoute, STAR_WORDS, themeOf } from "./route";
import { MAX_RANK_STEP, MMR_MAX, MMR_MIN, MMR_START, PROMOTION_STEPS, rankFromMmr, RANKS } from "./rankSystem";
import { ACCENTS } from "./speech";
import { cleanRecords } from "./records";
import { cleanReading } from "./reading";
import { learningRewards, ACHIEVEMENTS, CHEST_PITY_LIMIT, COLLECTIBLES, opponentFor } from "./duel";

export const STORAGE_KEY = "matcha_lol_english_web_v1";
const MAX_DATA_SIZE = 2_000_000;

// Backups also enforce the limit on decoded UTF-8 bytes, including Chinese text.
export function fitsBackup(progress: Progress) {
  return new TextEncoder().encode(JSON.stringify(progress)).length <= MAX_DATA_SIZE;
}
const MAX_TIMESTAMP = 8_640_000_000_000_000;
// Removed in V2.13: rewarding 1.5-second answers encouraged guessing.
// Whoever earned it before then is paid once, since it can no longer be claimed.
const RETIRED = { id: "lightning", coins: 25 };
// Room for every known id and then some: V2.33 has 67 achievements and about 175
// collectibles, and a save may hold ids from a newer build.
const MAX_AWARDS = 128, MAX_ITEMS = 400;
const DAY_FORMAT = /^\d{4}-\d{1,2}-\d{1,2}$/;

function upgradedFields() {
  return {
    playerName: "Matcha", customCards: [], muted: false,
    grammarCats: Object.fromEntries(GRAMMAR_CATEGORIES.map((cat) => [cat, { wins: 0, total: 0 }])),
    timedMode: false, mockMode: false, totalResponseMs: 0, timedCount: 0,
    duelLength: 7 as const, preferredOpponent: "",
    matchRun: { answers: [], firstWinBonus: 0 },
    dailyStreak: 0, lastPlayedDay: "", firstWinDay: "", demotionShield: 0, pendingDailyLp: 0,
    duelStats: { matches: 0, wins: 0, losses: 0, draws: 0, bestScore: 0, bossWins: [] },
    coins: 0, chestPity: 0, inventory: [], equipped: { title: "title-rookie", frame: "frame-blackgold", badges: [], avatar: "avatar-matcha", cardSkin: "card-classic", theme: "theme-obsidian", victory: "victory-confetti", soundPack: "sound-classic" }, achievements: {},
  };
}

export function initialProgress(at = Date.now()): Progress {
  return startWeek(enqueue({
    // Matcha is the cat now; saves from before keep the name they had.
    ...upgradedFields(), playerName: "新玩家", claimed: [], giftSeed: at, log: emptyLog(at, true), growth: newGrowth(),
    onboarded: false, targetScore: 700, reports: [], quests: emptyQuests(localDay(at)),
    currentStreak: 0, longestStreak: 0, lastActiveDate: "", streakShield: false,
    version: 3, mmr: MMR_START, rank: { step: 0, lp: 0, zeroLosses: 0, promo: null },
    streak: 0, best: 0, momentum: 0, wins: 0, played: 0, casualWins: 0, casualPlayed: 0,
    abilities: seedAbilities(1000), weakPoints: {}, masteredWeakPoints: 0, weakSteps: 0, masteredIds: [], lastStudyId: "",
    doubleSets: 0, articlesRead: 0, drillCorrect: 0, talkCorrect: 0, recallCorrect: 0, duelStreak: 0, bestDuelStreak: 0, rankClimbs: 0,
    items: {}, skills: emptySkills(), mistakes: {}, bookmarks: [],
    day: localDay(at), daily: 0, goal: 10, accent: "US", sound: true, music: true, tab: "ranked",
    queue: { ...DEFAULT_QUEUE }, round: null, recent: [], mixedIndex: 0,
    history: [], placements: [], active: null,
  }), at);
}

function sanitizeWeek(p: Progress, raw: unknown) {
  const fallback = snapshot(p, Date.now());
  if (!record(raw) || typeof raw.key !== "string" || !/^[1-9]\d{3}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(raw.key)
    || raw.key > weekKey(new Date(Number(raw.key.slice(0,4)), 11, 28).getTime())) return fallback;
  const result = { ...fallback, key: raw.key, chest: raw.chest === true,
    claimed: [0,1,2].filter(id => Array.isArray(raw.claimed) && raw.claimed.includes(id)) };
  for (const key of ["wins","played","mastered","matches","recall","campaigns"] as const)
    if (integer(raw[key])) result[key] = raw[key];
  // Weeks started before V2.13 counted masteries, one per correct review.
  result.steps = integer(raw.steps) ? raw.steps : result.mastered;
  if (integer(raw.score, 0, 990)) result.score = raw.score;
  if (integer(raw.step, 0, MAX_RANK_STEP)) result.step = raw.step;
  return result;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

function member<const T>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

function itemId(value: unknown): value is string {
  return typeof value === "string" && ITEM_BY_ID.has(value);
}

function rank(value: unknown) {
  if (!record(value) || !integer(value.step, 0, MAX_RANK_STEP) || !integer(value.lp, 0, 100) || !integer(value.zeroLosses, 0, 1)) return false;
  const { promo } = value;
  return promo === null || (record(promo) && promo.active === true && value.lp === 100 &&
    PROMOTION_STEPS.includes(value.step) && promo.targetStep === value.step + 1 &&
    integer(promo.wins, 0, 1) && integer(promo.losses, 0, 1));
}

function counts(value: unknown): value is Record<string, unknown> & { wins: number; total: number } {
  return record(value) && integer(value.total) && integer(value.wins, 0, value.total);
}

function itemProgress(value: unknown) {
  if (!counts(value) || !integer(value.run, 0, value.wins)) return false;
  return value.srs === undefined || validSchedule(value.srs);
}

function validSchedule(srs: unknown): srs is Srs {
  return (record(srs) && integer(srs.due, 0, MAX_TIMESTAMP) && typeof srs.ease === "number" &&
    srs.ease >= 1.3 && srs.ease <= 4 && integer(srs.interval, 0, 3650) && integer(srs.reviews) && integer(srs.reps, 0, srs.reviews));
}

function challenge(value: unknown): value is Challenge {
  if (!record(value) || !itemId(value.id) || !member(QUESTION_MODES, value.mode) || !Array.isArray(value.options)) return false;
  const { options } = value;
  const item = ITEM_BY_ID.get(value.id)!;
  const sentence = value.mode === "grammar" || value.mode === "cloze";
  if (Boolean(item.part2) !== (value.mode === "part2") || Boolean(item.paraphrase) !== (value.mode === "paraphrase") || Boolean(item.wordSkill) !== (value.mode === "wordSkill")) return false;
  if (Boolean(item.passage) !== (value.mode === "part34" || value.mode === "reading7")) return false;
  if (item.passage && value.mode !== (item.passage.kind === "listening" ? "part34" : "reading7")) return false;
  if (!item.archived && sentence !== !!item.part) return false;
  const optionCount = value.mode === "part2" ? 3 : 4;
  if (options.length !== optionCount || options.some((option) =>
    typeof option !== "string" || !option.trim() || option.length > 400) ||
    new Set(options.map((option: string) => option.normalize("NFKC").trim().toLowerCase())).size !== optionCount) return false;
  const fixed = fixedQuestionChoices(item, value.mode);
  if (fixed) return value.answer === fixed[0] && fixed.length === optionCount && fixed.every((option) => options.includes(option));
  if (value.mode !== "enZh" && value.mode !== "zhEn") return false;
  const correct = value.mode === "enZh" ? item.zh : item.term;
  return value.answer === correct && isVocabChoiceSet(item, value.mode, options);
}

function answer(value: unknown) {
  return record(value) && itemId(value.id) && member(QUESTION_MODES, value.mode) && typeof value.correct === "boolean";
}

function rankedRound(value: unknown) {
  if (value === null) return true;
  if (!record(value) || !challenge(value.question)) return false;
  if (!(value.startedAt === null || integer(value.startedAt, 0, MAX_TIMESTAMP))) return false;
  if (!(value.timedFrom === null || (typeof value.startedAt === "number" && integer(value.timedFrom, value.startedAt, MAX_TIMESTAMP)))) return false;
  // Optional for save compatibility: absent in older saves, null/epoch-ms in
  // newer ones. Kept loose so a skewed clock cannot invalidate the round.
  if (!(value.pausedAt === undefined || value.pausedAt === null || integer(value.pausedAt, 0, MAX_TIMESTAMP))) return false;
  if (!(value.listeningPlays === undefined || integer(value.listeningPlays, 0, 99))) return false;
  const feedback = value.feedback;
  return feedback === null || (record(feedback) && integer(feedback.picked, -1, value.question.options.length - 1) &&
    feedback.timedOut === (feedback.picked === -1) && integer(feedback.responseMs, 0, MAX_SAVED_RESPONSE_MS) &&
    integer(feedback.delta, -100, 100) && typeof feedback.shieldUsed === "boolean" &&
    integer(feedback.bonusStreak) && typeof feedback.protected === "boolean" &&
    typeof feedback.promotion === "string" && feedback.promotion.length <= 20);
}

// Entering the beginner village records a placement without questions.
const placementLengthOk = (answers: unknown[]) => !answers.length
  || (answers.length >= PLACEMENT_LENGTH && answers.length <= MAX_PLACEMENT_LENGTH);

function placementRun(value: unknown) {
  if (value === null) return true;
  // Accept every question mode: a run saved by an older build may be on a
  // mode the current PLACEMENT_MODES no longer asks, and rejecting it would
  // silently drop the whole placement on reload.
  if (!record(value) || !integer(value.probe, PROBE_MIN, MMR_MAX) || !challenge(value.question) ||
    !member(QUESTION_MODES, value.question.mode) ||
    !Array.isArray(value.answers) ||
    !value.answers.every((entry) => answer(entry) && member(QUESTION_MODES, entry.mode))) return false;
  if (value.prior !== undefined && !integer(value.prior, MMR_MIN, MMR_MAX)) return false;
  if (value.picked === null) return value.answers.length < MAX_PLACEMENT_LENGTH;
  const last = value.answers.at(-1);
  return integer(value.picked, 0, 3) && value.answers.length <= MAX_PLACEMENT_LENGTH && last?.id === value.question.id &&
    last.mode === value.question.mode && last.correct === (value.question.options[value.picked] === value.question.answer);
}

function validMatch(value: unknown) {
  if (!record(value) || !Array.isArray(value.answers) || value.answers.length > MATCH_LENGTH) return false;
  return value.answers.every((entry) => answer(entry) && integer(entry.delta, -100, 100) &&
    integer(entry.responseMs, 0, MAX_SAVED_RESPONSE_MS) &&
    (entry.cat === undefined || member(GRAMMAR_CATEGORIES, entry.cat))) &&
    (value.firstWinBonus === 0 || (value.firstWinBonus === 15 && value.answers.length === (value.length ?? MATCH_LENGTH))) &&
    // Optional locked duel opponent; unknown IDs fall back in opponentFor
    // instead of invalidating the save after an opponent roster change.
    (value.opponentId === undefined || (typeof value.opponentId === "string" && value.opponentId.length <= 40)) &&
    (value.nonce === undefined || (typeof value.nonce === "string" && value.nonce.length <= 40)) &&
    (value.mock === undefined || typeof value.mock === "boolean");
}

function validProgress(value: unknown): value is Progress {
  if (!record(value) || value.version !== 3 || !integer(value.mmr, MMR_MIN, MMR_MAX) || !rank(value.rank)) return false;
  const { items, skills, grammarCats, mistakes, bookmarks, queue, history, placements, recent } = value;
  return integer(value.streak) && integer(value.best, value.streak) && integer(value.momentum, -4, 0) &&
    integer(value.played) && integer(value.wins, 0, value.played) &&
    record(items) && Object.entries(items).every(([id, stats]) => itemId(id) && itemProgress(stats)) &&
    record(skills) && Object.keys(SKILL_LABELS).every((key) => counts(skills[key])) &&
    record(grammarCats) && GRAMMAR_CATEGORIES.every((cat) => counts(grammarCats[cat])) &&
    record(mistakes) && Object.entries(mistakes).every(([id, stage]) => itemId(id) && integer(stage, 0, 1)) &&
    Array.isArray(bookmarks) && bookmarks.length <= ITEM_BY_ID.size && bookmarks.every(itemId) &&
    typeof value.day === "string" && DAY_FORMAT.test(value.day) && integer(value.daily) &&
    [value.lastPlayedDay, value.firstWinDay].every((day) => typeof day === "string" && (day === "" || DAY_FORMAT.test(day))) &&
    integer(value.dailyStreak) && integer(value.demotionShield) && integer(value.pendingDailyLp) &&
    typeof value.timedMode === "boolean" && (value.mockMode === undefined || typeof value.mockMode === "boolean") && integer(value.timedCount, 0, value.played) &&
    integer(value.totalResponseMs, 0, value.timedCount * MAX_SAVED_RESPONSE_MS) && validMatch(value.matchRun) &&
    member([10, 15, 20, 30], value.goal) && member(ACCENTS, value.accent) && typeof value.sound === "boolean" &&
    member(["ranked", "placement", "cat", "cards", "profile"], value.tab) &&
    record(queue) && member(DIFFICULTIES, queue.difficulty) &&
    typeof queue.mode === "string" && Object.hasOwn(MODE_LABEL, queue.mode) &&
    (queue.grammarCat === undefined || queue.grammarCat === "all" || member(GRAMMAR_CATEGORIES, queue.grammarCat)) &&
    (queue.revengeIds === undefined || (Array.isArray(queue.revengeIds) && queue.revengeIds.length <= MATCH_LENGTH && queue.revengeIds.every(itemId))) &&
    (queue.weaknessLabel === undefined || (typeof queue.weaknessLabel === "string" && queue.weaknessLabel.length <= 80)) &&
    (queue.topic === "all" || member(TOPICS, queue.topic)) && rankedRound(value.round) && integer(value.mixedIndex, 0, MIXED_MODES.length - 1) &&
    Array.isArray(recent) && recent.length <= 12 && recent.every(itemId) && validV2(value) &&
    Array.isArray(history) && history.length <= 30 && history.every((match) =>
      answer(match) && typeof match.revenge === "boolean" && integer(match.delta, -100, 100) && integer(match.at, 0, MAX_TIMESTAMP),
    ) &&
    Array.isArray(placements) && placements.length <= 20 && placements.every((result) =>
      record(result) && integer(result.date, 0, MAX_TIMESTAMP) && integer(result.mmr, MMR_MIN, MMR_MAX) && rank(result.rank) &&
      Array.isArray(result.answers) && placementLengthOk(result.answers) && result.answers.every(answer),
    ) && placementRun(value.active);
}

function validV2(value: Record<string, unknown>) {
  const duel = value.duelStats;
  const duelOk = duel === undefined || (record(duel) && integer(duel.matches) && integer(duel.wins, 0, duel.matches as number) &&
    integer(duel.losses) && integer(duel.draws) && integer(duel.bestScore) &&
    Array.isArray(duel.bossWins) && duel.bossWins.every((id) => typeof id === "string" && id.length <= 40) &&
    (duel.lastMatchKey === undefined || (typeof duel.lastMatchKey === "string" && duel.lastMatchKey.length <= 200)));
  const equipped = value.equipped;
  return duelOk && (value.coins === undefined || integer(value.coins)) &&
    (value.inventory === undefined || (Array.isArray(value.inventory) && value.inventory.length <= MAX_ITEMS && value.inventory.every((id) => typeof id === "string" && id.length <= 60))) &&
    (equipped === undefined || (record(equipped) && typeof equipped.title === "string" && typeof equipped.frame === "string" &&
      Array.isArray(equipped.badges) && equipped.badges.length <= 3 && equipped.badges.every((id) => typeof id === "string"))) &&
    (value.achievements === undefined || (record(value.achievements) && Object.values(value.achievements).every((at) => integer(at, 0, MAX_TIMESTAMP))));
}

// Bounded whitelist rebuild of App's duelRevealPending marker (shape:
// { key, revealed?, snapshot?, deferredAchievements? }, validated again
// in App on read). The marker is a KNOWN key, so neither the unknown-
// field budget nor the near-limit rescue could prune it: an imported
// save carrying a near-2MB marker (junk snapshot achievements / nested
// fields) parsed fine, then every saveProgress was oversize-refused and
// the export code exceeded the decode cap -- the profile was trapped
// with the mask still on. Legitimate markers are far below the caps
// here (inventory <= MAX_ITEMS short IDs, achievements <= the known set,
// deferred names <= 32), so bounding only ever trims junk; a marker
// whose key is unreadable is dropped, matching App's own rejection.
function cleanRevealMarker(value: unknown) {
  if (!record(value) || typeof value.key !== "string" || !value.key || value.key.length > 200)
    return undefined;
  const count = (input: unknown) => typeof input === "number" && Number.isFinite(input)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(input))) : 0;
  const marker: Record<string, unknown> = { key: value.key };
  if (value.revealed === true) marker.revealed = true;
  if (Array.isArray(value.deferredAchievements))
    marker.deferredAchievements = value.deferredAchievements
      .filter((name) => typeof name === "string" && name.length <= 80).slice(0, 32);
  const snapshot = value.snapshot;
  if (record(snapshot) && typeof snapshot.coins === "number" &&
      Number.isFinite(snapshot.coins) && snapshot.coins >= 0 &&
      record(snapshot.achievements) && Array.isArray(snapshot.inventory)) {
    const knownAchievements = new Set<string>(ACHIEVEMENTS.map(([id]) => id));
    const duel = record(snapshot.duelStats) ? snapshot.duelStats : null;
    marker.snapshot = {
      ...(duel ? { duelStats: {
        matches: count(duel.matches), wins: count(duel.wins),
        losses: count(duel.losses), draws: count(duel.draws),
        bestScore: count(duel.bestScore),
        bossWins: Array.isArray(duel.bossWins)
          ? [...new Set(duel.bossWins.filter((id) => typeof id === "string" && id.length <= 40))].slice(0, 16)
          : [],
        ...(typeof duel.lastMatchKey === "string" && duel.lastMatchKey.length <= 200
          ? { lastMatchKey: duel.lastMatchKey } : {}),
      } } : {}),
      coins: count(snapshot.coins),
      achievements: Object.fromEntries(Object.entries(snapshot.achievements)
        .filter(([id, at]) => id.length <= 60 && integer(at, 0, MAX_TIMESTAMP))
        .sort(([a], [b]) => Number(knownAchievements.has(b)) - Number(knownAchievements.has(a)))
        .slice(0, MAX_AWARDS)),
      inventory: [...new Set(snapshot.inventory
        .filter((id) => typeof id === "string" && id.length <= 60))].slice(0, MAX_ITEMS),
    };
  }
  return marker;
}

// Optional fields (V2 duel/collection state, mock flag, queue extras) must
// never invalidate the whole save: a partial or corrupt optional field from
// another build used to fail validProgress, loadProgress fell back to a
// fresh profile, and the mount-time save then overwrote the real progress.
// Repair each optional field to its default and keep the core progress.
function sanitizeOptional(value: Record<string, unknown>) {
  const defaults = upgradedFields();
  const duel = record(value.duelStats) ? value.duelStats : {};
  // Repair duel counters field by field: one fractional or inconsistent
  // field (hand-edited / cross-version save) must not zero every win and
  // Boss record the player earned.
  const count = (input: unknown) => typeof input === "number" && Number.isFinite(input)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(input))) : 0;
  const studyId = (id: unknown): id is string => typeof id === "string"
    && ((id.startsWith("custom:") && id.length <= 256) || itemId(id));
  const duelWins = count(duel.wins), duelLosses = count(duel.losses), duelDraws = count(duel.draws);
  const equipped = record(value.equipped) ? value.equipped : {};
  const queue = record(value.queue) ? { ...value.queue } : value.queue;
  if (record(queue)) {
    if (!(queue.grammarCat === undefined || queue.grammarCat === "all" || member(GRAMMAR_CATEGORIES, queue.grammarCat))) delete queue.grammarCat;
    // Dedupe like bookmarks/recent/inventory: a duplicated revenge ID
    // (hand-edited or cross-version save) otherwise occupies two of the
    // match-length slots and can redraw the same question back to back.
    if (Array.isArray(queue.revengeIds) && queue.revengeIds.length <= MATCH_LENGTH && queue.revengeIds.every(itemId))
      queue.revengeIds = [...new Set(queue.revengeIds)];
    else if (queue.revengeIds !== undefined) delete queue.revengeIds;
    if (!(queue.weaknessLabel === undefined || (typeof queue.weaknessLabel === "string" && queue.weaknessLabel.length <= 80))) delete queue.weaknessLabel;
  }
  const matchRun = record(value.matchRun) ? { ...value.matchRun } : value.matchRun;
  const round = record(value.round) ? { ...value.round } : value.round;
  if (record(round) && !(round.listeningPlays === undefined || integer(round.listeningPlays, 0, 99))) delete round.listeningPlays;
  if (record(round) && round.hinted !== true) delete round.hinted;
  // A pausedAt earlier than the round start (clock skew, hand-edited or
  // cross-device save) would shift both anchors far into the future on
  // resume, granting unlimited time. Drop the pause instead of the round.
  if (record(round) && round.pausedAt != null &&
      !(integer(round.pausedAt, 0, MAX_TIMESTAMP) &&
        (typeof round.startedAt !== "number" || round.pausedAt >= round.startedAt) &&
        (typeof round.timedFrom !== "number" || round.pausedAt >= round.timedFrom))) round.pausedAt = null;
  if (record(matchRun)) {
    const e = matchRun.earnings;
    if (!record(e) || !integer(e.coins,0,1000) || !integer(e.score,-990,990) ||
        !Array.isArray(e.unlocks) || e.unlocks.length > MAX_ITEMS ||
        !e.unlocks.every(id => typeof id === "string" && id.length <= 60)) delete matchRun.earnings;
    else matchRun.earnings = { coins:e.coins, score:e.score, unlocks:e.unlocks, ...(integer(e.xp,0,100000) ? { xp:e.xp } : {}), ...(integer(e.hit,0,100000) ? { hit:e.hit } : {}) };
    if (matchRun.length !== 5 || (Array.isArray(matchRun.answers) && matchRun.answers.length > 5)) matchRun.length = 7;
    if (typeof matchRun.pendingLp !== "boolean" || (matchRun.pendingLp && (!Array.isArray(matchRun.answers) || matchRun.answers.length !== matchRun.length))) delete matchRun.pendingLp;
    if (!(typeof matchRun.opponentId === "string" && matchRun.opponentId.length <= 40)) delete matchRun.opponentId;
    if (!(typeof matchRun.nonce === "string" && matchRun.nonce.length <= 40)) delete matchRun.nonce;
    if (matchRun.village !== true) delete matchRun.village;
    if (!matchRun.village || !themeOf(typeof matchRun.theme === "string" ? matchRun.theme : "")) delete matchRun.theme;
    if (!matchRun.theme || !integer(matchRun.stars, 1, STAR_WORDS.length)) delete matchRun.stars;
    if (!integer(matchRun.catchUp, 1, 100)) delete matchRun.catchUp;
    if (!integer(matchRun.readingLp, 1, MAX_READING_LP)) delete matchRun.readingLp;
    if (matchRun.shortOnly !== true) delete matchRun.shortOnly;
    // Without its lesson a village match simply plays on.
    if (!matchRun.village || !Array.isArray(matchRun.lesson) || matchRun.lesson.length > LESSON_SIZE || !matchRun.lesson.every(itemId)) delete matchRun.lesson;
    if (matchRun.lessonDone !== true) delete matchRun.lessonDone;
    if (typeof matchRun.mock !== "boolean") delete matchRun.mock;
    if (typeof matchRun.mockValid !== "boolean") delete matchRun.mockValid;
    // An in-progress mock is only valid on the blueprint queue: a save
    // whose queue was changed around the toggle (legacy/imported) kept
    // mock timing and the 990 label on off-blueprint questions. Drop the
    // label, keep the progress; a completed match keeps its snapshot.
    if (matchRun.mockValid === true && Array.isArray(matchRun.answers) &&
        matchRun.answers.length < MATCH_LENGTH &&
        !(record(queue) && queue.mode === "mixed" && queue.difficulty === "auto" && queue.topic === "all"))
      delete matchRun.mockValid;
  }
  // Preserve unknown collectible IDs (bounded): a newer build may have
  // sold the player an item this build does not know yet, and deleting it
  // on load would destroy a paid chest drop. Unknown IDs never render,
  // never enter the chest pool and cannot be equipped (all lookups go
  // through COLLECTIBLES), so keeping them is safe and forward-compatible.
  const cleanInventory = Array.isArray(value.inventory)
    ? [...new Set(value.inventory.filter((id) => typeof id === "string" && id.length <= 60))].slice(0, MAX_ITEMS) : [];
  // Known achievements first: truncating in insertion order let junk keys
  // push real unlocks (correct-1000) out of the cap.
  const knownAchievements = new Set<string>(ACHIEVEMENTS.map(([id]) => id));
  const cleanAchievements = record(value.achievements)
    ? Object.fromEntries(Object.entries(value.achievements)
        // Key length too: the entry-count cap alone let one near-2MB
        // achievement key survive sanitize and make every later save
        // oversize-refused. Real (and plausible future) IDs are short.
        .filter(([id, at]) => id.length <= 60 && integer(at, 0, MAX_TIMESTAMP))
        .sort(([a], [b]) => Number(knownAchievements.has(b)) - Number(knownAchievements.has(a)))
        .slice(0, MAX_AWARDS)) : {};
  const bossWinIds = Array.isArray(duel.bossWins)
    ? [...new Set(duel.bossWins.filter((id) => typeof id === "string" && id.length <= 40))]
        .sort((a, b) => Number(["gatekeeper", "final-990"].includes(b as string)) - Number(["gatekeeper", "final-990"].includes(a as string)))
        .slice(0, 16) : [];
  const cleanDuelStats = {
      matches: Math.max(count(duel.matches), duelWins + duelLosses + duelDraws),
      wins: duelWins, losses: duelLosses, draws: duelDraws,
      bestScore: count(duel.bestScore), bossWins: bossWinIds,
      ...(typeof duel.lastMatchKey === "string" && duel.lastMatchKey.length <= 200 ? { lastMatchKey: duel.lastMatchKey } : {}),
    };
  // Equipped skins must actually be owned: a tampered/imported save could
  // otherwise wear the 990 dragon without beating the boss.
  const owned = (id: unknown, kind: string) => {
    const item = COLLECTIBLES.find((entry) => entry.id === id && entry.kind === kind);
    if (!item) return undefined;
    const probe = { campaigns: count(value.campaigns), trophies: cleanTrophies(value.trophies), kings: cleanKings(value.kings), growth: cleanGrowth(value.growth, 0), roadStep: integer(value.roadStep,0,MAX_RANK_STEP) ? value.roadStep : undefined, peakStep: integer(value.peakStep,0,MAX_RANK_STEP) ? value.peakStep : 0, rank: rank(value.rank) ? value.rank : undefined, inventory: cleanInventory, achievements: cleanAchievements, duelStats: cleanDuelStats } as Progress;
    return cleanInventory.includes(item.id) || item.test(probe) ? item.id : undefined;
  };
  // New grammar categories must not invalidate saves written before the
  // category existed: fill only missing/invalid category counters and keep
  // every existing count exactly as saved.
  const savedGrammarCats = record(value.grammarCats) ? value.grammarCats : {};
  const grammarCats = Object.fromEntries(GRAMMAR_CATEGORIES.map((cat) => [
    cat, counts(savedGrammarCats[cat]) ? savedGrammarCats[cat] : { wins: 0, total: 0 },
  ]));
  // Same fill-missing rule for the other nested counters an older build
  // may not have written (a missing skill counter or firstWinBonus used
  // to invalidate the whole save and quarantine real progress), and drop
  // references to bank IDs this build no longer knows instead of losing
  // the save over one retired item. Valid values are kept exactly.
  const savedSkills = record(value.skills) ? value.skills : {};
  const skills = Object.fromEntries(Object.keys(SKILL_LABELS).map((key) => [
    key, counts(savedSkills[key]) ? savedSkills[key] : { wins: 0, total: 0 },
  ]));
  if (record(matchRun) && matchRun.firstWinBonus !== 0 &&
      !(matchRun.firstWinBonus === 15 && Array.isArray(matchRun.answers) &&
        matchRun.answers.length === (matchRun.length ?? MATCH_LENGTH)))
    matchRun.firstWinBonus = 0;
  const items = record(value.items) ? Object.fromEntries(Object.entries(value.items)
    .filter(([id, stats]) => itemId(id) && counts(stats))
    .map(([id, stats]) => {
      const entry = stats as Record<string, unknown>;
      const run = integer(entry.run, 0, entry.wins as number) ? entry.run : 0;
      const srsOk = entry.srs === undefined || (record(entry.srs) &&
        integer(entry.srs.due, 0, MAX_TIMESTAMP) && typeof entry.srs.ease === "number" &&
        entry.srs.ease >= 1.3 && entry.srs.ease <= 4 && integer(entry.srs.interval, 0, 3650) &&
        integer(entry.srs.reviews) && integer(entry.srs.reps, 0, entry.srs.reviews as number));
      return [id, srsOk ? { ...entry, run } : { wins: entry.wins, total: entry.total, run }];
    })) : {};
  const mistakes = record(value.mistakes) ? Object.fromEntries(Object.entries(value.mistakes)
    .filter(([id, stage]) => itemId(id) && integer(stage, 0, 1))) : {};
  const bookmarks = Array.isArray(value.bookmarks)
    ? [...new Set(value.bookmarks.filter(itemId))].slice(0, ITEM_BY_ID.size) : [];
  const recent = Array.isArray(value.recent)
    ? [...new Set(value.recent.filter(itemId))].slice(0, 12) : [];
  const history = Array.isArray(value.history) ? value.history.filter((entry) =>
    answer(entry) && typeof entry.revenge === "boolean" &&
    integer(entry.delta, -100, 100) && integer(entry.at, 0, MAX_TIMESTAMP)).slice(0, 30) : [];
  for (const entry of history) {
    if (!integer(entry.responseMs, 0, MAX_SAVED_RESPONSE_MS)) delete entry.responseMs;
  }
  // Same prune-don't-invalidate rule for placement records and the live
  // match: one answer referencing a retired/future item (or a grammar
  // category this build renamed) must not quarantine the whole profile.
  // A placement record is dropped whole (its length is load-bearing);
  // a live match with a bad answer is reset to a fresh match -- rank,
  // MMR and item stats already earned stay exactly as saved.
  const placements = Array.isArray(value.placements) ? value.placements.filter((result) =>
    record(result) && integer(result.date, 0, MAX_TIMESTAMP) &&
    integer(result.mmr, MMR_MIN, MMR_MAX) && rank(result.rank) &&
    Array.isArray(result.answers) && placementLengthOk(result.answers) &&
    result.answers.every(answer)).slice(0, 20) : [];
  for (const result of placements) {
    if (!integer(result.answered)) delete result.answered;
  }
  if (record(matchRun)) {
    const answersOk = Array.isArray(matchRun.answers) &&
      matchRun.answers.length <= MATCH_LENGTH &&
      matchRun.answers.every((entry) => answer(entry) &&
        integer(entry.delta, -100, 100) && integer(entry.responseMs, 0, MAX_SAVED_RESPONSE_MS) &&
        (entry.cat === undefined || member(GRAMMAR_CATEGORIES, entry.cat)));
    if (!answersOk) {
      matchRun.answers = [];
      matchRun.firstWinBonus = 0;
      delete matchRun.opponentId;
      delete matchRun.pendingLp;
      delete matchRun.nonce;
      delete matchRun.mock;
      delete matchRun.mockValid;
      delete matchRun.shortOnly;
      delete matchRun.readingLp;
      delete matchRun.village;
      delete matchRun.theme;
      delete matchRun.stars;
      delete matchRun.lesson;
      delete matchRun.lessonDone;
    }
  }
  // Preference/queue values a newer build may extend (a fifth tab, a new
  // goal/accent/queue mode or topic) fall back to defaults instead of
  // invalidating the save; valid values pass through untouched.
  if (record(queue)) {
    if (!member(DIFFICULTIES, queue.difficulty)) queue.difficulty = "auto";
    if (!(typeof queue.mode === "string" && Object.hasOwn(MODE_LABEL, queue.mode))) queue.mode = "mixed";
    if (!(queue.topic === "all" || member(TOPICS, queue.topic))) queue.topic = "all";
  }
  const cleanQueue = record(queue) ? queue : { ...DEFAULT_QUEUE };
  const dayOk = (day: unknown) => typeof day === "string" && DAY_FORMAT.test(day);
  // The mock toggle only means anything on the blueprint queue (enabling
  // it forces that queue). A legacy/imported save with the toggle lit
  // over a revenge/niche queue got mock timing, transcript lock and the
  // 990 chip on off-blueprint questions, flipping off after one answer
  // when the snapshot took over. Drop the toggle, keep the queue.
  const blueprintQueue = record(queue) && queue.mode === "mixed" &&
    queue.difficulty === "auto" && queue.topic === "all";
  // Core scalar counters get the same repair-don't-quarantine treatment
  // as the nested ones: one fractional or inconsistent counter (a
  // cross-version float, a hand-edited import) used to fail validProgress
  // wholesale, so loadProgress quarantined a real profile and started
  // fresh -- and the quarantine slot then failed the same parse, leaving
  // export-only recovery. Valid values pass through exactly; only
  // present-but-invalid ones are clamped/floored into range, and an
  // unreadable rank is re-derived from the (repaired) MMR instead of
  // discarding the profile over it.
  const clampCount = (input: unknown, max = Number.MAX_SAFE_INTEGER) =>
    Math.min(max, count(input));
  const played = clampCount(value.played);
  const casualPlayed = clampCount(value.casualPlayed);
  const streak = clampCount(value.streak);
  const timedCount = clampCount(value.timedCount, played);
  const mmr = typeof value.mmr === "number" && Number.isFinite(value.mmr)
    ? Math.min(MMR_MAX, Math.max(MMR_MIN, Math.floor(value.mmr))) : MMR_START;
  const momentum = typeof value.momentum === "number" && Number.isFinite(value.momentum)
    ? Math.min(0, Math.max(-4, Math.floor(value.momentum))) : 0;
  const dateKey = (key: unknown) => {
    if (typeof key !== "string" || !DAY_FORMAT.test(key)) return "";
    const [y,m,d] = key.split("-").map(Number);
    return localDay(new Date(y,m-1,d).getTime()) === key ? key : "";
  };
  const owedRetired = Object.hasOwn(cleanAchievements, RETIRED.id) &&
    Array.isArray(value.claimed) && !value.claimed.includes(RETIRED.id);
  const lastActiveDate = dateKey(value.lastActiveDate);
  const currentStreak = lastActiveDate ? clampCount(value.currentStreak, 3650000) : 0;
  const q = record(value.quests) ? value.quests : {};
  const repaired: Record<string, unknown> = {
    ...value,
    giftSeed: integer(value.giftSeed) ? value.giftSeed : giftSeedOf(placements as Progress["placements"]),
    resultsSeen: typeof value.resultsSeen === "string" && value.resultsSeen.length <= 300 ? value.resultsSeen : undefined,
    log: cleanLog(value.log),
    campaigns: count(value.campaigns),
    ...(value.gains === undefined ? {} : { gains: record(value.gains) && Array.isArray(value.gains.ids)
      ? { day: dateKey(value.gains.day), ids: [...new Set(value.gains.ids.filter(studyId))].slice(-200) } : { day: "", ids: [] } }),
    onboarded: value.onboarded === true, targetScore: member(scores, value.targetScore) ? value.targetScore : 700,
    currentStreak, longestStreak: Math.max(currentStreak, clampCount(value.longestStreak, 3650000)),
    lastActiveDate, streakShield: value.streakShield === true,
    quests: { date: dateKey(q.date), reviews: count(q.reviews), bestCombo: count(q.bestCombo),
      ...(q.duels ? { duels: count(q.duels) } : {}),
      ...(q.drills ? { drills: count(q.drills) } : {}),
      claimed: [0,1,2,3,4].filter(id => Array.isArray(q.claimed) && q.claimed.includes(id)) },
    reports: Array.isArray(value.reports) ? value.reports.flatMap(r =>
      record(r) && typeof r.id === "string" && r.id.length <= 400 && member(QUESTION_MODES, r.mode)
      && member(issues, r.issue) && typeof r.note === "string" && integer(r.timestamp, 0, MAX_TIMESTAMP)
        ? [{ id: r.id, mode: r.mode, issue: r.issue, note: r.note.slice(0,500), timestamp: r.timestamp }] : []) : [],
    abilities: seedAbilities(mmr, record(value.abilities) ? value.abilities : {}),
    doubleSets: count(value.doubleSets),
    articlesRead: count(value.articlesRead),
    drillCorrect: count(value.drillCorrect),
    records: cleanRecords(value.records),
    ...(value.reading === undefined ? {} : { reading: cleanReading(value.reading) }),
    ...(value.readingDay === undefined ? {} : { readingDay: dateKey(value.readingDay) }),
    talkCorrect: count(value.talkCorrect),
    recallCorrect: count(value.recallCorrect),
    duelStreak: count(value.duelStreak),
    bestDuelStreak: Math.max(count(value.bestDuelStreak), count(value.duelStreak)),
    rankClimbs: count(value.rankClimbs),
    lastStudyId: studyId(value.lastStudyId) ? value.lastStudyId : "",
    masteredIds: Array.isArray(value.masteredIds)
      ? [...new Set(value.masteredIds.filter(studyId))]
      : Object.entries(record(value.weakPoints) ? value.weakPoints : {}).filter(([id,v]) => studyId(id) && record(v) && v.box === 3).map(([id]) => id),
    masteredWeakPoints: count(value.masteredWeakPoints),
    weakSteps: integer(value.weakSteps) ? value.weakSteps : count(value.masteredWeakPoints),
    weakPoints: record(value.weakPoints)
      ? Object.fromEntries(Object.entries(value.weakPoints).flatMap(([id, entry]) =>
        studyId(id) && record(entry) && integer(entry.box, 0, 3) && integer(entry.due)
          ? [[id, { box: entry.box, due: entry.due }]] : []))
      : Object.fromEntries([...Object.keys(mistakes), ...bookmarks].map(id => [id, { box: 0, due: 0 }])),
    mmr,
    peakStep: integer(value.peakStep,0,MAX_RANK_STEP) ? value.peakStep : 0,
    ...(value.roadStep === undefined ? {} : { roadStep: integer(value.roadStep,0,MAX_RANK_STEP) ? value.roadStep : 0 }),
    rank: rank(value.rank) ? value.rank : rankFromMmr(mmr),
    streak,
    best: Math.max(streak, clampCount(value.best)),
    momentum,
    played,
    wins: clampCount(value.wins, played),
    casualPlayed,
    casualWins: clampCount(value.casualWins, casualPlayed),
    daily: clampCount(value.daily),
    dailyStreak: clampCount(value.dailyStreak),
    demotionShield: clampCount(value.demotionShield),
    pendingDailyLp: clampCount(value.pendingDailyLp),
    timedCount,
    totalResponseMs: clampCount(value.totalResponseMs, timedCount * MAX_SAVED_RESPONSE_MS),
    duelLength: value.duelLength === 5 ? 5 : 7,
    preferredOpponent: typeof value.preferredOpponent === "string" && value.preferredOpponent.length <= 40 ? value.preferredOpponent : "",
    queue: cleanQueue, round, grammarCats, skills, items, mistakes, bookmarks, recent, history, placements,
    matchRun: record(matchRun) ? matchRun : { answers: [], firstWinBonus: 0 },
    tab: member(["ranked", "placement", "cat", "cards", "profile"], value.tab) ? value.tab : "ranked",
    goal: member([10, 15, 20, 30], value.goal) ? value.goal : 15,
    playerName: typeof value.playerName === "string" && [...value.playerName.trim()].length <= 16 && value.playerName.trim() || "Matcha",
    muted: value.muted === true,
    customCards: Array.isArray(value.customCards) ? value.customCards.flatMap(card =>
      record(card) && typeof card.word === "string" && card.word.trim() && typeof card.meaning === "string" && card.meaning.trim()
        ? [{ word: card.word.trim(), meaning: card.meaning.trim(), example: typeof card.example === "string" ? card.example : "",
            ...(validSchedule(card.srs) ? { srs: card.srs } : {}) }] : []) : [],
    accent: member(ACCENTS, value.accent) ? value.accent : "US",
    sound: typeof value.sound === "boolean" ? value.sound : true,
    music: value.music !== false,
    timedMode: typeof value.timedMode === "boolean" ? value.timedMode : false,
    mixedIndex: integer(value.mixedIndex, 0, MIXED_MODES.length - 1) ? value.mixedIndex : 0,
    day: dayOk(value.day) ? value.day : localDay(Date.now()),
    lastPlayedDay: dayOk(value.lastPlayedDay) ? value.lastPlayedDay : "",
    firstWinDay: dayOk(value.firstWinDay) ? value.firstWinDay : "",
    mockMode: typeof value.mockMode === "boolean" && blueprintQueue ? value.mockMode : undefined,
    duelStats: cleanDuelStats,
    practiceTurns: count(value.practiceTurns),
    practicePaid: record(value.practicePaid) ? Object.fromEntries(Object.entries(value.practicePaid)
      .filter(([id, at]) => ITEM_BY_ID.has(id) && integer(at, 0, MAX_TIMESTAMP))) : {},
    coins: count(value.coins) + (owedRetired ? RETIRED.coins : 0),
    inventory: cleanInventory,
    equipped: {
      title: owned(equipped.title, "title") ?? defaults.equipped.title,
      frame: owned(equipped.frame, "frame") ?? defaults.equipped.frame,
      badges: Array.isArray(equipped.badges)
        ? [...new Set(equipped.badges.filter((id) => owned(id, "badge")))].slice(0, 3) : [],
      avatar: owned(equipped.avatar, "avatar") ?? defaults.equipped.avatar,
      cardSkin: owned(equipped.cardSkin, "cardSkin") ?? defaults.equipped.cardSkin,
      theme: owned(equipped.theme, "theme") ?? defaults.equipped.theme,
      victory: owned(equipped.victory, "victory") ?? defaults.equipped.victory,
      soundPack: owned(equipped.soundPack, "soundPack") ?? defaults.equipped.soundPack,
    },
    chestPity: Math.min(CHEST_PITY_LIMIT, count(value.chestPity)),
    achievements: cleanAchievements,
    claimed: Object.keys(cleanAchievements).filter(id => !Array.isArray(value.claimed) || value.claimed.includes(id) || id === RETIRED.id),
  };
  // Needs the repaired counters: an older save turns them into experience once.
  repaired.rivals = cleanRivals(value.rivals);
  repaired.trophies = cleanTrophies(value.trophies);
  const boss = cleanBoss(value.boss);
  if (boss) repaired.boss = boss; else delete repaired.boss;
  const levels = cleanLevels(value.levels);
  if (levels) repaired.levels = levels; else delete repaired.levels;
  const brawl = cleanBrawl(value.brawl);
  if (brawl) repaired.brawl = brawl; else delete repaired.brawl;
  const kings = cleanKings(value.kings);
  if (kings) repaired.kings = kings; else delete repaired.kings;
  const route = cleanRoute(value.route);
  if (route) repaired.route = route; else delete repaired.route;
  const exams = cleanExams(value.exams);
  if (exams) repaired.exams = exams; else delete repaired.exams;
  repaired.growth = cleanGrowth(value.growth, pastXp(repaired as Progress), beaten(repaired as Progress), cleanInventory, roadStep(repaired as Progress));
  const shop = cleanShop(value.shop);
  if (shop) repaired.shop = shop;
  else delete repaired.shop;
  // The reveal marker rides along untouched at legitimate sizes (a
  // newer build's extra marker fields survive), but past the unknown-
  // field budget it gets the bounded whitelist rebuild: as a known key
  // it was exempt from every size guard below, so a bloated marker
  // alone could push the save over MAX_DATA_SIZE and trap the profile.
  if (repaired.duelRevealPending !== undefined) {
    let markerSize = Number.POSITIVE_INFINITY;
    try { markerSize = JSON.stringify(repaired.duelRevealPending)?.length ?? 0; } catch { /* rebuild below */ }
    if (markerSize > 65536) {
      const cleaned = cleanRevealMarker(repaired.duelRevealPending);
      if (cleaned) repaired.duelRevealPending = cleaned;
      else delete repaired.duelRevealPending;
    }
  }
  // Unknown top-level fields ride along for forward compatibility (a newer
  // build's field survives an older build's save), but only within a size
  // budget: an imported save carrying a near-2MB junk field otherwise
  // re-saves that bloat on every answer until localStorage quota makes
  // every save fail. Known fields are never pruned here.
  let unknownBudget = 65536;
  for (const key of Object.keys(repaired)) {
    if (KNOWN_PROGRESS_KEYS.has(key)) continue;
    let size = Number.POSITIVE_INFINITY;
    try { size = JSON.stringify(repaired[key])?.length ?? 0; } catch { /* circular: drop */ }
    // The key itself counts against the budget: measuring only the
    // value let a near-2MB key name with a tiny value ride along and
    // make every later save oversize-refused.
    if (key === "__proto__" || key === "constructor" || key === "prototype" ||
        key.length > 128 || size + key.length > unknownBudget) {
      delete repaired[key];
    } else {
      unknownBudget -= size + key.length;
    }
  }
  // Nested unknown fields (inside items/queue/round/history/...) are
  // ignored by validation, so a near-limit import could carry ~1.75MB
  // of junk inside a known container, parse fine, and then cross
  // MAX_DATA_SIZE with sanitize's defaults plus normal play growth --
  // after which saveProgress refuses every save and the export code
  // exceeds the decode cap, trapping the profile. Only when the
  // repaired save is within 64kB of the limit are unknown nested
  // fields sacrificed (whitelist rebuild); ordinary saves keep them
  // for forward compatibility exactly as before.
  let repairedSize = Number.POSITIVE_INFINITY;
  try { repairedSize = JSON.stringify(repaired).length; } catch { /* strip below */ }
  if (repairedSize > MAX_DATA_SIZE - 65536) {
    stripNestedJunk(repaired);
    try { repairedSize = JSON.stringify(repaired).length; } catch { repairedSize = Number.POSITIVE_INFINITY; }
    if (repairedSize > MAX_DATA_SIZE - 65536)
      for (const key of Object.keys(repaired))
        if (!KNOWN_PROGRESS_KEYS.has(key)) delete repaired[key];
  }
  return repaired;
}

// Whitelist rebuild of the known containers, used only by the
// near-size-limit rescue above. Every field validProgress or the app
// reads is preserved; only unknown nested keys are dropped.
function stripNestedJunk(repaired: Record<string, unknown>) {
  const pick = (value: Record<string, unknown>, keys: string[]) =>
    Object.fromEntries(keys.filter((key) => value[key] !== undefined).map((key) => [key, value[key]]));
  const countsOnly = (value: unknown) =>
    record(value) ? { wins: value.wins, total: value.total } : value;
  const rankOnly = (value: unknown) => record(value)
    ? { ...pick(value, ["step", "lp", "zeroLosses"]),
        promo: record(value.promo) ? pick(value.promo, ["active", "lostFirst", "targetStep", "wins", "losses"]) : value.promo }
    : value;
  const questionOnly = (value: unknown) =>
    record(value) ? pick(value, ["id", "mode", "options", "answer", "tag", "view"]) : value;
  const answersOnly = (value: unknown, keys: string[]) =>
    Array.isArray(value) ? value.map((entry) => record(entry) ? pick(entry, keys) : entry) : value;
  if (record(repaired.items))
    repaired.items = Object.fromEntries(Object.entries(repaired.items).map(([id, stats]) => [id,
      record(stats) ? { wins: stats.wins, total: stats.total, run: stats.run,
        ...(record(stats.srs) ? { srs: pick(stats.srs, ["due", "ease", "interval", "reviews", "reps"]) } : {}) }
        : stats]));
  if (record(repaired.skills))
    repaired.skills = Object.fromEntries(Object.entries(repaired.skills).map(([key, v]) => [key, countsOnly(v)]));
  if (record(repaired.grammarCats))
    repaired.grammarCats = Object.fromEntries(Object.entries(repaired.grammarCats).map(([key, v]) => [key, countsOnly(v)]));
  if (record(repaired.queue))
    repaired.queue = pick(repaired.queue, ["difficulty", "mode", "topic", "grammarCat", "revengeIds", "weaknessLabel"]);
  if (record(repaired.round))
    repaired.round = { ...pick(repaired.round, ["startedAt", "timedFrom", "pausedAt", "listeningPlays", "hinted"]),
      question: questionOnly(repaired.round.question),
      feedback: record(repaired.round.feedback)
        ? pick(repaired.round.feedback, ["picked", "timedOut", "responseMs", "delta", "shieldUsed", "bonusStreak", "protected", "promotion"])
        : repaired.round.feedback };
  if (record(repaired.active))
    repaired.active = { ...pick(repaired.active, ["probe", "picked", "startedAt"]),
      question: questionOnly(repaired.active.question),
      answers: answersOnly(repaired.active.answers, ["id", "mode", "correct"]) };
  if (record(repaired.matchRun))
    repaired.matchRun = { ...pick(repaired.matchRun, ["earnings", "length", "pendingLp", "firstWinBonus", "opponentId", "nonce", "mock", "mockValid", "shortOnly", "readingLp", "village", "theme", "stars", "lesson", "lessonDone"]),
      answers: answersOnly(repaired.matchRun.answers, ["id", "mode", "correct", "delta", "responseMs", "cat"]) };
  repaired.history = answersOnly(repaired.history, ["id", "mode", "correct", "revenge", "delta", "at", "responseMs"]);
  if (Array.isArray(repaired.placements))
    repaired.placements = repaired.placements.map((entry) => record(entry)
      ? { ...pick(entry, ["date", "mmr", "answered"]), rank: rankOnly(entry.rank),
          answers: answersOnly(entry.answers, ["id", "mode", "correct"]) }
      : entry);
  repaired.rank = rankOnly(repaired.rank);
  // The marker is known, so the unknown-key deletion after this rescue
  // cannot shrink it; whitelist it here or a bloated marker keeps the
  // rescued save over the limit and every later save is refused.
  if (repaired.duelRevealPending !== undefined) {
    const cleaned = cleanRevealMarker(repaired.duelRevealPending);
    if (cleaned) repaired.duelRevealPending = cleaned;
    else delete repaired.duelRevealPending;
  }
}

const KNOWN_PROGRESS_KEYS = new Set([
  "boss", "trophies", "rivals", "kings", "brawl", "exams", "route", "growth", "shop", "giftSeed", "resultsSeen", "log", "gains", "campaigns",
  "onboarded", "targetScore", "reports", "quests", "currentStreak", "longestStreak", "lastActiveDate", "streakShield",
  "weekly", "playerName", "muted", "customCards",
  "version", "peakStep", "roadStep", "mmr", "rank", "streak", "best", "momentum", "wins", "played", "casualWins", "casualPlayed",
  "abilities", "levels", "weakPoints", "doubleSets", "articlesRead", "drillCorrect", "records", "readingDay", "reading", "talkCorrect", "recallCorrect", "duelStreak", "bestDuelStreak", "rankClimbs", "lastStudyId", "masteredIds", "masteredWeakPoints", "weakSteps", "items", "skills", "grammarCats", "mistakes", "bookmarks", "day", "daily",
  "dailyStreak", "lastPlayedDay", "firstWinDay", "demotionShield",
  "pendingDailyLp", "goal", "accent", "sound", "music", "timedMode", "mockMode",
  "totalResponseMs", "timedCount", "duelLength", "preferredOpponent", "matchRun", "tab", "queue", "round",
  "recent", "mixedIndex", "history", "placements", "active", "duelStats",
  "practiceTurns", "practicePaid", "coins", "inventory", "equipped", "achievements", "claimed", "chestPity",
  // App's pending-reveal marker (pre-match snapshot + deferred
  // achievements, or the revealed tombstone): known, so the unknown-
  // field budget cannot prune it and drop the mask (or re-mask a
  // revealed settlement) on a bloated save. App validates its shape
  // on read; sanitize leaves it untouched at legitimate sizes and
  // whitelist-rebuilds it only past the size budget (above).
  "duelRevealPending",
]);

const DIFFICULTIES: readonly Difficulty[] = ["auto", ...TIERS, ...RANKS.map(({ id }) => id)];
const LEGACY_DIFFICULTIES: Record<1 | 2 | 3 | 4, Difficulty> = { 1: 1, 2: 2, 3: 4, 4: 5 };

function migrateLegacyQueue(value: unknown) {
  if (!record(value) || value.version !== 1 || !record(value.queue)) return value;
  const { difficulty, topic } = value.queue;
  const mappedDifficulty: Difficulty = member([1, 2, 3, 4], difficulty) ? LEGACY_DIFFICULTIES[difficulty] : "auto";
  const mappedTopic: Topic | "all" = member(TOPICS, topic) ? topic
    : typeof topic === "string" && Object.hasOwn(LEGACY_TOPICS, topic)
      ? LEGACY_TOPICS[topic as keyof typeof LEGACY_TOPICS] : "all";
  return { ...value, version: 2, queue: { ...value.queue, difficulty: mappedDifficulty, topic: mappedTopic }, mixedIndex: 0 };
}

function migrateProgress(original: unknown) {
  const value = migrateLegacyQueue(original);
  if (!record(value) || value.version !== 2) return value;
  const defaults = upgradedFields();
  if (record(value.items)) {
    for (const [id, stats] of Object.entries(value.items)) {
      const item = ITEM_BY_ID.get(id);
      const cat = item?.part && defaults.grammarCats[item.zh];
      if (cat && counts(stats)) {
        cat.wins += stats.wins;
        cat.total += stats.total;
      }
    }
  }
  const rankWithPromo = (old: unknown) => record(old) ? { ...old, promo: null } : old;
  const round = record(value.round) ? {
    ...value.round, startedAt: null, timedFrom: null,
    feedback: record(value.round.feedback) ? {
      ...value.round.feedback, shieldUsed: false, timedOut: false, responseMs: 0,
    } : value.round.feedback,
  } : value.round;
  return {
    ...value, ...defaults, version: 3, round, rank: rankWithPromo(value.rank),
    placements: Array.isArray(value.placements) ? value.placements.map((entry: unknown) =>
      record(entry) ? { ...entry, rank: rankWithPromo(entry.rank) } : entry) : value.placements,
    ...(integer(value.daily, 1) && typeof value.day === "string" ? { lastPlayedDay: value.day, dailyStreak: 1 } : {}),
  };
}

// The raw save this tab last saw in localStorage (loaded, synced from
// another tab, or written by saveProgress). saveProgress compares against
// it so a resident old-version tab cannot silently overwrite a newer
// save it never parsed: mixed-version tabs are normal during an update
// (one tab reloads into the new build and plays, the other still runs
// the old bundle), and the old tab's next answer used to clobber the new
// save wholesale because its storage-sync parse had failed and been
// ignored. undefined = this tab has not seen storage yet (no guard).
let lastSeenRaw: string | null | undefined;

// Two side slots next to the main save, neither of which ever touches
// progress on its own: "quarantine" holds raw bytes this build could not
// parse (future version / corruption), "backup" holds the progress that
// was current right before a user-confirmed restore, so a restore can
// always be undone from Profile. Each slot has a tiny meta record so the
// UI can show when it was written; slots written before meta existed
// report an unknown time rather than a fabricated one.
export type SaveSlotId = "quarantine" | "backup";
const SAVE_SLOTS: Record<SaveSlotId, { key: string; metaKey: string }> = {
  quarantine: { key: `${STORAGE_KEY}_quarantine`, metaKey: `${STORAGE_KEY}_quarantine_meta` },
  backup: { key: `${STORAGE_KEY}_pre_restore_backup`, metaKey: `${STORAGE_KEY}_pre_restore_backup_meta` },
};

// Quota by name/code only, never `instanceof Error`: a DOMException is
// not an Error subclass in every engine (and never across realms), so
// the instanceof form silently disabled every quota recovery below in
// exactly the full-storage case it exists for.
function isQuotaError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 || code === 1014;
}

function writeSaveSlot(slot: SaveSlotId, raw: string) {
  const { key, metaKey } = SAVE_SLOTS[slot];
  // Drop the old meta first: if the raw write lands but the meta write
  // then fails (quota), a stale timestamp would describe the previous
  // slot contents. Unknown time is honest; a wrong time is not. If the
  // raw write itself throws, the previous slot bytes stay intact.
  try { localStorage.removeItem(metaKey); } catch { /* meta is display-only */ }
  try {
    localStorage.setItem(key, raw);
  } catch (error) {
    if (!isQuotaError(error)) throw error;
    // Cheapest quota stage, same as saveProgress: both meta records are
    // display-only, and freeing the other slot's meta is sometimes
    // exactly the headroom a backup/quarantine write needs. Without it
    // an exact-fit quota blocked every import/restore backup forever
    // over a few dozen bytes of timestamp.
    try {
      localStorage.removeItem(SAVE_SLOTS.quarantine.metaKey);
      localStorage.removeItem(SAVE_SLOTS.backup.metaKey);
    } catch { /* meta is display-only */ }
    localStorage.setItem(key, raw);
  }
  try {
    localStorage.setItem(metaKey, JSON.stringify({ at: Date.now(), bytes: new TextEncoder().encode(raw).length }));
  } catch { /* meta is display-only; the raw copy already landed */ }
}

/** True when the quarantine slot now holds exactly these bytes. */
function quarantineSave(raw: string) {
  try {
    const existing = localStorage.getItem(SAVE_SLOTS.quarantine.key);
    if (existing === raw) return true;
    // Never overwrite a different quarantined save: it may be the only
    // copy of an earlier unreadable profile, and the new bytes still
    // live in the main key, which saveProgress refuses to overwrite
    // until this slot is exported/cleared and the copy can land.
    if (existing) return false;
    writeSaveSlot("quarantine", raw);
    return localStorage.getItem(SAVE_SLOTS.quarantine.key) === raw;
  } catch { return false; /* storage full/blocked */ }
}

// Raw main-save bytes this build could not parse AND could not quarantine
// (quota/blocked at load). saveProgress must not overwrite them with the
// fresh profile until a quarantine copy exists: that overwrite was the
// one path where an unreadable-but-real save was destroyed outright.
let unquarantinedRaw: string | null = null;

/** Raw main save this tab last saw; App re-reads storage on focus/pageshow
 *  and adopts anything newer, covering storage events missed while the
 *  tab was frozen or in the back/forward cache. */
export function lastSeenSaveRaw() {
  return lastSeenRaw;
}

export function parseProgress(raw: string | null, markSeen = true): Progress | null {
  // Parsing the exact bytes currently stored (load, cross-tab sync) marks
  // them seen -- but only once they validate below: a sync payload this
  // build cannot parse must stay "unseen" so saveProgress refuses to
  // overwrite it. Parsing an imported save code never marks seen, because
  // its bytes differ from what is stored. This is what lets saveProgress
  // tell an unseen foreign write apart from this tab's own state.
  // Slot reads pass markSeen=false: a quarantine/backup slot can hold
  // bytes identical to a main save this tab has never seen (written by
  // another tab), and merely opening Profile to look at the slot must
  // not mark that unseen save seen and licence overwriting it.
  let isStoredRaw = false;
  if (raw && markSeen) {
    try {
      isStoredRaw = typeof localStorage !== "undefined" && localStorage.getItem(STORAGE_KEY) === raw;
    } catch { /* blocked storage: saveProgress guard stays off */ }
  }
  if (!raw || raw.length > MAX_DATA_SIZE) return null;
  try {
    const original: unknown = JSON.parse(raw);
    const migrated = migrateProgress(original);
    const merged = record(migrated) && migrated.version === 3
      ? sanitizeOptional({ ...upgradedFields(), ...migrated }) : migrated;
    // Question-bank wording can improve between releases. A stale saved
    // question must only restart that round, never erase the whole save.
    const value = record(merged) && merged.version === 3 ? {
      ...merged,
      round: merged.round !== null && !rankedRound(merged.round) ? null : merged.round,
      active: merged.active !== null && !placementRun(merged.active) ? null : merged.active,
    } : merged;
    if (!validProgress(value)) return null;
    value.weekly = sanitizeWeek(value, value.weekly);
    value.peakStep = peakStep(value);
    value.onboarded ||= Boolean(value.played || value.daily || value.dailyStreak || value.lastPlayedDay || value.history.length ||
      value.placements.length || value.active || value.duelStats?.matches || value.matchRun.answers.length ||
      value.round?.feedback || Object.keys(value.items).length || Object.keys(value.weakPoints).length ||
      Object.keys(value.mistakes).length || value.masteredWeakPoints || value.best || value.firstWinDay ||
      Object.values(value.grammarCats).some(cat => cat.total) || Object.values(value.skills).some(skill => skill.total) || value.customCards.some(card => card.srs?.reviews));
    if (isStoredRaw) lastSeenRaw = raw;
    // Freeze the duel opponent at load for saves written before opponent
    // locking: otherwise duelScores derives it from live rank/MMR and the
    // already-answered questions rescore whenever the player promotes.
    const rewarded = learningRewards(value, Date.now());
    const locked = value.matchRun.opponentId ? rewarded
      : { ...rewarded, matchRun: { ...value.matchRun, opponentId: opponentFor(value).id } };
    // Legacy stranded set: an unanswered multi-question Q1 drawn into a
    // match slot where the whole set no longer fits (e.g. question 7)
    // can be safely redrawn -- no verdict exists yet to leak, and the
    // set itself stays in the bank for a later match. An answered Q1 or
    // an unanswered companion is never redrawn here: abandoning it would
    // unmask the deferred verdict. Those finish through the companion
    // continuation with the match summary suppressed (App).
    const roundItem = locked.round && !locked.round.feedback
      ? ITEM_BY_ID.get(locked.round.question.id) : undefined;
    if (roundItem?.passage && (roundItem.passage.questionIndex ?? 1) === 1
        && (roundItem.passage.questionCount ?? 1) > 1
        && locked.matchRun.answers.length + (roundItem.passage.questionCount ?? 1) > matchLength(locked)) {
      const redrawn = enqueue(locked);
      if (redrawn.round && redrawn.round.question.id !== locked.round!.question.id)
        return repairPlacementOverlap(redrawn);
    }
    // A question queued before V2.31 may be from a rank above the player's.
    if (aboveRank(locked)) {
      const redrawn = enqueue(locked);
      if (redrawn.round) return repairPlacementOverlap(redrawn);
    }
    // Both-active saves (placement + ranked) get their contaminated
    // unanswered side redrawn before any entry path renders it.
    const repaired = repairPlacementOverlap(locked);
    return original !== value && repaired.round === null
      ? repairPlacementOverlap(enqueue(repaired)) : repaired;
  } catch {
    return null;
  }
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    lastSeenRaw = raw;
    const parsed = parseProgress(raw);
    if (!parsed && raw) {
      // Unreadable save (future version, corruption, oversize): quarantine
      // the raw bytes before the mount-time save overwrites the main key
      // with a fresh profile, so progress stays recoverable by hand. If
      // even the quarantine copy cannot land, saveProgress refuses to
      // overwrite the main key until it can (unquarantinedRaw).
      unquarantinedRaw = quarantineSave(raw) ? null : raw;
    }
    return parsed ? startWeek(parsed) : initialProgress();
  } catch {
    return initialProgress();
  }
}

export function saveProgress(progress: Progress) {
  // A stringify throw (circular junk riding in an unknown field) must
  // report "not saved" through the indicator, not escape into the
  // caller's commit and abort the tap that triggered the save.
  let serialized: string;
  try { serialized = JSON.stringify(progress); } catch { return false; }
  if (typeof serialized !== "string") return false;
  // Never write a save parseProgress would reject for size on the next
  // launch: an oversize profile (near-limit import whose nested fields
  // survived sanitize) written over the main key came back as an
  // unreadable save, quarantined, with a fresh profile in its place.
  // Refusing keeps the previous readable save intact and turns the saved
  // indicator off instead of destroying progress at reload time.
  if (serialized.length > MAX_DATA_SIZE) return false;
  let current: string | null;
  try { current = localStorage.getItem(STORAGE_KEY); } catch {
    // A failed read is not an empty slot: writing anyway would bypass
    // the unseen-write guard below exactly when storage is misbehaving
    // (transient blocked read, another tab's save unreadable), clobbering
    // a save this tab cannot prove it has seen. Refuse; the saved
    // indicator turns off and the next commit / resurface retries.
    return false;
  }
  if (current && current === unquarantinedRaw && current !== serialized) {
    // The unreadable save from load still has no quarantine copy (quota
    // at load). Retry the copy now; until it lands, overwriting the main
    // key with this tab's profile would destroy the only copy. The saved
    // indicator turns off, and Profile's slot panel / export remain the
    // recovery path once space is freed.
    if (!quarantineSave(current)) return false;
    unquarantinedRaw = null;
  }
  // lastSeenRaw === undefined (load's read threw, or save ran before any
  // load) is also "never saw it": exempting it let a transient blocked
  // read at mount overwrite the real save with the fresh profile once
  // storage answered again. A genuinely fresh install reads null at
  // load, so refusing here costs nothing -- App's resurface re-read
  // adopts the stored save and saving resumes.
  if (current && current !== lastSeenRaw && current !== serialized) {
    // A write this tab never saw: another tab (possibly a newer build)
    // saved after this tab's state diverged, and its storage event has
    // not landed -- or was missed while this tab was frozen / in the
    // back-forward cache, the normal mobile case. Overwriting it with
    // this tab's stale whole profile used to silently roll back every
    // answer the other tab recorded. Refuse instead: App adopts the
    // stored save on the storage event / focus / pageshow re-read, so
    // this tab reconciles to the newer state and saving resumes. An
    // unparseable unseen write is also quarantined first. Losing this
    // tab's one in-flight commit beats losing the other tab's session.
    // markSeen=false: validating the unseen write must not mark it seen,
    // or the next save would pass this guard and clobber it.
    const parseable = parseProgress(current, false) !== null;
    if (!parseable) quarantineSave(current);
    return false;
  }
  try {
    localStorage.setItem(STORAGE_KEY, serialized);
    lastSeenRaw = serialized;
    return true;
  } catch (error) {
    // Quota: a quarantined unreadable save can be megabytes and block
    // every current save forever. Current progress outranks the
    // quarantined copy -- drop it and retry once. Non-quota failures
    // (blocked storage) keep the quarantine intact.
    if (!isQuotaError(error)) return false;
    // Cheapest stage first: the slot meta records are display-only, and
    // freeing them is sometimes exactly the headroom a growing save
    // needs -- evicting the quarantine copy before trying this destroyed
    // the only copy of an unreadable save for a few dozen bytes.
    try {
      localStorage.removeItem(SAVE_SLOTS.quarantine.metaKey);
      localStorage.removeItem(SAVE_SLOTS.backup.metaKey);
      localStorage.setItem(STORAGE_KEY, serialized);
      lastSeenRaw = serialized;
      return true;
    } catch { /* still full: fall through to the quarantine decision */ }
    // Only evict a slot when freeing it can plausibly make room: when
    // other origin data fills the quota, deleting the quarantine and
    // then the backup still left the save unwritten -- both recovery
    // copies destroyed for nothing. The net growth of the main save is
    // an upper bound on the space that must be freed, not the amount
    // itself: the quota excess is growth minus whatever headroom the
    // origin had, so a backup smaller than the growth can still cover
    // the excess (growth 15, headroom 10, backup 10: freeing the backup
    // fits, but the old evictable<growth guard refused and every save
    // failed forever). In that uncertain band sacrifice only the
    // pre-restore backup -- the undo copy of a confirmed restore/import,
    // which current progress outranks -- and keep the quarantine, which
    // may be the only copy of an unreadable profile. If the backup
    // alone does not make room, report the failure with the quarantine
    // intact instead of destroying both copies on a guess.
    const requiredFree = Math.max(0, serialized.length - (current?.length ?? 0));
    const quarantineLength = readSaveSlot("quarantine")?.length ?? 0;
    const backupLength = readSaveSlot("backup")?.length ?? 0;
    const evictable = progress.played === 0 ? 0 : quarantineLength + backupLength;
    if (evictable < requiredFree) {
      if (progress.played > 0 && backupLength > 0) {
        try {
          localStorage.removeItem(SAVE_SLOTS.backup.key);
          localStorage.removeItem(SAVE_SLOTS.backup.metaKey);
          localStorage.setItem(STORAGE_KEY, serialized);
          lastSeenRaw = serialized;
          return true;
        } catch { return false; }
      }
      return false;
    }
    // When the pre-restore backup alone frees enough room, evict it
    // first and keep the quarantine: the backup is the undo copy of a
    // restore/import the user already confirmed, while the quarantine
    // may be the only copy of an unreadable (future-version) profile
    // nobody has resolved yet. Deleting quarantine first destroyed it
    // even when the backup would have sufficed on its own.
    if (progress.played > 0 && quarantineLength > 0 && backupLength >= requiredFree && backupLength > 0) {
      try {
        localStorage.removeItem(SAVE_SLOTS.backup.key);
        localStorage.removeItem(SAVE_SLOTS.backup.metaKey);
        localStorage.setItem(STORAGE_KEY, serialized);
        lastSeenRaw = serialized;
        return true;
      } catch { /* still full: fall through to the quarantine decision */ }
    }
    // Exception: a brand-new profile (the fresh start after an unreadable
    // save was quarantined, or a just-imported empty save) must not evict
    // that quarantine copy -- parseable or not, it may be the only
    // remaining copy of the real progress (when it duplicates the main
    // key, evicting it and then overwriting main destroys both), and the
    // fresh profile has nothing to lose by waiting until the user
    // exports/clears the slot from Profile. A profile with real answers
    // still outranks it.
    if (progress.played === 0 && readSaveSlot("quarantine")) return false;
    try {
      localStorage.removeItem(SAVE_SLOTS.quarantine.key);
      localStorage.removeItem(SAVE_SLOTS.quarantine.metaKey);
      localStorage.setItem(STORAGE_KEY, serialized);
      lastSeenRaw = serialized;
      return true;
    } catch { /* still full: fall through to the backup decision */ }
    // Last stage: the pre-restore backup slot. With no quarantine to
    // evict, a large backup alone blocked every save forever (saved
    // indicator off, progress only in memory) even though current
    // progress with real answers outranks the undo copy the same way it
    // outranks quarantine. An empty profile evicts neither slot: the
    // backup may be the only copy of the progress it replaced.
    if (progress.played === 0) return false;
    try {
      localStorage.removeItem(SAVE_SLOTS.backup.key);
      localStorage.removeItem(SAVE_SLOTS.backup.metaKey);
      localStorage.setItem(STORAGE_KEY, serialized);
      lastSeenRaw = serialized;
      return true;
    } catch {
      return false;
    }
  }
}

async function readBytes(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_DATA_SIZE) {
        await reader.cancel();
        throw new Error("Save code exceeds size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// Pipe bytes through a (de)compression stream without Blob.stream(),
// which older Safari lacks even where CompressionStream exists: the
// old form threw there and export failed outright instead of falling
// back to a plain code. readBytes still caps the output size, which
// is what bounds a gzip-bomb save code on decode.
async function transformBytes(bytes: Uint8Array, stream: TransformStream<Uint8Array, Uint8Array>) {
  const writer = stream.writable.getWriter();
  const writing = (async () => { await writer.write(bytes); await writer.close(); })()
    .catch(() => { /* readBytes surfaces the stream error */ });
  try {
    return await readBytes(stream.readable);
  } finally {
    void writing;
  }
}

export async function encodeSaveCode(progress: Progress) {
  const bytes = new TextEncoder().encode(JSON.stringify(progress));
  if (typeof CompressionStream !== "undefined") {
    try {
      const compressed = await transformBytes(bytes,
        new CompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>);
      return `MA1Z.${base64Url(compressed)}`;
    } catch { /* plain code below: larger, but every build can read it */ }
  }
  return `MA1.${base64Url(bytes)}`;
}

export async function decodeSaveCode(code: string) {
  // Strip ALL whitespace, not just the ends: a save code relayed through
  // a chat/notes app or copied from a wrapped display often arrives with
  // line breaks (or spaces) inside it, and the strict regex then
  // rejected a perfectly intact code as 無效. Whitespace is never part
  // of a code, so removing it cannot change what a valid code decodes to.
  const clean = code.replace(/\s+/g, "");
  if (clean.length > Math.ceil(MAX_DATA_SIZE * 4 / 3) + 6) return null;
  const matched = /^MA1(Z?)\.([A-Za-z0-9_-]+)$/.exec(clean);
  if (!matched) return null;
  try {
    const bytes = Uint8Array.from(atob(matched[2].replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
    const data = matched[1]
      ? await transformBytes(bytes,
          new DecompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>)
      : bytes;
    return parseProgress(new TextDecoder("utf-8", { fatal: true }).decode(data), false);
  } catch {
    return null;
  }
}

// --- Quarantine / pre-restore backup slots (Profile UI) -----------------
// Nothing here runs automatically: listing, exporting, restoring and
// clearing a slot all happen only from an explicit tap in Profile, and a
// restore never overwrites current progress until the slot has parsed
// (full migrate + sanitize via parseProgress) AND the current progress
// has been backed up and read back intact.

export interface SaveSlotInfo {
  slot: SaveSlotId;
  exists: boolean;
  /** UTF-8 size of the stored raw save. */
  bytes: number;
  /** When the slot was written; null for slots predating meta records. */
  writtenAt: number | null;
  /** True when this build can parse (migrate + sanitize) the slot. */
  parseable: boolean;
  /** True when the slot bytes are exactly the current main save. */
  sameAsCurrent: boolean;
  summary: { played: number; wins: number; mmr: number; day: string } | null;
}

function readSaveSlot(slot: SaveSlotId): string | null {
  try {
    return localStorage.getItem(SAVE_SLOTS[slot].key);
  } catch {
    return null;
  }
}

export function saveSlotInfo(slot: SaveSlotId): SaveSlotInfo {
  const raw = readSaveSlot(slot);
  if (!raw) return { slot, exists: false, bytes: 0, writtenAt: null, parseable: false, sameAsCurrent: false, summary: null };
  let writtenAt: number | null = null;
  try {
    const meta: unknown = JSON.parse(localStorage.getItem(SAVE_SLOTS[slot].metaKey) ?? "null");
    if (record(meta) && integer(meta.at, 0, MAX_TIMESTAMP)) writtenAt = meta.at;
  } catch { /* meta is display-only */ }
  let sameAsCurrent = false;
  try {
    sameAsCurrent = localStorage.getItem(STORAGE_KEY) === raw;
  } catch { /* blocked storage */ }
  const parsed = parseProgress(raw, false);
  return {
    slot, exists: true, bytes: new TextEncoder().encode(raw).length, writtenAt,
    parseable: parsed !== null, sameAsCurrent,
    summary: parsed ? { played: parsed.played, wins: parsed.wins, mmr: parsed.mmr, day: parsed.day } : null,
  };
}

/** Raw slot bytes for export; null when the slot is empty. */
export function saveSlotRaw(slot: SaveSlotId): string | null {
  return readSaveSlot(slot);
}

/** Sanitized progress from a slot, or null when unparseable/empty. */
export function parseSaveSlot(slot: SaveSlotId): Progress | null {
  return parseProgress(readSaveSlot(slot), false);
}

/**
 * True when the main save holds a write this tab never saw (another tab
 * saved after this tab's state diverged and the storage event has not
 * landed, the frozen/back-forward-cache case). Backing this tab's stale
 * "current" up then would overwrite the undo slot with progress that is
 * not what is actually stored, and the import/restore save that follows
 * is refused by saveProgress's unseen-write guard anyway -- so the only
 * lasting effect was destroying the previous backup. Refuse until App's
 * resurface re-read adopts the stored save; saving then resumes.
 */
function unseenMainSave(currentRaw: string) {
  try {
    const main = localStorage.getItem(STORAGE_KEY);
    return !!main && main !== lastSeenRaw && main !== currentRaw;
  } catch {
    // A failed read cannot prove the stored save is the one this tab
    // saw; treating it as "seen" let the backup write proceed (and the
    // import overwrite the undo slot) while the main save was unreadable.
    return true;
  }
}

/** Slot read that distinguishes "empty" from "storage threw": the
 *  backup/restore paths must not treat a failed read as an empty slot
 *  and overwrite a backup they could not see. */
function readSaveSlotStrict(slot: SaveSlotId): string | null {
  return localStorage.getItem(SAVE_SLOTS[slot].key);
}

/**
 * Whole-progress equality except tab (the one field a restore/import
 * legitimately changes), key order normalised. Byte equality is not
 * enough: after a restore the main save is the slot content
 * re-serialized (tab forced, fields reordered), and restoring/importing
 * the same content again would back that progress up over the undo
 * copy. A field subset is not enough either: it refused restores that
 * differed only in equipped skins, the in-progress round or settings,
 * which are exactly what a user restoring a slot may want back.
 */
export function sameProgressCore(a: Progress, b: Progress) {
  const stable = (value: unknown): unknown => Array.isArray(value)
    ? value.map(stable)
    : record(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
      : value;
  const core = (p: Progress) => JSON.stringify(stable({ ...p, tab: undefined }));
  return core(a) === core(b);
}

/**
 * Back the current progress up into the pre-restore slot before a
 * save-code import overwrites it, mirroring restoreSaveSlot: importing
 * the wrong code used to be the one irreversible overwrite in the app.
 * An empty profile never replaces an existing backup (the undo copy of
 * real progress outranks a fresh start). A non-ok result means the
 * backup could not land and the import must not proceed; "unseen" is
 * the cross-tab case (another tab saved first), which the UI must not
 * misreport as a quota failure.
 */
export type BackupBeforeImportResult =
  | { ok: true }
  | { ok: false; reason: "unseen" | "backup-failed" };

export function backupProgressBeforeImport(current: Progress): BackupBeforeImportResult {
  let raw: string;
  try { raw = JSON.stringify(current); } catch { return { ok: false, reason: "backup-failed" }; }
  let existing: string | null;
  try { existing = readSaveSlotStrict("backup"); } catch { return { ok: false, reason: "backup-failed" }; }
  if (existing === raw) return { ok: true };
  if (current.played === 0 && existing) return { ok: true };
  if (unseenMainSave(raw)) return { ok: false, reason: "unseen" };
  try {
    writeSaveSlot("backup", raw);
    return readSaveSlotStrict("backup") === raw ? { ok: true } : { ok: false, reason: "backup-failed" };
  } catch {
    return { ok: false, reason: "backup-failed" };
  }
}

export type RestoreSlotResult =
  | { ok: true; progress: Progress; backedUp: boolean }
  | { ok: false; reason: "missing" | "unparseable" | "same" | "unseen" | "backup-failed" };

/**
 * Prepare a user-confirmed restore: parse the slot first (failure leaves
 * current progress untouched), then back the current progress up into the
 * backup slot and verify the readback before handing the restored
 * progress to the caller to import. Restoring from the backup slot
 * itself swaps: the slot is overwritten with the pre-restore current
 * progress only after its own contents have parsed, so the restore can
 * be undone by restoring the backup slot again. The quarantine slot is
 * kept after a restore; clearing it stays a separate explicit action.
 */
export function restoreSaveSlot(slot: SaveSlotId, current: Progress): RestoreSlotResult {
  let raw: string | null;
  try { raw = readSaveSlotStrict(slot); } catch { return { ok: false, reason: "backup-failed" }; }
  if (!raw) return { ok: false, reason: "missing" };
  const parsed = parseProgress(raw, false);
  if (!parsed) return { ok: false, reason: "unparseable" };
  let currentRaw: string;
  try { currentRaw = JSON.stringify(current); } catch { return { ok: false, reason: "backup-failed" }; }
  if (raw === currentRaw || sameProgressCore(parsed, current)) return { ok: false, reason: "same" };
  if (unseenMainSave(currentRaw)) return { ok: false, reason: "unseen" };
  // An empty current profile never replaces the backup slot when
  // restoring from quarantine (mirrors backupProgressBeforeImport):
  // the fresh start after a quarantined save used to overwrite the
  // undo copy of real progress with the empty profile, and created a
  // useless empty backup when none existed. Restoring the backup slot
  // itself still swaps, empty or not, so it can be undone the same way.
  if (slot !== "backup" && current.played === 0) return { ok: true, progress: parsed, backedUp: false };
  try {
    writeSaveSlot("backup", currentRaw);
    if (readSaveSlotStrict("backup") !== currentRaw) return { ok: false, reason: "backup-failed" };
  } catch {
    return { ok: false, reason: "backup-failed" };
  }
  return { ok: true, progress: parsed, backedUp: true };
}

/** Remove a slot and its meta; true when the slot is gone afterwards. */
export function clearSaveSlot(slot: SaveSlotId): boolean {
  try {
    localStorage.removeItem(SAVE_SLOTS[slot].key);
  } catch {
    return readSaveSlot(slot) === null;
  }
  // Meta removal failing after the slot itself is gone must not report
  // failure: the UI would tell the user the clear did not happen while
  // the slot is already deleted.
  try { localStorage.removeItem(SAVE_SLOTS[slot].metaKey); } catch { /* display-only */ }
  return readSaveSlot(slot) === null;
}
