import { weeklyStatus, chestGold } from "../engine/weekly";
import { HexChest } from "./HexChest";
import { useContext, useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, ChevronRight, Crosshair, Flag, Flame, Gem, Gift, Layers, MessageCircle, Radar, ShieldCheck, Swords } from "lucide-react";
import type { Challenge, DailyGoal, Progress } from "../types";
import { bonus, dailyQuests, exportReports, issues, scores, STREAK_ANSWERS, streakStatus } from "../engine/daily";
import { scoreRange } from "../engine/predictedScore";
import { radarStats, weakDrills } from "../engine/profile";
import { Action, Meter, SelectField } from "./ui";
import "./journey.css";
import { MatchaCat } from "./MatchaCat";
import { Sheet } from "./Sheet";
import { TesterFeedback } from "./TesterFeedback";
import { JourneyActions } from "./journeyActions";

const lessons = [
  [Radar, "五科自適應引擎", "答對慢慢變難，連錯就先變簡單。"],
  [Layers, "弱點複習（SRS）", "分次複習錯題，加深記憶。"],
  [Gem, "養貓、開寶箱", "每答一題 Matcha 都會長大，金幣可以開寶箱。"],
] as const;

export function Guide({ p, finish }: { p: Progress; finish: (score: number, goal: DailyGoal, route?: "placement" | "practice") => void }) {
  const [step, move] = useState(0);
  const [score, target] = useState(p.targetScore);
  const [goal, setGoal] = useState(p.goal);
  const goals: DailyGoal[] = p.goal === 15 ? [10,15,20,30] : [10,20,30];
  return <Sheet guide title="新手引導" close={() => finish(score, goal)}>
    <div className="journey-dots" aria-label={`第 ${step+1} 步，共 3 步`}>{[0,1,2].map(i =>
      <i key={i} data-current={step === i}/>)}</div>
    <motion.div key={step} className="journey-stack" initial={{opacity:0,y:7}} animate={{opacity:1,y:0}}>
      {step === 0 ? <div className="cat-hello"><MatchaCat form={0} mood="happy" size={112}/></div>
        : <div className="journey-crest">{step === 1 ? <Radar/> : <Swords/>}</div>}
      <h3>{["嗨，我是 Matcha！","每一戰，都有收穫","選擇你的第一戰"][step]}</h3>
      {step === 0 && <>
        <p className="cat-hello-line">你練得越多，我就長得越大，<br/>從茶碗裡的小貓一路變成喵上王者。</p>
        <strong>多益目標分數</strong>
        <div className="journey-options">{scores.map(n => <button key={n} aria-pressed={score === n} onClick={() => target(n)}>{n}{n===990 && <small> 滿分</small>}</button>)}</div>
        <strong>每日訓練目標</strong>
        <div className="journey-options">{goals.map(n => <button key={n} aria-pressed={goal === n} onClick={() => setGoal(n)}>{n} 題</button>)}</div>
      </>}
      {step === 1 && lessons.map(([Icon,title,body],i) => <article className="journey-tile" key={title}>
        <Icon/><div><strong>{title}</strong><small>{body}</small>{i===1 && <b>隔天 → 3 天後再考，三天都答對才算牢記</b>}</div>
      </article>)}
      {step < 2 ? <Action className="action-primary" onClick={() => move(step+1)}>下一步 <ArrowRight size={17}/></Action> : <>
        <article className="journey-tile"><Crosshair/><div><strong>目標 {score} 分 · 每日 {goal} 題</strong><small>先打 10 題定級，找到剛好適合你的難度。<br/>也可以先自由練習，段位不變。</small></div></article>
        <Action className="action-primary" onClick={() => finish(score,goal,"placement")}>10 題定級，答錯也沒關係 <ArrowRight size={17}/></Action>
        <Action onClick={() => finish(score,goal,"practice")}>先自由練習</Action>
      </>}
      {step > 0 && <button onClick={() => move(step-1)}>上一步</button>}
    </motion.div>
  </Sheet>;
}

