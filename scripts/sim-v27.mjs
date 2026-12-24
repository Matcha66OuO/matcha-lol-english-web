import { createServer } from "vite";
const server = await createServer({configFile:false, server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true},appType:"custom"});
const load = name => server.ssrLoadModule('/src/engine/'+name+'.ts');
const {initialProgress}=await load('storage'), e=await load('adaptiveEngine'), {draw}=await load('practice');
const {rankView,rankName,rankFromMmr}=await load('rankSystem');
const {ITEM_BY_ID}=await server.ssrLoadModule('/src/data/wordBank.ts');
let seed=777, clock=1800000000000;
Date.now=()=>clock;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
const right=(theta,q)=>Math.random()<.25+.73/(1+Math.exp((e.itemMmr(ITEM_BY_ID.get(q.id))-theta)/185));
const pick=(theta,q)=>{const ok=right(theta,q);return q.options.findIndex(o=>(o===q.answer)===ok)};
const median=(a,f=.5)=>a.sort((x,y)=>x-y)[Math.floor(a.length*f)];
function place(theta){
 let p=initialProgress();p.active=e.startPlacement(p);
 while(p.active){clock+=19000;p=e.advancePlacement(e.scorePlacement(p,pick(theta,p.active.question),clock),clock);}
 return p;
}
const N=Number(process.env.SEEDS||16), matches=40;
function run(theta,starts,legacy=false){
 let wins=0,ok=0,para=0,ranked=0,casual=0,practiceOk=0,mastered=0;
 const finals=[], opponents={};
 for(let i=0;i<N;i++){
  seed=50000+theta+i;
  let p=starts[i], c=p;
  if(legacy){const base=i%2?1200:1000;p=e.enqueue({...p,mmr:base,rank:rankFromMmr(base),abilities:e.seedAbilities(base)});c=p;}
  for(let m=0;m<matches;m++){
   const id=p.matchRun.opponentId;
   const stats=opponents[id]??={games:0,wins:0};stats.games++;
   const old=p.duelStats?.wins??0;
   for(let k=0;k<e.matchLength(p);k++){
    p=e.startRankedClock(p,clock);
    const q=p.round.question;
    para+=Number(q.mode==='paraphrase');
    clock+=18000+Math.floor(Math.random()*2001)+(e.requiresListening(q)||q.mode==='reading7'?12000:0);
    p=e.scoreRanked(p,pick(theta,q),clock);
    ok+=Number(p.matchRun.answers.at(-1).correct);
    clock+=3000;
    if(k+1<e.matchLength(p))p=e.enqueue(p);
   }
   p=e.settleDuel(p);stats.wins+=p.duelStats.wins-old;
   if(m%10===9)clock+=43200000;
   if(m+1<matches)p=e.enqueue({...p,matchRun:{answers:[],firstWinBonus:0}});
  }
  wins+=p.duelStats.wins;ranked+=p.coins;mastered+=p.masteredWeakPoints;finals.push(p);
  let prev,form=0;
  for(let j=0;j<matches*7;j++){
   const q=draw(0,[],false,c.mmr,prev,undefined,c,form);prev=q.id;
   const correct=right(theta,q);practiceOk+=Number(correct);
   form=correct?Math.max(0,form)+1:Math.min(0,form)-1;
   c=e.scorePractice(c,q,correct,clock+=19000,Math.max(0,form));
  }
  casual+=c.coins;
 }
 const n=N*matches*7, pct=x=>(100*x).toFixed(1)+'%';
 const mid=finals.sort((a,b)=>a.rank.step-b.rank.step||a.rank.lp-b.rank.lp)[Math.floor(N/2)];
 console.log(theta,legacy?'Silver or Gold start':'placed','wins',pct(wins/(N*matches)),rankName(rankView(mid.rank)), 'MMR',median(finals.map(p=>p.mmr)), 'accuracy',pct(ok/n),'practice',pct(practiceOk/n),'paraphrase',pct(para/n),'mastered',(mastered/N).toFixed(1),'coins/Q casual vs ranked',(casual/n).toFixed(2),(ranked/n).toFixed(2),pct(casual/ranked));
 console.table(Object.entries(opponents).map(([id,s])=>({id,games:s.games,wins:pct(s.wins/s.games)})));
}
try{
 for(const theta of [600,1200,1700,2100,2500]){
  seed=777+theta;
  const starts=Array.from({length:400},()=>place(theta));
  console.log(theta,'placement p10/50/90',...[.1,.5,.9].map(f=>median(starts.map(p=>p.mmr),f)));
  run(theta,starts);
  if(theta===2100)run(theta,starts,true);
 }
}finally{await server.close()}
