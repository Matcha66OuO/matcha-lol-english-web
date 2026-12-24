import type { CustomCard } from "../types";

export const wordKey = (word: string) => word.trim().toLowerCase();

function fields(line: string) {
  const tab = line.includes("\t");
  const values = [""];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    const index = values.length - 1;
    if (c === '"' && (quoted || !values[index].trim())) {
      if (quoted && line[i + 1] === '"') { values[index] += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (tab ? c === "\t" : c === "," || c === "，")) values.push("");
    else values[index] += c;
  }
  return quoted ? [] : values.map(value => value.trim());
}

export function previewCards(text: string, cards: CustomCard[]) {
  const seen = new Set(cards.map(card => wordKey(card.word)));
  const added: CustomCard[] = [];
  let duplicates = 0, errors = 0;
  for (const line of text.split(/\r\n?|\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const [word, meaning, ...example] = fields(line);
    if (!word || !meaning) errors++;
    else if (seen.has(wordKey(word))) duplicates++;
    else {
      seen.add(wordKey(word));
      added.push({ word, meaning, example: example.join(", ") });
    }
  }
  return { added, duplicates, errors };
}
