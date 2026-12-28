import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
try {
  const load = file => server.ssrLoadModule("/src/" + file + ".ts");
  const { initialProgress, parseProgress, encodeSaveCode, decodeSaveCode } = await load("engine/storage");
  const { rankRewards, rankItems, nextReward } = await load("engine/rankRewards");
  const { changeLp, playPromotion } = await load("engine/rankSystem");
  const { chestPool, unlockedCollectibles, COLLECTIBLES } = await load("engine/duel");
  const { mergeSaves } = await load("services/saveMerge");
  const { earningsBetween, closestAchievement } = await load("engine/profile");
  const fresh = initialProgress();
  const at = (step,lp=0) => ({...fresh, rank:{...fresh.rank,step,lp}});
  const reload = p => parseProgress(JSON.stringify(p),false);
  const badges = p => unlockedCollectibles(p).filter(i=>i.id.startsWith("badge-rank-"));
  assert.equal(new Set(COLLECTIBLES.map(i=>i.id)).size,COLLECTIBLES.length);
  assert.deepEqual(rankRewards.map(r=>r.step),[0,4,8,12,16,20,24,28,29,30]);
  assert.equal(rankItems.length,31);
  assert.deepEqual(rankItems.filter(i=>i.kind==="frame").map(i=>i.step),[12,16,20,24,28,29,30]);
  assert.deepEqual(rankItems.filter(i=>i.kind==="theme").map(i=>i.step),[12,16,24,28,30]);
  for (const [i,r] of rankRewards.entries()) {
    assert.equal(badges(at(r.step)).length,i+1);
    assert.equal(r.items.filter(item=>item.kind==="avatar").length,Number(i>0));
    for (const item of r.items) {
      assert.ok(item.limited && item.condition==="達到"+r.target);
      assert.ok(!chestPool(fresh).some(c=>c.id===item.id));
      assert.ok(unlockedCollectibles(at(r.step)).includes(item));
      if (i) assert.ok(!unlockedCollectibles(at(r.step-1)).includes(item));
    }
    if (!i) continue;
    const before = at(r.step-1,65);
    const next = nextReward(before);
    assert.equal(next.reward.id,r.id);
    assert.equal(next.max-next.value,35);
    assert.equal(next.remaining,35);
    const {rank} = changeLp(before.rank,35);
    if (r.step<=28) {
      const series = playPromotion(rank,true).rank;
      assert.equal(nextReward({...before,rank:series}).requirement,"晉級賽再勝 1 場");
      assert.equal(playPromotion(series,true).rank.step,r.step);
    } else assert.equal(rank.step,r.step);
  }
  assert.equal(nextReward(at(30)),null);
  const old = reload({...at(8),achievements:{diamond:123}});
  assert.equal(badges(old).length,7);
  assert.ok(rankItems.filter(i=>i.step<=24).every(i=>unlockedCollectibles(old).includes(i)));
  const peak = reload(at(29));
  const down = changeLp({...peak.rank,zeroLosses:1},-12).rank;
  assert.equal(down.step,28);
  const saved = reload({...peak,rank:down,equipped:{...peak.equipped,avatar:"avatar-rank-grandmaster",theme:"theme-rank-master",badges:["badge-rank-grandmaster"]}});
  const backup = await decodeSaveCode(await encodeSaveCode(saved));
  assert.equal(backup.equipped.avatar,"avatar-rank-grandmaster");
  assert.equal(backup.equipped.theme,"theme-rank-master");
  assert.deepEqual(backup.equipped.badges,["badge-rank-grandmaster"]);
  for (const p of [backup,mergeSaves(fresh,backup),mergeSaves(backup,fresh)]) {
    assert.equal(badges(reload(p)).length,9);
    assert.ok(rankItems.filter(i=>i.step<=29).every(i=>unlockedCollectibles(reload(p)).includes(i)));
    assert.equal(nextReward(p).reward.step,30);
  }
  const earned = earningsBetween(fresh,{...at(4),coins:35,achievements:{"owl":100}});
  assert.deepEqual(earned,{coins:35,score:0,unlocks:["owl","badge-rank-bronze","avatar-rank-bronze"]});
  assert.equal(closestAchievement({...fresh,wins:99}).id,"correct-100");
  assert.deepEqual(reload({...fresh,matchRun:{...fresh.matchRun,earnings:earned}}).matchRun.earnings,earned);
  const { RewardRoad, MatchRewards } = await server.ssrLoadModule("/src/components/RewardRoad.tsx");
  const road = renderToStaticMarkup(h(RewardRoad,{p:at(3,65)}));
  assert.match(road,/再 35 喵力＋通過 1 次晉級賽/);
  assert.match(road,/喵上王者戰徽/);
  for (const item of rankItems) assert.ok(road.includes(item.name));
  const preview = (coins,compact) => renderToStaticMarkup(h(RewardRoad,{p:{...at(11,65),coins},compact})).split("<dialog")[0];
  for (const label of ["旭日隼","theme-rank-gold","劍貓戰徽","365/400"]) assert.ok(preview(0,false).includes(label),label);
  assert.match(preview(20,true),/下一階 劍貓 IV · 旭日隼.*寶箱還差 180 金幣.*再 35 喵力/);
  assert.match(preview(401,true),/可開 2 箱/);
  const result = renderToStaticMarkup(h(MatchRewards,{p:{...fresh,coins:120},earned,skip:true}));
  for (const label of ["金幣 +35","再 80 金幣","夜貓子","預測多益"]) assert.ok(result.includes(label),label);
  // V2.21: the rank crest is not a badge any more, so it is not announced as new loot.
  assert.ok(!result.includes("街貓戰徽"));
  assert.ok(result.includes(COLLECTIBLES.find(item=>item.id==="avatar-rank-bronze").name));
  console.log("Rank rewards, series, persistence, chest isolation and earnings passed.");
} finally {
  await server.close();
}
