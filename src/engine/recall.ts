import type { StudyItem } from "../types";

const irregular: Record<string, string[]> = {
  go: ["went", "gone"], take: ["took", "taken"], make: ["made"], give: ["gave", "given"],
  write: ["wrote", "written"], buy: ["bought"], sell: ["sold"], pay: ["paid"],
  send: ["sent"], meet: ["met"], run: ["ran"], fly: ["flew", "flown"], have: ["had", "has"],
  hold: ["held"], leave: ["left"], bring: ["brought"], get: ["got", "gotten"],
};

function forms(word: string) {
  const y = /[^aeiou]y$/.test(word);
  const stem = y ? word.slice(0, -1) + "i" : word;
  const doubled = /[^aeiou][aeiou][bdfgmnprt]$/.test(word) ? word + word.at(-1) : word;
  return new Set([word, word + "s", stem + (y || /(s|sh|ch|x|z|o)$/.test(word) ? "es" : "s"),
    stem + (word.endsWith("e") ? "d" : "ed"), doubled + "ed", doubled + "ing",
    word.replace(/([^e])e$/, "$1") + "ing", ...(Object.hasOwn(irregular, word) ? irregular[word] : [])]);
}

export function recallPrompt({ term, exampleEn }: Pick<StudyItem, "term" | "exampleEn">) {
  const word = term.trim().toLowerCase();
  if (!exampleEn || !/^[a-z]{2,}$/.test(word) || exampleEn.includes("____")) return null;
  const variants = forms(word);
  const matches = new Set<string>();
  const masked = exampleEn.replace(/\b[a-z]+\b/gi, token => {
    if (!variants.has(token.toLowerCase())) return token;
    matches.add(token.toLowerCase());
    return "_____";
  });
  // One input cannot fill two blanks that require different inflections.
  const [answer] = matches;
  return matches.size === 1 ? { masked, answer } : null;
}

export function recallRating(input: string, answer: string) {
  return input.trim().toLowerCase() === answer.toLowerCase() ? 4 : 1;
}
