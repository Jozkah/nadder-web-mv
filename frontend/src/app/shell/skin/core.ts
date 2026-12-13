// The nav skins' shared pieces, ported from the islands renderer (loader/ui/src/islands/draw.cpp): the skin
// model and its presets, the noise and caches the skins are built from, the brush helpers they paint with
// (splat, petal, stamp, streak, ring, glint), the shapes (sd_*), and the fold that keeps a band dark under
// the tab labels. Each mirrors the C++ step for step.

export type Rgb = readonly [number, number, number];

// skin_style, in the renderer's order (the order matters: marble() and scene() pick by range).
export const SKIN_STYLES = [
    "marble", "aura", "mesh", "grain", "galaxy", "neon", "petals", "embers", "tide", "clouds", "snow", "rain", "hearts",
    "paws", "zodiac", "fins", "mantas", "koi", "dream", "wishes", "wings", "notes", "image", "clovers", "wisps", "shore",
    "crystals", "blossom", "none",
] as const;
export type SkinStyle = (typeof SKIN_STYLES)[number];
export const styleIndex = (s: SkinStyle) => SKIN_STYLES.indexOf(s);

// The names the demo's Style combo shows, in the same order.
export const STYLE_LABELS: Record<SkinStyle, string> = {
    marble: "Marble", aura: "Aura", mesh: "Mesh", grain: "Grain", galaxy: "Galaxy", neon: "Neon grid", petals: "Petals",
    embers: "Embers", tide: "Tide", clouds: "Clouds", snow: "Snow", rain: "Rain", hearts: "Hearts", paws: "Paws",
    zodiac: "Zodiac", fins: "Fins", mantas: "Mantas", koi: "Koi", dream: "Dream waves", wishes: "Wishes",
    wings: "Butterflies", notes: "Notes", image: "Custom image", clovers: "Clovers", wisps: "Wisps", shore: "Shore",
    crystals: "Crystals", blossom: "Blossom", none: "None",
};

export interface NavSkin {
    style: SkinStyle;
    stops: readonly [Rgb, Rgb, Rgb];
    intensity: number; // 0 .. 2, 1 as designed
    speed: number; // 0 still .. 2
}

export interface SkinPreset {
    name: string;
    style: SkinStyle;
    stops: readonly [Rgb, Rgb, Rgb]; // 0 .. 255
}

const p = (name: string, style: SkinStyle, a: Rgb, b: Rgb, c: Rgb): SkinPreset => ({ name, style, stops: [a, b, c] });

