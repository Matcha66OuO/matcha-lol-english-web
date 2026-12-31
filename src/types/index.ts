export type Tier = 1 | 2 | 3 | 4 | 5 | 6;
// "A1" marks the starter questions, rated below the 450 bank (V2.18).
export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type Topic = "職場辦公" | "商務合約" | "財務金融" | "行銷營運" | "人資管理" | "旅遊交通" | "日常溝通" | "文法搭配";
export type Triple = [string, string, string];
// promptZh: the sentence in Chinese, shown when a beginner asks for a hint.
type Explanation = { optionNotes?: Record<string, string>; completed?: string; gloss?: string; promptZh?: string };
export type Grammar = Explanation & { prompt: string; answer: string; distractors: Triple; note: string };
export type GrammarItem = Grammar & { id: string; term: string; cefr: Cefr; tier: Tier; cat: string; topic: Topic; part: 5 | 6 };
export type Part2Item = Explanation & {
  id: string; question: string; questionZh: string; answer: string; distractors: [string, string];
  note: string; cefr: Cefr; tier: Tier; trap: string; topic: Topic;
};
export type ParaphraseItem = Grammar & { id: string; term: string; cefr: Cefr; tier: Tier; topic: Topic };
export type WordSkill = "詞彙搭配" | "詞形變化" | "同義反義" | "情境填空" | "文法弱點";
export type WordSkillItem = Grammar & { id: string; skill: WordSkill; term: string; cefr: Cefr; tier: Tier; topic: Topic };
export type PassageItem = Explanation & {
  id: string; kind: "listening" | "reading"; cefr: Cefr; tier: Tier; topic: Topic; skill: string;
  // Companion questions (questionIndex > 1) omit the text in JSON and
  // inherit it from the set's first question during bank loading, so a
  // passage is stored once and cannot drift between its questions.
  passage?: string; passage2?: string; crossDocument?: boolean; passageZh?: string; question: string; answer: string; distractors: Triple; note: string;
  // Optional so older data/saves stay valid: questions sharing a groupId
  // form one TOEIC-style passage set, asked in questionIndex order.
  groupId?: string; questionIndex?: number; questionCount?: number;
  // Full exam-length set. Served only once the estimate reaches gold level.
  long?: boolean;
  // One paragraph longer than a short notice, for platinum to diamond readers.
  medium?: boolean;
};
export type VocabRow = [word: string, ipa: string, pos: string, zh: string, cefr: Cefr, topic: Topic, src: string, tier: Tier];
export type StudyItem = Explanation & {
  id: string;
  term: string;
  ipa?: string;
  pos?: string;
  frequency?: number;
  general?: boolean;
  zh: string;
  tier: Tier;
  cefr: Cefr;
  topic: Topic;
  exampleEn?: string;
  collocation?: string;
  exampleZh?: string;
  // An example that only illustrates the answer once it is known (V2.32).
  // Kept apart from exampleEn, which also puts a word in the spelling deck and
  // among the words the beginner village may teach.
  usage?: { en: string; zh: string };
  // The question's own sentence in Chinese, shown once it is answered. Kept
  // apart from promptZh, which a beginner may ask to see before answering.
  sentenceZh?: string;
  // Part 2 only: the correct reply in Chinese.
  replyZh?: string;
  tip?: string;
  clozeEn?: string;
  distractorsEn?: Triple;
  distractorsZh?: Triple;
  grammar?: Grammar;
  part2?: Part2Item;
  paraphrase?: ParaphraseItem;
  wordSkill?: WordSkillItem;
  passage?: PassageItem;
  part?: 5 | 6;
  archived?: true;
  // Written for the step between the starters and the bank (toeicBridge.json).
  bridge?: true;
  // The rank a later addition was written for (toeicMore.json).
  rank?: RankId;
  // Starter phrases and short sentences: read the English, pick the Chinese.
  phrase?: "phrase" | "sentence";
};

