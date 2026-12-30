import { ITEM_BY_ID, PARAPHRASE_ITEMS, PHRASE_ITEMS, WORD_SKILL_ITEMS, WORDS, GRAMMAR_ITEMS, READING7_ITEMS, PART2_ITEMS, LISTENING34_ITEMS } from "../data/wordBank";
import { cushion, FRESH_CHOICES, freshFor, unreadSet, longUnlocked, mediumUnlocked, adaptivePool, tagged, itemMmr, levelWindow, makeQuestion, weaknessLabels } from "./adaptiveEngine";
import type { Ability, Progress, QuestionMode, Challenge, CustomCard, StudyItem } from "../types";

const reading = READING7_ITEMS.filter(item => (item.passage?.questionIndex ?? 1) === 1);
const audio = LISTENING34_ITEMS.filter(item => (item.passage?.questionIndex ?? 1) === 1);
function random<T>(pool: T[]) { return pool[Math.floor(Math.random()*pool.length)]; }
const KINDS: Record<number, [Ability, StudyItem[]][]> = {
  1: [["vocab", WORDS]], 2: [["grammar", GRAMMAR_ITEMS], ["grammar", WORD_SKILL_ITEMS]], 3: [["reading", reading]],
  4: [["listening", audio], ["listening", PART2_ITEMS]], 6: [["paraphrase", PARAPHRASE_ITEMS]],
};
function near(bank: StudyItem[], ability: Ability, p: Progress, fresh: (item: StudyItem) => boolean) {
  const { rating } = p.abilities[ability], level = rating - cushion(rating, 0);
  return bank.filter(item => !item.passage?.long && !item.passage?.medium && Math.abs(itemMmr(item) - level) <= 420 && fresh(item)).length >= FRESH_CHOICES;
}
// The mixed set skips a type with nothing new left near the player's level.
function stocked(kinds: number[], p?: Progress) {
  if (!p) return kinds;
  const fresh = freshFor(p);
  const left = kinds.filter(kind => KINDS[kind].some(([ability, bank]) => near(bank, ability, p, fresh)));
  return left.length ? left : kinds;
}
export type Exercise = Challenge & { card?: CustomCard };
export function draw(source: number, cards: CustomCard[], muted: boolean, mmr = 1000, previous?: string, weaknessLabel?:string, p?: Progress, form = 0): Exercise | null {
  function question(item: StudyItem, mode: QuestionMode) {
    const q = { ...makeQuestion(item, mode), practiceTurn: p?.practiceTurns ?? 0 };
    return p ? tagged(q, p) : q;
  }
  function pick(bank: StudyItem[], mode: QuestionMode) {
    // One draw in five goes to a full-length text once they are unlocked. The
    // mixed set keeps to short texts: the reading mode has the longer ones.
    const texts = source !== 0 || mode !== "reading7";
    const long = texts && !!p && longUnlocked(p) && Math.random() < .2 && bank.some(item => item.passage?.long && unreadSet(p)(item));
    const medium = texts && !!p && !long && mediumUnlocked(p) && Math.random() < .2 && bank.some(item => item.passage?.medium && unreadSet(p)(item));
    const pool = bank.filter(item => !!item.passage?.long === long && !!item.passage?.medium === medium);
    const eligible = pool.filter(item => item.id !== p?.active?.question.id && item.id !== p?.round?.question.id);
    const allowed = eligible.length ? eligible : pool;
    const fresh = allowed.length > 1 ? allowed.filter(item => item.id !== previous) : allowed;
    const selection = p && adaptivePool(fresh, p, mode, form);
    const candidates = selection?.candidates ?? levelWindow(fresh, mmr);
    const target = selection?.rating ?? mmr;
    // Sparse drills can fall back to the whole pool. Weight relative to
    // the closest available rating so even distant pools remain usable.
    const distance = (item: StudyItem) => Math.abs(itemMmr(item) - target);
    const nearest = candidates.reduce((best, item) => Math.min(best, distance(item)), Infinity);
    const weights = candidates.map(item => {
      const gap = distance(item);
      return gap > Math.max(520, nearest) ? 0 : Math.exp(-(gap - nearest) / (target < 800 ? 55 : 110));
    });
    let ticket = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
    for (const [index, weight] of weights.entries()) {
      ticket -= weight;
      if (ticket < 0) return candidates[index];
    }
    return candidates[0];
  }
  if (source === 5) {
    if (!cards.length) return null;
    const others = cards.filter(c => c.word !== previous);
    const pool = others.length ? others : cards;
    const due = pool.filter(c => (p?.weakPoints["custom:" + c.word]?.due ?? Infinity) <= Date.now());
    const card = random(due.length && Math.random() < .15 ? due : pool);
    const options = [card.meaning];
    const other = [...new Set(cards.map(c => c.meaning))].filter(m => m !== card.meaning);
    while (options.length < 4) {
      const meaning = other.length ? other.splice(Math.floor(Math.random()*other.length),1)[0] : random(WORDS).zh;
      if (!options.includes(meaning)) options.splice(Math.floor(Math.random()*(options.length+1)),0,meaning);
    }
    return { tag: due.includes(card) ? "review" : undefined, card, id: card.word, mode: "enZh", answer: card.meaning, options };
  }
  // Continue before mixed mode rolls a new source. Only starters enter pick().
  const passage = previous ? ITEM_BY_ID.get(previous)?.passage : undefined;
  if (passage?.groupId && (passage.questionIndex ?? 1) < (passage.questionCount ?? 1)) {
    const listening = passage.kind === "listening";
    if ((source === 0 || source === (listening ? 4 : 3)) && !(listening && muted)) {
      const bank = listening ? LISTENING34_ITEMS : READING7_ITEMS;
      const next = bank.find(item => item.passage?.groupId === passage.groupId
        && item.passage?.questionIndex === (passage.questionIndex ?? 1) + 1);
      if (next) return question(next, listening ? "part34" : "reading7");
    }
  }
  const kind = source === 4 && muted ? 1 : source || random(stocked(muted ? [1,2,3,6] : [1,2,3,4,6], p));
  if (kind === 6) return question(pick(PARAPHRASE_ITEMS, "paraphrase"), "paraphrase");
  if (kind === 4) return audio.length && Math.random()<.5 ? question(pick(audio, "part34"),"part34") : question(pick(PART2_ITEMS, "part2"),"part2");
  if (kind === 3) return question(pick(reading, "reading7"),"reading7");
  if (kind === 2) {
    if (!weaknessLabel && Math.random()<.25) return question(pick(WORD_SKILL_ITEMS, "wordSkill"),"wordSkill");
    const pool = weaknessLabel ? GRAMMAR_ITEMS.filter(g=>weaknessLabels(g).includes(weaknessLabel)) : GRAMMAR_ITEMS;
    const item = pick(pool.length ? pool : GRAMMAR_ITEMS, "grammar");
    return question(item, item.part === 6 ? "cloze" : "grammar");
  }
  // Beginners meet words inside short phrases and sentences as well.
  const phrases = !!p && p.abilities.vocab.rating < 660 && Math.random() < .35 && near(PHRASE_ITEMS, "vocab", p, freshFor(p));
  return question(pick(phrases ? PHRASE_ITEMS : WORDS, "enZh"),"enZh");
}

export function mistakeMode(item: StudyItem, p: Progress): QuestionMode {
  if (item.passage) return item.passage.kind === "reading" ? "reading7" : "part34";
  if (item.part2) return "part2";
  if (item.wordSkill) return "wordSkill";
  if (item.paraphrase) return "paraphrase";
  if (item.part) return item.part === 6 ? "cloze" : "grammar";
  return p.history.find(a => a.id === item.id && !a.correct)?.mode ?? "enZh";
}
