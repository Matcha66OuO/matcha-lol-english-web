import { useId } from "react";
import { RANKS } from "../engine/rankSystem";
import type { RankId } from "../types";

export function RankCrest({ tier, className }: { tier: RankId; className?: string }) {
  const rank = RANKS.find((entry) => entry.id === tier)!;
  const level = RANKS.indexOf(rank);
  const uid = useId();
  const paint = (name: string) => `url(#${uid}-${name})`;
  const high = level >= 6;
  const royal = level >= 7;
  const jewel = tier === "iron" ? "#82d4e3" : rank.light;

  return (
    <svg className={className} viewBox="0 0 100 89" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}-metal`} x1="12" y1="9" x2="69" y2="77" gradientUnits="userSpaceOnUse">
          <stop stopColor={rank.light} />
          <stop offset=".24" stopColor={rank.mid} />
          <stop offset=".42" stopColor={rank.deep} />
          <stop offset=".57" stopColor={rank.light} />
          <stop offset=".71" stopColor={rank.mid} />
          <stop offset="1" stopColor="#101421" />
        </linearGradient>
        <linearGradient id={`${uid}-plate`} x1="38" y1="14" x2="67" y2="69" gradientUnits="userSpaceOnUse">
          <stop stopColor={rank.light} />
          <stop offset=".26" stopColor={rank.mid} />
          <stop offset=".52" stopColor={rank.deep} />
          <stop offset=".79" stopColor="#111722" />
          <stop offset="1" stopColor={rank.mid} />
        </linearGradient>
        <linearGradient id={`${uid}-edge`} x1="0" y1="16" x2="0" y2="79" gradientUnits="userSpaceOnUse">
          <stop stopColor={rank.light} />
          <stop offset=".5" stopColor={rank.mid} />
          <stop offset="1" stopColor={rank.deep} />
        </linearGradient>
        <radialGradient id={`${uid}-gem`} cx=".43" cy=".28" r=".75">
          <stop stopColor="#f4fcff" />
          <stop offset=".23" stopColor={jewel} />
          <stop offset=".51" stopColor={rank.mid} />
          <stop offset="1" stopColor={rank.deep} />
        </radialGradient>
      </defs>

      {high && <path d="M50 4 68 19l20-8-6 25 9 13-18 11-6 15-17 11-17-11-6-15L9 49l9-13-6-25 20 8Z" fill={rank.deep} stroke={rank.mid} strokeWidth=".55" />}
      <path d={rank.wings} transform="translate(0 3)" fill="#02050b" stroke="#02050b" strokeWidth="3" />
      <path d={rank.wings} fill={paint("metal")} stroke={paint("edge")} strokeWidth=".9" />
      <path d="M12 36 35 49l15 11-16-5-13-8Zm76 0L65 49 50 60l16-5 13-8ZM25 56l25 11 25-11-14 13-11 7-11-7Z" fill="#030810" opacity=".63" />
      <path d="m15 37 16 11 12 4m42-15L69 48l-12 4m-30 7 17 7m29-7-17 7" stroke={rank.light} strokeWidth=".65" opacity=".85" />
      {level >= 3 && <path d="m12 23 12 5 15 17-12-8Zm76 0-12 5-15 17 12-8Z" fill={rank.light} opacity=".38" />}
      {royal && <path d="m31 20 7-10 7 6L50 2l5 14 7-6 7 10-19 9Z" fill={paint("metal")} stroke={rank.light} strokeWidth=".7" />}
      <path d={rank.cut} transform="translate(0 2)" fill="#070b13" stroke={rank.deep} strokeWidth="3.8" />
      <path d={rank.cut} fill={paint("plate")} stroke={paint("edge")} strokeWidth="1.2" />
      <path d="m50 26 11 11-2.7 13L50 57l-8.3-7L39 37Z" fill="#080d16" stroke={rank.light} strokeWidth=".55" />
      <path d="m50 30 8 9-2.6 9L50 53l-5.4-5-2.6-9Z" fill={paint("gem")} stroke={jewel} strokeWidth=".65" />
      <path d="m50 30-1 12-7-3Zm0 23-1-11 9-3-2.6 9Z" fill="#f3ffff" opacity=".24" />
      <path d="m42 39 7 3 1 11-5.4-5Z" fill="#050f21" opacity=".46" />
      <path d="m40 36 10-11 10 11M40 51l10 9 10-9m-19 16 9 8 9-8" stroke={rank.light} strokeWidth=".65" opacity=".74" />
      {level >= 4 && <path d="m30 48 3 3-3 3-3-3Zm40 0 3 3-3 3-3-3Z" fill={jewel} opacity=".85" />}
      {royal && <path d="m50 63 3 5-3 4-3-4Z" fill={jewel} />}
      {tier === "challenger" && <path d="M9 29 5 8l14 15m72 6 4-21-14 15M36 10l4 7m24-7-4 7" stroke="#fff4ba" strokeWidth="1.1" />}
    </svg>
  );
}
