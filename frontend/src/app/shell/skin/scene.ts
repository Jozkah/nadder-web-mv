// The scenes (draw.cpp scene()): galaxy, neon, petals, embers, tide. The sky (or water) first, folded under
// the label ceiling, then what moves over it. Every motion runs a whole number of times per loop.

import { type Buf, type NavSkin, type Rgb, PI, WHITE, clamp, fract, gradientCacheFor, hash, mix, petal, put, splat, sq, tame } from "./core";

export function scene(k: NavSkin, w: number, h: number, phase: number, out: Uint8ClampedArray): void {
    const g = gradientCacheFor(w, h);
    const fw = w, fh = h, unit = fh / 50;
    const strength = clamp(k.intensity, 0, 2);
    const [base, mid, light] = k.stops;
    const u = phase / (2 * PI); // 0 .. 1 over the loop
    const buf: Buf = new Float32Array(w * h * 3);

    const horizon = fh * 0.4;
    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x;
            const fx = x + 0.5, fy = y + 0.5;
            let c: Rgb = base;
            switch (k.style) {
                case "galaxy": {
                    // A nebula drifting along the band: two noise fields, breathing a little out of step.
                    const n = clamp((g.n1[i] - 0.38) * 2.4, 0, 1) * (0.8 + 0.2 * Math.sin(phase + g.n2[i] * 6));
                    const m = clamp((g.n2[i] - 0.45) * 2, 0, 1);
                    c = mix(base, mix(mid, light, m * 0.5), clamp(n * 0.55 * strength, 0, 1));
                    break;
                }
                case "neon": {
                    // Above the horizon: a glow rising off it. Below: a grid running towards the viewer.
                    if (fy < horizon) {
                        c = mix(base, mid, clamp(Math.exp(-(horizon - fy) / (6 * unit)) * 0.55 * strength, 0, 1));
                    } else {
                        const span = fh - horizon;
                        const depth = (fy - horizon) / span; // 0 at the horizon, 1 at the bottom
                        const z = 1 / Math.max(depth, 0.02);
                        // Each line filtered over the pixel it falls in, so crowded lines melt into their average.
                        const lw = 0.15 + 0.15 * depth;
                        const line = (v: number, perPx: number) => {
                            const dist = Math.abs(fract(v + 0.5) - 0.5);
                            const d = Math.max(perPx, 1e-4);
                            const sharp = clamp((lw * 0.5 + d * 0.5 - dist) / d, 0, 1);
                            return sharp + (lw - sharp) * clamp((d - 0.2) / 0.6, 0, 1);
                        };
                        const row = z * 0.9 - u * 3; // three rows go by per loop
                        const col = ((fx - fw * 0.5) / (9 * unit)) * z + 0.5; // lines meeting at the horizon
                        const colPx = z / (9 * unit) + (Math.abs(fx - fw * 0.5) / (9 * unit)) * z * z / span;
                        const across = line(col, colPx) * clamp(depth * 5 - 0.2, 0, 1);
                        const along = line(row, (0.9 * z * z) / span) * clamp(depth * 8, 0, 1);
                        const on = Math.max(along, across);
                        c = mix(base, mid, clamp(on * (0.25 + 0.75 * depth) * 0.9 * strength, 0, 1));
                    }
                    const ln = Math.exp(-sq((fy - horizon) / (1.2 * unit)));
                    c = mix(c, light, clamp(ln * 0.5 * strength, 0, 1));
                    if (y % 3 === 0) c = [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9]; // scanlines
                    break;
                }
                case "petals": {
                    // Dusk: the base above, warming towards the body colour low down.
                    const t = fy / fh;
                    c = mix(base, mid, clamp(t * t * 0.45 * strength, 0, 1));
                    break;
                }
                case "embers": {
                    const glow = Math.exp(-(fh - fy) / (14 * unit)) * (0.85 + 0.15 * Math.sin(phase * 2 + g.n1[i] * 9));
                    c = mix(base, mid, clamp(glow * 0.6 * strength, 0, 1));
                    break;
                }
                case "tide": {
                    // Three waves, the far one first; each is a band of the ramp under a rolling surface.
                    for (let j = 0; j < 3; ++j) {
                        const level = fh * (0.32 + 0.2 * j);
                        const waves = 2 + j; // crests across the band
                        const surface = level + unit * (3 + 1.5 * j) * Math.sin(2 * PI * ((fx / fw) * waves - u * (j % 2 === 0 ? 1 : -1)) + j * 1.7);
                        const under = clamp(fy - surface + 0.5, 0, 1);
                        if (under > 0) {
                            let water = mix(base, mid, clamp((0.18 + 0.14 * j) * strength, 0, 1));
                            const crest = Math.exp(-Math.max(0, fy - surface) / (0.9 * unit));
                            water = mix(water, light, clamp(crest * 0.35 * strength, 0, 1));
                            c = mix(c, water, under);
                        }
                    }
                    break;
                }
                default:
                    break;
            }
            const speck = g.speck[i] * (1.5 / 255); // a hair of dither against banding
            const t = tame([c[0] + speck, c[1] + speck, c[2] + speck]);
            buf[i * 3] = t[0], buf[i * 3 + 1] = t[1], buf[i * 3 + 2] = t[2];
        }

    // What moves over it.
    const area = (fw * fh) / (unit * unit);
    const a14 = Math.min(strength, 1.4);
    switch (k.style) {
        case "galaxy": {
            const stars = Math.trunc(area / 160);
            for (let s = 0; s < stars; ++s) {
                const x = hash(s, 11) * fw, y = hash(s, 23) * fh;
                const speed = 1 + Math.floor(hash(s, 37) * 3); // twinkles 1 to 3 times a loop
                const tw = 0.5 + 0.5 * Math.sin(phase * speed + hash(s, 41) * 2 * PI);
                const big = hash(s, 53);
                const al = (0.15 + 0.55 * tw * tw) * (big > 0.9 ? 1.4 : 0.8) * a14;
                splat(buf, w, h, x, y, unit * (big > 0.9 ? 1.6 : 1), mix(light, WHITE, 0.5), al);
            }
            // A shooting star in the last fifth of the loop, from upper right towards lower left.
            if (u > 0.8) {
                const t = (u - 0.8) / 0.2;
                const sx = fw * (0.85 - 0.5 * t), sy = fh * (0.1 + 0.5 * t);
                for (let tail = 0; tail < 14; ++tail) {
                    const back = tail * unit * 1.6;
                    splat(buf, w, h, sx + back, sy - back * 0.45, unit * 1.1, light, (1 - tail / 14) * 0.6 * Math.sin(t * PI));
                }
            }
            break;
        }
        case "petals": {
            const count = Math.trunc(area / 700);
            for (let p = 0; p < count; ++p) {
                const laps = 1 + Math.floor(hash(p, 7) * 2); // falls through the band once or twice a loop
                const t = fract(hash(p, 13) + u * laps);
                const y = -unit * 7 + t * (fh + unit * 14);
                const x = hash(p, 19) * fw + unit * 6 * Math.sin(2 * PI * (t * 2) + hash(p, 29) * 6) - t * unit * 14;
                const angle = hash(p, 31) * PI + Math.sin(2 * PI * t * 2) * 0.8;
                petal(buf, w, h, x, y, unit * (3.2 + 1.6 * hash(p, 47)), angle, mix(mid, light, 0.35 + 0.45 * hash(p, 43)), 0.55 * a14);
            }
            break;
        }
        case "embers": {
            const count = Math.trunc(area / 420);
            for (let p = 0; p < count; ++p) {
                const laps = 1 + Math.floor(hash(p, 5) * 3);
                const t = fract(hash(p, 9) + u * laps); // 0 at the bottom, 1 out at the top
                const y = fh + unit * 2 - t * (fh + unit * 4);
                const x = hash(p, 15) * fw + unit * 3 * Math.sin(2 * PI * t * 1.5 + hash(p, 21) * 6);
                const heat = 1 - t;
                splat(buf, w, h, x, y, unit * (0.9 + 0.6 * heat), mix(mid, light, heat * 0.8), (0.2 + 0.6 * heat) * a14);
            }
            break;
        }
        default:
            break;
    }

    for (let i = 0; i < w * h; ++i) put(out, i, [buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2]]);
}
