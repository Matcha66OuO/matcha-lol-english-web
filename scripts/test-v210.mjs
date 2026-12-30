import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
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
  const load = name => server.ssrLoadModule("/src/engine/"+name+".ts");
  const {initialProgress, parseProgress} = await load("storage");
  const {WORDS, ITEM_BY_ID, READING7_ITEMS, LISTENING34_ITEMS} = await server.ssrLoadModule("/src/data/wordBank.ts");
  const e = await load("adaptiveEngine");
  const {reviewCard} = await load("srsEngine");
  const {achievementProgress, exclusiveFor, rewardFor, tierFor, claimReward} = await load("profile");
  const {learningRewards, COLLECTIBLES} = await load("duel");
  const {recallPrompt} = await load("recall");
  const {mergeSaves} = await server.ssrLoadModule("/src/services/saveMerge.ts");
  const reload = p => parseProgress(JSON.stringify(p),false);
  const old = {...initialProgress(), achievements:{"first-duel-win":12}, coins:88};
  for (const key of ["doubleSets","talkCorrect","recallCorrect","duelStreak","bestDuelStreak","rankClimbs","lastStudyId","masteredIds"]) delete old[key];
  const fresh = reload(old);
  assert.deepEqual(fresh.achievements,old.achievements);
  assert.equal(fresh.coins,88);
  assert.equal(fresh.recallCorrect + fresh.doubleSets + fresh.talkCorrect + fresh.rankClimbs + fresh.bestDuelStreak + fresh.duelStreak,0);
  const returning = reload({...old,masteredWeakPoints:5,weakPoints:{[WORDS[0].id]:{box:3,due:9000}}});
  assert.ok(returning.achievements["weak-5"] && !returning.achievements["weak-20"]);
  assert.deepEqual(returning.masteredIds,[WORDS[0].id]);
  assert.deepEqual(reload(returning).achievements,returning.achievements);
  const prize = COLLECTIBLES.find(i=>i.id==="frame-mastery");
  assert.ok(prize.limited && !prize.test(fresh) && prize.condition.includes("20"));
  assert.ok(exclusiveFor("weak-20").some(label=>label.includes(prize.name)));
  assert.deepEqual([1,5,20].map(n=>tierFor("weak-"+n)),["青銅","白銀","鑽石"]);
  const won = learningRewards({...fresh,masteredWeakPoints:20,bestDuelStreak:3,rankClimbs:5},100);
  for (const id of ["weak-1","weak-5","weak-20","duels-3","climb-5"]) assert.equal(won.achievements[id],100);
  assert.ok(won.inventory.includes(prize.id));
  assert.equal(claimReward(claimReward(won,"weak-20"),"weak-20").coins,88+rewardFor("weak-20"));
  let p = fresh;
  for(let i=0;i<25;i++) p=reviewCard(p,WORDS[i].id,4,200+i,true);
  assert.ok(p.inventory.includes("title-scribe"));
  assert.equal(achievementProgress(p,"spell-100").ratio,.25);
  const talk = LISTENING34_ITEMS.find(i=>i.passage.passage?.startsWith("Speaker:"));
  p=e.scorePractice(p,e.makeQuestion(talk,"part34"),true,240);
  assert.equal(p.talkCorrect,1);
  const pair = READING7_ITEMS.filter(i=>i.passage.passage2).slice(0,2);
  for (const item of pair) p=e.scorePractice(p,e.makeQuestion(item,"reading7"),true,250);
  assert.equal(p.doubleSets,1);
  assert.ok(p.achievements["double-1"] && p.achievements["talk-1"]);
  assert.equal(e.scorePractice(p,e.makeQuestion(pair[1],"reading7"),true,251).doubleSets,1);
  const merged = reload(mergeSaves(won,p));
  assert.equal(merged.recallCorrect,25);
  assert.equal(merged.bestDuelStreak,3);
  const study = (i,ok) => {p=reload(e.scorePractice(p,e.makeQuestion(WORDS[i],"enZh"),ok,studyAt))};
  let studyAt=300;
  study(0,false);study(1,true);study(0,true);study(1,true);study(0,true);
  assert.deepEqual([p.masteredWeakPoints,p.weakPoints[WORDS[0].id].box],[0,1]);
  for(const box of [2,3]){studyAt=p.weakPoints[WORDS[0].id].due;study(1,true);study(0,true);assert.equal(p.weakPoints[WORDS[0].id].box,box)}
  assert.equal(p.masteredWeakPoints,1);

  const cards = WORDS.filter(w=>w.exampleEn);
  assert.ok(cards.length>=600 && Object.keys(examples).length>=560);
  assert.equal(new Set(cards.map(w=>w.exampleEn.toLowerCase())).size,cards.length);
  for(const card of cards) {
    assert.equal(recallPrompt(card)?.masked.match(/_____/g)?.length,1,card.term);
    // 雇主 is standard Taiwanese usage in the existing employer card.
    for(const c of ((card.exampleZh??"")+(card.collocation??"")).replaceAll("雇主","")) assert.ok(!simplifiedOnly.has(c),card.term+" "+c);
  }
  console.log(cards.length,"unique single-blank examples");
  const {ProfileView}=await server.ssrLoadModule("/src/views/ProfileView.tsx");
  globalThis.window={matchMedia:()=>({matches:false})};
  // One page per mode since V2.33: together they still show every goal and its prize.
  const {AchievementWall}=await server.ssrLoadModule("/src/components/AchievementWall.tsx");
  const {ACHIEVEMENT_PAGES,ACHIEVEMENTS}=await server.ssrLoadModule("/src/engine/duel.ts");
  const wall = ACHIEVEMENT_PAGES.map(page=>renderToStaticMarkup(createElement(AchievementWall,{p:fresh,start:page.id}))).join("");
  const near = {...fresh,masteredWeakPoints:5,achievements:{...fresh.achievements,"weak-1":1,"weak-5":1},claimed:["weak-1","weak-5"]};
  const goal = renderToStaticMarkup(createElement(AchievementWall,{p:near,start:"habit"}));
  assert.match(goal,/攻克 20 個弱點/);
  assert.match(goal,/5 \/ 20/);
  assert.match(goal,/專屬頭像框「破曉之冠」/);
  assert.match(goal,/🪙 100/);
  // A card per series, a step per goal, and nothing left out.
  const lines = ACHIEVEMENT_PAGES.flatMap(page=>page.series);
  // The hardest goal of each mode has a panel of its own (V2.35).
  assert.equal(wall.match(/<article/g).length+wall.match(/class="summit"/g).length,lines.length);
  assert.equal(wall.match(/class="summit"/g).length,6);
  assert.equal(lines.flatMap(series=>series.steps).length,ACHIEVEMENTS.length);
  for (const {name,steps} of lines) if (steps.length>1) assert.ok(wall.includes(`${name}：完成`) && wall.includes(`/ ${steps.length} 階`),name);
  const masked = renderToStaticMarkup(createElement(ProfileView,{page:2,progress:won,at:Date.now(),saved:true,
    duelReveal:{key:"test",snapshot:{coins:0,inventory:[],achievements:{}}}}));
  // With a pre-match snapshot the wall shows the snapshot (locked preview of
