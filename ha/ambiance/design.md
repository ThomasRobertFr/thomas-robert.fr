---
title: "Design notes"
nav-title: "Design notes"
permalink: "/ha/ambiance/design/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/design.md"
---

How the code is organised, and how to work on it.

## Map

| Path | What it is |
|---|---|
| `engine.py` | The engine, with no Home Assistant imports: parsing and validation, sun times, easing, colour maths, timeline and ladder evaluation, scheduling steps, the day preview. **The single source of truth**: the integration, the editor and the checker all use it. |
| `room.py` | One room inside Home Assistant: modes, the scheduler, manual-change detection, wake-up, the dimmer, light commands. |
| `__init__.py` | Setup (one config entry per room), actions and their targets, loading room files, `ambiance.reload`, file errors as Repairs issues, stored modes (`.storage/ambiance.modes`). |
| `config_flow.py`, `rooms.py` | Adding a room: the form, where a room file may live, the starter file. `rooms.py` has no Home Assistant imports. |
| `entities.py` and the platform files | The room's device and its `light`, `select`, `switch` and `sensor` entities. |
| `websocket.py`, `www/ambiance-timeline-card.js` | The `ambiance/rooms` and `ambiance/preview` websocket commands, and the timeline card. |
| `editor.py`, `yamlio.py`, `www/editor.html` | The editor panel. `editor.py` serves the page and its admin-only `ambiance/editor/*` commands; `yamlio.py` (no Home Assistant imports) holds the comment-keeping YAML round-trip and the editor's preview computations. |
| `brand/` | Icon and logo. |
| `docs/` | This documentation, its pictures, and `bedroom.yaml`, the room they show. |

Repository tools:

| Path | What it does |
|---|---|
| `tools/ambiance_check.py` | Checks room files without Home Assistant. |
| `tools/ambiance_ui/` | Runs the editor panel without Home Assistant, in the browser (Pyodide), on demo rooms or on room files, and draws the docs' pictures. |
| `tools/ambiance_icon.py` | Draws `brand/`. |
| `tools/checks.sh` | Engine tests, lint and the example room: what CI runs first. |

## Principles

- **One engine.** Everything that computes a lamp state (the room, the editor's preview, the card, the checker) goes through `engine.py`. It stays free of Home Assistant imports, so it's tested and run anywhere; so are `yamlio.py` and `rooms.py`.
- **The file is the user's.** The editor merges its changes into the loaded YAML document instead of rewriting it, so comments, quoting and layout survive. A file that changed on disk since it was loaded isn't overwritten. Only rooms that changed are written, through a temporary file and a rename.
- **A bad file never breaks a running room.** A reload that fails keeps the previous settings and raises a Repairs issue; the issue goes away with the next good reload.
- **Ambiance knows its own commands.** Each command it sends carries its own context, so any other command on a lamp is a manual change. Those contexts all have a parent, so automations can recognise them too ([wall relays](/ha/ambiance/features/#wall-relays)).

## Editor saves

Saves go through `yamlio.merge()`:

- Comments follow the item they sit above; a deleted item takes its comment with it.
- New small mappings are written inline (`{b: 40, k: 2700}`).
- When changing `merge()`, check that a save without changes is byte-identical, plus inserting, deleting and renaming items. `yamlio.py` loads outside Home Assistant (see how `tools/ambiance_check.py` imports it), so this can be scripted.

## Tests

From the repository root. The engine tests run without Home Assistant:

```bash
uv run --no-project --with pytest --with pyyaml pytest -p no:cacheprovider tests/ambiance -q
```

The integration tests (adding rooms, entities, actions, reload and Repairs, editor saves) run inside a real Home Assistant, and are skipped without it:

```bash
uv run -p 3.14 --no-project --with pytest-homeassistant-custom-component \
  --with home-assistant-frontend --with ruamel.yaml --with pyyaml --with habluetooth==7.2.1 \
  pytest -p no:cacheprovider -p pytest_homeassistant_custom_component -o asyncio_mode=auto tests/ambiance -q
```

Lint:

```bash
uvx ruff check --select F,E9,B --ignore B008,B905 custom_components/ambiance tests tools
```

CI runs both test suites, ruff, Home Assistant's hassfest and the HACS check, on every push and weekly.

The room's timing and lamp commands (`room.py`) are best checked on real lamps too, with a room in test mode (`enabled: false`), which sends nothing.

## Applying changes in Home Assistant

- Room files: `ambiance.reload`.
- Python: a restart.
- `www/editor.html`: a page reload (it's served uncached).
- `www/ambiance-timeline-card.js`: bump `CARD_VERSION` in `__init__.py`, so browsers fetch the new card.

## The docs' pictures

`timeline.svg`, `keyframe.svg`, `dimmer.svg` and `editor.png` are the real editor, drawn from `docs/bedroom.yaml` by `tools/ambiance_ui/`, which runs the panel without Home Assistant. To redraw them after a change to the editor or the engine, start it with the pictures' folder:

```bash
uv run tools/ambiance_ui/serve.py custom_components/ambiance/docs/bedroom.yaml --export-dir custom_components/ambiance/docs
```

The SVGs are written by the page itself: open each URL in a browser 1280 pixels wide, and wait for the tab's title to say `exported …` (the first load takes a few seconds: Pyodide).

- `http://localhost:4016/?date=2026-10-15&export=timeline.svg`
- `http://localhost:4016/?date=2026-10-15&export=keyframe.svg&panel=kfPanel&sel=4`
- `http://localhost:4016/?date=2026-10-15&export=dimmer.svg&levels=-3,-2,-1,0,1,2,3`: one block per lamp, a lane per dimmer level.

`editor.png` is a screenshot of `http://localhost:4016/?date=2026-10-15&sel=4`, 1380 × 1690 at 1.5×. Chrome's virtual time must be long enough for Pyodide to load: if the picture comes out blank, raise `--virtual-time-budget`.

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --force-device-scale-factor=1.5 --window-size=1380,1690 --virtual-time-budget=60000 \
  --screenshot=custom_components/ambiance/docs/editor.png "http://localhost:4016/?date=2026-10-15&sel=4"
```

The icon: `cd tools && uv run ambiance_icon.py`.
