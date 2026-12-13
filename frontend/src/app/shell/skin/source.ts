// A custom image skin's picture, as frames scaled to the band's height. A still is one frame; an
// animated GIF, WebP or APNG is decoded frame by frame (where the browser offers ImageDecoder) and
// played at its own pace on the skin's clock, as marble() does with a nav_frames' ends; a video clip
// plays at the skin's speed. Scaled frames are kept per height, so a frame costs only the fold.

import type { SkinFrame } from "./image";

interface Decoded {
    frames: CanvasImageSource[];
    ends: number[]; // seconds, cumulative
    total: number;
    w: number;
    h: number;
}

export interface PictureSource {
    // The frame for the skin clock at band height `h`, and a key that changes when the frame does.
    frame(clock: number, animate: boolean, speed: number, h: number): { key: number; frame: SkinFrame | null };
    dispose(): void;
}

const MAX_FRAMES = 400;

function scale(src: CanvasImageSource, iw: number, ih: number, h: number): SkinFrame | null {
    if (iw <= 0 || ih <= 0 || h <= 0) return null;
    const w = Math.max(1, Math.round((iw * h) / ih));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, w, h);
    return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

async function decodeAnimated(blob: Blob): Promise<Decoded | null> {
    const Decoder = (globalThis as { ImageDecoder?: any }).ImageDecoder;
    if (!Decoder || !(await Decoder.isTypeSupported?.(blob.type))) return null;
    try {
        const dec = new Decoder({ data: await blob.arrayBuffer(), type: blob.type });
        await dec.tracks.ready;
        const count = Math.min(dec.tracks.selectedTrack?.frameCount ?? 1, MAX_FRAMES);
        if (count <= 1) {
            dec.close();
            return null;
        }
        const frames: CanvasImageSource[] = [], ends: number[] = [];
        let t = 0, w = 0, h = 0;
        for (let i = 0; i < count; ++i) {
            const { image } = await dec.decode({ frameIndex: i });
            w = image.displayWidth;
            h = image.displayHeight;
            const bmp = await createImageBitmap(image);
            t += Math.max((image.duration ?? 100000) / 1e6, 0.02);
            image.close();
            frames.push(bmp);
            ends.push(t);
        }
        dec.close();
        return { frames, ends, total: t, w, h };
    } catch {
        return null;
    }
}

function loadStill(url: string): Promise<Decoded | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ frames: [img], ends: [0], total: 0, w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

// Opens `blob`; `onReady` fires once a first frame can be drawn.
export function openPicture(blob: Blob, onReady: () => void): PictureSource {
    const url = URL.createObjectURL(blob);
    let disposed = false;

    if (blob.type.startsWith("video/")) {
        const v = document.createElement("video");
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.src = url;
        v.addEventListener("loadeddata", () => !disposed && onReady(), { once: true });
        let shown = -1;
        let cached: SkinFrame | null = null;
        return {
            frame(_clock, animate, speed, h) {
                if (v.readyState < 2) return { key: -2, frame: null };
                const moving = animate && speed > 0;
                if (moving) {
                    v.playbackRate = Math.max(speed, 0.0625);
                    if (v.paused) void v.play().catch(() => {});
                } else if (!v.paused) v.pause();
                const key = Math.round(v.currentTime * 1000);
                if (key !== shown || !cached || cached.h !== h) {
                    cached = scale(v, v.videoWidth, v.videoHeight, h);
                    shown = key;
                }
                return { key, frame: cached };
            },
            dispose() {
                disposed = true;
                v.pause();
                v.removeAttribute("src");
                v.load();
                URL.revokeObjectURL(url);
            },
        };
    }

    let decoded: Decoded | null = null;
    const scaled = new Map<number, SkinFrame | null>();
    let scaledH = -1;
    void (async () => {
        const d = (await decodeAnimated(blob)) ?? (await loadStill(url));
        if (disposed) return;
        decoded = d;
        if (d) onReady();
    })();
    return {
        frame(clock, animate, _speed, h) {
            const d = decoded;
            if (!d) return { key: -2, frame: null };
            let index = 0;
            if (d.total > 0 && animate) {
                const at = clock % d.total;
                index = d.ends.findIndex((e) => e > at);
                if (index < 0) index = d.frames.length - 1;
            }
            if (scaledH !== h) {
                scaled.clear();
                scaledH = h;
            }
            if (!scaled.has(index)) scaled.set(index, scale(d.frames[index], d.w, d.h, h));
            return { key: index, frame: scaled.get(index) ?? null };
        },
        dispose() {
            disposed = true;
            for (const f of decoded?.frames ?? []) if (f instanceof ImageBitmap) f.close();
            URL.revokeObjectURL(url);
        },
    };
}
