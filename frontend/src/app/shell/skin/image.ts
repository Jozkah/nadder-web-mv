// The custom image skin (draw.cpp image_skin): the picture scaled to the band's height, its right edge on
// the band's right end, over the base colour; then folded like the scenes, tame on the left and only under
// the higher ceiling at the right end. `frame` is the picture already scaled to the band's height (the
// browser's resampler stands in for the renderer's box filter), straight (not premultiplied) RGBA.

import { type NavSkin, type Rgb, clamp, fold, mix, put, smooth01, tame } from "./core";

export interface SkinFrame {
    w: number;
    h: number;
    data: Uint8ClampedArray;
}

export function imageSkin(k: NavSkin, frame: SkinFrame | null, w: number, h: number, out: Uint8ClampedArray): void {
    const base = k.stops[0];
    const show = Math.min(clamp(k.intensity, 0, 2), 1);
    const sw = frame && frame.h === h ? frame.w : 0;
    const ox = w - sw;
    for (let x = 0; x < w; ++x) {
        const stage = smooth01(w * 0.45, w * 0.88, x + 0.5);
        const ix = x - ox;
        for (let y = 0; y < h; ++y) {
            const i = y * w + x;
            let c: Rgb = base;
            if (frame && ix >= 0 && ix < sw) {
                const o = (y * sw + ix) * 4;
                const a = frame.data[o + 3] / 255;
                const pa = a * show; // premultiplied over the base
                c = [
                    (frame.data[o] / 255) * pa + base[0] * (1 - pa),
                    (frame.data[o + 1] / 255) * pa + base[1] * (1 - pa),
                    (frame.data[o + 2] / 255) * pa + base[2] * (1 - pa),
                ];
            }
            put(out, i, mix(tame(c), fold(c, 0.22, 0.4), stage));
        }
    }
}
