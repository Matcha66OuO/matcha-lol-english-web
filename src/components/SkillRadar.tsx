import { useId } from "react";
import { motion } from "framer-motion";
import { percentage, SKILL_LABELS } from "../engine/adaptiveEngine";
import type { Skill, Skills } from "../types";
import { spring } from "./presentation";

const axes: Skill[] = ["vocabulary", "grammar", "workplace", "context"];
const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const center = [160, 116];
const radius = 80;

function point(index: number, fraction: number): [number, number] {
  return [
    center[0] + directions[index][0] * radius * fraction,
    center[1] + directions[index][1] * radius * fraction,
  ];
}
function grid(fraction: number) {
  return axes.map((_, index) => point(index, fraction).join(",")).join(" ");
}

export function SkillRadar({ skills }: { skills: Skills }) {
  const id = useId();
  const scores = axes.map((axis) => percentage(skills[axis]));
  const measured = axes.some((axis) => skills[axis].total > 0);
  const points = scores.map((score, index) => point(index, score / 100));
  const label = axes.map((axis) => `${SKILL_LABELS[axis]} ${skills[axis].total ? `${percentage(skills[axis])}%` : "尚未作答"}`).join("，");

  return (
    <svg className="skill-radar" viewBox="0 0 320 242" role="img" aria-label={`能力雷達，${label}`}>
      <defs>
        <radialGradient id={`radar-${id}`}>
          <stop stopColor="#0ac8b9" stopOpacity=".4" />
          <stop offset="1" stopColor="#0ac8b9" stopOpacity=".12" />
        </radialGradient>
      </defs>
      {[1, .75, .5, .25].map((ring) => <polygon key={ring} points={grid(ring)} className="radar-grid" />)}
      {directions.map((_, index) => {
        const [x, y] = point(index, 1);
        return <line key={axes[index]} x1={center[0]} y1={center[1]} x2={x} y2={y} className="radar-axis" />;
      })}
      {measured ? <>
        <motion.polygon initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={spring} points={points.map((coordinates) => coordinates.join(",")).join(" ")}
          fill={`url(#radar-${id})`} className="radar-area" />
        {points.map(([x, y], index) => skills[axes[index]].total > 0 && <circle key={axes[index]} cx={x} cy={y} r="3.6" className="radar-dot" />)}
      </> : <circle cx={center[0]} cy={center[1]} r="3" className="radar-dot" />}
      {axes.map((axis, index) => {
        const [x, y] = point(index, index % 2 ? 1.52 : 1.30);
        return <text key={axis} x={x} y={y} className="radar-label" textAnchor="middle">
          {SKILL_LABELS[axis]}<tspan x={x} dy="13">{skills[axis].total ? `${scores[index]}%` : "—"}</tspan>
        </text>;
      })}
    </svg>
  );
}
