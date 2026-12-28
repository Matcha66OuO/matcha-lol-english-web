import type { ReactNode } from "react";

// Part 1 pictures. Drawn here, so they load with the paper and work offline.
const wheel = (x: number, y: number, r: number) => <g key={`${x}`} fill="none"><circle cx={x} cy={y} r={r} stroke="#22282f" strokeWidth="5" />
  {[0, 45, 90, 135].map(turn => <path key={turn} d={`M${x - r} ${y}h${2 * r}`} transform={`rotate(${turn} ${x} ${y})`} stroke="#8d969f" strokeWidth="1" />)}
  <circle cx={x} cy={y} r="4" fill="#22282f" /></g>;
function bike(x: number, color: string) {
  return <g key={x} transform={`translate(${x} 0)`} strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="60" cy="236" rx="72" ry="6" fill="#0003" />{wheel(22, 205, 28)}{wheel(98, 205, 28)}
    <path d="M22 205 44 160H84L56 205ZM44 160 56 205M84 160 98 205" fill="none" stroke={color} strokeWidth="6" />
    <path d="M44 160 40 146M84 160 80 138" fill="none" stroke="#59636d" strokeWidth="5" /><path d="M28 145h24" stroke="#22282f" strokeWidth="8" />
    <path d="M80 138q14-6 18 6" fill="none" stroke="#22282f" strokeWidth="5" /><circle cx="56" cy="205" r="7" fill="#59636d" /></g>;
}
const box = (x: number, y: number, w: number, h: number) => <g key={`${x}-${y}`}><path d={`M${x} ${y}h${w}v${h}h${-w}z`} fill="#c99a62" stroke="#8a6236" strokeWidth="2" />
  <path d={`M${x + w / 2 - 7} ${y}h14v${h}h-14z`} fill="#e2c08d" /><path d={`M${x + 8} ${y + h - 16}h18v9h-18z`} fill="#f4ead8" /></g>;