// skin_presets (draw.cpp), in order.
export const SKIN_PRESETS: readonly SkinPreset[] = [
    p("None", "none", [0, 0, 0], [128, 128, 128], [255, 255, 255]),
    p("Stone", "marble", [0, 0, 0], [128, 128, 128], [255, 255, 255]),
    p("Ember", "marble", [14, 4, 3], [180, 58, 26], [255, 186, 120]),
    p("Silver mist", "mesh", [16, 18, 22], [96, 104, 118], [214, 220, 230]),
    p("Starlight", "galaxy", [8, 10, 14], [70, 84, 110], [255, 244, 214]),
    p("Sakura", "petals", [24, 10, 20], [214, 96, 144], [255, 218, 230]),
    p("Deep sea", "tide", [2, 10, 22], [22, 118, 160], [150, 232, 244]),
    p("Fair weather", "clouds", [6, 16, 34], [64, 124, 196], [240, 246, 255]),
    p("Above the clouds", "clouds", [18, 20, 16], [170, 196, 170], [255, 240, 190]),
    p("First snow", "snow", [3, 10, 30], [30, 92, 210], [205, 230, 255]),
    p("Pond rain", "rain", [5, 13, 9], [54, 100, 72], [196, 226, 206]),
    p("Lovestruck", "hearts", [26, 5, 9], [206, 42, 62], [255, 196, 204]),
    p("Heartglass", "hearts", [26, 7, 21], [236, 98, 172], [255, 222, 242]),
    p("Pawprints", "paws", [17, 8, 26], [172, 112, 232], [255, 204, 176]),
    p("Garden walk", "paws", [4, 17, 10], [62, 196, 118], [206, 255, 214]),
    p("Star signs", "zodiac", [4, 6, 20], [62, 82, 172], [232, 238, 255]),
    p("Open water", "fins", [6, 14, 20], [70, 110, 128], [206, 226, 232]),
    p("Open water dawn", "fins", [16, 10, 14], [140, 68, 34], [255, 196, 128]),
    p("Night glide", "mantas", [4, 6, 18], [40, 84, 176], [120, 220, 255]),
    p("Koi pond", "koi", [4, 16, 18], [30, 112, 114], [255, 150, 70]),
    p("Lullaby", "dream", [6, 10, 34], [50, 92, 230], [255, 236, 160]),
    p("Wishing stars", "wishes", [3, 14, 22], [34, 120, 170], [255, 230, 150]),
    p("Flutter", "wings", [14, 11, 30], [128, 116, 210], [236, 232, 255]),
    p("Happy tune", "notes", [5, 18, 6], [80, 200, 64], [220, 255, 170]),
    p("Four leaf", "clovers", [4, 14, 6], [40, 140, 60], [200, 255, 190]),
    p("Ghost river", "wisps", [3, 8, 12], [40, 110, 130], [170, 240, 240]),
    p("Summer shore", "shore", [4, 10, 24], [20, 130, 220], [255, 226, 180]),
    p("Amethyst", "crystals", [10, 6, 24], [110, 70, 220], [240, 140, 255]),
    p("Rose petals", "blossom", [14, 10, 24], [150, 130, 210], [240, 230, 255]),
    p("Spirit springs", "blossom", [3, 16, 16], [40, 130, 120], [210, 250, 230]),
    p("Nadder gold", "marble", [22, 17, 11], [160, 104, 20], [251, 184, 37]),
];

// apply_skin_preset: the preset's style and stops; Stone keeps the design's exact middle grey (.5).
export function applyPreset(skin: NavSkin, index: number): NavSkin {
    const pr = SKIN_PRESETS[index];
    if (!pr) return skin;
    const stops = pr.stops.map((s) => [s[0] / 255, s[1] / 255, s[2] / 255] as Rgb) as unknown as [Rgb, Rgb, Rgb];
    if (pr.style === "marble" && pr.stops[1][0] === 128) stops[1] = [0.5, 0.5, 0.5];
    return { ...skin, style: pr.style, stops };
}

// skin_preset_of: the preset a skin matches, or -1 (Custom).
export function presetOf(skin: NavSkin): number {
    const base: NavSkin = { style: "none", stops: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], intensity: 1, speed: 1 };
    for (let i = 0; i < SKIN_PRESETS.length; ++i) {
        const pr = applyPreset(base, i);
        if (pr.style !== skin.style) continue;
        if (pr.style === "none") return i;
        let same = true;
        for (let j = 0; j < 3 && same; ++j) for (let c = 0; c < 3 && same; ++c) same = Math.abs(pr.stops[j][c] - skin.stops[j][c]) < 0.5 / 255;
        if (same) return i;
    }
    return -1;
}

export const LOOP_SECONDS = 8; // marble_loop
export const FPS = 20; // 1 / marble_frame_interval
export const FRAMES_PER_LOOP = Math.round(LOOP_SECONDS * FPS);

// The phase (0 .. 2 pi) for a skin clock in seconds, or 0 when still (marble()'s tick of -1).
export function phaseAt(clock: number, animate: boolean): number {
    if (!animate) return 0;
    const tick = Math.floor(clock * FPS) % FRAMES_PER_LOOP;
    return (2 * PI * tick) / FRAMES_PER_LOOP;
}

// ---- math ----------------------------------------------------------------------------------------------

export const PI = Math.PI;
export const sq = (v: number) => v * v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const fract = (v: number) => v - Math.floor(v);
export const WHITE: Rgb = [1, 1, 1];
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function hash(x: number, y: number): number {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) & 0xffff) / 65535;
}

