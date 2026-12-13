# Nadder memory viewer

Local web panel for **Nadder Universal**. Loopback only (`127.0.0.1:9000`). Nothing is hosted on a server.

Original UI/relay: [Jozkah/echo-web-mv](https://github.com/Jozkah/echo-web-mv) (MIT), adapted for Universal and redrawn in the Nadder islands look.

The overlay script ships with Nadder Universal. This repo is only the viewer you run on your PC.

## Setup

1. Install [Bun](https://bun.sh).
2. Double-click `start-web-mv.bat` (or `build-release.bat`, then `run.bat`).
3. Leave that window open. Open **http://127.0.0.1:9000**.
4. In Universal, load the memory viewer script. The console should say `relay connected`. Refresh the browser; the status reads **ext up**.

Do not load another script that uses `ws::` at the same time.

## Layout

- `frontend/` — the Solid.js + Vite single-page app.
- `relay/` — the Bun relay. Binds `127.0.0.1:9000`, serves the built UI, and routes verbs between the browser (`/ui`) and the Universal agents (`/agent`, `/agent-ext`). Optional offline helpers for a local Ghidra (`/ghidra/*`) and tshark (`/tshark/*`) install.

## Develop

```bash
cd frontend
bun install
bun run dev         # Vite on http://localhost:5173
bun run typecheck
bun run test
bun run build       # emits frontend/dist/, which the relay serves
```

```bash
cd relay
bun install
bun test
bun run src/index.ts
```

## License

MIT. Original work © Jozkah. The islands interface and relay adaptation are Nadder's.
