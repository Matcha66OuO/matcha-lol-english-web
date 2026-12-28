import type { Rank, RankDefinition, RankView, Tier } from "../types";

// The one table that ties a rank to an ability, a TOEIC range and, through
// rankOfRating, to every question (V2.29). `mmr` is where the lower end of the
// TOEIC range falls on the ability scale (predictedScore.ts); test-v229 checks
// that the two still agree. The ids are the old metal names and stay: they are
// in saves, achievements and collectibles. `tier` is the bank tier that fits.
export const RANKS: RankDefinition[] = [
  { id: "iron", zh: "奶貓", en: "Kitten", mmr: 100, tier: 1, cefr: "A1", toeic: "100–249", light: "#ded4ca", mid: "#9a8580", deep: "#423736", cut: "M50 23 64 33 63 48 50 60 37 48 36 33Z", wings: "M42 50 19 36 10 38 23 56 40 64 50 76 60 64 77 56 90 38 81 36 58 50Z" },
  { id: "bronze", zh: "街貓", en: "Alley Cat", mmr: 400, tier: 1, cefr: "A2", toeic: "250–399", light: "#ffc798", mid: "#c27c50", deep: "#5b3029", cut: "M50 19 63 30 67 43 50 61 33 43 37 30Z", wings: "M43 47 28 36 10 28 17 45 27 51 23 56 40 65 50 76 60 65 77 56 73 51 83 45 90 28 72 36 57 47Z" },
  { id: "silver", zh: "獵貓", en: "Hunter Cat", mmr: 545, tier: 1, cefr: "A2", toeic: "400–499", light: "#eef7ff", mid: "#96acc5", deep: "#435167", cut: "M50 18 66 34 62 49 50 63 38 49 34 34Z", wings: "M43 46 25 28 7 24 16 44 31 51 19 54 39 65 50 76 61 65 81 54 69 51 84 44 93 24 75 28 57 46Z" },
  { id: "gold", zh: "劍貓", en: "Blade Cat", mmr: 745, tier: 2, cefr: "A2+", toeic: "500–599", light: "#fff0ab", mid: "#dbab49", deep: "#725031", cut: "M50 14 68 30 69 43 50 64 31 43 32 30Z", wings: "M42 45 23 24 5 20 10 38 23 46 12 47 25 60 40 64 50 77 60 64 75 60 88 47 77 46 90 38 95 20 77 24 58 45Z" },
  { id: "platinum", zh: "騎士貓", en: "Knight Cat", mmr: 1000, tier: 2, cefr: "B1", toeic: "600–699", light: "#d7fff4", mid: "#72c5c5", deep: "#326373", cut: "M50 10 67 28 71 42 60 57 50 65 40 57 29 42 33 28Z", wings: "M42 45 25 24 6 14 13 37 29 47 14 48 25 63 41 66 50 78 59 66 75 63 86 48 71 47 87 37 94 14 75 24 58 45Z" },
  { id: "emerald", zh: "將軍貓", en: "General Cat", mmr: 1200, tier: 3, cefr: "B1+", toeic: "700–784", light: "#d3ffbe", mid: "#54c99a", deep: "#22625c", cut: "M50 9 67 23 73 38 62 54 50 65 38 54 27 38 33 23Z", wings: "M42 42 27 21 7 12 14 34 26 44 11 43 18 56 38 66 50 79 62 66 82 56 89 43 74 44 86 34 93 12 73 21 58 42Z" },
  { id: "diamond", zh: "傳奇貓", en: "Legend Cat", mmr: 1625, tier: 4, cefr: "B2", toeic: "785–859", light: "#eff5ff", mid: "#8caaf7", deep: "#413b91", cut: "M50 7 68 23 74 38 65 53 50 67 35 53 26 38 32 23Z", wings: "M42 43 26 19 7 8 12 31 26 43 9 42 18 57 31 62 27 70 42 71 50 80 58 71 73 70 69 62 82 57 91 42 74 43 88 31 93 8 74 19 58 43Z" },
  { id: "master", zh: "大師貓", en: "Master Cat", mmr: 1940, tier: 5, cefr: "B2+", toeic: "860–914", light: "#fce9ff", mid: "#ce8ce8", deep: "#663b82", cut: "M50 6 60 17 68 19 75 37 65 54 50 68 35 54 25 37 32 19 40 17Z", wings: "M43 43 28 19 9 7 11 29 23 40 6 39 14 55 28 60 22 69 39 70 50 81 61 70 78 69 72 60 86 55 94 39 77 40 89 29 91 7 72 19 57 43Z" },
  { id: "grandmaster", zh: "貓神", en: "Cat God", mmr: 2185, tier: 5, cefr: "C1", toeic: "915–954", light: "#ffe0c5", mid: "#ed776c", deep: "#892f4b", cut: "M50 4 63 16 71 17 77 35 67 50 50 69 33 50 23 35 29 17 37 16Z", wings: "M44 43 29 18 8 5 10 27 23 39 4 35 12 53 26 60 18 69 36 71 50 82 64 71 82 69 74 60 88 53 96 35 77 39 90 27 92 5 71 18 56 43Z" },
  { id: "challenger", zh: "喵上王者", en: "Meow King", mmr: 2415, tier: 6, cefr: "C1", toeic: "955–990", light: "#fff5be", mid: "#efc06d", deep: "#674996", cut: "M50 3 58 13 69 12 77 31 69 49 50 70 31 49 23 31 31 12 42 13Z", wings: "M43 40 29 16 9 3 12 22 21 34 3 29 9 47 22 55 12 61 30 69 25 75 41 76 50 83 59 76 75 75 70 69 88 61 78 55 91 47 97 29 79 34 88 22 91 3 71 16 57 40Z" },
];

