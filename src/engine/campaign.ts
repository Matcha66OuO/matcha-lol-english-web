import { ITEM_BY_ID } from "../data/wordBank";
import { dayNumber, emptyQuests, latestDay, localDay } from "./activity";
import { MASTERY_STEPS } from "./srsEngine";
import type { Progress } from "../types";

// The one thing to do today: a short review, then one ranked match.
export const CAMPAIGN_GOLD = 60;
export const CAMPAIGN_REVIEWS = 5;
export const CAMPAIGN_CLAIM = 3;

function startOfDay(at: number) {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

// Items closest to being mastered come first, then the longest overdue.
// Finishing them matters more than touching every miss once.
function due(p: Progress, at: number) {
  return Object.entries(p.weakPoints)
    .filter(([id, point]) => {
      const item = ITEM_BY_ID.get(id);
      return !!item && point.due <= at && !(p.muted && (item.part2 || item.passage?.kind === "listening"));
    })
    .sort(([, a], [, b]) => b.box % MASTERY_STEPS - a.box % MASTERY_STEPS || a.due - b.due);
}

export function reviewSet(p: Progress, at = Date.now(), size = CAMPAIGN_REVIEWS) {
  return due(p, at).slice(0, size).map(([id]) => id);
}

export function campaign(p: Progress, at = Date.now()) {
  const today = localDay(at);
  const quests = p.quests.date === today ? p.quests : emptyQuests(today);
  // Misses from today's own matches belong to tomorrow's warm-up: they must
  // not reopen a review step the player has already passed.
  const carried = due(p, at).filter(([, point]) => point.box > 0 || point.due < startOfDay(at)).length;
  const goal = Math.min(CAMPAIGN_REVIEWS, quests.reviews + carried);
  const reviews = Math.min(goal, quests.reviews);
  const reviewed = reviews >= goal;
  const battled = (quests.duels ?? 0) > 0;
  return { reviews, goal, reviewed, battled, complete: reviewed && battled,
    credited: quests.claimed.includes(CAMPAIGN_CLAIM),
    step: !reviewed ? "review" as const : !battled ? "battle" as const : "done" as const };
}

// Paid once per calendar day, on the answer that completes it.
export function creditCampaign(p: Progress, at = Date.now()): Progress {
  const { complete, credited } = campaign(p, at);
  if (!complete || credited || p.quests.date !== localDay(at) || dayNumber(localDay(at)) < latestDay(p)) return p;
  return { ...p, coins: (p.coins ?? 0) + CAMPAIGN_GOLD, campaigns: (p.campaigns ?? 0) + 1,
    quests: { ...p.quests, claimed: [...p.quests.claimed, CAMPAIGN_CLAIM] } };
}

// How much of the backlog comes back tomorrow, for the closing hook.
export function dueTomorrow(p: Progress, at = Date.now()) {
  const end = new Date(startOfDay(at));
  end.setDate(end.getDate() + 2);
  return due(p, end.getTime() - 1).length;
}
