import starterData from "./toeicStarter.json";
import { WORDS } from "./wordBank";

// "Tap a word to see its Chinese." The starter list covers function words and
// irregular forms; everything else comes from the vocabulary bank, matched on
// its base form.
const small = new Map(Object.entries(starterData.gloss as Record<string, string>));
const bank = new Map(WORDS.map(word => [word.term.toLowerCase(), word.zh]));

export const wordsIn = (text: string) => text.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? [];

function bases(word: string) {
  const list = [word];
  if (word.endsWith("ies")) list.push(`${word.slice(0, -3)}y`);
  for (const suffix of ["ing", "ed", "es", "s", "er", "est", "ly"]) {
    const base = word.slice(0, -suffix.length);
    if (!word.endsWith(suffix) || base.length < 2) continue;
    list.push(base, `${base}e`);
    if (base.at(-1) === base.at(-2)) list.push(base.slice(0, -1));
  }
  return list;
}

export function glossOf(text: string): string | undefined {
  const word = wordsIn(text)[0];
  if (!word) return undefined;
  const plain = word.replace(/'s$/, "");
  return small.get(word) ?? bank.get(word) ?? small.get(plain)
    ?? bases(plain).map(base => bank.get(base)).find(Boolean);
}
