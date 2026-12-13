import { For } from "solid-js";
import { Icon } from "../workspace/icons";
import { useShell } from "./ShellContext";
import { CATEGORIES, type Category } from "./categories";

// The tabs on the header's band: one per category (Inspect / Search / Analyze / Modify / Organize),
// a glyph and a label each, as the islands menu's nav tabs are. Selecting a tab reveals that
// category's views in the contextual sidebar. The strip is a single-focus roving tablist so it is
// fully keyboard operable (arrow keys move, Enter/Space activate).

export function ActivityRail() {
    const shell = useShell();

    const isActive = (c: Category) => shell.category() === c.id && shell.sidebarOpen();

    const onKeyNav = (e: KeyboardEvent, index: number) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        const next = (index + dir + CATEGORIES.length) % CATEGORIES.length;
        const el = document.querySelectorAll<HTMLElement>(".rail-item")[next];
        el?.focus();
    };

    return (
        <nav class="rail" aria-label="Activity">
            <div class="rail-items" role="tablist" aria-orientation="horizontal">
                <For each={CATEGORIES}>
                    {(c, i) => (
                        <button
                            class="rail-item"
                            classList={{ active: isActive(c) }}
                            role="tab"
                            aria-selected={isActive(c)}
                            aria-label={c.label}
                            title={c.label}
                            tabindex={shell.category() === c.id ? 0 : -1}
                            onClick={() => shell.selectCategory(c.id)}
                            onKeyDown={(e) => onKeyNav(e, i())}
                        >
                            <Icon name={c.icon} size={15} />
                            <span class="rail-label">{c.label}</span>
                        </button>
                    )}
                </For>
            </div>
        </nav>
    );
}
