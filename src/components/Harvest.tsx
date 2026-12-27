import { Check, Sprout } from "lucide-react";
import { CAMPAIGN_REVIEWS, dueTomorrow } from "../engine/campaign";
import { harvest, type Gain } from "../engine/harvest";
import { MASTERY_STEPS } from "../engine/srsEngine";
import type { Progress } from "../types";

function Lead({ gain }: { gain: Gain }) {
  return <span><b lang={gain.english ? "en" : undefined}>{gain.label}</b> {gain.left ? "今天答對了" : "攻克了！"}
    <small>{gain.left ? `${gain.missed ? "之前你答錯過，" : ""}再對 ${gain.left} 天就攻克` : "三個不同的日子都答對了"}</small></span>;
}

// One card for what today's play was worth: warm-up and matches together,
// because a single match often moves nothing.
export function Harvest({ p, at, missed = 0, complete = false }: {
  p: Progress; at: number; missed?: number; complete?: boolean;
}) {
  const gains = harvest(p, at);
  const [best, ...rest] = gains;
  const tomorrow = Math.min(dueTomorrow(p, at), CAMPAIGN_REVIEWS);
  const notes = [
    rest.length ? `另外 ${rest.length} 個弱點也前進一步` : "",
    tomorrow ? `明天有 ${tomorrow} 題等你複習` : "",
  ].filter(Boolean);
  return <section className="harvest" data-mastered={(best && !best.left) || undefined}>
    <header><strong><Sprout size={17} aria-hidden="true" />今天的收穫</strong>
      {complete && <span><Check size={14} aria-hidden="true" />今日戰役完成</span>}</header>
    {best ? <p><span className="harvest-steps" role="img" aria-label={`攻克進度 ${best.box}／${MASTERY_STEPS}`}>
        {Array.from({ length: MASTERY_STEPS }, (_, i) => <i key={i} data-on={i < best.box || undefined} />)}</span>
      <Lead gain={best} /></p>
      : <p>{missed ? `答錯的 ${missed} 題已排入複習，三個不同的日子答對就攻克` : "全部答對，沒有新的弱點"}</p>}
    {!!notes.length && <small>{notes.join(" · ")}</small>}
  </section>;
}