export function DailyEntry({p,at}: {p: Progress; at:number}) {
  const [open, toggle] = useState(false);
  const actions = useContext(JourneyActions)!;
  const [reward, setReward] = useState(0);
  useEffect(() => {
    if (!reward) return;
    const timer = window.setTimeout(() => setReward(0), 4000);
    return () => window.clearTimeout(timer);
  }, [reward]);
  const tasks = dailyQuests(p,at);
  const ready = tasks.some(t => t.ready);
  const week = weeklyStatus(p, at);
  const [weekly, setWeekly] = useState(false);
  // Same diagnosis as the stats page, once there is enough to judge.
  const focus = open ? weakDrills(p, radarStats(p)).find(drill => drill.total >= 10) : undefined;
  const change = (n: number, unit: string) => n ? (n > 0 ? "+" : "") + n + " " + unit : "持平";
  const streak = streakStatus(p,at);
  // Dots already earned in this seven-day lap, and the one today fills.
  const filled = streak.days ? (streak.days-1)%7+1 : 0;
  const earned = streak.done ? filled : filled%7;
  const day = streak.done ? earned : earned+1;
  return <>
    <button className="journey-entry panel" onClick={() => { setWeekly(week.ready && !ready); toggle(true); }}>
      <Flame size={17}/>連續 {streak.days} 天{streak.done ? " ✓" : ` · 今天再 ${streak.left} 題`}
      <span/>每日任務 {tasks.filter(t => t.ready || t.claimed).length}/3
      {(ready || week.ready) && <i aria-label="有獎勵可領取"/>}<ChevronRight size={16}/>
    </button>
    {open && <Sheet title="任務獎勵" close={() => { toggle(false); setReward(0); }}>
      <div className="quest-tabs" role="tablist" aria-label="任務週期">
        {["每日任務","每週挑戰"].map((label,i) => <button key={label} role="tab" id={"quest-tab-"+i}
          aria-controls={"quests-"+i} aria-selected={Number(weekly)===i} tabIndex={Number(weekly)===i ? 0 : -1}
          onClick={() => {setWeekly(Boolean(i)); setReward(0);}}
          onKeyDown={e => {
            if (!["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
            e.preventDefault();
            const next = e.key==="Home" ? 0 : e.key==="End" ? 1 : 1-i;
            const tab = e.currentTarget.parentElement!.children[next] as HTMLButtonElement;
            tab.click();
            tab.focus();
          }}>{label}{(i ? week.ready : ready) && <i aria-label="有獎勵可領取"/>}</button>)}
      </div>
      <div hidden={!weekly} role="tabpanel" id="quests-1" aria-labelledby="quest-tab-1">
        <div className="journey-stack weekly">
          <article className="journey-task week-summary">
            <strong>本週進步回顧</strong><b>{week.active ? "本週剩 "+week.days+" 天" : "請確認裝置日期"}</b>
            <div>本週預測分 {scoreRange(p).preliminary ? "初步估計中" : change(week.score,"分")} · 排位 {change(week.step,"階")}
              <small>本週答題 {week.played} 題 · 攻克 {week.mastered} 個弱點</small>
              {focus && <small>接下來可以多練：{focus.label}</small>}</div>
          </article>
          {week.goals.map(g => <article className="journey-task week-goal" key={g.id} data-claimed={g.claimed}>
            <div>{g.paths.map((path,i) => <div key={path.title}>
              <strong>{i ? "或 " : ""}{path.title} {Math.min(path.goal,path.value)}/{path.goal} {path.unit}</strong>
              <Meter label={path.title} value={Math.min(100,100*path.value/path.goal)}/>
            </div>)}</div>
            <Action disabled={!g.ready} aria-label={g.paths.map(path=>path.title).join("或")+"，"+(g.claimed ? "已領取" : "領取 "+g.gold+" 金幣")} className={g.ready ? "action-primary journey-ready" : ""}
              onClick={() => setReward(actions.claimWeekly(week.key,g.id))}>
              {g.claimed ? "已領取" : (g.ready ? "領取 " : "")+"+"+g.gold+" 金幣"}
            </Action>
          </article>)}
          <article className="week-chest" data-glow={week.chestReady}>
            <HexChest/><div><strong>每週獎勵寶箱</strong>
            <small>完成三項挑戰 · {chestGold} 金幣＋1 件稀有以上收藏</small>
            <Action disabled={!week.chestReady} className={week.chestReady ? "action-primary" : ""}
              onClick={() => actions.openGift("weekly")}>
              {week.chest ? "寶箱已領取" : week.chestReady ? "開啟寶箱" : "已完成 "+week.goals.filter(g=>g.complete).length+"/3"}
            </Action></div>
          </article>
          <small role="status" className={reward ? "journey-reward" : undefined}>
            {reward ? "挑戰完成！獲得 "+reward+" 金幣" : "每週一凌晨零時重置 · 排位與自由練習皆計入"}
          </small>
        </div>
      </div>
      <div hidden={weekly} role="tabpanel" id="quests-0" aria-labelledby="quest-tab-0">
      <div className="journey-stack">
        <article className="journey-tile"><Flame/><div><strong>連續學習 {streak.days} 天 · 最長 {p.longestStreak} 天</strong>
          <small><ShieldCheck size={15}/> 護盾 {Number(p.streakShield)}/1 · 漏一天自動抵銷</small>
          <small>{streak.done ? "今天已完成，明天繼續" : `每天答滿 ${STREAK_ANSWERS} 題才算一天，今天還差 ${streak.left} 題`}</small></div></article>
        <div className="journey-week">{Array.from({length:7},(_,i) => <div key={i} aria-current={day===i+1 ? "date" : undefined} data-done={i<earned}>
          {i<earned ? <Check/> : i===6 ? <Gift/> : <Gem/>}{day===i+1 ? "今天" : `第${i+1}天`}</div>)}</div>
        <b>每逢第 7 天自動獲得 {bonus} 金幣，補滿護盾</b>
        {tasks.map(t => <article className="journey-task" data-claimed={t.claimed} key={t.id}>
          <strong>{t.title} · {Math.min(t.goal,t.value)}/{t.goal}</strong>
          <b>{t.claimed ? "已領取" : `＋${t.gold} 金幣`}</b>
          <Meter label={t.title} value={100*t.value/t.goal}/>
        </article>)}
        <Action disabled={!ready} className={ready ? "action-primary journey-ready" : ""} onClick={() => setReward(actions.claim(p.quests.date))}>
          <Gift size={18}/>{ready ? "一鍵領取" : tasks.every(t=>t.claimed) ? "今日獎勵已領完" : "完成任務後領取"}
        </Action>
        <small role="status" className={reward ? "journey-reward" : undefined}>{reward ? `任務完成 · 獲得 ${reward} 金幣` : "任務於本機時間午夜重置"}</small>
      </div>
      </div>
    </Sheet>}
  </>;
}

export function ReportButton({question}: {question: Challenge}) {
  const actions = useContext(JourneyActions)!;
  const [open, toggle] = useState(false);
  const [issue, select] = useState("");
  const [note, edit] = useState("");
  return <>
    <button className="icon-button" aria-label="回報題目" title="回報題目" onClick={() => toggle(true)}><Flag size={16}/></button>
    {open && <Sheet title="回報題目" close={() => toggle(false)}>
      <div className="journey-stack">
        <strong>選擇一項問題</strong>
        <div className="journey-options issue-list">{issues.map(type =>
          <button key={type} aria-pressed={issue === type} onClick={() => select(type)}>{type}</button>)}</div>
        <textarea aria-label="補充說明（選填）" maxLength={500} placeholder="補充說明（選填）" value={note} onChange={e => edit(e.target.value)}/>
        <small>回報會存在這支手機，傳送「試玩回饋」時會一併附上。</small>
        <Action disabled={!issue} className="action-primary report-submit" onClick={() => {
          actions.report({id:question.id,mode:question.mode,issue,note:note.trim(),timestamp:Date.now()});
          toggle(false); select(""); edit("");
        }}>送出回報</Action>
      </div>
    </Sheet>}
  </>;
}

export function JourneySettings({p, children}: {p: Progress; children: ReactNode}) {
  const actions = useContext(JourneyActions)!;
  const [feedback, setFeedback] = useState(false);
  function download() {
    const url = URL.createObjectURL(new Blob([exportReports(p)],{type:"application/json"}));
    const a = document.createElement("a");
    a.href = url; a.download = "題目回報.json";
    document.body.append(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return <section className="panel profile-section journey-stack">
    {children}
    <SelectField label="多益目標分數" value={p.targetScore} onChange={e=>actions.target(Number(e.target.value))}>
      {scores.map(n=><option key={n} value={n}>{n} 分</option>)}
    </SelectField>
    <Action onClick={actions.replay}><Radar size={17}/>重看新手引導</Action>
    <Action onClick={() => setFeedback(true)}><MessageCircle size={16}/>試玩回饋</Action>
    {feedback && <TesterFeedback p={p} close={() => setFeedback(false)}/>}
    <Action disabled={!p.reports.length} onClick={download}><Flag size={16}/>匯出回報紀錄（{p.reports.length} 筆）</Action>
    <small>本 App 為獨立開發的練習工具，與 ETS 無關，也未獲其認可。TOEIC 為 ETS 的註冊商標，預測分數僅供參考。</small>
  </section>;
}
