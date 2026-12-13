import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { Portal } from "solid-js/web";
import { Icon } from "../workspace/icons";
import { CATEGORIES } from "./categories";
import { NavSkinCanvas } from "./NavSkinCanvas";
import { useShell } from "./ShellContext";
import { type NavSkin, SKIN_PRESETS, SKIN_STYLES, STYLE_LABELS, applyPreset, bandIdleInk, presetOf } from "./skin";
import "./appearance.css";
import { navSkin, parseStop, restoreSkinImage, setNavSkin, setSkinImage, skinImage, stopHex } from "./skin/store";

// Appearance: the in-game menu's Settings > Appearance "Nav skin" group (islands_demo.cpp appearance),
// as a dialog. Preset lists the presets by name then Custom, each previewed as the nav bar itself,
// small, beside the open list; Style lists the 29 styles; Colours are the ramp's three stops; Intensity
// and Motion run 0 .. 2. With no skin the controls show but are off. A custom image is a picture or a
// clip chosen from disk (the browser cannot open a folder, so there is no folder to drop files in).

const STOP_TIPS = [
    "Base: the darkest, under the tab labels. Keep it dark so they stay readable.",
    "Glow: the middle tone, the band's main colour.",
    "Light: the brightest, for highlights and sparkle.",
];
const OFF_TIP = "Pick a skin to adjust";

export function AppearanceDialog(props: { onClose: () => void }) {
    let file: HTMLInputElement | undefined;
    const skin = navSkin;
    const skinned = () => skin().style !== "none";
    const set = (patch: Partial<NavSkin>) => setNavSkin({ ...skin(), ...patch });
    const presetNames = [...SKIN_PRESETS.map((p) => p.name), "Custom"];
    const presetIndex = () => {
        const i = presetOf(skin());
        return i < 0 ? SKIN_PRESETS.length : i;
    };

    createEffect(() => skin().style === "image" && restoreSkinImage());
    onMount(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && props.onClose();
        window.addEventListener("keydown", onKey);
        onCleanup(() => window.removeEventListener("keydown", onKey));
    });

    return (
        <Portal>
            <div class="palette-overlay appearance-overlay" onPointerDown={props.onClose}>
                <section class="appearance" role="dialog" aria-modal="true" aria-label="Appearance" onPointerDown={(e) => e.stopPropagation()}>
                    <header class="appearance-head">
                        <h2>Nav skin</h2>
                        <button class="round round--small" aria-label="Close" title="Close" onClick={props.onClose}>
                            <Icon name="close" size={13} />
                        </button>
                    </header>
                    <Row label="Preset">
                        <Combo
                            label="Preset"
                            options={presetNames}
                            value={presetIndex()}
                            onChange={(i) => i < SKIN_PRESETS.length && setNavSkin(applyPreset(skin(), i))}
                            preview={(i) => (i < SKIN_PRESETS.length ? <MiniNav skin={applyPreset(skin(), i)} /> : undefined)}
                        />
                    </Row>
                    <Row label="Style">
                        <Combo
                            label="Style"
                            options={SKIN_STYLES.map((s) => STYLE_LABELS[s])}
                            value={SKIN_STYLES.indexOf(skin().style)}
                            onChange={(i) => set({ style: SKIN_STYLES[i] })}
                        />
                    </Row>
                    <Show when={skin().style === "image"}>
                        <Row label="Image">
                            <span class="appearance-file" title={skinImage()?.name ?? ""}>{skinImage()?.name ?? "No picture yet"}</span>
                        </Row>
                        <div class="appearance-buttons">
                            <button class="appearance-button" onClick={() => file?.click()}>
                                <Icon name="plus" size={13} />
                                <span>Add file</span>
                            </button>
                            <Show when={skinImage()}>
                                <button class="appearance-button" onClick={() => setSkinImage(null)}>
                                    <span>Remove</span>
                                </button>
                            </Show>
                            <input
                                ref={file}
                                type="file"
                                accept="image/*,video/*"
                                hidden
                                onChange={(e) => {
                                    const f = e.currentTarget.files?.[0];
                                    if (f) setSkinImage({ name: f.name, blob: f });
                                    e.currentTarget.value = "";
                                }}
                            />
                        </div>
                    </Show>
                    <Row label="Colours" off={!skinned()}>
                        <div class="appearance-stops">
                            <For each={[0, 1, 2]}>
                                {(i) => (
                                    <input
                                        class="appearance-stop"
                                        type="color"
                                        disabled={!skinned()}
                                        title={skinned() ? STOP_TIPS[i] : OFF_TIP}
                                        aria-label={STOP_TIPS[i].split(":")[0]}
                                        value={stopHex(skin().stops[i])}
                                        onInput={(e) => {
                                            const c = parseStop(e.currentTarget.value);
                                            if (!c) return;
                                            set({ stops: skin().stops.map((s, j) => (j === i ? c : s)) as unknown as NavSkin["stops"] });
                                        }}
                                    />
                                )}
                            </For>
                        </div>
                    </Row>
                    <Slider label="Intensity" value={skin().intensity} step={0.01} format={(v) => v.toFixed(2)} off={!skinned()} onInput={(v) => set({ intensity: v })} />
                    <Slider label="Motion" value={skin().speed} step={0.1} format={(v) => `${v.toFixed(1)}x`} off={!skinned()} onInput={(v) => set({ speed: v })} />
                </section>
            </div>
        </Portal>
    );
}

