import type { radarStats } from "../engine/profile";

const radius = 84;
const center = [170, 150];
// First baselines of three-line labels, outside the plot even at 100%.
const labels = [[170, 18], [296, 78], [296, 197], [170, 260], [44, 197], [44, 78]];

function point(i: number, r: number) {
  const angle = i * Math.PI / 3;
  return [center[0] + Math.sin(angle) * r, center[1] - Math.cos(angle) * r];
}

export function HexRadar({ axes }: { axes: ReturnType<typeof radarStats> }) {
  const measured = axes.flatMap((a, i) => a.total ? [point(i, radius * a.score / 100)] : []);
  return <svg className="skill-radar hex" viewBox="0 0 340 300" role="img"
    aria-label={axes.map(a => a.label + (a.total ? a.score + " 分，" + a.total + " 題" : "尚無資料")).join("，")}>
    {[1, .75, .5, .25].map(scale => <polygon key={scale} className="radar-grid"
      points={axes.map((_, i) => point(i, radius * scale)).join(" ")} />)}
    {axes.map((a, i) => {
      const [x, y] = point(i, radius);
      const [tx, ty] = labels[i];
      return <g key={a.label}>
        <line className="radar-axis" x1={center[0]} y1={center[1]} x2={x} y2={y} />
        <text x={tx} y={ty} textAnchor="middle" className="radar-label">{a.label}
          <tspan x={tx} dy="17">{a.total ? a.score + (a.label === "答題速度" ? " 分" : "%") : "尚無資料"}</tspan>
          {!!a.total && <tspan x={tx} dy="14">{a.total} 題</tspan>}
        </text>
      </g>;
    })}
    {measured.length >= 2 && <polygon points={measured.join(" ")} fill="#18d5bd38" className="radar-area" />}
    {measured.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" className="radar-dot" />)}
  </svg>;
}
