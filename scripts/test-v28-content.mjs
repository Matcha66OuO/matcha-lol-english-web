import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const data = name => JSON.parse(readFileSync(new URL("../src/data/" + name + ".json", import.meta.url)));
const manifest = data("listeningAudioManifest");
const words = text => text.trim().split(/\s+/).length;
const accents = { US: 0, UK: 0, AU: 0, CA: 0 };
const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null, ws: false, hmr: false }, optimizeDeps: { noDiscovery: true } });
try {
  const load = path => server.ssrLoadModule("/src/" + path);
  const { ITEM_BY_ID } = await load("data/wordBank.ts");
  const { draw } = await load("engine/practice.ts");
  const { initialProgress } = await load("engine/storage.ts");
  const { makeQuestion } = await load("engine/adaptiveEngine.ts");
  const { QuestionCard } = await load("components/QuestionCard.tsx");
  const { listeningClip } = await load("engine/listeningClip.ts");
  for (const [kind, count, tiers] of [["Reading", 10, [3,4,5,6]], ["Listening", 15, [2,3,4,5]]]) {
    const reading = kind === "Reading";
    const rows = ["Foundation", "Advanced"].flatMap(band => data("toeic" + kind + band))
      .filter(row => /^p(?:7|34)_2800\d\d$/.test(row.id));
    const bases = rows.filter(row => row.questionIndex === 1);
    assert.equal(bases.length, count);
    assert.equal(rows.length, count * 2);
    assert.deepEqual(new Set(rows.map(row => row.tier)), new Set(tiers));
    // Make only Q2 due. Adaptive review must start at Q1 even in mixed mode.
    const pair = rows.filter(row => row.groupId === bases[0].id);
    const progress = initialProgress();
    progress.weakPoints[pair[1].id] = { due: 0 };
    const random = Math.random;
    try {
      for (const source of [reading ? 3 : 4, 0]) {
        // Choose the source, force review, then take the last candidate
        // so a cold Q2 would win if companions were in the starter pool.
        const rolls = [0.01, 0.99999];
        if (!reading) rolls.unshift(0.1);
        if (!source) rolls.unshift(reading ? 0.45 : 0.65);
        Math.random = () => rolls.shift() ?? 0.01;
        const first = draw(source, [], false, 1000, undefined, undefined, progress);
        assert.equal(first.id, pair[0].id);
        const last = draw(source, [], false, 1000, first.id);
        assert.equal(last.id, pair[1].id);
        assert.equal(last.mode, reading ? "reading7" : "part34");
        if (!reading) assert.doesNotMatch(draw(source, [], true, 1000, first.id).mode, /^part/);
        const render = (question, picked) => renderToStaticMarkup(h(QuestionCard,
          { question, picked, accent: "US", marked: false }));
        const pending = render(first, 0) + render(last, null);
        const reviewed = render(last, 0);
        if (!reading) {
          assert.doesNotMatch(pending, /答後逐句逐字稿/);
          assert.match(reviewed, /答後逐句逐字稿/);
        }
        for (const detail of [pair[0].passageZh, ...pair.flatMap(row => [row.note, ...Object.values(row.optionNotes)])]) {
          const escaped = renderToStaticMarkup(detail);
          assert.ok(!pending.includes(escaped), first.id);
          assert.ok(reviewed.includes(escaped), last.id + " missing " + detail);
        }
      }
    } finally {
      Math.random = random;
    }
    const lengths = [];
    for (const base of bases) {
      const group = rows.filter(row => row.groupId === base.id);
      assert.deepEqual(group.map(row => row.questionIndex), [1, 2]);
      if (reading) {
        const total = words(base.passage) + words(base.passage2);
        lengths.push(total);
        assert.ok(total >= 140 && total <= 220, base.id);
        assert.ok(group.some(row => row.crossDocument && row.skill === "推論"));
      } else {
        assert.match(base.passage, /^Speaker: [^:]+$/);
        lengths.push(words(base.passage.slice(9)));
        assert.ok(words(base.passage) <= 95 && words(base.passage) >= 18);
        const { accent, voices } = manifest[base.id];
        assert.ok(Object.hasOwn(accents, accent));
        accents[accent]++;
        assert.equal(voices.length, 1);
        assert.ok(voices[0].startsWith("en-" + (accent === "UK" ? "GB" : accent) + "-"));
        for (const { id } of group) {
          const entry = manifest[id];
          assert.equal(entry.accent, accent);
          assert.deepEqual(entry.voices, voices);
          const clip = listeningClip(id);
          assert.equal(clip.accent, accent);
          if (entry.pending) {
            assert.equal(entry.duration, undefined);
            assert.equal(clip.url, undefined);
          } else {
            assert.ok(entry.duration > 0 && clip.url.endsWith(id + ".mp3"));
            assert.ok(existsSync(new URL("../public/audio/listening/" + id + ".mp3", import.meta.url)));
          }
        }
      }
      for (const row of group) {
        const options = [row.answer, ...row.distractors];
        assert.equal(new Set(options.map(o => row.optionNotes[o])).size, 4);
        for (const o of options) assert.match(row.optionNotes[o], /[\u4e00-\u9fff]/);
        if (!reading) continue;
        const item = ITEM_BY_ID.get(row.id);
        assert.equal(item.passage.passage2, base.passage2);
        const question = makeQuestion(item, "reading7");
        assert.deepEqual(new Set(question.options), new Set(options));
        for (const mode of [{}, { standalone: true }, { mockMode: true }, { examMode: true }]) {
          const html = renderToStaticMarkup(h(QuestionCard, { question, accent: "US", picked: null, marked: false, ...mode }));
          assert.match(html, /aria-pressed="true">文章 1.*aria-pressed="false">文章 2/s);
          assert.equal(html.match(/class="answer-option/g)?.length, 4);
          assert.ok(!html.includes(row.note));
        }
      }
    }
    for (const longer of [true, false]) {
      const extremes = rows.filter(r => r.distractors.every(d => longer ? r.answer.length > d.length : r.answer.length < d.length));
      assert.ok(extremes.length <= rows.length * 0.35, kind + " answer length bias");
    }
    console.log(kind, bases.length, "sets,", rows.length, "questions,", Math.min(...lengths), "to", Math.max(...lengths), "words");
  }
  assert.deepEqual(Object.values(accents).sort(), [3,4,4,4]);
  // Snapshot the 740 pre-expansion assignments, independent of future additions.
  const original = Object.entries(manifest).filter(([id]) => {
    const [part, number] = id.split("_");
    return part === "p2" ? +number <= 354 : +number <= 318 || (+number >= 901 && +number <= 968);
  })
    .map(([id, entry]) => [id, entry.accent]).sort();
  assert.equal(createHash("sha256").update(JSON.stringify(original)).digest("hex"),
    "38701abbb280bae84d5832a032c84867e10e6ca17b83c5d2ecaaa6cc4b9d38c9");
  console.log("Talk accents", accents);
} finally {
  await server.close();
}
