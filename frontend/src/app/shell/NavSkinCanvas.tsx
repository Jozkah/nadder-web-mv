import { createEffect, onCleanup, onMount } from "solid-js";
import { FPS, FRAMES_PER_LOOP, type NavSkin, phaseAt, renderSkin } from "./skin";
import { type PictureSource, openPicture } from "./skin/source";
import { navSkin, restoreSkinImage, skinImage } from "./skin/store";

// A nav band's moving skin: a canvas 1 px inside the band's edge, as the menu lays the skin's image
// (screen.cpp panel_nav), redrawn at the skin's 20 frames a second. Its clock runs at the skin's speed
// (0 holds it where it is) and only while the page is shown (a gap counts at most a quarter second, as
// marble() clamps it); with reduced motion asked for it holds the still at the start of the loop, as
// the menu's animations setting off does. No skin draws nothing: the band's plain fill shows.

export function NavSkinCanvas(props: { skin?: () => NavSkin; class?: string }) {
    let canvas: HTMLCanvasElement | undefined;
    const skin = () => (props.skin ? props.skin() : navSkin());

    onMount(() => {
        const el = canvas!;
        const ctx = el.getContext("2d", { alpha: false });
        if (!ctx) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)");
        let image: ImageData | undefined;
        let clock = 0, last = -1, shownKey = "", frame = 0;
        let picture: PictureSource | null = null;
        let dirty = true;

        createEffect(() => {
            skin();
            dirty = true;
        });
        createEffect(() => {
            if (skin().style !== "image") return;
            restoreSkinImage();
            const img = skinImage();
            picture?.dispose();
            picture = img ? openPicture(img.blob, () => (dirty = true)) : null;
            dirty = true;
        });
        onCleanup(() => picture?.dispose());

        const draw = () => {
            const w = el.width, h = el.height;
            if (w <= 0 || h <= 0) return;
            const k = skin();
            const animate = !still.matches;
            const tick = animate ? Math.floor(clock * FPS) % FRAMES_PER_LOOP : -1;
            let key: string, pic = null;
            if (k.style === "image") {
                const f = picture?.frame(clock, animate, k.speed, h) ?? { key: -2, frame: null };
                pic = f.frame;
                key = `i${f.key}`;
            } else key = `t${tick}`;
            if (!dirty && key === shownKey) return;
            dirty = false;
            shownKey = key;
            if (!image || image.width !== w || image.height !== h) image = ctx.createImageData(w, h);
            if (renderSkin(k, w, h, phaseAt(clock, animate), tick, image.data, pic)) ctx.putImageData(image, 0, 0);
        };

        const size = () => {
            const r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
            const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
            if (w === el.width && h === el.height) return;
            el.width = w;
            el.height = h;
            dirty = true;
            draw();
        };

        const loop = (now: number) => {
            frame = requestAnimationFrame(loop);
            const t = now / 1000;
            const k = skin();
            if (last >= 0) clock += Math.min(Math.max(t - last, 0), 0.25) * Math.min(Math.max(k.speed, 0), 2);
            last = t;
            if (k.style !== "none") draw();
        };

        const ro = new ResizeObserver(size);
        ro.observe(el);
        size();
        frame = requestAnimationFrame(loop);
        onCleanup(() => {
            cancelAnimationFrame(frame);
            ro.disconnect();
        });
    });

    return <canvas ref={canvas} class={props.class ?? "menu-band-skin"} hidden={skin().style === "none"} aria-hidden="true" />;
}
