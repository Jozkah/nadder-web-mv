// The nav skin the band wears, kept the way the theme is: one signal for the whole page, saved to
// localStorage. Stops are stored as hex (as the loader's theme store writes them). A custom image's
// file lives in IndexedDB, since a picture or clip is too big for localStorage.

import { createRoot, createSignal } from "solid-js";
import { type NavSkin, type Rgb, SKIN_PRESETS, SKIN_STYLES, type SkinStyle, applyPreset, clamp } from "./core";

const KEY = "ax.navskin";

const hex = (c: Rgb) => "#" + c.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0")).join("");
const unhex = (s: unknown): Rgb | null => {
    if (typeof s !== "string" || !/^#[0-9a-f]{6}$/i.test(s)) return null;
    return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
};
export const stopHex = hex;
export const parseStop = unhex;

// Open water: the look the band was matched to against the menu's captures.
export const DEFAULT_SKIN: NavSkin = applyPreset(
    { style: "fins", stops: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], intensity: 1, speed: 1 },
    SKIN_PRESETS.findIndex((p) => p.name === "Open water"),
);

function load(): NavSkin {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
        if (!raw || !SKIN_STYLES.includes(raw.style)) return DEFAULT_SKIN;
        const stops = Array.isArray(raw.stops) ? raw.stops.map(unhex) : [];
        if (stops.length !== 3 || stops.some((s: Rgb | null) => !s)) return DEFAULT_SKIN;
        // Stone's middle grey is exactly .5, which hex cannot hold: written as #808080, read back as .5.
        if (raw.style === "marble" && raw.stops[1] === "#808080" && raw.stops[0] === "#000000" && raw.stops[2] === "#ffffff") stops[1] = [0.5, 0.5, 0.5];
        const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, 0, 2) : d);
        return { style: raw.style as SkinStyle, stops: stops as [Rgb, Rgb, Rgb], intensity: num(raw.intensity, 1), speed: num(raw.speed, 1) };
    } catch {
        return DEFAULT_SKIN;
    }
}

function persist(k: NavSkin) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ style: k.style, stops: k.stops.map(hex), intensity: k.intensity, speed: k.speed }));
    } catch {
        /* best-effort */
    }
}

export interface SkinImage {
    name: string;
    blob: Blob;
}

const { navSkin, setNavSkin, skinImage, setSkinImage, restoreImage } = createRoot(() => {
    const [navSkin, set] = createSignal<NavSkin>(load());
    const [skinImage, setImg] = createSignal<SkinImage | null>(null);
    let picked = false;
    return {
        navSkin,
        setNavSkin: (k: NavSkin) => {
            set(k);
            persist(k);
        },
        skinImage,
        setSkinImage: (img: SkinImage | null) => {
            picked = true;
            setImg(img);
            void storeImage(img);
        },
        // The saved picture, unless one was picked meanwhile.
        restoreImage: () => void readImage().then((img) => img && !picked && setImg(img)),
    };
});
export { navSkin, setNavSkin, skinImage, setSkinImage };

// ---- the custom image, in IndexedDB --------------------------------------------------------------------

const DB = "nadder-webmv", STORE = "skin", IMAGE = "image";

function open(): Promise<IDBDatabase | null> {
    return new Promise((resolve) => {
        if (typeof indexedDB === "undefined") return resolve(null);
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
    });
}

async function storeImage(img: SkinImage | null) {
    const db = await open();
    if (!db) return;
    const tx = db.transaction(STORE, "readwrite");
    if (img) tx.objectStore(STORE).put(img, IMAGE);
    else tx.objectStore(STORE).delete(IMAGE);
    tx.oncomplete = () => db.close();
}

async function readImage(): Promise<SkinImage | null> {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve) => {
        const req = db.transaction(STORE).objectStore(STORE).get(IMAGE);
        req.onsuccess = () => {
            const v = req.result;
            resolve(v && v.blob instanceof Blob && typeof v.name === "string" ? (v as SkinImage) : null);
            db.close();
        };
        req.onerror = () => {
            resolve(null);
            db.close();
        };
    });
}

let restored = false;
// Reads the saved picture back once, on first use of the image skin.
export function restoreSkinImage() {
    if (restored) return;
    restored = true;
    restoreImage();
}
