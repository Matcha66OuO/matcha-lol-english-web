import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import type { RankView } from "../types";
import { rankName } from "../engine/rankSystem";
import { AvatarSkin } from "./AvatarSkin";
import { RankCrest } from "./RankCrest";

const frames: Record<string, string> = {
  silver: "#cbd5e1", cyan: "#0ac8b9", violet: "#a78bfa", amber: "#f59e0b",
  emerald: "#34d399", crimson: "#fb7185", pearl: "#fbcfe8", star: "#818cf8",
};

export function Showcase({ rank, avatar, frame, title, badges, wins, matches, average, completion }: {
  rank: RankView; avatar?: string; frame?: string; title: string; badges: string;
  wins: number; matches: number; average: string; completion: number;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const key = JSON.stringify([rank.info.id, rank.division, rank.lp, avatar, frame, title, badges, wins, matches, average, completion]);
  const [preview, setPreview] = useState<{ key: string; file?: File }>();
  const file = preview?.key === key ? preview.file : undefined;
  const error = preview?.key === key && !file;
  const accent = frames[frame?.slice(6) ?? ""] ?? "#d9a747";
  // Prepare the PNG before the tap so Safari retains user activation for share().
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.onerror = () => { if (active) setPreview({ key }); };
    image.onload = () => {
      if (!active) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1440;
      canvas.height = 840;
      const ctx = canvas.getContext("2d");
      if (!ctx) return setPreview({ key });
      ctx.drawImage(image, 0, 0);
      canvas.toBlob(blob => {
        if (!active) return;
        if (blob) setPreview({ key, file: new File([blob], "Matcha-戰績.png", { type: "image/png" }) });
        else setPreview({ key });
      }, "image/png");
    };
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg.current!));
    return () => { active = false; };
  }, [key]);

  async function exportCard() {
    if (!file) return;
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] }))
        return await navigator.share({ files: [file] });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  return <>
    <svg className="player-card" ref={svg} width="1440" height="840" viewBox="0 0 720 420"
      role="img" aria-label={`${rankName(rank)}・${title}・1v1 ${wins} 勝，共 ${matches} 場，平均 ${average} 秒，圖鑑 ${completion}%`}
      fontFamily="system-ui,sans-serif" fill="#fff1d0">
      <defs>
        <linearGradient id="foil"><stop stopColor="#916428"/><stop offset=".45" stopColor="#ffe6a2"/><stop offset="1" stopColor="#a57931"/></linearGradient>
        <radialGradient id="arena" cx=".8" cy=".25" r=".84"><stop stopColor="#273954"/><stop offset=".68" stopColor="#0b162a"/><stop offset="1" stopColor="#060c16"/></radialGradient>
      </defs>
      <rect width="720" height="420" fill="url(#arena)"/>
      <path d="M20 4H716V400L700 416H4V20Z M6 62H714 M6 290H714" fill="none" stroke="url(#foil)" strokeWidth="2"/>
      <path d="M352 289 560 62H694L490 289Z M516 289 715 70V129L567 289Z" fill="#dbb458" opacity=".06"/>
      <text x="32" y="43" fontSize="25" letterSpacing="5" fontWeight="800">MATCHA</text>
      <text x="684" y="42" textAnchor="end" fontSize="22" fill="#e8c77b">1v1　{wins} 勝 ／ {matches} 場</text>
      <circle cx="107" cy="157" r="71" stroke={accent} strokeWidth="8" fill="#080e18"/>
      <circle cx="107" cy="157" r="78" stroke="url(#foil)" strokeWidth="3" strokeDasharray="55 6" fill="none"/>
      <svg x="41" y="91" width="132" height="132"><AvatarSkin inline size={132} id={avatar}/></svg>
      <text x="211" y="135" fontSize="29" fill="#e8c77b">{title}</text>
      <text x="209" y="195" fontSize="43" fontWeight="800">{rankName(rank)}</text>
      <svg x="482" y="72" width="198" height="158"><RankCrest tier={rank.info.id}/></svg>
      <text x="582" y="263" textAnchor="middle" fontSize="28" fill="#f5d898" fontWeight="700">{rank.lp} LP</text>
      {badges ? badges.split("|").slice(0, 3).map((name, i) =>
        <g key={name} transform={`translate(${32 + i * 154} 253)`}>
          <path d="M0 0 10 -13 20 0 10 13Z" fill="url(#foil)"/><text x="26" y="8" fontSize="21">{name.replace(/徽章$/, "")}</text>
        </g>) : <text x="34" y="261" fill="#a7b5ca" fontSize="22">尚未裝備展示徽章</text>}
      {[["1v1 勝率", matches ? Math.round(wins / matches * 100) + "%" : "—"], ["平均答題", average + " 秒"], ["圖鑑完成度", completion + "%"]].map(([label, value], i) =>
        <g key={label} transform={`translate(${120 + i * 240} 330)`} textAnchor="middle">
          {i > 0 && <path d="M-120 -19V60" stroke="#78643e"/>}
          <text fontSize="23" fill="#b5c4d9">{label}</text>
          <text y="52" fontWeight="800" fontSize="38" fill={i === 1 ? "#72eadd" : "#ffe4a1"}>{value}</text>
        </g>)}
    </svg>
    <button type="button" className="export-card" disabled={!file} onClick={exportCard}>
      <Download size={17}/>{error ? "圖片產生失敗，請重新載入" : "匯出分享圖"}
    </button>
  </>;
}