function Row(props: { label: string; off?: boolean; children: JSX.Element }) {
    return (
        <div class="appearance-row" classList={{ off: props.off }} title={props.off ? OFF_TIP : undefined}>
            <span class="appearance-label">{props.label}</span>
            <div class="appearance-control">{props.children}</div>
        </div>
    );
}

function Slider(props: { label: string; value: number; step: number; format: (v: number) => string; off: boolean; onInput: (v: number) => void }) {
    return (
        <Row label={props.label} off={props.off}>
            <input
                class="appearance-slider"
                type="range"
                min={0}
                max={2}
                step={props.step}
                disabled={props.off}
                aria-label={props.label}
                value={props.value}
                style={{ "--fill": `${(props.value / 2) * 100}%` }}
                onInput={(e) => props.onInput(Number(e.currentTarget.value))}
            />
            <span class="appearance-value">{props.format(props.value)}</span>
        </Row>
    );
}

// An islands combo: a pill showing the pick, opening a list; `preview` shows beside the open list for
// the item under the mouse or the arrow keys, before it is picked.
function Combo(props: { label: string; options: string[]; value: number; onChange: (i: number) => void; preview?: (i: number) => JSX.Element | undefined }) {
    const [open, setOpen] = createSignal(false);
    const [hot, setHot] = createSignal(-1);
    let root: HTMLDivElement | undefined, list: HTMLUListElement | undefined;

    const show = () => {
        setHot(props.value);
        setOpen(true);
        queueMicrotask(() => list?.querySelector<HTMLElement>(".combo-item.picked")?.scrollIntoView({ block: "nearest" }));
    };
    const pick = (i: number) => {
        props.onChange(i);
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
        if (!open()) {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
                e.preventDefault();
                show();
            }
            return;
        }
        const n = props.options.length;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setHot((h) => (h + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
            list?.children[hot()]?.scrollIntoView({ block: "nearest" });
        } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            pick(hot());
        } else if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
        }
    };
    onMount(() => {
        const away = (e: PointerEvent) => open() && root && !root.contains(e.target as Node) && setOpen(false);
        document.addEventListener("pointerdown", away, true);
        onCleanup(() => document.removeEventListener("pointerdown", away, true));
    });

    return (
        <div class="combo" ref={root}>
            <button
                class="combo-button"
                classList={{ open: open() }}
                aria-haspopup="listbox"
                aria-expanded={open()}
                aria-label={props.label}
                onClick={() => (open() ? setOpen(false) : show())}
                onKeyDown={onKey}
            >
                <span>{props.options[props.value]}</span>
                <Icon name="chevron-down" size={13} />
            </button>
            <Show when={open()}>
                <ul class="combo-list" role="listbox" aria-label={props.label} ref={list} onPointerLeave={() => setHot(props.value)}>
                    <For each={props.options}>
                        {(o, i) => (
                            <li
                                class="combo-item"
                                classList={{ picked: i() === props.value, hot: i() === hot() }}
                                role="option"
                                aria-selected={i() === props.value}
                                onPointerEnter={() => setHot(i())}
                                onClick={() => pick(i())}
                            >
                                {o}
                            </li>
                        )}
                    </For>
                </ul>
                <Show when={props.preview && hot() >= 0 && props.preview(hot())}>
                    {(p) => <div class="combo-preview">{p()}</div>}
                </Show>
            </Show>
        </div>
    );
}

// nav_miniature: the nav bar itself at .62 scale in a skin, the selected tab lit.
const M = 0.62;
export function MiniNav(props: { skin: NavSkin }) {
    const shell = useShell();
    return (
        <div
            class="mini-nav"
            classList={{ "mini-nav--plain": props.skin.style === "none" }}
            style={{ "--band-idle": bandIdleInk(props.skin), width: `${Math.round((110 * CATEGORIES.length + 10 + 46) * M)}px`, height: `${Math.round(52 * M)}px` }}
        >
            <NavSkinCanvas skin={() => props.skin} class="mini-nav-skin" />
            <div class="mini-nav-tabs" style={{ "padding-left": `${(46 + 5) * M}px` }}>
                <For each={CATEGORIES}>
                    {(c) => (
                        <span class="mini-nav-tab">
                            <span class="mini-nav-pill" classList={{ lit: shell.category() === c.id }}>
                                <Icon name={c.icon} size={10} />
                                <span>{c.label}</span>
                            </span>
                        </span>
                    )}
                </For>
            </div>
        </div>
    );
}