export function noise(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

export function fbm(x: number, y: number, octaves = 5): number {
    let sum = 0, amp = 0.5;
    for (let i = 0; i < octaves; ++i) {
        sum += amp * noise(x, y);
        x = x * 2.03 + 17.1;
        y = y * 2.03 + 9.7;
        amp *= 0.5;
    }
    return sum;
}

export function smooth01(e0: number, e1: number, v: number): number {
    const t = clamp((v - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

// ramp: the first stop to the second over the first half, the second to the third over the rest.
export function ramp(k: NavSkin, t: number): Rgb {
    t = clamp(t, 0, 1);
    return t < 0.5 ? mix(k.stops[0], k.stops[1], t * 2) : mix(k.stops[1], k.stops[2], t * 2 - 1);
}

// fold: brightness above a soft knee folded in under a ceiling, hue kept.
export function fold(c: Rgb, knee: number, ceiling: number): Rgb {
    const y = 0.2126 * c[0] * c[0] + 0.7152 * c[1] * c[1] + 0.0722 * c[2] * c[2];
    if (y <= knee) return c;
    const room = ceiling - knee;
    const want = knee + room * (1 - Math.exp(-(y - knee) / room));
    const k = Math.sqrt(want / y);
    return [c[0] * k, c[1] * k, c[2] * k];
}
export const tame = (c: Rgb) => fold(c, 0.055, 0.1);

// band_tint: the band's typical colour under the labels, a quarter up the ramp, folded like the band.
// Null for no skin, where the plain raised surface stands in.
export function bandTint(k: NavSkin): Rgb | null {
    if (k.style === "none") return null;
    const c = tame(ramp(k, 0.25));
    return [clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1)];
}

// The idle tab label on the band (screen.cpp: white mixed .36 towards the band's tint), as CSS.
export function bandIdleInk(k: NavSkin): string {
    const t = bandTint(k);
    if (!t) return "color-mix(in srgb, #ffffff 64%, var(--raised))";
    const c = mix(WHITE, t, 0.36);
    return `rgb(${c.map((v) => Math.round(v * 255)).join(", ")})`;
}

// pixel: a colour into RGBA bytes (the band's round ends are clipped by the canvas, so alpha is opaque).
export function put(out: Uint8ClampedArray, i: number, c: Rgb) {
    const o = i * 4;
    out[o] = Math.round(clamp(c[0], 0, 1) * 255);
    out[o + 1] = Math.round(clamp(c[1], 0, 1) * 255);
    out[o + 2] = Math.round(clamp(c[2], 0, 1) * 255);
    out[o + 3] = 255;
}

// ---- caches ---------------------------------------------------------------------------------------------

// gradient_cache_for: the gradients' slow noise and a speckle, made once per size (a few sizes kept, for the
// band and the previews).
export interface GradientCache {
    w: number;
    h: number;
    n1: Float32Array;
    n2: Float32Array;
    speck: Float32Array;
}
const gradientCaches: GradientCache[] = [];
export function gradientCacheFor(w: number, h: number): GradientCache {
    const hit = gradientCaches.find((c) => c.w === w && c.h === h);
    if (hit) return hit;
    const unit = h / 50;
    const n = w * h, n1 = new Float32Array(n), n2 = new Float32Array(n), speck = new Float32Array(n);
    for (let y = 0; y < h; ++y)
        for (let x = 0; x < w; ++x) {
            const i = y * w + x, dx = x / unit, dy = y / unit;
            n1[i] = fbm(dx * 0.012, dy * 0.02, 4);
            n2[i] = fbm(dx * 0.018 + 31, dy * 0.03 + 7, 4);
            speck[i] = hash(x * 7 + 3, y * 13 + 1) - 0.5;
        }
    const c = { w, h, n1, n2, speck };
    gradientCaches.unshift(c);
    if (gradientCaches.length > 4) gradientCaches.pop();
    return c;
}

// ---- brushes (over an r g b float buffer) -----------------------------------------------------------------

export type Buf = Float32Array;

export function splat(buf: Buf, w: number, h: number, x: number, y: number, r: number, c: Rgb, a: number) {
    const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r));
    const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(h - 1, Math.ceil(y + r));
    const inv = 1 / Math.max(0.5, r * r);
    for (let py = y0; py <= y1; ++py)
        for (let px = x0; px <= x1; ++px) {
            const f = a * Math.exp(-3 * (sq(px + 0.5 - x) + sq(py + 0.5 - y)) * inv);
            if (f < 0.004) continue;
            const o = (py * w + px) * 3;
            buf[o] += c[0] * f, buf[o + 1] += c[1] * f, buf[o + 2] += c[2] * f;
        }
}

export function petal(buf: Buf, w: number, h: number, x: number, y: number, len: number, angle: number, c: Rgb, a: number) {
    const r = len;
    const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r));
    const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(h - 1, Math.ceil(y + r));
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const ax = 1 / (len * 0.5), ay = 1 / (len * 0.28);
    for (let py = y0; py <= y1; ++py)
        for (let px = x0; px <= x1; ++px) {
            const dx = px + 0.5 - x, dy = py + 0.5 - y;
            const u = (dx * ca + dy * sa) * ax, v = (-dx * sa + dy * ca) * ay;
            const f = a * clamp((1.25 - (u * u + v * v)) * 2, 0, 1);
            if (f <= 0) continue;
            blend(buf, (py * w + px) * 3, c, f);
        }
}