export type RankId = "iron" | "bronze" | "silver" | "gold" | "platinum" | "emerald" | "diamond" | "master" | "grandmaster" | "challenger";
export type RankDefinition = {
  id: RankId;
  zh: string;
  en: string;
  mmr: number;
  tier: Tier;
  cefr: string;
  toeic: string;
  light: string;
  mid: string;
  deep: string;
  cut: string;
  wings: string;
};
export type PromotionSeries = { lostFirst?: boolean; active: boolean; wins: number; losses: number; targetStep: number };
export type Rank = { step: number; lp: number; zeroLosses: number; promo: PromotionSeries | null };
export type RankView = { info: RankDefinition; division: string; lp: number; group: Tier; position: number };
export type QuestionMode = "enZh" | "zhEn" | "cloze" | "grammar" | "paraphrase" | "part2" | "part34" | "reading7" | "wordSkill";
export type Mode = "mixed" | QuestionMode | "revenge";
export type Tab = "ranked" | "placement" | "cat" | "cards" | "profile";
export type Accent = "US" | "UK" | "AU" | "CA" | "AUTO";
// A rank id asks for questions at that rank's level (V2.29). The numbers are the
// bank tiers older saves may still hold.
export type Difficulty = "auto" | Tier | RankId;
export type Rating = 1 | 3 | 4 | 5;
export type DailyGoal = 10 | 15 | 20 | 30;
export type Counts = { wins: number; total: number };
export type Srs = { due: number; ease: number; interval: number; reps: number; reviews: number };
export type ItemProgress = Counts & { run: number; srs?: Srs };
// hinted: answered with help, so it says less about the player's level.
// view: a beginner word asked with pictures to pick from, or only heard (engine/route.ts).
export type Challenge = { view?: "picture" | "sound"; hinted?: boolean; practiceTurn?: number; tag?: "review" | "challenge"; id: string; mode: QuestionMode; options: string[]; answer: string };
export type PlacementAnswer = { id: string; mode: QuestionMode; correct: boolean };
// prior: the level the player picked before starting; absent = not sure.
export type PlacementRun = { prior?: number; startedAt?: number; probe: number; answers: PlacementAnswer[]; question: Challenge; picked: number | null };
// answered (optional in old saves): lifetime answers when this run finished.
export type PlacementResult = { date: number; mmr: number; rank: Rank; answers: PlacementAnswer[]; answered?: number };
export type Match = PlacementAnswer & { responseMs?: number; revenge: boolean; delta: number; at: number };
export type RankedFeedback = {
  picked: number; delta: number; bonusStreak: number; protected: boolean; shieldUsed: boolean;
  promotion: string; timedOut: boolean; responseMs: number;
};
// pausedAt is optional so saves written before background-pause support (and
// by older builds reading newer saves, which ignore unknown fields) stay valid
// under the same localStorage key. While set, the round clock is frozen:
// startedAt/timedFrom are shifted forward by the hidden span on resume.
// listeningPlays is optional for old saves: it persists the 990 mock's
// two-play listening budget across tab switches and PWA relaunches, which
// component state alone reset every time QuestionCard unmounted.
export type RankedRound = { question: Challenge; feedback: RankedFeedback | null; startedAt: number | null; timedFrom: number | null; pausedAt?: number | null; listeningPlays?: number; hinted?: boolean };
// weaknessLabel is optional for old saves: it targets one diagnosed
// weakness (grammar point, question type or topic) in revenge drills.
export type Queue = { difficulty: Difficulty; mode: Mode; topic: Topic | "all"; grammarCat?: string | "all"; revengeIds?: string[]; weaknessLabel?: string };
export type MatchAnswer = PlacementAnswer & { delta: number; responseMs: number; cat?: string };
// nonce/mock are optional for old saves: nonce seeds the AI's per-match
// rolls, mock snapshots whether this match was a 990 mock at completion so
// toggling the mode afterwards cannot relabel the summary.
export type Earnings = { coins: number; score: number; unlocks: string[]; xp?: number; hit?: number; levels?: SkillKey[] };
// village: this match is played in the beginner village (engine/village.ts).
// lesson: the words shown before its first question, lessonDone once read.
// shortOnly: the player passed on a text, so the rest of the match is short.
// theme: the everyday theme its words come from, stars the ones it just earned (engine/route.ts).
// readingLp: the LP its reading answers added.
export type MatchRun = { shortOnly?: boolean; readingLp?: number; village?: boolean; theme?: string; stars?: number; catchUp?: number; lesson?: string[]; lessonDone?: boolean; earnings?: Earnings; length?: 5 | 7; pendingLp?: boolean; answers: MatchAnswer[]; firstWinBonus: number; opponentId?: string; nonce?: string; mock?: boolean; mockValid?: boolean };
export type DuelStats = { matches: number; wins: number; losses: number; draws: number; bestScore: number; bossWins: string[]; lastMatchKey?: string };
export type Inventory = string[];
// The daily shop: the last day it was stocked and what was on the shelf, what the
// player is waiting for, and every coin spent there. See engine/shop.ts.
export type Shop = { day: string; items: string[]; spent: number; wish?: { id: string; day: string } };
export type Equipped = { title: string; frame: string; badges: string[];
  // Skin slots are optional so pre-skin saves stay valid under the same key.
  avatar?: string; cardSkin?: string; theme?: string; victory?: string; soundPack?: string };