const DIVISIONS = ["IV", "III", "II", "I"] as const;

// The question bank is written in six tiers. These are the abilities each one
// was written for, whatever the ranks are called.
const TIER_STARTS = [0, 920, 1200, 1480, 2000, 2460];
export const tierOfRating = (rating: number) => TIER_STARTS.filter(start => rating >= start).length as Tier;

export function rankOfRating(rating: number): RankDefinition {
  return RANKS.findLast(rank => rating >= rank.mmr) ?? RANKS[0];
}

// The golden TOEIC certificate starts at 860, which is where this rank does.
export const GOLD_RANK = RANKS.find(({ id }) => id === "master")!;
export const MMR_MIN = 100;
// Where a save starts before anything is known about the player.
export const MMR_START = 400;
export const MMR_MAX = 2800;
// What the rank points are called on screen; saves and code still say lp.
export const POINTS = "喵力";
export const MAX_RANK_STEP = 30;
// From here on ranked matches serve reading texts; below it they stay short.
export const MASTER_STEP = 28;
// The most one win can move the rank, daily bonus included, so a division
// always takes at least two. CATCH_UP is the part a win may add because the
// player is stronger than the rank shows.
export const MAX_WIN_LP = 60;
export const CATCH_UP = 20;
export const PROMOTION_STEPS = [3, 7, 11, 15, 19, 23, 27];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function rankFromMmr(mmr: number): Rank {
  let index = RANKS.length - 1;
  while (index > 0 && mmr < RANKS[index].mmr) index -= 1;
  const lower = RANKS[index].mmr;
  const upper = RANKS[index + 1]?.mmr ?? MMR_MAX;
  const ratio = clamp((mmr - lower) / (upper - lower), 0, 1);

  if (index < 7) {
    const points = Math.floor(ratio * 399);
    return { step: index * 4 + Math.floor(points / 100), lp: points % 100, zeroLosses: 0, promo: null };
  }
  return { step: 28 + index - 7, lp: Math.floor(ratio * 100), zeroLosses: 0, promo: null };
}

export function rankView(rank: Rank): RankView {
  const index = rank.step < 28 ? Math.floor(rank.step / 4) : rank.step - 21;
  return {
    info: RANKS[index],
    division: rank.step < 28 ? DIVISIONS[rank.step % 4] : "",
    lp: rank.lp,
    group: RANKS[index].tier,
    position: rank.lp / 100,
  };
}

export function rankName(rank: RankView) {
  return [rank.info.zh, rank.division].filter(Boolean).join(" ");
}

export function playPromotion(rank: Rank, correct: boolean) {
  const promo = rank.promo!;
  const wins = promo.wins + Number(correct);
  const losses = promo.losses + Number(!correct);
  if (wins === 2) return { rank: { step: promo.targetStep, lp: 15, zeroLosses: 0, promo: null }, applied: 15 };
  if (losses === 2) return { rank: { ...rank, lp: 75, promo: null }, applied: -25 };
  return { rank: { ...rank, promo: { ...promo, wins, losses, lostFirst: promo.lostFirst ?? (promo.wins === 0 && losses === 1) } }, applied: 0 };
}

export function changeLp(rank: Rank, delta: number, shield = 0): {
  rank: Rank; applied: number; protected: boolean; shieldUsed: boolean;
} {
  if (!delta || rank.promo?.active) return { rank, applied: 0, protected: false, shieldUsed: false };
  if (delta > 0) {
    const sum = rank.lp + delta;
    if (sum >= 100 && PROMOTION_STEPS.includes(rank.step)) {
      return {
        rank: { ...rank, lp: 100, zeroLosses: 0, promo: { active: true, wins: 0, losses: 0, targetStep: rank.step + 1 } },
        applied: 100 - rank.lp, protected: false, shieldUsed: false,
      };
    }
    const promotes = sum >= 100 && rank.step < MAX_RANK_STEP;
    return {
      rank: { step: rank.step + Number(promotes), lp: promotes ? sum - 100 : Math.min(100, sum), zeroLosses: 0, promo: null },
      applied: promotes ? delta : Math.min(100 - rank.lp, delta),
      protected: false, shieldUsed: false,
    };
  }

  if (rank.lp > 0) {
    const lp = Math.max(0, rank.lp + delta);
    return { rank: { ...rank, lp, zeroLosses: 0 }, applied: lp - rank.lp, protected: false, shieldUsed: false };
  }

  if (!rank.step) return { rank, applied: 0, protected: false, shieldUsed: false };
  if (!rank.zeroLosses) return { rank: { ...rank, zeroLosses: 1 }, applied: 0, protected: true, shieldUsed: false };
  if (shield > 0) return { rank, applied: 0, protected: true, shieldUsed: true };
  return { rank: { step: rank.step - 1, lp: Math.max(0, 100 + delta), zeroLosses: 0, promo: null }, applied: delta, protected: false, shieldUsed: false };
}

export function signedLp(value: number) {
  return `${value > 0 ? "+" : ""}${value} ${POINTS}`;
}
