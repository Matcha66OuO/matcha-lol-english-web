import { PARAPHRASE_ITEMS, WORD_SKILL_ITEMS, WORDS, GRAMMAR_ITEMS, READING7_ITEMS, PART2_ITEMS, LISTENING34_ITEMS } from "../data/wordBank";
import { makeQuestion, weaknessLabels } from "./adaptiveEngine";
import type { Challenge, CustomCard } from "../types";

const reading = READING7_ITEMS.filter(item => (item.passage?.questionCount ?? 1) === 1);
const audio = LISTENING34_ITEMS.filter(item => (item.passage?.questionCount ?? 1) === 1);
function random<T>(pool: T[]) { return pool[Math.floor(Math.random()*pool.length)]; }
export type Exercise = Challenge & { card?: CustomCard };
export function draw(source: number, cards: CustomCard[], muted: boolean, previous?: string, weaknessLabel?:string): Exercise | null {
  if (source === 6) return makeQuestion(random(PARAPHRASE_ITEMS),"paraphrase");
  if (source === 5) {
    if (!cards.length) return null;
    const others = cards.filter(c => c.word !== previous);
    const card = random(others.length ? others : cards);
    const options = [card.meaning];
    const other = [...new Set(cards.map(c => c.meaning))].filter(m => m !== card.meaning);
    while (options.length < 4) {
      const meaning = other.length ? other.splice(Math.floor(Math.random()*other.length),1)[0] : random(WORDS).zh;
      if (!options.includes(meaning)) options.splice(Math.floor(Math.random()*(options.length+1)),0,meaning);
    }
    return { card, id: card.word, mode: "enZh", answer: card.meaning, options };
  }
  const kind = source === 4 && muted ? 1 : source || random(muted ? [1,2,3] : [1,2,3,4]);
  if (kind === 4) return audio.length && Math.random()<.5 ? makeQuestion(random(audio),"part34") : makeQuestion(random(PART2_ITEMS),"part2");
  if (kind === 3) return makeQuestion(random(reading),"reading7");
  if (kind === 2) {
    if (!weaknessLabel && Math.random()<.25) return makeQuestion(random(WORD_SKILL_ITEMS),"wordSkill");
    const pool = weaknessLabel ? GRAMMAR_ITEMS.filter(g=>weaknessLabels(g).includes(weaknessLabel)) : GRAMMAR_ITEMS;
    const item = random(pool.length ? pool : GRAMMAR_ITEMS);
    return makeQuestion(item, item.part === 6 ? "cloze" : "grammar");
  }
  return makeQuestion(random(WORDS),"enZh");
}