export type AchievementState = Record<string, number>;
export type Skill = "vocabulary" | "grammar" | "workplace" | "context";
export type Skills = Record<Skill, Counts>;
export type CustomCard = { word: string; meaning: string; example: string; srs?: Srs };
export type Ability = "vocab" | "grammar" | "reading" | "listening" | "paraphrase";
// Play diary for the trial: answers per local day, and [time, correct,
// questions, 1 win / 0 draw / -1 loss] per match. See engine/playLog.ts.
export type PlayLog = { since: number; whole: boolean; placed: [started: number, finished: number];
  days: Record<string, number>; matches: [at: number, correct: number, length: number, result: number][] };
// Matcha the cat, who is also the account level. `claimed` is the highest level
// whose reward was taken; `today` is the experience earned on `day` before the
// daily limit. See engine/growth.ts.
export type GrowthWear = { form?: number; outfit?: string; hat?: string; neck?: string; fur?: string; scene?: string };
export type Growth = { xp: number; claimed: number; kept: number; day: string; today: number; wear: GrowthWear };
// This week's fight with the monthly boss. `today` is the damage dealt on `day` before the
// daily limit, `chests` the wins not opened yet, `opened` the last week whose
// chest was. See engine/boss.ts.
export type BossRun = { key: string; id: string; hurt: number; day: string; today: number; opened: string;
  chests: { key: string; id: string }[];
  // Days on which something was added. Absent in a run from before V2.35.
  days?: number };
// The best single tries, for the hardest goal of a mode (V2.35). `drill` and
// `read` are right answers in a row, each with the row under way; `hunt` is the
// fewest days the weekly chest was filled in, `siege` the most weeks in a row.
export type Records = { drill?: number; drillRun?: number; read?: number; readRun?: number; hunt?: number; siege?: number; siegeRun?: number };
// The reading mode (V2.50). `level` is the TOEIC score of the texts it picks,
// `run` the right (or, below zero, wrong) answers in a row that count towards
// the next move, `at` the end of the last text, `open` the text left half-way.
export type ReadingAnswer = { id: string; correct: boolean; gold: number; picked?: string };
export type ReadingState = { level: number; run: number; at: number; open?: { id: string; answers: ReadingAnswer[] } };
// 單字亂鬥. `paid` counts the right answers that ever earned something, `today`
// the ones on `day`, `filed` the misses sent to the reviews that day. `best` and
// `combo` are records, `recent` the last words seen. See engine/brawl.ts.
export type BrawlRecord = { best: number; combo: number; rounds: number; paid: number; day: string; today: number; filed: number; recent: string[] };
// One finished mock exam. `right` and `parts` count correct answers, per section
// and per Part 1 to 7; the score ranges are kept as they were shown. See engine/exam.ts.
export type ExamRecord = { form: string; at: number; right: [number, number]; answered: [number, number]; parts: number[];
  total: [number, number]; listening: [number, number]; reading: [number, number] };
// 魔王對決. One try per boss and week (or month): `key` says which one, and until
// `over` it can be picked up again where it stopped. `word` and `line` are how far
// this save has come through the boss's questions, so they carry over to the next.
export type KingTry = { key: string; hp: number; hearts: number; asked: number; right: number; combo: number; best: number;
  breaks: number; word: number; line: number; missed: string[]; over?: "win" | "lose" };
// `wins` counts every win per boss for good, and `seals` the week each seal was
// earned. How strong they make the cat is worked out, never stored (engine/kings.ts).
export type Kings = { tries: Record<string, KingTry>; wins: Record<string, number>; seals: Record<string, string>;
  scrolls: { "100": number; "60": number; "10": number }; day: string; filed: number };
