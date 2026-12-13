import { describe, expect, it } from "vitest";
import {
    FRAMES_PER_LOOP, type NavSkin, SKIN_PRESETS, SKIN_STYLES, STYLE_LABELS, applyPreset, bandTint, hash, phaseAt, presetOf, renderSkin,
} from "../skin";

const blank: NavSkin = { style: "none", stops: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], intensity: 1, speed: 1 };
const preset = (name: string) => applyPreset(blank, SKIN_PRESETS.findIndex((p) => p.name === name));
const lum = (out: Uint8ClampedArray, w: number, x: number, y: number) => {
    const p = (y * w + x) * 4;
    return 0.2126 * out[p] + 0.7152 * out[p + 1] + 0.0722 * out[p + 2];
};

describe("nav skins", () => {
    it("hashes as the C++ does, in 0 .. 1", () => {
        expect(hash(0, 0)).toBe(0);
        for (const [x, y] of [[1, 2], [-5, 9], [123456, -7]]) {
            const v = hash(x, y);
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
            expect(hash(x, y)).toBe(v);
        }
    });

    it("steps the phase at 20 frames a second and loops every 8 s", () => {
        expect(phaseAt(0, true)).toBe(0);
        expect(phaseAt(0.049, true)).toBe(0);
        expect(phaseAt(0.05, true)).toBeCloseTo((2 * Math.PI) / FRAMES_PER_LOOP);
        expect(phaseAt(8, true)).toBe(0);
        expect(phaseAt(3.3, false)).toBe(0);
    });

    it("has the menu's 29 styles, a label each, and its 31 presets", () => {
        expect(SKIN_STYLES).toHaveLength(29);
        for (const s of SKIN_STYLES) expect(STYLE_LABELS[s]).toBeTruthy();
        expect(SKIN_PRESETS).toHaveLength(31);
    });

    it("matches every preset back to itself, and an edit to Custom", () => {
        SKIN_PRESETS.forEach((_, i) => expect(presetOf(applyPreset(blank, i))).toBe(i));
        const k = preset("Sakura");
        expect(presetOf({ ...k, stops: [k.stops[0], [0.1, 0.2, 0.3], k.stops[2]] })).toBe(-1);
        expect(presetOf({ ...preset("None"), stops: k.stops })).toBe(0); // no skin is no skin
    });

    it("draws every preset dark under the labels, and moving", () => {
        const w = 300, h = 30;
        for (let i = 1; i < SKIN_PRESETS.length; ++i) {
            const k = applyPreset(blank, i);
            const a = new Uint8ClampedArray(w * h * 4), b = new Uint8ClampedArray(w * h * 4);
            expect(renderSkin(k, w, h, 0, 0, a)).toBe(true);
            renderSkin(k, w, h, 2.1, 53, b);
            expect(a[3]).toBe(255);
            let left = 0;
            for (let y = 0; y < h; ++y) left += lum(a, w, 40, y);
            expect(left / h, SKIN_PRESETS[i].name).toBeLessThan(110);
            expect(a.some((v, j) => v !== b[j]), SKIN_PRESETS[i].name).toBe(true);
        }
    });

    it("draws Stone in the design's plain greys", () => {
        const w = 200, h = 20, out = new Uint8ClampedArray(w * h * 4);
        renderSkin(preset("Stone"), w, h, 0, -1, out);
        for (let i = 0; i < w * h; ++i) {
            expect(out[i * 4]).toBe(out[i * 4 + 1]);
            expect(out[i * 4 + 1]).toBe(out[i * 4 + 2]);
        }
    });

    it("draws nothing for no skin", () => {
        expect(renderSkin(preset("None"), 10, 10, 0, 0, new Uint8ClampedArray(400))).toBe(false);
        expect(bandTint(preset("None"))).toBeNull();
    });
});
