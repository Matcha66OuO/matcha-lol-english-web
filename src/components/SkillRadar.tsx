import { ScoreEstimate } from "./StudyTools";
import { abilities, abilityLabels } from "../engine/adaptiveEngine";
import type { Progress } from "../types";

export function SkillRadar({ progress, at }: { progress: Progress; at: number }) {
  const points = Object.values(progress.weakPoints);
  const queued = points.filter(point => point.box < 3 || point.due <= at).length;
  const due = points.filter(point => point.due <= at).length;
  return <div className="ability-report">
    <ScoreEstimate p={progress}/>
    <p className="panel-note">出題用的數值，每答一題就會變動，比上面的程度跳得快</p>
    {abilities.map(key => {
      const { rating, cefr } = progress.abilities[key];
      return <div key={key} className="ability-row">
        <strong>{abilityLabels[key]}</strong><b>{cefr}</b>
        <span><i style={{ width: rating / 28 + "%" }}/></span>
        <output>{rating}</output>
      </div>;
    })}
    <p className="panel-note">答錯的題會列入弱點，在三個不同的日子都答對才算攻克。</p>
    <footer>待複習弱點 <b>{queued}</b>{due > 0 && <small>（現在到期 {due}）</small>}　已攻克弱點 <b>{progress.masteredWeakPoints}</b></footer>
  </div>;
}
