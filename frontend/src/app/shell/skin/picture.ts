// The picture scenes (draw.cpp picture()): clouds, snow, rain, hearts, paws, zodiac, fins, mantas, koi, dream,
// wishes, wings, notes, clovers, wisps, shore, crystals, blossom. Laid out like a nameplate: dark under the first
// tabs, deepening into one vivid picture over the right third, where most of what moves gathers. The left is
// folded under the label ceiling; the right end only under a much higher one.

import {
    type Buf, type NavSkin, type Rgb, PI, WHITE, ZODIAC_SIGNS, clamp, fold, fract, glint, gradientCacheFor, hash, mix, petal, put, ring, sdBox,
    sdButterfly, sdCircle, sdCloud, sdEllipse, sdFin, sdFlower, sdHeart, sdKoi, sdManta, sdNote, sdPaw, sdShard, sdStar5, smooth01, splat, sq,
    stamp, streak, tame,
} from "./core";

export function picture(k: NavSkin, w: number, h: number, phase: number, out: Uint8ClampedArray): void {
    const g = gradientCacheFor(w, h);
    const fw = w, fh = h, unit = fh / 50;
    const strength = clamp(k.intensity, 0, 2);
    const a = Math.min(strength, 1.4), a1 = Math.min(strength, 1);
    const [base, mid, light] = k.stops;
    const white = WHITE;
    const u = phase / (2 * PI);
    const area = (fw * fh) / (unit * unit);
    const at = (x: number) => smooth01(fw * 0.45, fw * 0.88, x); // 0 on the left, 1 at the right end
    const seen = (x: number) => 0.3 + 0.7 * at(x); // what moves thins out leftwards
    const right = (v: number) => fw * (1.02 - 0.9 * v * v); // a place, mostly to the right
    const buf: Buf = new Float32Array(w * h * 3);
    const stage = new Float32Array(w);
    for (let x = 0; x < w; ++x) stage[x] = at(x + 0.5);
    let crests: Float32Array | undefined; // the dream waves' crest in each column
    if (k.style === "dream") {
        crests = new Float32Array(w * 3);
        for (let x = 0; x < w; ++x)
            for (let j = 0; j < 3; ++j) {
                const fx = x + 0.5;
                crests[x * 3 + j] = fh * (0.3 + 0.22 * j) + unit * 4 * Math.sin(2 * PI * ((fx / fw) * (2 + j) + u * (j % 2 === 0 ? 1 : -1)) + j * 2.1);
            }
    }

    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x;
            const fx = x + 0.5, fy = y + 0.5, t = fy / fh;
            let sc: Rgb = mid; // the picture at the right end
            switch (k.style) {
                case "clouds": {
                    sc = mix(mid, light, 0.08 + 0.3 * (1 - t));
                    const rays = 0.5 + 0.5 * Math.sin(Math.atan2(fy + fh * 0.3, fx - fw * 1.05) * 16 + phase);
                    sc = mix(sc, light, rays * rays * 0.3);
                    break;
                }
                case "snow": {
                    const d = Math.sqrt(sq((fx - fw * 0.95) / (fh * 2)) + sq((fy - fh * 0.2) / fh));
                    sc = mix(mid, light, clamp(0.35 - d * 0.3, 0, 0.35));
                    break;
                }
                case "rain": {
                    sc = mix(mid, light, clamp((t - 0.45) * 0.5, 0, 0.25));
                    sc = mix(sc, base, clamp((g.n1[i] - 0.48) * 3, 0, 0.7) * (1 - t)); // leaves overhead
                    break;
                }
                case "hearts": {
                    const d = Math.sqrt(sq((fx - fw * 0.88) / (fh * 2.5)) + sq((fy - fh * 0.5) / fh));
                    sc = mix(mid, light, clamp(0.3 - d * 0.3, 0, 0.3));
                    break;
                }
                case "paws": {
                    // a halftone, as on a printed comic
                    const cell = 5 * unit;
                    const col = Math.trunc(fx / cell);
                    const gx = fract(fx / cell) - 0.5, gy = fract(fy / cell + (col % 2) * 0.5) - 0.5;
                    const dot = clamp((0.32 - Math.sqrt(gx * gx + gy * gy)) * cell + 0.5, 0, 1);
                    sc = mix(mid, light, dot * 0.35);
                    break;
                }
                case "zodiac":
                case "mantas": {
                    const n = clamp((g.n1[i] - 0.4) * 2, 0, 1);
                    sc = mix(mix(base, mid, 0.5), mid, n * 0.8);
                    if (k.style === "mantas") {
                        // a shaft of light falling from the top right
                        const shaft = Math.exp(-sq((fx - fw * 0.9 + (fh - fy) * 0.6) / (6 * unit)));
                        sc = mix(sc, light, shaft * 0.3 * (1 - t * 0.6));
                    }
                    break;
                }
                case "fins": {
                    // a lit sea, darker ripples running along it
                    sc = mix(mid, light, 0.3 + 0.3 * (1 - t));
                    const v = fy / (3.2 * unit) + 0.6 * Math.sin(fx / (17 * unit) - phase + fy / (6 * unit)) + g.n1[i] * 2;
                    sc = mix(sc, mix(base, mid, 0.5), Math.exp(-sq((fract(v) - 0.5) / 0.11)) * (0.3 + 0.7 * t) * 0.5);
                    break;
                }
                case "koi": {
                    const n = 0.5 + 0.5 * Math.sin(g.n1[i] * 14 + phase);
                    sc = mix(mid, white, 0.05 + 0.12 * n * g.n2[i]);
                    break;
                }
                case "dream": {
                    // waves of soft bands, each lighter than the one behind
                    sc = mix(base, mid, 0.7);
                    for (let j = 0; j < 3; ++j) {
                        const crest = crests![x * 3 + j];
                        sc = mix(sc, mix(mid, light, 0.12 * j), clamp((fy - crest) / (2.5 * unit) + 0.5, 0, 1) * 0.9);
                    }
                    break;
                }
                case "wishes": {
                    const beam = 0.5 + 0.5 * Math.sin(fx / (22 * unit) + g.n1[i] * 3 + phase);
                    sc = mix(mid, light, (1 - t) * beam * 0.3);
                    break;
                }
                case "wings":
                case "notes":
                case "clovers": {
                    const n = clamp((g.n2[i] + 0.06 * Math.sin(phase + g.n1[i] * 6) - 0.4) * 2.5, 0, 1);
                    sc = mix(mix(base, mid, 0.6), mix(mid, light, 0.25), n);
                    break;
                }
                case "wisps": {
                    // a river of long strokes streaming down and to the left
                    sc = mix(base, mid, 0.45);
                    const v = (fx * 0.55 + fy) / (3.5 * unit) + g.n1[i] * 5 - u * 3;
                    const stroke = Math.exp(-sq((fract(v) - 0.5) / 0.16)) * (0.5 + 0.5 * g.n2[i]);
                    sc = mix(sc, mix(mid, light, 0.45), stroke * 0.8);
                    break;
                }
                case "shore": {
                    // the sea, then the sand across a slanting line, a band of foam washing in and out
                    const wash = unit * 5 * Math.sin(phase);
                    const line = fw * 0.9 + (fh - fy) * 0.3 + wash + unit * 2 * Math.sin(fy / (4 * unit) + phase);
                    const d = fx - line;
                    const sea = mix(mid, light, clamp(0.1 + d / (60 * unit) + 0.25, 0, 0.35));
                    const sand = mix(light, mid, 0.3);
                    sc = mix(sea, sand, clamp(d / (2 * unit) + 0.5, 0, 1));
                    const foam = Math.exp(-sq((d + unit * 2.5) / (2.2 * unit))) * (0.6 + 0.4 * g.n2[i]);
                    sc = mix(sc, white, foam * 0.75);
                    break;
                }
                case "crystals":
                case "blossom": {
                    // light folding through the colours along slow diagonals
                    const v = 0.5 + 0.5 * Math.sin((fx * 0.4 - fy) / (12 * unit) + g.n1[i] * 4 + phase);
                    sc = mix(mid, light, v * (k.style === "crystals" ? 0.55 : 0.3));
                    break;
                }
                default:
                    break;
            }
            const m = Math.min(stage[x] * strength + 0.1, 1);
            const speck = g.speck[i] * (1.5 / 255);
            const o = i * 3;
            buf[o] = base[0] + (sc[0] - base[0]) * m + speck;
            buf[o + 1] = base[1] + (sc[1] - base[1]) * m + speck;
            buf[o + 2] = base[2] + (sc[2] - base[2]) * m + speck;
        }

    switch (k.style) {
        case "clouds": {
            // Two layers drifting right over the right end, the far one smaller and fainter.
            const cloudTop = (x: number, y: number) => sdCloud(x, y + 0.1) + 0.03;
            for (let layer = 0; layer < 2; ++layer)
                for (let p = 0; p < 4; ++p) {
                    const sz = unit * (layer === 0 ? 8 : 17) * (0.8 + 0.4 * hash(p, 17 + layer));
                    const lo = fw * 0.4 - sz * 1.5, span = fw - lo + sz * 1.5;
                    const x = lo + fract((p + hash(p, 3 + layer) * 0.5) / 4 + u) * span;
                    const y = fh * (layer === 0 ? 0.22 + 0.2 * hash(p, 9) : 0.5 + 0.3 * hash(p, 11));
                    const al = (layer === 0 ? 0.55 : 0.95) * a1 * at(x);
                    stamp(buf, w, h, x, y + sz * 0.1, sz, 0, 1.4, mix(light, mid, 0.45), al, sdCloud);
                    stamp(buf, w, h, x, y, sz, 0, 1.4, mix(light, white, 0.5), al, cloudTop);
                }
            break;
        }
        case "snow": {
            const count = Math.trunc(area / 150);
            for (let p = 0; p < count; ++p) {
                const near = hash(p, 3);
                const t = fract(hash(p, 5) + u * (near > 0.6 ? 2 : 1));
                const y = -unit * 3 + t * (fh + unit * 6), x = right(hash(p, 7)) + unit * 3 * Math.sin(2 * PI * (t * 2 + hash(p, 9)));
                splat(buf, w, h, x, y, unit * (0.8 + 1.4 * near), mix(light, white, 0.5), (0.3 + 0.5 * near) * a * seen(x));
            }
            // A ribbon of sparkles swirling over the right end, a light running along it once a loop.
            for (let q = 0; q < 56; ++q) {
                const v = q / 55;
                const x = fw * (0.5 + 0.52 * v) + unit * 1.5 * Math.sin(q * 2.7);
                const y = fh * (0.5 + 0.3 * Math.sin(2 * PI * v * 1.3 + phase)) + unit * 1.5 * Math.cos(q * 1.9);
                const lit = Math.exp(-fract(u - v) * 5);
                splat(buf, w, h, x, y, unit * (0.8 + 0.8 * lit), mix(light, white, 0.6), (0.2 + 0.7 * lit) * a * at(x));
                if (q % 9 === 0) glint(buf, w, h, x, y, unit * 3.5, white, lit * 0.8 * a * at(x));
            }
            break;
        }
        case "rain": {
            const count = Math.trunc(area / 260);
            const slant = 0.18;
            for (let p = 0; p < count; ++p) {
                const t = fract(hash(p, 5) + u * (3 + Math.floor(hash(p, 3) * 2)));
                const land = fh * (0.55 + 0.4 * hash(p, 7)), len = unit * (5 + 4 * hash(p, 9));
                const y = -len + t * (land + len), xl = right(hash(p, 11)), x = xl + (land - y) * slant;
                streak(buf, w, h, x + len * slant, y - len, x, y, unit * 0.8, mix(mid, light, 0.7), 0.8 * a * seen(x));
                ring(buf, w, h, xl, land, unit * (0.5 + 9 * t), 0.35, unit * 0.9, mix(mid, light, 0.6), sq(1 - t) * 0.8 * a * seen(xl));
            }
            break;
        }
        case "hearts": {
            for (let p = 0; p < 8; ++p) {
                // rings of light drifting about
                const x = right(hash(p, 21)) + unit * 6 * Math.sin(2 * PI * (u + hash(p, 27))), y = fh * (0.15 + 0.7 * hash(p, 23));
                ring(buf, w, h, x, y, unit * (3 + 5 * hash(p, 25)), 1, unit * 1.1, mix(mid, light, 0.4), 0.3 * a * seen(x));
            }
            const count = Math.trunc(area / 1500);
            for (let p = 0; p < count; ++p) {
                // small hearts floating up
                const t = fract(hash(p, 5) + u * (1 + Math.floor(hash(p, 3) * 2)));
                const s = unit * (4 + 3 * hash(p, 7));
                const y = fh + s - t * (fh + s * 2), x = right(hash(p, 9)) + unit * 3 * Math.sin(2 * PI * (t * 1.5 + hash(p, 11)));
                stamp(buf, w, h, x, y, s, 0.25 * Math.sin(2 * PI * (t * 1.5 + hash(p, 11)) + 1), 1.2, mix(mid, light, 0.4), 0.8 * a1 * seen(x), sdHeart);
            }
            // The cluster: three big glossy hearts bobbing at the right end.
            const cx = [0.79, 0.9, 0.99], cy = [0.58, 0.38, 0.66], cs = [15, 21, 17];
            const glossy = (x: number, y: number) => sdEllipse(x, y, 1, 0.55);
            for (let j = 0; j < 3; ++j) {
                const s = unit * cs[j], x = fw * cx[j], y = fh * cy[j] + unit * 1.5 * Math.sin(4 * PI * u + j * 2);
                const tilt = 0.12 * Math.sin(2 * PI * u + j) + (j - 1) * 0.2;
                stamp(buf, w, h, x, y, s * 1.08, tilt, 1.3, mix(mid, base, 0.45), 0.9 * a1, sdHeart);
                stamp(buf, w, h, x, y, s, tilt, 1.2, mid, a1, sdHeart);
                stamp(buf, w, h, x - s * 0.06, y - s * 0.1, s * 0.72, tilt, 1.2, mix(mid, light, 0.55), 0.55 * a1, sdHeart);
                stamp(buf, w, h, x - s * 0.22, y - s * 0.26, s * 0.14, tilt - 0.6, 1.5, white, 0.75 * a1, glossy);
            }
            break;
        }
        case "paws": {
            // A trail of small prints walking along the right half, each pressed, held, then fading.
            const stride = unit * 11, s = unit * 5;
            const steps = Math.trunc((fw * 0.55 + stride * 4) / stride);
            const head = u * steps;
            for (let step = 0; step < steps; ++step) {
                let age = head - step;
                if (age < 0) age += steps;
                const shown = clamp(age * 4, 0, 1) * clamp(1 - (age - 3) / 4, 0, 1);
                const left = step % 2 === 0;
                const x = fw * 0.4 + step * stride, y = fh * 0.5 + (left ? -1 : 1) * unit * 6;
                stamp(buf, w, h, x, y, s, PI * 0.5 + (left ? -0.12 : 0.12), 1.2, mix(mid, light, 0.55), shown * 0.8 * a1 * seen(x), sdPaw);
            }
            // The big paw: it rises in from below at the right end, holds up, and sinks back, once a loop.
            const S = unit * 30, lift = 0.5 - 0.5 * Math.cos(2 * PI * u);
            const x = fw * 0.87, y = fh + S * 0.7 - lift * S * 1.5, tilt = -0.15 + 0.1 * Math.sin(2 * PI * u);
            const paw = (x: number, y: number) => Math.min(sdEllipse(x, y, 0.62, 0.6), sdBox(x, y - 1, 0.48, 1));
            stamp(buf, w, h, x, y, S * 1.04, tilt, 2.2, mix(mid, base, 0.45), 0.9 * a1, paw);
            stamp(buf, w, h, x, y, S, tilt, 2.2, mix(light, white, 0.2), a1, paw);
            stamp(buf, w, h, x, y - S * 0.04, S * 0.85, tilt, 1.2, mid, 0.95 * a1, sdPaw);
            break;
        }
        case "zodiac": {
            const stars = Math.trunc(area / 200);
            for (let s = 0; s < stars; ++s) {
                const tw = 0.5 + 0.5 * Math.sin(phase * (1 + Math.floor(hash(s, 37) * 3)) + hash(s, 41) * 6);
                const x = right(hash(s, 11));
                splat(buf, w, h, x, hash(s, 23) * fh, unit * 0.8, light, (0.1 + 0.35 * tw * tw) * a * seen(x));
            }
            // The moon, clouds drifting over its lower half.
            const mx = fw * 0.97, my = fh * 0.5, mr = unit * 14;
            const disc = (x: number, y: number) => sdCircle(x, y, 1);
            splat(buf, w, h, mx, my, mr * 3, light, 0.3 * a);
            stamp(buf, w, h, mx, my, mr, 0, 1.1, mix(light, white, 0.6), 0.95 * a1, disc);
            stamp(buf, w, h, mx - mr * 0.3, my - mr * 0.2, mr * 0.25, 0, 1.2, mix(light, mid, 0.25), 0.35 * a1, disc);
            for (let c = 0; c < 2; ++c) {
                const f = fract(u + c * 0.5), fade = Math.sin(PI * f);
                const x = mx - unit * 25 + f * unit * 50, y = my + mr * (0.55 + 0.25 * c);
                stamp(buf, w, h, x, y - unit * 0.7, unit * 9, 0, 1.4, mix(mid, light, 0.4), 0.6 * fade * a1, sdCloud);
                stamp(buf, w, h, x, y, unit * 9, 0, 1.4, mix(base, mid, 0.6), 0.9 * fade * a1, sdCloud);
            }
            // One sign at a time, drawn large beside the moon; each holds a third of the loop.
            const third = u * 3, local = fract(third);
            const sg = ZODIAC_SIGNS[Math.trunc(third) % 3];
            const vis = smooth01(0, 0.15, local) * (1 - smooth01(0.85, 1, local));
            const box = fh * 0.8, ox = fw * 0.6, oy = fh * 0.1;
            const sx = (i: number) => ox + sg.x[i] * box * 1.7;
            const sy = (i: number) => oy + sg.y[i] * box;
            for (let l = 0; l < sg.lines; ++l) {
                streak(buf, w, h, sx(sg.a[l]), sy(sg.a[l]), sx(sg.b[l]), sy(sg.b[l]), unit * 0.7, mix(mid, light, 0.5), 0.5 * vis * a);
                streak(buf, w, h, sx(sg.b[l]), sy(sg.b[l]), sx(sg.a[l]), sy(sg.a[l]), unit * 0.7, mix(mid, light, 0.5), 0.5 * vis * a);
            }
            for (let i = 0; i < sg.stars; ++i) {
                const c = mix(light, white, 0.5);
                splat(buf, w, h, sx(i), sy(i), unit * (1.6 + 1.6 * sg.mag[i]), c, (0.45 + 0.5 * sg.mag[i]) * vis * a);
                if (sg.mag[i] >= 0.9) glint(buf, w, h, sx(i), sy(i), unit * 4, c, 0.7 * vis * a);
            }
            break;
        }
        case "fins": {
            for (let f = 0; f < 2; ++f) {
                // a big fin crossing the right end once a loop, a smaller one further out
                const S = unit * (f === 0 ? 30 : 12), water = fh * (f === 0 ? 0.82 : 0.45);
                const lo = fw * 0.4, x = lo + fract(u + (f === 0 ? 0 : 0.5)) * (fw - lo + S * 2);
                const bob = unit * 0.6 * Math.sin(4 * PI * u + f);
                for (let k2 = 1; k2 < 9; ++k2) {
                    const back = k2 * S * 0.4;
                    streak(buf, w, h, x - back - S * 0.3, water + unit * 0.35 * k2, x - S * 0.3, water, unit * 0.9, white, (1 - k2 / 9) * 0.4 * a * at(x));
                }
                stamp(buf, w, h, x, water + bob, S, 0, 1.2, mix(base, mid, f === 0 ? 0.1 : 0.35), (f === 0 ? 0.95 : 0.6) * a1, sdFin);
                splat(buf, w, h, x - S * 0.45, water + bob, S * 0.2, white, 0.4 * a * at(x));
            }
            break;
        }
        case "mantas": {
            const stars = Math.trunc(area / 260);
            for (let s = 0; s < stars; ++s) {
                const tw = 0.5 + 0.5 * Math.sin(phase * (1 + Math.floor(hash(s, 37) * 2)) + hash(s, 41) * 6);
                const x = right(hash(s, 11));
                splat(buf, w, h, x, hash(s, 23) * fh, unit * 0.8, light, (0.08 + 0.3 * tw) * a * seen(x));
            }
            // The big ray loops over the right end in a slow figure of eight; a small one crosses the whole band.
            for (let m = 0; m < 2; ++m) {
                let x: number, y: number, dx: number, dy: number, S: number;
                if (m === 0) {
                    S = unit * 22;
                    x = fw * 0.8 + unit * 16 * Math.cos(phase), y = fh * 0.5 + unit * 7 * Math.sin(2 * phase);
                    dx = -Math.sin(phase) * 16, dy = Math.cos(2 * phase) * 14;
                } else {
                    S = unit * 9;
                    const t = fract(u + 0.5);
                    x = -S * 2 + t * (fw + S * 4), y = fh * 0.8 - t * fh * 0.5;
                    dx = fw + S * 4, dy = -fh * 0.5;
                }
                const angle = Math.atan2(dx, -dy), flap = 0.85 + 0.2 * Math.sin(8 * PI * u + m);
                const vis = m === 0 ? 1 : 0.5 * seen(x);
                const ray = (x: number, y: number) => sdManta(x, y, flap);
                splat(buf, w, h, x, y, S * 1.1, mid, 0.35 * vis * a);
                stamp(buf, w, h, x, y, S, angle, 1.3, mix(mid, light, 0.6), 0.85 * vis * a1, ray);
                stamp(buf, w, h, x, y, S * 0.6, angle, 1.3, mix(light, white, 0.4), 0.5 * vis * a1, ray);
            }
            break;
        }
        case "koi": {
            const lx = [0.64, 0.72, 0.97, 0.9], ly = [0.28, 0.82, 0.2, 0.9];
            const pad = (x: number, y: number) => Math.max(sdCircle(x, y, 1), -Math.max(Math.abs(x) - y * 0.35, -y));
            for (let p = 0; p < 4; ++p) {
                // lily pads, still
                const x = fw * lx[p], y = fh * ly[p], r = unit * (6 + 2 * hash(p, 5));
                stamp(buf, w, h, x, y, r, hash(p, 7) * 2 * PI, 1.2, mix(base, mid, 0.45), 0.85 * a1 * at(x), pad);
            }
            for (let r = 0; r < 3; ++r) {
                // rings spreading on the water
                const t = fract(u * 2 + r / 3);
                ring(buf, w, h, fw * (0.7 + 0.1 * r), fh * (0.35 + 0.2 * r), unit * (1 + 10 * t), 0.6, unit * 0.8, white, sq(1 - t) * 0.4 * a);
            }
            const patchShape = (x: number, y: number) => Math.max(sdKoi(x, y, 0), sdCircle(x - 0.05, y + 0.1, 0.17));
            for (let f = 0; f < 2; ++f) {
                // a pair of fish circling, once a loop
                const ang = phase + f * PI;
                const x = fw * 0.84 + unit * 13 * Math.cos(ang), y = fh * 0.5 + unit * 8 * Math.sin(ang);
                const heading = Math.atan2(-13 * Math.sin(ang), -8 * Math.cos(ang));
                const wag = 0.35 * Math.sin(8 * PI * u + f), s = unit * 13;
                const body = f === 0 ? light : mix(light, white, 0.75), patch = f === 0 ? white : light;
                stamp(buf, w, h, x, y, s, heading, 1.1, body, a1, (x, y) => sdKoi(x, y, wag));
                stamp(buf, w, h, x, y, s, heading, 1.1, patch, 0.85 * a1, patchShape);
            }
            break;
        }
        case "dream": {
            for (let s = 0; s < 22; ++s) {
                const x = right(hash(s, 3)), y = fh * (0.08 + 0.5 * hash(s, 5));
                const tw = Math.max(0, Math.sin(phase * (1 + Math.floor(hash(s, 7) * 2)) + hash(s, 9) * 6));
                const sz = unit * (2 + 3 * hash(s, 11));
                if (hash(s, 13) > 0.65)
                    stamp(buf, w, h, x, y, sz * 1.6, 0.3 * Math.sin(phase + hash(s, 15) * 6), 1, s % 2 === 0 ? light : mix(mid, white, 0.5), (0.5 + 0.5 * tw) * a1 * seen(x), sdStar5);
                else glint(buf, w, h, x, y, sz, mix(light, white, 0.4), (0.2 + 0.7 * tw * tw) * a * seen(x));
            }
            break;
        }
        case "wishes": {
            const bubbles = Math.trunc(area / 500);
            for (let p = 0; p < bubbles; ++p) {
                // bubbles rising, two or three times a loop each
                const t = fract(hash(p, 5) + u * (2 + Math.floor(hash(p, 3) * 2)));
                const r = unit * (1.5 + 4.5 * hash(p, 7) * hash(p, 7));
                const y = fh + r - t * (fh + r * 2), x = right(hash(p, 9)) + unit * 2 * Math.sin(2 * PI * (t * 2 + hash(p, 11)));
                const v = seen(x);
                splat(buf, w, h, x, y, r * 1.1, mix(mid, light, 0.35), 0.25 * v * a);
                ring(buf, w, h, x, y, r, 1, unit * 0.8, mix(mid, light, 0.6), 0.5 * v * a);
                splat(buf, w, h, x - r * 0.35, y - r * 0.35, r * 0.35, white, 0.4 * v * a);
            }
            for (let s = 0; s < 2; ++s) {
                // stars falling through the right end, one after the other
                const t = fract(u + s * 0.5);
                if (t > 0.6) continue;
                const k2 = t / 0.6, fade = Math.sin(k2 * PI);
                const x = fw * (0.75 + 0.15 * s) - k2 * unit * 30, y = -unit * 4 + k2 * (fh + unit * 8);
                for (let tail = 1; tail < 12; ++tail) {
                    const back = tail * unit * 2.2;
                    splat(buf, w, h, x + back * 0.55 + unit * Math.sin(tail * 2.3), y - back, unit * 1.1, light, (1 - tail / 12) * 0.6 * fade * a);
                }
                stamp(buf, w, h, x, y, unit * 9, k2 * 2, 1, mix(light, white, 0.3), fade * a1, sdStar5);
                glint(buf, w, h, x, y, unit * 6, white, 0.7 * fade * a);
            }
            break;
        }
        case "wings": {
            for (let b = 0; b < 5; ++b) {
                // small ones crossing the right half once a loop
                const t = fract(hash(b, 3) + u), s = unit * (6 + 4 * hash(b, 5));
                const lo = fw * 0.35, x = lo + t * (fw - lo + s * 3) - s;
                const y = fh * (0.25 + 0.5 * hash(b, 7)) + unit * 5 * Math.sin(2 * PI * (t * 3 + hash(b, 9)));
                const open = 0.5 + 0.5 * Math.cos(2 * PI * u * (5 + Math.floor(hash(b, 11) * 3)) + hash(b, 13) * 6);
                stamp(buf, w, h, x, y, s, 0.9 + 0.25 * Math.sin(2 * PI * (t * 3 + hash(b, 9))), 1.1, mix(mid, light, 0.7), 0.75 * a1 * at(x), (x, y) => sdButterfly(x, y, open));
            }
            // The big one, fluttering in place at the right end.
            const S = unit * 22, x = fw * 0.88, y = fh * 0.5 + unit * 2 * Math.sin(2 * phase);
            const open = 0.5 + 0.5 * Math.cos(8 * PI * u), tilt = 0.5 + 0.12 * Math.sin(phase);
            const wingShape = (x: number, y: number) => sdButterfly(x, y, open);
            splat(buf, w, h, x, y, S * 1.2, light, 0.3 * a);
            stamp(buf, w, h, x, y, S, tilt, 1.1, mix(light, white, 0.35), 0.92 * a1, wingShape);
            stamp(buf, w, h, x, y + S * 0.02, S * 0.6, tilt, 1.1, mid, 0.45 * a1, wingShape);
            for (let s = 0; s < 14; ++s) {
                const tw = Math.max(0, Math.sin(phase * 2 + hash(s, 21) * 6)), sx = right(hash(s, 23));
                glint(buf, w, h, sx, hash(s, 25) * fh, unit * 3, white, tw * tw * 0.7 * a * seen(sx));
            }
            break;
        }
        case "clovers": {
            const count = Math.trunc(area / 1100);
            const dot = (x: number, y: number) => sdCircle(x, y, 1);
            for (let p = 0; p < count; ++p) {
                // clovers resting about the right end, turning slowly, a few big
                const big = hash(p, 3);
                const s = unit * (big > 0.8 ? 16 : 6 + 6 * big);
                const x = right(hash(p, 5)), y = fh * (0.1 + 0.8 * hash(p, 7)) + unit * 1.5 * Math.sin(phase + hash(p, 9) * 6);
                const turn = hash(p, 11) * 2 * PI + ((p % 2 === 0 ? 1 : -1) * phase * 0.25 * (p % 3 === 0 ? 0 : 4)) / 4;
                const leaves = hash(p, 13) > 0.85 ? 4 : 3;
                const c = mix(mid, light, 0.35 + 0.35 * hash(p, 15));
                const v = seen(x);
                for (let l = 0; l < leaves; ++l) {
                    const ta = turn + (2 * PI * l) / leaves;
                    // each leaf a heart, its point at the middle
                    stamp(buf, w, h, x + Math.sin(ta) * s * 0.32, y - Math.cos(ta) * s * 0.32, s * 0.62, ta + PI, 1.2, c, 0.85 * v * a1, sdHeart);
                }
                stamp(buf, w, h, x, y, s * 0.08, 0, 1.5, mix(mid, base, 0.3), 0.8 * v * a1, dot);
            }
            for (let s = 0; s < 14; ++s) {
                const tw = Math.max(0, Math.sin(phase * 2 + hash(s, 21) * 6)), sx = right(hash(s, 23));
                glint(buf, w, h, sx, hash(s, 25) * fh, unit * 3, white, tw * tw * 0.8 * a * seen(sx));
            }
            break;
        }
        case "wisps": {
            const count = Math.trunc(area / 700);
            for (let p = 0; p < count; ++p) {
                // wisps rising off the river, swaying, fading as they go
                const t = fract(hash(p, 5) + u * (1 + Math.floor(hash(p, 3) * 2)));
                const x = right(hash(p, 7)) + unit * 4 * Math.sin(2 * PI * (t * 1.5 + hash(p, 9)));
                const y = fh + unit * 4 - t * (fh + unit * 10);
                const fade = Math.sin(PI * t) * seen(x);
                for (let q = 0; q < 6; ++q) {
                    const back = q * unit * 1.6;
                    splat(buf, w, h, x + unit * 1.5 * Math.sin(2 * PI * t * 3 + q * 0.8), y + back, unit * (2.4 - 0.3 * q), mix(light, white, 0.4), (1 - q / 6) * 0.35 * fade * a);
                }
            }
            break;
        }
        case "shore": {
            // The flower on the sand, nodding, and sparkles on the water.
            const S = unit * 20, x = fw * 0.93, y = fh * 0.5, nod = 0.1 * Math.sin(phase);
            stamp(buf, w, h, x, y, S * 1.08, nod, 1, mix(light, base, 0.55), 0.85 * a1, sdFlower);
            stamp(buf, w, h, x, y, S, nod, 1, mix(mid, white, 0.3), a1, sdFlower);
            stamp(buf, w, h, x, y, S * 0.55, nod + 0.6, 1, mix(mid, light, 0.3), 0.5 * a1, sdFlower);
            splat(buf, w, h, x, y, S * 0.12, light, 0.9 * a);
            for (let s = 0; s < 16; ++s) {
                const tw = Math.max(0, Math.sin(phase * 2 + hash(s, 21) * 6)), sx = fw * (0.5 + 0.3 * hash(s, 23));
                glint(buf, w, h, sx, fh * (0.15 + 0.75 * hash(s, 25)), unit * 2.5, white, tw * tw * 0.7 * a * at(sx));
            }
            break;
        }
        case "crystals": {
            const count = Math.trunc(area / 900);
            const litFacet = (x: number, y: number) => Math.max(sdShard(x, y), x);
            for (let p = 0; p < count; ++p) {
                // shards turning in place, a light sliding over each once a loop
                const big = hash(p, 3);
                const s = unit * (5 + 12 * big * big);
                const x = right(hash(p, 5)), y = fh * (0.1 + 0.8 * hash(p, 7)) + unit * 1.2 * Math.sin(phase + hash(p, 9) * 6);
                const turn = hash(p, 11) * PI + 0.25 * Math.sin(phase + hash(p, 13) * 6);
                const gleam = Math.exp(-sq(fract(u - hash(p, 15)) - 0.5) * 40);
                const v = seen(x);
                stamp(buf, w, h, x, y, s, turn, 0.6, mix(mid, base, 0.3), 0.7 * v * a1, sdShard);
                stamp(buf, w, h, x - s * 0.04, y - s * 0.04, s * 0.8, turn, 0.6, mix(mid, light, 0.45 + 0.4 * gleam), 0.75 * v * a1, sdShard);
                stamp(buf, w, h, x, y, s * 0.8, turn, 0.6, white, 0.35 * v * a1, litFacet);
                if (gleam > 0.3) glint(buf, w, h, x, y - s * 0.2, unit * 4, white, gleam * 0.8 * v * a);
            }
            break;
        }
        case "blossom": {
            for (let r = 0; r < 5; ++r) {
                // swirls of light: rings turning about the right end
                const x = fw * (0.62 + 0.09 * r), y = fh * (r % 2 === 0 ? 0.3 : 0.75);
                const rr = unit * (6 + 3 * hash(r, 3));
                for (let q = 0; q < 3; ++q) ring(buf, w, h, x, y, rr * (1 - 0.28 * q), 1, unit * 0.8, mix(light, white, 0.4), (0.35 - 0.08 * q) * a * at(x));
            }
            const count = Math.trunc(area / 500);
            for (let p = 0; p < count; ++p) {
                // petals drifting down and to the left
                const t = fract(hash(p, 13) + u * (1 + Math.floor(hash(p, 7) * 2)));
                const y = -unit * 7 + t * (fh + unit * 14);
                const x = right(hash(p, 19)) + unit * 6 * Math.sin(2 * PI * (t * 2) + hash(p, 29) * 6) - t * unit * 14;
                const angle = hash(p, 31) * PI + Math.sin(2 * PI * t * 2) * 0.8;
                petal(buf, w, h, x, y, unit * (4 + 4 * hash(p, 47)), angle, mix(light, white, 0.3 + 0.4 * hash(p, 43)), 0.7 * seen(x) * a1);
            }
            break;
        }
        case "notes": {
            const count = Math.trunc(area / 900);
            for (let n = 0; n < count; ++n) {
                // floating up once or twice a loop, bouncing on each of eight beats
                const t = fract(hash(n, 5) + u * (1 + Math.floor(hash(n, 3) * 2)));
                const s = unit * (9 + 8 * hash(n, 7));
                const y = fh + s - t * (fh + s * 2), x = right(hash(n, 9)) + unit * 3 * Math.sin(2 * PI * (t + hash(n, 11)));
                const beat = Math.exp(-fract(u * 8 + hash(n, 13)) * 6);
                const v = seen(x);
                splat(buf, w, h, x, y, s * 0.6, light, 0.2 * v * a);
                stamp(buf, w, h, x, y - beat * unit * 1.5, s * (1 + 0.08 * beat), 0.2 * Math.sin(2 * PI * (t * 2 + hash(n, 11))), 1.1, mix(mid, light, 0.55 + 0.35 * hash(n, 15)), 0.9 * v * a1, sdNote);
            }
            break;
        }
        default:
            break;
    }

    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x, o = i * 3;
            const c: Rgb = [buf[o], buf[o + 1], buf[o + 2]];
            put(out, i, mix(tame(c), fold(c, 0.22, 0.4), stage[x]));
        }
}