export function stamp(buf: Buf, w: number, h: number, x: number, y: number, r: number, angle: number, extent: number, c: Rgb, a: number, sdf: (x: number, y: number) => number) {
    if (a <= 0 || r <= 0) return;
    const reach = r * extent + 1;
    const x0 = Math.max(0, Math.floor(x - reach)), x1 = Math.min(w - 1, Math.ceil(x + reach));
    const y0 = Math.max(0, Math.floor(y - reach)), y1 = Math.min(h - 1, Math.ceil(y + reach));
    const ca = Math.cos(angle), sa = Math.sin(angle), inv = 1 / r;
    for (let py = y0; py <= y1; ++py)
        for (let px = x0; px <= x1; ++px) {
            const dx = px + 0.5 - x, dy = py + 0.5 - y;
            const f = a * clamp(0.5 - sdf((dx * ca + dy * sa) * inv, (-dx * sa + dy * ca) * inv) * r, 0, 1);
            if (f <= 0) continue;
            blend(buf, (py * w + px) * 3, c, f);
        }
}

function blend(buf: Buf, o: number, c: Rgb, f: number) {
    buf[o] = lerp(buf[o], c[0], f), buf[o + 1] = lerp(buf[o + 1], c[1], f), buf[o + 2] = lerp(buf[o + 2], c[2], f);
}

export function streak(buf: Buf, w: number, h: number, x0: number, y0: number, x1: number, y1: number, width: number, c: Rgb, a: number) {
    const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - 2)), bx1 = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + 2));
    const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - 2)), by1 = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + 2));
    const vx = x1 - x0, vy = y1 - y0, len2 = Math.max(vx * vx + vy * vy, 1e-4);
    const half = Math.max(width, 1) * 0.5, dim = Math.min(width, 1);
    for (let py = by0; py <= by1; ++py)
        for (let px = bx0; px <= bx1; ++px) {
            const qx = px + 0.5 - x0, qy = py + 0.5 - y0;
            const t = clamp((qx * vx + qy * vy) / len2, 0, 1);
            const d = Math.sqrt(sq(qx - vx * t) + sq(qy - vy * t));
            const f = a * dim * clamp(half + 0.5 - d, 0, 1) * (0.35 + 0.65 * t);
            if (f <= 0.002) continue;
            const o = (py * w + px) * 3;
            buf[o] += c[0] * f, buf[o + 1] += c[1] * f, buf[o + 2] += c[2] * f;
        }
}