// 破曉之冠 is fine), never the post-match unlock: no claim button, no 待領獎勵.
  assert.match(masked,/先顯示賽前快照/);
  assert.doesNotMatch(masked,/待領獎勵|領取 \+|claim-count/);
  const neutral = renderToStaticMarkup(createElement(ProfileView,{page:2,progress:won,at:Date.now(),saved:true,
    duelReveal:{key:"test"}}));
  assert.match(neutral,/成就會在揭曉後公布/);
  assert.doesNotMatch(neutral,/破曉之冠|對戰 3 連勝/);
  delete globalThis.window;
  let clock=1800000000000, seed;
  Date.now=()=>clock;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
  const mean = values => Math.round(values.reduce((a,b)=>a+b)/values.length);
  // Eight players swung between 0 and 2 per player by chance alone (V2.18 measured
  // 240 before and after: 1.68 and 1.65), so the same bar now takes twenty.
  const RUNS=20;
  for(const skew of [true,false]){
    const counts=Object.fromEntries(e.abilities.map(key=>[key,0]));
    const before=[], after=[], mastery=[];
    function pick(q){
      const key=e.abilityFor(q.mode);
      const theta=skew ? key==="vocab"?2100:1000 : 1500;
      const ok=Math.random()<.25+.73/(1+Math.exp((e.itemMmr(ITEM_BY_ID.get(q.id))-theta)/185));
      return q.options.findIndex(o=>(o===q.answer)===ok);
    }
    for(let i=0;i<RUNS;i++){
      seed=900+i;
      let state=initialProgress();
      state.active=e.startPlacement(state);
      while(state.active) state=e.advancePlacement(e.scorePlacement(state,pick(state.active.question),clock+=19000),clock);
      before.push(state.abilities);
      for(let j=0;j<200;j++){
        state=e.startRankedClock(state,clock);
        const q=state.round.question;
        counts[e.abilityFor(q.mode)]++;
        state=e.scoreRanked(state,pick(q),clock+=2500);
        if(state.matchRun.answers.length===e.matchLength(state))
          // Two matches a day: mastery needs answers on separate days.
          {state={...e.settleDuel(state),matchRun:{answers:[],firstWinBonus:0}};if(j%14===13)clock+=86400000;}
        state=e.enqueue(state);
      }
      after.push(state.abilities);
      mastery.push(state.masteredWeakPoints);
    }
    const averages = rows => Object.fromEntries(e.abilities.map(k=>[k,mean(rows.map(a=>a[k].rating))]));
    const start=averages(before), end=averages(after);
    console.log({skew,start,end,counts,mastered:mean(mastery)});
    if(skew){
      // Ten questions only hint at a lopsided profile; ranked play finds it.
      // V2.31: questions stop at the player's rank, so a skill far above it shows
      // more slowly than when it pulled the questions up with it.
      assert.ok(Math.abs(end.vocab-2100)<300);
      for(const key of e.abilities.filter(k=>k!=="vocab")){
        assert.ok(start.vocab-start[key]>50);
        assert.ok(end.vocab-end[key]>750 && Math.abs(end[key]-1000)<200);
      }
    }
    // V2.27: below master no match serves a text, so four skills share its turns.
    // A run that climbs to master still meets a few.
    for(const [key,n] of Object.entries(counts)){
      const [low,high]=key==="reading"?[0,.06]:[.18,.32];
      assert.ok(n/(RUNS*200)>=low && n/(RUNS*200)<=high,`${key} ${n}`);
    }
    assert.ok(mastery.reduce((a,b)=>a+b)>=mastery.length,String(mastery));
  }
} finally {await server.close()}
