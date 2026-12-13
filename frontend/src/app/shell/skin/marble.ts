// The marble (draw.cpp marble_value, marble_cache_for and marble()'s stone path): smoky veins on near
// black stone that flow, swirl and catch a passing light, through the skin's colour ramp. The neutral
// skin (Stone at intensity 1) is drawn in plain greys, untouched by the fold.

import { type NavSkin, PI, clamp, fbm, lerp, noise, put, ramp, sq, tame } from "./core";

// Where the stone has veins (design px of the 558 x 50 band): x, y, sx, sy, amp.
const MASSES: readonly (readonly [number, number, number, number, number])[] = [
    [10, 4, 14, 6, 0.25], [95, 8, 16, 10, 0.35], [70, 26, 45, 8, 0.2], [45, 44, 48, 8, 0.6],
    [20, 40, 20, 10, 0.45], [262, 8, 26, 11, 0.9], [305, 5, 30, 10, 0.7], [360, 3, 34, 9, 1],
    [368, 30, 18, 14, 0.45], [370, 46, 28, 8, 0.7], [415, 8, 12, 10, 0.4], [225, 34, 14, 12, 0.2],
    [505, 3, 40, 7, 0.2], [545, 44, 14, 6, 0.1], [135, 20, 20, 12, 0.05],
];
// Where the stone curls: x, y, r, turn.
const CURLS: readonly (readonly [number, number, number, number])[] = [[345, 4, 34, 1.7], [40, 40, 22, -1.4], [262, 8, 18, -0.7]];

const STONE = 13.5, SPAN = 265, GAMMA = 0.72;
const PUSH = 6, PUSH2 = 1.6, LIFT = 2.4, LIFT2 = 0.8, GLINT = 60;
const TX = 0.9135, TY = -0.4067, NX = 0.4067, NY = 0.9135; // along / across the veins (24 degrees)

function massAt(x: number, y: number): number {
    let m = 0;
    for (const [bx, by, sx, sy, amp] of MASSES) {
        const dx = (x - bx) / sx, dy = (y - by) / sy;
        const e = dx * dx + dy * dy;
        if (e < 9) m = Math.max(m, amp * Math.exp(-e));
    }
    return m;
}

// The still stone's brightness (0 stone .. 1) at design px (x, y).
export function marbleValue(x: number, y: number): number {
    const m = massAt(x, y);
    if (m < 0.004) return 0;
    let px = x, py = y;
    for (const [cx, cy, cr, cturn] of CURLS) {
        const rx = px - cx, ry = py - cy;
        const d = (rx * rx + ry * ry) / (cr * cr);
        if (d > 9) continue;
        const turn = cturn * Math.exp(-d);
        const ca = Math.cos(turn), sa = Math.sin(turn);
        px = cx + rx * ca - ry * sa;
        py = cy + rx * sa + ry * ca;
    }
    const along = px * TX + py * TY, across = px * NX + py * NY;
    const bend = (fbm(along * 0.009, across * 0.025, 3) - 0.5) * 46 + (fbm(along * 0.04 + 5, across * 0.06 + 2, 3) - 0.5) * 8;
    const acr = across + bend;
    const cluster = sq(0.5 + 0.5 * Math.sin((2 * PI * acr) / 19));
    const strand = Math.pow(0.5 + 0.5 * Math.sin((2 * PI * acr) / 5.5 + fbm(along * 0.05, across * 0.25, 3) * 6), 2);
    const broken = clamp((fbm(along / 16 + 3, acr / 9, 3) - 0.3) / 0.35, 0, 1);
    const grain = 0.7 + 0.6 * noise(px * 1.1 + 40, py * 1.1);
    return m * (0.3 + 0.7 * cluster) * (0.45 + 0.55 * strand) * (0.45 + 0.55 * broken) * grain;
}

interface MarbleCache {
    w: number;
    h: number;
    grey: Float32Array; // (w + 2) x (h + 2), clamped border
    sa: Float32Array;
    ca: Float32Array;
    sb: Float32Array;
    cb: Float32Array;
    lamp: Float32Array;
    inside: Float32Array;
}
const caches: MarbleCache[] = [];