export function ring(buf: Buf, w: number, h: number, x: number, y: number, r: number, squash: number, width: number, c: Rgb, a: number) {
    if (a <= 0.002) return;
    const reach = r + width + 1;
    const x0 = Math.max(0, Math.floor(x - reach)), x1 = Math.min(w - 1, Math.ceil(x + reach));
    const y0 = Math.max(0, Math.floor(y - reach * squash)), y1 = Math.min(h - 1, Math.ceil(y + reach * squash));
    for (let py = y0; py <= y1; ++py)
        for (let px = x0; px <= x1; ++px) {
            const dx = px + 0.5 - x, dy = (py + 0.5 - y) / squash;
            const d = Math.abs(Math.sqrt(dx * dx + dy * dy) - r);
            const f = a * clamp(width * 0.5 + 0.5 - d, 0, 1);
            if (f <= 0.002) continue;
            const o = (py * w + px) * 3;
            buf[o] += c[0] * f, buf[o + 1] += c[1] * f, buf[o + 2] += c[2] * f;
        }
}

export function glint(buf: Buf, w: number, h: number, x: number, y: number, r: number, c: Rgb, a: number) {
    splat(buf, w, h, x, y, r * 0.45, c, a);
    streak(buf, w, h, x - r, y, x + r, y, 0.8, c, a * 0.7);
    streak(buf, w, h, x + r, y, x - r, y, 0.8, c, a * 0.7);
    streak(buf, w, h, x, y - r, x, y + r, 0.8, c, a * 0.7);
    streak(buf, w, h, x, y + r, x, y - r, 0.8, c, a * 0.7);
}

// ---- shapes (signed distance, in units, negative inside) ---------------------------------------------------

export const sdCircle = (x: number, y: number, r: number) => Math.sqrt(x * x + y * y) - r;

export function sdHeart(x: number, y: number): number {
    x = Math.abs(x);
    y = -y + 0.45;
    if (x + y > 1) return Math.sqrt(sq(x - 0.25) + sq(y - 0.75)) - Math.SQRT2 / 4;
    const a = sq(x) + sq(y - 1), m = Math.max(x + y, 0) * 0.5;
    return Math.sqrt(Math.min(a, sq(x - m) + sq(y - m))) * (x - y < 0 ? -1 : 1);
}

export function sdPaw(x: number, y: number): number {
    let d = Math.sqrt(sq(x / 1.15) + sq((y - 0.22) / 0.95)) - 0.34;
    const tx = [-0.42, -0.15, 0.15, 0.42], ty = [-0.12, -0.38, -0.38, -0.12];
    for (let i = 0; i < 4; ++i) d = Math.min(d, sdCircle(x - tx[i], y - ty[i], 0.14));
    return d;
}

export function sdCloud(x: number, y: number): number {
    let d = sdCircle(x + 0.6, y - 0.05, 0.45);
    d = Math.min(d, sdCircle(x - 0.05, y + 0.25, 0.62));
    d = Math.min(d, sdCircle(x - 0.7, y - 0.02, 0.48));
    d = Math.min(d, Math.max(Math.abs(y - 0.22) - 0.22, Math.abs(x) - 1.05));
    return Math.max(d, y - 0.44);
}

export function sdBox(x: number, y: number, hx: number, hy: number): number {
    const qx = Math.abs(x) - hx, qy = Math.abs(y) - hy;
    return Math.sqrt(sq(Math.max(qx, 0)) + sq(Math.max(qy, 0))) + Math.min(Math.max(qx, qy), 0);
}

export const sdEllipse = (x: number, y: number, a: number, b: number) => (Math.sqrt(sq(x / a) + sq(y / b)) - 1) * Math.min(a, b);

export function sdFin(x: number, y: number): number {
    const t = clamp(-y, 0, 1);
    const front = -0.55 + 0.8 * Math.pow(t, 0.8), back = 0.45 - 0.2 * t * t;
    return Math.max(front - x, x - back, y, -y - 1) * 0.8;
}