export type Progress = {
  // Absent until the first boss is fought (V2.48).
  kings?: Kings;
  // Stars already paid per everyday theme. Absent until the first one (V2.29).
  route?: Record<string, number>;
  // Newest first. Absent until the first mock exam (V2.26).
  exams?: ExamRecord[];
  // Absent until the first round (V2.22).
  brawl?: BrawlRecord;
  // Both absent before V2.20. Trophies hold the wins over each boss: they set
  // the grade of its frame.
  boss?: BossRun;
  trophies?: Record<string, { kills: number; last: string }>;
  // Finished matches against each AI opponent, for what it says afterwards.
  rivals?: Record<string, { met: number; won: number }>;
  // Absent before V2.19: those saves start from their lifetime counters.
  growth?: Growth;
  shop?: Shop;
  // Fixed when the save is created: free chests draw from it, never from the
  // nickname. Optional for saves from before V2.16.
  giftSeed?: number;
  log?: PlayLog;
  // The finished match whose results were already shown (App's match key).
  resultsSeen?: string;
  // Weak points answered correctly on one day. Display only, never paid.
  gains?: { day: string; ids: string[] };
  // Days on which the daily campaign was finished. Absent before V2.17.
  campaigns?: number;
  onboarded: boolean; targetScore: number;
  currentStreak: number; longestStreak: number; lastActiveDate: string; streakShield: boolean;
  weekly?: Weekly;
  quests: { date: string; bestCombo: number; reviews: number; claimed: number[]; duels?: number; drills?: number };
  reports: IssueReport[];
  abilities: Record<Ability, { rating: number; toeic: string; cefr: string }>;
  // 各科程度 (V2.51). Absent until the first answer after the update; see engine/skillLevel.ts.
  levels?: Partial<SkillLevels>;
  weakPoints: Record<string, { due: number; box: number }>;
  casualPlayed: number;
  casualWins: number;
  practiceTurns?: number;
  practicePaid?: Record<string, number>;
  doubleSets: number;
  // Texts in the reading mode with every question right, and the last day its
  // double gold was paid (V2.27). See engine/reading.ts.
  articlesRead: number;
  readingDay?: string;
  // How hard a text the reading mode picks, and the one left half-way (V2.50).
  // Only the reading mode moves it. See engine/reading.ts.
  reading?: ReadingState;
  // Right answers in 自由練習 itself, counted since V2.33. casualWins also
  // holds the reading mode, the mock exams and the campaign warm-up.
  drillCorrect?: number;
  records?: Records;
  talkCorrect: number;
  recallCorrect: number;
  duelStreak: number;
  bestDuelStreak: number;
  rankClimbs: number;
  masteredIds: string[];
  lastStudyId: string;
  masteredWeakPoints: number;
  weakSteps: number;
  playerName: string;
  customCards: CustomCard[];
  muted: boolean;
  version: 3;
  mmr: number;
  rank: Rank;
  streak: number;
  best: number;
  momentum: number;
  wins: number;
  played: number;
  items: Record<string, ItemProgress>;
  skills: Skills;
  grammarCats: Record<string, Counts>;
  mistakes: Record<string, number>;
  bookmarks: string[];
  day: string;
  daily: number;
  dailyStreak: number;
  lastPlayedDay: string;
  firstWinDay: string;
  demotionShield: number;
  pendingDailyLp: number;
  goal: DailyGoal;
  accent: Accent;
  sound: boolean;
  music?: boolean;
  timedMode: boolean;
  mockMode?: boolean;
  totalResponseMs: number;
  timedCount: number;
  duelLength?: 5 | 7; preferredOpponent?: string;
  matchRun: MatchRun;
  tab: Tab;
  queue: Queue;
  round: RankedRound | null;
  recent: string[];
  mixedIndex: number;
  history: Match[];
  placements: PlacementResult[];
  active: PlacementRun | null;
  duelStats?: DuelStats;
  coins?: number;
  peakStep?: number;
  // Rank rewards already handed over. Absent in saves from before V2.14,
  // which keep everything up to their peak.
  roadStep?: number;
  inventory?: Inventory;
  equipped?: Equipped;
  achievements?: AchievementState;
  claimed?: string[];
  chestPity?: number;
};
export type IssueReport = { id: string; mode: QuestionMode; issue: string; note: string; timestamp: number };

// The four skills a player sees a colour for. `band` is the colour, `top` the best
// one shown so far (-1 before the first) and `at` when that was reached.
export type SkillKey = Exclude<Ability, "paraphrase">;
export type SkillLevel = { rating: number; spread: number; answers: number; band: number; top: number; at?: number };
export type SkillLevels = Record<SkillKey, SkillLevel>;

export type Weekly = {
  key: string;
  wins: number;
  played: number;
  mastered: number;
  steps: number;
  matches: number;
  recall: number;
  campaigns: number;
  score: number;
  step: number;
  claimed: number[];
  chest: boolean;
};
