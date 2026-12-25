import { ScoreEstimate } from "./StudyTools";
import { abilities, abilityLabels } from "../engine/adaptiveEngine";
import type { Progress } from "../types";

export function SkillRadar({ progress, at }: { progress: Progress; at: number }) {
  const points = Object.values(progress.weakPoints);
  const queued = points.filter(point => point.box < 3 || point.due <= at).length;
  const due = points.filter(point => point.due <= at).length;
  return <div className="ability-report">
    <ScoreEstimate p={progress}/>
    <p className="panel-note">依題目難度與作答結果估算 TOEIC 分數區間</p>
    {abilities.map(key => {
      const { rating, toeic, cefr } = progress.abilities[key];
      return <div key={key} className="ability-row">
        <strong>{abilityLabels[key]}</strong><b>{cefr}</b>
        <span><i style={{ width: rating / 28 + "%" }}/></span>
        <output>{toeic}</output>
      </div>;
    })}
    <p className="panel-note">答錯的題會列入弱點，之後隔題答對或到期答對即可攻克。</p>
    <footer>待複習弱點 <b>{queued}</b>{due > 0 && <small>（現在到期 {due}）</small>}　已攻克弱點 <b>{progress.masteredWeakPoints}</b></footer>
  </div>;
}