export function sdManta(x: number, y: number, flap: number): number {
    const wx = flap, wy = 0.45;
    y -= 0.35 * Math.abs(x) * Math.abs(x);
    const wing = (Math.abs(x) / wx + Math.abs(y + 0.05) / wy - 1) / Math.sqrt(1 / (wx * wx) + 1 / (wy * wy));
    const tail = sdBox(x, y - 0.75, 0.025, 0.35);
    return Math.min(wing, tail);
}

export function sdKoi(x: number, y: number, wag: number): number {
    const bend = wag * Math.max(0, y + 0.1);
    x -= bend;
    const body = sdEllipse(x, y, 0.2, 0.55);
    const ty = y - 0.62;
    const tail = Math.max(Math.abs(x) - 0.08 - ty * 0.9, -ty, ty - 0.3) * 0.7;
    return Math.min(body, tail);
}

export function sdButterfly(x: number, y: number, open: number): number {
    const s = 0.15 + 0.85 * open;
    const ax = Math.abs(x) / s;
    const fore = sdEllipse(ax - 0.42, y + 0.18, 0.42, 0.34) * s;
    const hind = sdEllipse(ax - 0.3, y - 0.3, 0.28, 0.26) * s;
    return Math.min(fore, hind, sdBox(x, y, 0.04, 0.4));
}

export function sdNote(x: number, y: number): number {
    const ca = 0.94, sa = -0.34;
    const hx = x * ca + (y - 0.35) * sa, hy = -x * sa + (y - 0.35) * ca;
    const head = sdEllipse(hx, hy, 0.2, 0.14);
    const stem = sdBox(x - 0.17, y + 0.12, 0.035, 0.45);
    const flag = Math.max(sdEllipse(x - 0.3, y + 0.3, 0.16, 0.32), -sdEllipse(x - 0.26, y + 0.18, 0.14, 0.3));
    return Math.min(head, stem, Math.max(flag, -(x - 0.17)));
}

export function sdFlower(x: number, y: number): number {
    const a = Math.atan2(y, x), r = Math.sqrt(x * x + y * y);
    return (r - (0.34 + 0.16 * Math.cos(5 * a))) * 0.75;
}

export function sdShard(x: number, y: number): number {
    const a = 0.2, b = 0.5;
    return (Math.abs(x) / a + Math.abs(y) / b - 1) / Math.sqrt(1 / (a * a) + 1 / (b * b));
}

export function sdStar5(x: number, y: number): number {
    const seg = (2 * PI) / 5;
    const a = Math.atan2(x, -y) + seg * 10.5;
    const f = Math.abs((a % seg) - seg * 0.5) / (seg * 0.5);
    return (Math.sqrt(x * x + y * y) - lerp(0.5, 0.22, f)) * 0.7;
}

// The three star signs (zodiac): each star's place in a 1 x 1 box and its brightness, then the lines.
export interface Sign {
    stars: number;
    x: number[];
    y: number[];
    mag: number[];
    lines: number;
    a: number[];
    b: number[];
}
export const ZODIAC_SIGNS: readonly Sign[] = [
    { stars: 4, x: [0.05, 0.55, 0.72, 0.8], y: [0.25, 0.55, 0.7, 0.78], mag: [0.6, 1, 0.8, 0.5], lines: 3, a: [0, 1, 2], b: [1, 2, 3] },
    {
        stars: 6, x: [0.45, 0.15, 0.8, 0.3, 0.05, 0.95], y: [0.05, 0.4, 0.35, 0.75, 0.85, 0.8], mag: [0.7, 1, 1, 0.6, 0.5, 0.5],
        lines: 6, a: [0, 0, 1, 2, 1, 2], b: [1, 2, 3, 3, 4, 5],
    },
    {
        stars: 8, x: [0.02, 0.12, 0.22, 0.32, 0.5, 0.65, 0.8, 0.95], y: [0.3, 0.18, 0.3, 0.2, 0.85, 0.62, 0.45, 0.25],
        mag: [0.5, 0.6, 0.5, 0.6, 0.9, 0.6, 0.6, 0.7], lines: 7, a: [0, 1, 2, 3, 4, 5, 6], b: [1, 2, 3, 0, 5, 6, 7],
    },
];
