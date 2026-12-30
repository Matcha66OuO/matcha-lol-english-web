import { useId } from "react";
import closed from "../art/chest/shop-closed.webp";
import opened from "../art/chest/shop-open.webp";

// The shop's chest is painted, shut and open on one canvas. The free daily and
// weekly ones keep the drawing below until theirs are.
export const ShopChest = () => <span className="hex-chest shop-box" aria-hidden="true">
  <img className="chest-body" src={closed} width={640} height={562} alt="" draggable={false}/><img className="chest-open" src={opened} alt="" draggable={false}/></span>;

// Separate lid, interior, clasps and cut crystal so the light comes from
// behind the front plate as the hinges open.
export function HexChest() {
  const key = useId();
  const paint = (name: string) => `url(#${key}-${name})`;
  const gold = paint("gold"), steel = paint("steel"), trim = paint("trim");
  return <svg className="hex-chest" viewBox="0 0 320 300" aria-hidden="true" strokeLinejoin="round">
    <defs>
      <linearGradient id={key+"-gold"} x2=".3" y2="1">
        <stop stopColor="#fff5cb"/><stop offset=".23" stopColor="#e6b65f"/><stop offset=".45" stopColor="#8d531d"/>
        <stop offset=".56" stopColor="#ffdd8d"/><stop offset=".84" stopColor="#ba782e"/><stop offset="1" stopColor="#633910"/>
      </linearGradient>
      <linearGradient id={key+"-trim"} x2="1" y2=".15">
        <stop stopColor="#673817"/><stop offset=".19" stopColor="#f2c36d"/><stop offset=".51" stopColor="#fff2b1"/>
        <stop offset=".8" stopColor="#b67e36"/><stop offset="1" stopColor="#613615"/>
      </linearGradient>
      <linearGradient id={key+"-steel"} x2="0" y2="1">
        <stop stopColor="#628495"/><stop offset=".14" stopColor="#253e54"/><stop offset=".55" stopColor="#0c1e34"/>
        <stop offset=".86" stopColor="#173751"/><stop offset="1" stopColor="#070f1c"/>
      </linearGradient>
      <radialGradient id={key+"-glow"}>
        <stop stopColor="#d5ffff"/><stop offset=".36" stopColor="#19fff5" stopOpacity=".8"/>
        <stop offset="1" stopColor="#00aaff" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={key+"-light"} x2="0" y2="1">
        <stop stopColor="white" stopOpacity="0"/><stop offset=".75" stopColor="#74fffa"/><stop offset="1" stopColor="white"/>
      </linearGradient>
    </defs>
    <ellipse cx="160" cy="252" rx="160" ry="42" fill={paint("glow")}/>
    <ellipse cx="160" cy="249" rx="128" ry="21" fill="#071221" stroke={gold} strokeWidth="4"/>
    <ellipse cx="160" cy="246" rx="114" ry="16" fill="none" stroke="#66fdf5" strokeWidth="2"/>
    <g className="chest-body">
      <path d="M42 132H278L266 225 245 242H75L54 225Z" fill={gold} stroke="#3d2414" strokeWidth="5"/>
      <path d="M51 137H269L258 218 240 231H80L62 218Z" fill={steel} stroke="#ffde99" strokeWidth="2"/>
      <path d="M50 143L73 116H247L270 143 248 162H72Z" fill="#05121e" stroke={trim} strokeWidth="5"/>
      <ellipse cx="160" cy="145" rx="110" ry="18" fill={paint("glow")}/>
      <g className="chest-lid">
        <path d="M36 144V101L65 67 92 59H228L255 67 284 101V144Z" fill={gold} stroke="#432715" strokeWidth="5"/>
        <path d="M45 135V103L72 74 94 68H226L248 74 275 103V135Z" fill={steel} stroke="#ffe4a2" strokeWidth="2"/>
        <path d="M50 104L78 76H242L270 104Z" fill="#37526a"/>
        <path d="M62 104L85 83H235L258 104Z" fill="#12263d" stroke="#7597a6"/>
        <path d="M37 108H283V120H37Z" fill={gold}/>
        <path d="M109 69L125 101H195L211 69M127 78H193" stroke={trim} strokeWidth="5" fill="none"/>
        {[false,true].map(mirror => <g key={String(mirror)} transform={mirror ? "translate(320) scale(-1 1)" : undefined}>
          <path d="M77 65H101L86 104V141H60V103Z" fill={trim} stroke="#ffe1a0" strokeWidth="1.5"/>
          <path d="M84 71H94L80 104V135H67V104Z" fill="#513621"/>
          <path d="M88 76L74 105V131" stroke="#f4be65" strokeWidth="4" fill="none"/>
          <circle cx="73" cy="112" r="6" fill={gold} stroke="#512b11"/>
        </g>)}
        <path d="M33 135H287V149H33Z" fill={gold} stroke="#633d1c" strokeWidth="2"/>
      </g>
      <path className="opening-light" d="M68 155L5 0H315L252 155Z" fill={paint("light")}/>
      <path d="M42 154H278" stroke="#89ffff" strokeWidth="6"/>
      <path d="M47 160H273L267 177H53Z" fill={gold}/>
      {[false,true].map(mirror => <g key={String(mirror)} transform={mirror ? "translate(320) scale(-1 1)" : undefined}>
        <path d="M57 162H88L92 214 116 235H73L58 219Z" fill={trim} stroke="#563213" strokeWidth="2"/>
        <path d="M64 172H80L84 217 93 226H77L68 216Z" fill="#1e2d37" stroke="#ffe09c"/>
        <path d="M94 182L125 189 145 219H114L97 208Z" fill="#071524" stroke={gold} strokeWidth="3"/>
        <path d="M103 193L119 198 127 209" stroke="#33ecf0" fill="none" strokeWidth="3"/>
        {[179,211].map(y=><circle key={y} cx={y===179?72:76} cy={y} r="5" fill={gold} stroke="#3c230b"/>)}
      </g>)}
      <path d="M160 102L207 134V179L160 220 113 179V134Z" fill={gold} stroke="#492915" strokeWidth="4"/>
      <path d="M160 112L198 139V175L160 208 122 175V139Z" fill="#081928" stroke="#ffedae" strokeWidth="2"/>
      <circle className="crystal-halo" cx="160" cy="159" r="57" fill={paint("glow")}/>
      <path d="M160 123L188 155 160 196 132 155Z" fill="#028dac" stroke="#adffff" strokeWidth="2"/>
      <path d="M160 123V161L132 155Z" fill="#c6ffff"/><path d="M160 123L188 155 160 161Z" fill="#44f8fa"/>
      <path d="M132 155L160 161V196Z" fill="#0cd6dd"/>
      <path d="M160 137L172 156 160 176 148 156Z" fill="#f4ffff"/>
    </g>
  </svg>;
}
