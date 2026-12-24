import type { Opponent } from "../engine/duel";

const rims = ["", "#db996c", "#d7e5fa", "#ffd267", "#5af2c4", "#90dafa", "#ffcc58"];
const ink = "#101323";

export function OpponentAvatar({ opponent, size = 52 }: { opponent: Opponent; size?: number }) {
  const { id, tier, boss } = opponent;
  const rim = rims[tier];
  const final = id === "final-990";
  const tactical = id === "listener";
  const sleepy = id === "coffee";
  const hood = id === "lost-minion";
  const suit = id === "presenter";
  const patrol = id === "grammar-patrol";
  return <svg className="opponent-avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
    stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <circle cx="32" cy="32" r="30" fill={ink} stroke={rim} strokeWidth="3"/>
    <circle cx="32" cy="32" r="27" fill={rim} fillOpacity=".19" stroke="none"/>
    <path d="M13 51Q32 30 51 51Q32 67 13 51" fill={hood ? "#a94a39" : boss ? "#98622b" : "#263558"}/>
    {boss ? <>
      <path d="M11 44L14 21L32 9L50 21L53 44L32 56Z" fill={final ? "#382344" : "#e89d32"} stroke="#ffdb78"/>
      <path d="M15 26L32 32L49 26L44 45L32 52L20 45Z" fill={ink}/>
      <path d={final ? "M15 26L8 10L24 19L32 3L40 19L56 10L49 26L32 34Z" : "M16 28L5 15L21 20L32 8L43 20L59 15L48 28L32 35Z"} fill="#cc8228" stroke="#ffe18c"/>
      <path d="M32 13L38 23L32 32L26 23Z" fill={final ? "#ff395e" : "#78faff"}/>
      <path d="M21 34L29 38L24 39ZM43 34L35 38L40 39Z" fill="white" stroke={final ? "#ff485b" : "#5aeaff"} style={{filter:`drop-shadow(0 0 3px ${final ? "#ff234b" : "#56ecff"})`}}/>
      <path d="M22 49L32 43L42 49L32 57Z" fill="#83512a" stroke="#ffdf76"/>
      <path d="M24 59L32 53L40 59L32 63Z" fill={rim}/>
    </> : hood ? <>
      <path d="M10 42Q8 17 36 7L32 14Q51 15 54 42L44 50H20Z" fill="#bf513d"/>
      <path d="M15 38Q16 25 32 21Q48 25 49 38Q48 48 32 48Q16 48 15 38" fill={ink} stroke="#ffc278"/>
      {[25,39].map(x => <ellipse key={x} cx={x} cy="36" rx="3" ry="5" fill="#ffdf77" stroke="none"/>)}
      <path d="M19 48L32 53L45 48" stroke="#ffca63" strokeWidth="4"/>
    </> : <>
      <rect x="14" y="15" width="36" height="32" rx="15" fill={tactical ? "#83ad99" : "#ffd3a1"}/>
      <path d={suit ? "M13 32L11 14L18 16L16 8Q53 5 50 33L40 20L21 27L22 22Z" : "M13 32Q8 8 29 11L25 6Q55 9 50 32L41 22L40 27L29 21L20 27L21 22Z"} fill={sleepy ? "#985638" : tactical ? "#226259" : "#302841"}/>
      {sleepy ? <path d="M20 33Q24 37 28 33M36 33Q40 37 44 33M30 41Q32 38 34 41" fill="none"/> :
        <path d="M24 32V35M40 32V35" strokeWidth="4"/>}
      {(tactical || id === "commuter") && <g stroke={tactical ? "#61cca5" : "#7dd3fc"}>
        <path d="M11 33C8 1 56 1 53 33" fill="none" strokeWidth="4"/>
        {[8,47].map(x => <rect key={x} x={x} y="27" width="9" height="15" rx="4" fill={ink}/>)}
      </g>}
      {tactical && <>
        <path d="M16 37L32 33L48 37L43 46L32 50L21 46Z" fill="#142b32"/>
        <path d="M52 39Q51 48 36 44" fill="none" stroke="#a6ffdf"/>
        <circle cx="39" cy="31" r="6" fill="#b22d45" stroke="#ffb695"/><path d="M39 27V35M35 31H43" stroke="white" strokeWidth="1"/>
      </>}
      {sleepy && <>
        <path d="M46 41Q60 40 50 49H46" fill="none" stroke="white" strokeWidth="4"/>
        <path d="M29 39H49L47 53Q39 58 31 53Z" fill="#ffefd3"/>
        <ellipse cx="39" cy="46" rx="3" ry="4" fill="#995d37"/>
        <path d="M51 34Q56 31 51 26" fill="none" stroke="white"/>
      </>}
      {patrol && <>
        <path d="M28 32H36"/>{[23,41].map(x => <circle key={x} cx={x} cy="33" r="7" fill="none" strokeWidth="3"/>)}
        <path d="M43 53L51 30" stroke="#f33b4e" strokeWidth="5"/><path d="M51 30L54 24" stroke="#fff2d4"/>
      </>}
      {suit && <>
        <path d="M18 44L32 48L46 44L32 59Z" fill="white"/>
        <path d="M32 47L36 51L32 59L28 51Z" fill="#f5ad35"/>
        <path d="M28 40Q33 44 37 39" fill="none"/>
      </>}
    </>}
  </svg>;
}