function chair(x: number, y: number, flip = 1) {
  return <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${flip} 1)`}><path d="M4 0h8l4 40h-9z" fill="#2f5d73" /><path d="M6 38h34v8H7z" fill="#3d7690" />
    <path d="M10 46 6 82M37 46l4 36" stroke="#30373e" strokeWidth="4" /></g>;
}
const parasol = (x: number, color: string) => <g key={x}><path d={`M${x} 60v150`} stroke="#d9dde1" strokeWidth="6" />
  <path d={`M${x - 88} 98Q${x} 6 ${x + 88} 98Z`} fill={color} /><path d={`M${x - 30} 98Q${x - 24} 50 ${x} 52Q${x + 24} 50 ${x + 30} 98Z`} fill="#fff6e3" />
  <path d={`M${x - 46} 178h92`} stroke="#7a5535" strokeWidth="9" strokeLinecap="round" /><path d={`M${x - 26} 236 ${x} 182l26 54`} fill="none" stroke="#5c3f27" strokeWidth="5" />
  <path d={`M${x - 24} 162h14v12h-14zM${x + 10} 162h14v12h-14z`} fill="#fff" stroke="#b9c0c6" /></g>;
const jars = (y: number, seed: number) => Array.from({ length: 11 }, (_, i) => {
  const color = ["#b5452f", "#d99a2b", "#5f8d3e", "#8a3f63"][(i * 3 + seed) % 4];
  return <g key={`${y}-${i}`}><path d={`M${36 + i * 30} ${y - 34}h20v34h-20z`} fill={color} /><path d={`M${34 + i * 30} ${y - 41}h24v8h-24z`} fill="#e8e3d6" />
    <path d={`M${36 + i * 30} ${y - 23}h20v11h-20z`} fill="#fff8e6" /></g>;
});

const SCENES: Record<string, ReactNode> = {
  bikes: <><path d="M0 0h400v176H0z" fill="#b9694c" />{Array.from({ length: 9 }, (_, row) => <path key={row} d={`M0 ${row * 20}h400`} stroke="#d99a80" strokeWidth="2" />)}
    {Array.from({ length: 9 }, (_, row) => <path key={`b${row}`} d={`M${row % 2 * 22} ${row * 20 + 10}h400`} stroke="#d99a80" strokeWidth="20" strokeDasharray="2 42" />)}
    <path d="M0 176h400v74H0z" fill="#a9aeb1" /><path d="M0 176h400v8H0z" fill="#7d8386" />{[12, 138, 264].map((x, i) => bike(x, ["#1f7a8c", "#d24b3e", "#e0a526"][i]))}</>,
  boxes: <><path d="M0 0h400v190H0z" fill="#d7dcdf" /><path d="M0 190h400v60H0z" fill="#8f979c" /><path d="M236 22h140v168H236z" fill="#eaf5fb" /><path d="M236 22h140v36H236z" fill="#6c7a84" />
    {[31, 40, 49].map(y => <path key={y} d={`M236 ${y}h140`} stroke="#55616a" strokeWidth="2" />)}<path d="M236 150h140v40H236z" fill="#b9c79c" /><path d="M230 18h152v172h-8V26H238v164h-8z" fill="#4a555d" />
    <path d="M28 40h70v52H28z" fill="#f2c230" /><path d="M63 50l22 34H41z" fill="#30363b" /><ellipse cx="170" cy="234" rx="112" ry="7" fill="#0003" />
    {box(92, 142, 78, 62)}{box(174, 150, 70, 54)}{box(104, 90, 66, 52)}{box(176, 104, 60, 46)}{box(136, 48, 62, 42)}
    <path d="M78 204h184v10H78z" fill="#2b5f8a" /><path d="M78 208 52 66h-16" fill="none" stroke="#2b5f8a" strokeWidth="7" strokeLinecap="round" />
    {[104, 236].map(x => <g key={x}><circle cx={x} cy="224" r="12" fill="#22282f" /><circle cx={x} cy="224" r="4" fill="#aab2b8" /></g>)}</>,
  cafe: <><path d="M0 0h400v170H0z" fill="#bfe3f2" /><path d="M0 60h400v112H0z" fill="#e9d3ae" />{[18, 146, 274].map(x => <g key={x}><path d={`M${x} 84h106v88H${x}z`} fill="#7fa7b5" /><path d={`M${x + 53} 84v88M${x} 124h106`} stroke="#f7efe0" strokeWidth="5" /></g>)}
    <path d="M0 170h400v80H0z" fill="#c7bfb2" />{[0, 80, 160, 240, 320].map(x => <path key={x} d={`M${x + 40} 170 ${x} 250`} stroke="#b1a899" strokeWidth="2" />)}
    {chair(26, 154)}{chair(174, 154, -1)}{chair(226, 154)}{chair(374, 154, -1)}{parasol(100, "#cf4b3c")}{parasol(300, "#2f7f79")}</>,
  meeting: <><path d="M0 0h400v160H0z" fill="#e4e7e6" /><path d="M0 160h400v90H0z" fill="#8c7a68" /><path d="M118 20h164v92H118z" fill="#22303a" /><path d="M126 28h148v76H126z" fill="#dcecf5" />
    <path d="M140 92V70h16v22M166 92V56h16v36M192 92V64h16v28M218 92V44h16v48" fill="#5b93b5" /><path d="M18 30h66v96H18zM316 30h66v96h-66z" fill="#a9d3e6" stroke="#fff" strokeWidth="5" />
    {[82, 142, 202, 262].map(x => <g key={x}><path d={`M${x} 126h38v34h-38z`} rx="6" fill="#2f5d73" /><path d={`M${x + 19} 160v14`} stroke="#30373e" strokeWidth="5" /></g>)}
    <path d="M66 164h268l34 34H32z" fill="#c79358" /><path d="M32 198h336v10H32z" fill="#94683a" /><path d="M56 208v36M344 208v36" stroke="#6d4a27" strokeWidth="9" />
    {[62, 136, 210, 284].map(x => <g key={x}><path d={`M${x} 190h54v42h-54z`} fill="#3d7690" stroke="#264d5f" strokeWidth="2" /><path d={`M${x + 27} 232v16M${x + 10} 249h34`} stroke="#30373e" strokeWidth="5" /></g>)}</>,
  shelves: <><path d="M0 0h400v212H0z" fill="#f0e4cf" /><path d="M0 212h400v38H0z" fill="#a98761" /><path d="M18 8h352v206H18z" fill="#8a5f38" /><path d="M28 16h332v190H28z" fill="#5e3f24" />
    {[72, 136, 200].map(y => <path key={y} d={`M24 ${y}h340v9H24z`} fill="#b07f4e" />)}{jars(72, 0)}{jars(136, 1)}{jars(200, 2)}
    <g stroke="#e3e7ea" strokeWidth="9" strokeLinecap="round"><path d="M214 240 272 10M274 240 324 10" />{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${223 + i * 9.4} ${204 - i * 37}h${57 - i * 1.6}`} strokeWidth="7" />)}</g></>,
};

export function ExamArt({ name }: { name: string }) {
  return <svg className="exam-art" viewBox="0 0 400 250" role="img" aria-label="Part 1 的圖">{SCENES[name]}</svg>;
}
