// The nav band's skins, dispatched the way marble() does: the custom image, the scenes (galaxy onwards,
// the pictures from clouds), the gradients, the marble. No skin draws nothing: the band's plain fill shows.

import { type NavSkin, styleIndex } from "./core";
import { gradient } from "./gradient";
import { type SkinFrame, imageSkin } from "./image";
import { marble } from "./marble";
import { picture } from "./picture";
import { scene } from "./scene";

export * from "./core";
export type { SkinFrame } from "./image";

const GALAXY = styleIndex("galaxy"), CLOUDS = styleIndex("clouds");

// One frame of `k` at `phase` (tick < 0: the still, no marble glint). Returns false for no skin.
export function renderSkin(k: NavSkin, w: number, h: number, phase: number, tick: number, out: Uint8ClampedArray, frame: SkinFrame | null = null): boolean {
    if (w <= 0 || h <= 0 || k.style === "none") return false;
    const s = styleIndex(k.style);
    if (k.style === "image") imageSkin(k, frame, w, h, out);
    else if (s >= CLOUDS) picture(k, w, h, phase, out);
    else if (s >= GALAXY) scene(k, w, h, phase, out);
    else if (k.style !== "marble") gradient(k, w, h, phase, out);
    else marble(k, w, h, phase, tick, out);
    return true;
}

// band_moves without the animations setting: a skin with motion and a speed over 0.
export const skinMoves = (k: NavSkin) => k.style !== "none" && k.speed > 0;
