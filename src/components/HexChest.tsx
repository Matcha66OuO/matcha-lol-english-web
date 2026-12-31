type Kind = "daily" | "weekly" | "shop";
const art = import.meta.glob<string>("../art/chest/*.webp", { eager: true, import: "default" });

// Three painted chests, each shut and open on the same canvas: plain wood
// every day, teal every week, the starred one in the shop.
export const HexChest = ({ kind = "weekly" }: { kind?: Kind }) => <span className="hex-chest" data-kind={kind} aria-hidden="true">
  <img className="chest-body" src={art[`../art/chest/${kind}-closed.webp`]} width={640} height={562} alt="" draggable={false}/>
  <img className="chest-open" src={art[`../art/chest/${kind}-open.webp`]} alt="" draggable={false}/></span>;
