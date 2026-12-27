import assert from "node:assert/strict";
import { createServer } from "vite";
import examples from "../src/data/recallExamples.json" with {type:"json"};
import simplifiedToTraditional from "opencc-js/dict/STCharacters";
import traditionalToSimplified from "opencc-js/dict/TSCharacters";
import taiwanVariants from "opencc-js/dict/TWVariants";
const dictionary = (entries) => entries.split("|").map((entry) => entry.split(" "));
const st = dictionary(simplifiedToTraditional);

// These forms are also legitimate Traditional characters in their own senses,
// for example 王后, 公里, 核准 and 月台. OpenCC conversion is context-dependent.
const sharedForms = "岩伙后占斗游征采准凶干里佣台划峰";
const traditionalCharacters = new Set([
  ...dictionary(traditionalToSimplified).map(([key]) => key),
  ...st.flatMap(([, ...values]) => values),
  ...dictionary(taiwanVariants).flat(),
  ...sharedForms,
]);
const simplifiedOnly = new Set(st.map(([key]) => key).filter((key) => !traditionalCharacters.has(key)));

const server = await createServer({configFile:false,server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const load = path => server.ssrLoadModule("/src/"+path+".ts");
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage");
  // V2.20: the three goals and their chest became the weekly boss (see
  // test-v220). What stays here is the week itself: its key, its starting
  // figures, and how they survive a reload, a merge and a turned-back clock.
  const { weekKey, startWeek, snapshot, weekReview } = await load("engine/weekly");
  const { openDay } = await load("engine/daily");
  const { predictedScore } = await load("engine/study");
  const { mergeSaves } = await load("services/saveMerge");
  const sunday = new Date(2027,0,3,23,59,59,999).getTime();
  const monday = sunday+1;
  assert.equal(weekKey(new Date(2027,0,1).getTime()),"2026-W53");
  assert.equal(weekKey(new Date(2024,11,30).getTime()),"2025-W01");
  assert.equal(weekKey(sunday),"2026-W53");
  assert.equal(weekKey(monday),"2027-W01");
  const fresh = initialProgress(sunday);
  const { scoreRanked, scorePractice } = await load("engine/adaptiveEngine");
  const { reviewCard } = await load("engine/srsEngine");
  const question = fresh.round.question;
  const since = (p,key,at=monday) => Math.max(0,snapshot(p,at)[key]-(p.weekly.key>=weekKey(at) ? p.weekly : snapshot(p,at))[key]);
  const first = scoreRanked(fresh,question.options.indexOf(question.answer),monday);
  assert.equal(since(first,"wins"),1);
  const totals = (p,at=monday) => {
    return [weekReview(p,at).played,since(p,"wins",at)];
  };
  assert.deepEqual(totals(first),[1,1]);
  const practice = {...question,practiceTurn:0};
  const casual = scorePractice(fresh,practice,true,monday);
  assert.deepEqual(totals(casual),[1,1]);
  assert.equal(scorePractice(casual,practice,true,monday+1),casual);
  const repeat = scorePractice(casual,{...practice,practiceTurn:1},false,monday+2);
  assert.deepEqual(totals(repeat),[2,1]);
  assert.deepEqual([repeat.played,repeat.wins],[0,0]);
  assert.deepEqual(totals(repeat,monday+7*86400000),[0,0]);
  assert.equal(weekReview(repeat,sunday).active,false);
  let mixed = {...first,weakSteps:first.weekly.steps+5,recallCorrect:first.weekly.recall+15};
  for (let i=0;i<48;i++)
    mixed = scorePractice(mixed,{...question,practiceTurn:mixed.practiceTurns??0},true,monday+i);
  assert.deepEqual(totals(mixed),[49,49]);
  mixed = scorePractice(mixed,{...question,card:{},id:"example"},true,monday+48);
  assert.deepEqual(totals(mixed),[50,50]);
  assert.equal(since(mixed,"steps"),5);
  assert.deepEqual([mixed.played,mixed.wins],[1,1]);
  const review = reviewCard(fresh,"v:airport",4,monday,true);
  assert.equal(since(review,"recall"),1);
  const seed = { ...fresh, weekly:undefined, wins:80, played:120, masteredWeakPoints:6, weakSteps:6,
    duelStats:{...fresh.duelStats,matches:12}, recallCorrect:21 };
  const base = startWeek(seed,sunday);
  const key = base.weekly.key;
  const status = p => weekReview(p,sunday);
  assert.equal(status(base).days,1);
  assert.equal(status(base).score,0);
  assert.equal(base.weekly.score,predictedScore(base.abilities).total);
  const partial = structuredClone(base);
  partial.wins += 50;
  partial.played += 64;
  partial.masteredWeakPoints += 5;
  partial.weakSteps += 5;
  partial.abilities.listening.rating += 300;
  partial.rank.step++;
  assert.equal(status(partial).played,64);
  assert.equal(status(partial).mastered,5);
  assert.equal(status(partial).step,1);
  assert.ok(status(partial).score>0);
  assert.equal(status(partial).score,predictedScore(partial.abilities).total-base.weekly.score);
  assert.equal(since({...partial,wins:1},"wins",sunday),0);
  const full = {...partial,recallCorrect:36};
  // A V2.19 save that had collected everything this week.
  const paid = {...full,coins:full.coins+350,weekly:{...full.weekly,claimed:[0,1,2],chest:true}};
  const reload = p => parseProgress(JSON.stringify(p),false);
  const legacy = {...partial,casualPlayed:undefined,casualWins:undefined};
  for (const save of [legacy,{...legacy,weekly:undefined}]) {
    const loaded = reload(save);
    assert.deepEqual([loaded.casualPlayed,loaded.casualWins],[0,0]);
  }
  assert.deepEqual(totals(reload(legacy),sunday),[64,50]);
  assert.deepEqual(totals(scorePractice(reload(legacy),practice,true,sunday),sunday),[65,51]);
  const repaired = reload({...legacy,casualPlayed:3.8,casualWins:9});
  assert.deepEqual([repaired.casualPlayed,repaired.casualWins],[3,3]);
  const roundTrip = await decodeSaveCode(await encodeSaveCode(repeat));
  assert.deepEqual(totals(roundTrip),[2,1]);
  const other = {...casual,casualWins:2,casualPlayed:2};
  const more = {...repeat,casualPlayed:3};
  for (const merged of [mergeSaves(other,more),mergeSaves(more,other)])
    assert.deepEqual(totals(merged),[3,2]);
  const saved = reload(paid);
  assert.deepEqual(saved.weekly,paid.weekly);
  const imported = await decodeSaveCode(await encodeSaveCode(paid));
  assert.deepEqual(imported.weekly,paid.weekly);
  const rolled = openDay(paid,monday);
  assert.equal(rolled.weekly.key,"2027-W01");
  assert.deepEqual(rolled.weekly.claimed,[]);
  assert.equal(rolled.weekly.chest,false);
  assert.equal(weekReview(rolled,monday).days,7);
  assert.equal(weekReview(rolled,monday).score,0);
  assert.equal(weekReview(rolled,monday).played,0);
  for (const key of ["wins","mastered","steps","matches","recall","campaigns"]) assert.equal(since(rolled,key),0);
  assert.equal(openDay(rolled,sunday),rolled);
  assert.equal(openDay(rolled,sunday).weekly,rolled.weekly);
  const old = reload(seed);
  assert.equal(old.weekly.key,weekKey(Date.now()));
  assert.equal(old.coins,seed.coins);
  assert.equal(weekReview(old).played,0);
  assert.deepEqual(reload({...seed,weekly:{key:"2025-W53",chest:true}}).weekly,old.weekly);
  const cleaned = reload({...seed,weekly:{key,wins:-1,step:999,score:"",claimed:[2,2,3,"0"],chest:"yes"}});
  assert.deepEqual(cleaned.weekly,{...old.weekly,key,claimed:[2]});
  const a = {...full}, b = {...full};
  a.weekly = {...a.weekly,claimed:[0],wins:85,matches:14};
  b.weekly = {...b.weekly,claimed:[1],chest:true,played:122,mastered:7,steps:7,recall:22};
  for (const merged of [mergeSaves(a,b),mergeSaves(b,a)]) {
    assert.deepEqual({...merged.weekly,claimed:merged.weekly.claimed.toSorted()}, {...base.weekly,claimed:[0,1],chest:true});
    assert.equal(since(merged,"recall",sunday),15);
  }
  assert.deepEqual(mergeSaves(paid,rolled).weekly,rolled.weekly);
  assert.deepEqual(mergeSaves(rolled,paid).weekly,rolled.weekly);

  const { WORDS } = await load("data/wordBank");
  const { recallPrompt } = await load("engine/recall");
  const usable = WORDS.filter(w=>recallPrompt(w));
  const terms = Object.keys(examples);
  assert.ok(terms.length>=840 && terms.length-573>=280 && usable.length>=900);
  assert.equal(new Set(terms.map(t=>examples[t].exampleEn.toLowerCase())).size,terms.length);
  assert.equal(new Set(usable.map(w=>w.exampleEn.toLowerCase())).size,usable.length);
  const words = new Map(WORDS.map(w=>[w.term,w]));
  const frames = new Map();
  for (const [term,entry] of Object.entries(examples)) {
    const card = words.get(term);
    assert.equal(card?.exampleEn,entry.exampleEn,term);
    assert.equal(recallPrompt(card)?.masked.match(/_____/g)?.length,1,term);
    for (const c of (entry.exampleZh+entry.collocation).replaceAll("雇主",""))
      assert.ok(!simplifiedOnly.has(c),term+" "+c);
    const tokens = entry.exampleEn.toLowerCase().match(/[a-z]+/g);
    const spans = new Set(["^"+tokens.slice(0,3).join(" "),tokens.slice(-3).join(" ")+"$"]);
    for (let i=0;i+4<=tokens.length;i++) spans.add(tokens.slice(i,i+4).join(" "));
    for (const span of spans) {
      const n = (frames.get(span)??0)+1;
      assert.ok(n<=3,span);
      frames.set(span,n);
    }
  }
  const addedByTier = [1,2,3,4,5,6].map(i=>terms.slice(573).filter(t=>words.get(t).tier===i).length);
  assert.ok(addedByTier.every(n=>n>0));
  console.log({entries:terms.length,usable:usable.length,maxFrame:Math.max(...frames.values()),addedByTier});
} finally {
  await server.close();
}