function cacheFor(w: number, h: number): MarbleCache {
    const hit = caches.find((c) => c.w === w && c.h === h);
    if (hit) return hit;
    const unit = h / 50;
    const gw = w + 2, gh = h + 2;
    const grey = new Float32Array(gw * gh);
    for (let y = 0; y < gh; ++y)
        for (let x = 0; x < gw; ++x) {
            const v = marbleValue(clamp(x - 1, 0, w - 1) / unit, clamp(y - 1, 0, h - 1) / unit);
            grey[y * gw + x] = STONE + SPAN * (v > 0 ? Math.pow(v, GAMMA) : 0);
        }
    const n = w * h;
    const c: MarbleCache = {
        w, h, grey, sa: new Float32Array(n), ca: new Float32Array(n), sb: new Float32Array(n), cb: new Float32Array(n),
        lamp: new Float32Array(n), inside: new Float32Array(n),
    };
    const smooth = (e: number, v: number) => {
        const t = clamp(v / e, 0, 1);
        return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x;
            const dx = (x + 0.5) / unit, dy = (y + 0.5) / unit;
            const a = dx * 0.014 + dy * 0.052, b = dx * -0.01 + dy * 0.041 + 0.65;
            c.sa[i] = Math.sin(a), c.ca[i] = Math.cos(a);
            c.sb[i] = Math.sin(b), c.cb[i] = Math.cos(b);
            c.lamp[i] = dx * 0.023 + dy * 0.047;
            c.inside[i] = smooth(16, Math.min(dx, w / unit - dx)) * smooth(6, Math.min(dy, 50 - dy));
        }
    caches.unshift(c);
    if (caches.length > 3) caches.pop();
    return c;
}

// neutral(): the marble at intensity 1 with the design's exact greys (0, .5, 1).
export function isNeutral(k: NavSkin): boolean {
    if (k.style !== "marble" || k.intensity !== 1) return false;
    for (let i = 0; i < 3; ++i) for (let c = 0; c < 3; ++c) if (k.stops[i][c] !== i * 0.5) return false;
    return true;
}

// `tick` < 0 is the still (no glint), as marble() does with the animations off.
export function marble(k: NavSkin, w: number, h: number, phase: number, tick: number, out: Uint8ClampedArray): void {
    const c = cacheFor(w, h);
    const unit = h / 50;
    const plain = isNeutral(k);
    const strength = clamp(k.intensity, 0, 2);
    const p1s = Math.sin(phase), p1c = Math.cos(phase) - 1;
    const p2s = Math.sin(2 * phase), p2c = Math.cos(2 * phase) - 1;
    const gw = w + 2;
    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x;
            const sa = c.sa[i], ca = c.ca[i], sb = c.sb[i], cb = c.cb[i];
            const push = PUSH * (sa * p1c + ca * p1s) + PUSH2 * (sb * p2c - cb * p2s);
            const lift = LIFT * (sb * p1c + cb * p1s) + LIFT2 * (ca * p2c + sa * p2s);
            const kk = c.inside[i] * unit;
            const fx = clamp(x + 1 + kk * (TX * push + NX * lift), 0, w), fy = clamp(y + 1 + kk * (TY * push + NY * lift), 0, h);
            const ix = Math.trunc(fx), iy = Math.trunc(fy);
            const ux = fx - ix, uy = fy - iy;
            const r0 = iy * gw + ix, r1 = r0 + gw;
            let grey = lerp(lerp(c.grey[r0], c.grey[r0 + 1], ux), lerp(c.grey[r1], c.grey[r1 + 1], ux), uy);
            if (tick >= 0) {
                const lit = clamp((grey - 26) / 100, 0, 1);
                if (lit > 0) {
                    const now = sq(sq(0.5 + 0.5 * Math.cos(c.lamp[i] - phase)));
                    const rest = sq(sq(0.5 + 0.5 * Math.cos(c.lamp[i])));
                    grey += c.inside[i] * lit * (GLINT * (now - rest));
                }
            }
            if (plain) {
                const g = clamp(Math.trunc(grey + 0.5), 0, 255) / 255;
                put(out, i, [g, g, g]);
            } else {
                const stone = 14;
                put(out, i, tame(ramp(k, (stone + (grey - stone) * strength) / 255)));
            }
        }
}
