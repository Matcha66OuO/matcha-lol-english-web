import type { ReactNode } from "react";

// Pens shared by the monthly bosses and the weekly ones. A figure stands in a
// 200 by 200 box with its feet near y=190.
export const ink = "#141a30", gold = "#ffc83d", white = "#fffaf0", shadow = "#00000038";
export const solid = (d: string, fill: string) => <path d={d} fill={fill}/>;
export const plain = (d: string, fill: string, opacity = 1) => <path d={d} fill={fill} stroke="none" opacity={opacity}/>;
export const line = (d: string, stroke = ink, width = 4) => <path d={d} fill="none" stroke={stroke} strokeWidth={width}/>;
export const limb = (d: string, fill: string, width: number) => <>{line(d, ink, width + 7)}{line(d, fill, width)}</>;
export const both = (draw: ReactNode) => <>{draw}<g transform="translate(200 0) scale(-1 1)">{draw}</g></>;
export const ball = (x: number, y: number, r: number, fill: string) => <circle cx={x} cy={y} r={r} fill={fill}/>;
export const glow = (x: number, y: number, r: number, fill: string) => <circle key={`${x},${y},${r},${fill}`} cx={x} cy={y} r={r} fill={fill} stroke="none"/>;
export const spark = (x: number, y: number, s: number, fill: string) => <path stroke="none" fill={fill} transform={`translate(${x} ${y}) scale(${s})`} d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z"/>;
// Angry brows over round eyes: the left one, mirrored by `both`.
export const eye = (x: number, y: number, r: number, iris: string, sclera = white) => <>{ball(x, y, r, sclera)}{glow(x + r * .2, y + r * .1, r * .52, iris)}{glow(x + r * .2, y + r * .1, r * .26, ink)}{glow(x - r * .15, y - r * .3, r * .2, "#fff")}</>;
