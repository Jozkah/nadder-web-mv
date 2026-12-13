// The gradient skins (draw.cpp gradient()): aura and grain are soft glows drifting over the base colour (grain
// with a fine speckle on top); mesh is the three colours folded into each other along slow waves.

import { type NavSkin, type Rgb, PI, clamp, gradientCacheFor, mix, put, sq, tame } from "./core";

// Where each glow sits along the band (0 .. 1), how far it drifts, its size (in band heights), its colour.
const GLOWS = [
    { x: 0.2, y: 0.7, drift: 0.12, rise: 0.25, size: 2.6, offset: 0, colour: 1 },
    { x: 0.62, y: 0.3, drift: 0.1, rise: 0.3, size: 2.2, offset: 2.1, colour: 2 },
    { x: 0.9, y: 0.8, drift: 0.08, rise: 0.2, size: 1.8, offset: 4.2, colour: 1 },
];

export function gradient(k: NavSkin, w: number, h: number, phase: number, out: Uint8ClampedArray): void {
    const g = gradientCacheFor(w, h);
    const fw = w, fh = h;
    const strength = clamp(k.intensity, 0, 2);
    const [base, mid, light] = k.stops;
    const gx: number[] = [], gy: number[] = [], r2: number[] = [];
    for (const gl of GLOWS) {
        gx.push((gl.x + gl.drift * Math.sin(phase + gl.offset)) * fw);
        gy.push((gl.y + gl.rise * Math.cos(phase * 2 + gl.offset)) * fh);
        r2.push(sq(gl.size * fh));
    }
    const ps = Math.sin(phase), pc = Math.cos(phase);
    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x;
            const fx = x + 0.5, fy = y + 0.5;
            let c: Rgb = base;
            if (k.style === "mesh") {
                const u = fx / fw, v = fy / fh;
                const a0 = 2 * PI * (u * 1.4 + g.n1[i] * 0.9), b0 = 2 * PI * (v * 0.6 + g.n2[i] * 1.1) + u * 3;
                const a = 0.5 + 0.5 * (Math.sin(a0) * pc + Math.cos(a0) * ps); // sin( a0 + phase )
                const b = 0.5 + 0.5 * (Math.sin(b0) * pc - Math.cos(b0) * ps); // sin( b0 - phase )
                c = mix(base, mix(mid, light, a), clamp((0.3 + 0.45 * b) * strength, 0, 1));
            } else {
                for (let j = 0; j < 3; ++j) {
                    const d2 = sq(fx - gx[j]) + sq((fy - gy[j]) * 1.6);
                    const on = Math.exp(-d2 / r2[j]) * 0.75 * strength;
                    const tint = GLOWS[j].colour === 2 ? light : mid;
                    c = mix(c, tint, clamp(on, 0, 1) * (GLOWS[j].colour === 2 ? 0.7 : 1));
                }
            }
            const speck = g.speck[i] * (k.style === "grain" ? 0.11 * Math.max(strength, 0.3) : 1.5 / 255);
            put(out, i, tame([c[0] + speck, c[1] + speck, c[2] + speck]));
        }
}
