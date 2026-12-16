---
title: "Developing Vigie"
nav-title: "Development"
permalink: "/ha/vigie/development/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie/docs/development.md"
---

How the code is laid out, how to check a change, and the conventions. **Each module's docstring explains how its part works** (the camera queue, the capture, sirens, uploads, the purge…): read it before changing that part. What Vigie does, as a user sees it: [how it works](/ha/vigie/how-it-works/). For AI agents: [AGENTS.md](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie/AGENTS.md), with which page to update for each kind of change.

## The pieces

The engine has no Home Assistant code: events in, commands out. The HA layer feeds it, filters its commands, and runs them.

```mermaid
flowchart LR
  IN["<b>Events</b><br/>arm and disarm requests · contacts · presence sensors<br/>camera pings · siren availability · internet<br/>lights · residents · visitors' phones<br/>night times · sun · notification buttons"] --> E["<b>Engine</b><br/>core/engine.py"]
  E --> F["<b>Filters</b><br/>rehearsal · silent alarm and visits<br/>alert groups' gate · sounds off"]
  MODE["<b>Modes</b><br/>panel · card · Google · WhatsApp"] --> F
  F --> OUT["<b>Outputs</b><br/>speech · sirens · lights · blinds · LEDs · privacy<br/>capture, Drive during an incident<br/>vision model · notifications · WhatsApp"]
  OUT -. "vision model verdicts" .-> E
```

## Where things are

| Path | What it is |
|---|---|
| `core/` | **Everything without Home Assistant**, unit-tested. No `homeassistant` import is allowed here. |
| `core/config.py` | The configuration → `Config` (one sub-object per section), every startup check, and each key's help, unit and apply tier (`_opt`). |
| `core/engine.py` | The state machine. **The decisions are here.** |
| `core/commands.py`, `core/const.py` | The commands (`Say`, `SirensOn`, `CheckCameras`…), the mute and silent-alarm splits; alarm states, timers, tags. |
| `core/events.py` | The public events: their types, the context every one carries, lockdown. The engine records its own in `Engine.events`, beside its commands; `bus.py` fires them. |
| `core/prompts.py`, `core/summary.py` | The vision model's prompts, schemas and answers; the incident summary. |
| `core/capture_plan.py`, `core/capstore.py`, `core/camqueue.py`, `core/retention.py` | The capture's timing, its files and index, one camera's request queue, how long things are kept. |
| `core/cam_metrics.py` | The cameras' health: per camera and minute, their requests and capture slots; the day files and their bins. |
| `core/clients.py` | The vision model's and Google Drive's HTTP clients. |
| `core/sessions.py`, `core/area.py` | Arm sessions, event statuses, the panel's glow; which zone timeline an event goes on. |
| `core/visit.py`, `core/presence.py`, `core/vacation.py`, `core/doors.py`, `core/recordings.py`, `core/whatsapp.py` | The rules of each feature, apart from their HA side. |
| `core/schema.py` | The configuration's layout for the editor: sections and keys, from `config.py`'s declarations (plus the keys parsers read by hand). |
| `core/document.py` | The configuration as a document: YAML in and out (`!secret` kept as references), the commented YAML, changes by path. |
| `core/settings.py` | Applying a save's live settings to the running Config. |
| `config_store.py`, `config_panel.py` | The Store (`.storage/vigie.config`: revisions, history) and the editor's websocket commands. |
| `core/setup.py` | The tools panel's Overview tab: each zone's parts, what they do per mode (asked to a throwaway `Engine`, not restated), and the problems seen now. `panel.py` builds it from the saved configuration while a change waits for a restart. |
| `core/lang/` | Every text, `FR` and `EN` with the same keys. |
| `core/page.py` | Assembles the panel page from `www/panel.html`, `www/panel.css` and `www/js/*.js`. |
| `core/panel_state.py` | The panel's `vigie/state` and `vigie/config` answers, built from plain data: `panel.py` and `config_panel.py` give them Home Assistant's states, the UI demo its generated week's. |
| `__init__.py`, `services.py` | Setup and the services (all admin-only; their choices from `core/service_options.py`). |
| `vigie.py` | The `Vigie` class: start, stop, `handle()` (the filters) and `_execute()` (one branch per command). |
| `listeners.py`, `journal.py`, `bus.py` (the public events), `sirens.py`, `leds.py`, `capture.py`, `cameras.py`, `cloud.py`, `incident.py`, `privacy.py`, `tts.py`, `doors.py`, `recordings.py`, `purge.py`, `health.py`, `whatsapp.py`, `household.py`, `vacation.py`, `card.py`, `drill.py`, `testing.py` | One mixin of `Vigie` each, named after its topic. |
| `base.py` | Typing only: the attributes and methods one mixin calls on another, for pyright. |
| `alarm_control_panel.py`, `binary_sensor.py`, `sensor.py`, `switch.py`, `event.py` | The entities: no polling, written at every Vigie update. |
| `panel.py`, `www/` | The two sidebar panels and their websocket commands. |
| `cards/vigie-cards.js` | The dashboard cards, loaded on every dashboard by `__init__.py`. |
| `tools/vigie_ui/` | The panel without Home Assistant, to work on it: see [Working on the panel](#working-on-the-panel). |
| `tests/vigie/` | One test file per feature; `test_example_config.py` checks that `vigie.example.yaml` (repository root) is accepted. `test_optional_backends.py` runs a house with no camera, vision model, Drive or WhatsApp; `test_no_llm.py` one with cameras and no vision model. |

## Checking a change

```bash
./tools/vigie_check.sh
```

`tests/vigie/test_config_store.py` runs the configuration's Store and editor commands inside a real Home Assistant; `vigie_check.sh` skips it. To run it:

```bash
uv run -p 3.14 --no-project --with pytest-homeassistant-custom-component --with home-assistant-frontend --with pyyaml \
  --with mutagen --with ha-ffmpeg --with pymicro-vad --with pyspeex-noise --with numpy \
  pytest -p no:cacheprovider -p pytest_homeassistant_custom_component -o asyncio_mode=auto tests/vigie/test_config_store.py -q
```

It runs the unit tests, ruff and pyright (against Home Assistant from PyPI, `pyrightconfig.json`). **All must pass with nothing reported**: pyright's 0 errors is the rule, not a goal. Then restart HA and check its log for `vigie` errors.

## Working on the panel

```bash
uv run tools/vigie_ui/serve.py      # http://127.0.0.1:4014
```

The real page (`www/`) in a fake Home Assistant (`tools/vigie_ui/web/fake_ha.js`), on a week of a demo house made
by Vigie's own engine: nights, away days with pets and false alarms, a visit, a garden watch, a break-in with a
camera unplugged. `?moment=alarm` opens the week at the break-in's alarm; `?view=tools`, Vigie tools. The page is
assembled again at each load (edit `www/` and reload) and the week is generated again when `core/`, the
generator or the house changes. Writes (settings, actions) stay in the page.

| Path in `tools/vigie_ui/` | What it is |
|---|---|
| `house/` | The demo house: its Vigie configuration (`vigie.yaml`), its entities (`entities.yaml`: names, areas, devices, states at the start), its cameras' pictures by hour (`pictures/<zone>/HH_i.jpg`, blurred). |
| `sim.py`, `texts.py` | The week's script and its simulator: inputs fed to `core/engine.py` and `core/sessions.py` with a fake clock, the commands carried out as the HA layer would (camera events, vision model calls with Vigie's prompts, journal lines, motion sensors). `texts.py`: what the vision model answers. `sim.keep()` keeps the week as it stood at a moment. |
| `generate.py` | The week turned into what the panel asks, by `core/panel_state.py` and `core/setup.py`; only the running Vigie's counters (requests, storage, uploads, WhatsApp) are made up. |
| `serve.py` | The local server; `--out <dir>` writes the same as static files (a hosted demo). |
| `screenshots.py` | The docs' screenshots of the panel, taken from the running demo into `docs/images/`. |
| `web/` | The demo page (moment picker, light / dark switch), the fake Home Assistant, the demo clock. |

`tests/vigie/test_ui_demo.py` generates the week and fails when the panel sends a message the fake Home Assistant
doesn't answer: a new websocket command or Home Assistant call in `www/js` needs its answer in `web/fake_ha.js`.

## Conventions

- **Nothing about a particular house in the code.** Zones, entities, wording and habits are in the configuration; the prompts' defaults know nothing about any house.
- **Logic goes in `core/`**, with a test. The HA side only translates events and runs commands.
- **Entities** set `_attr_*` values (in `VigieEntity._read()`, before each write), and never override HA's cached properties (`is_on`, `native_value`, `available`…).
- **State-change handlers** take `Event[EventStateChangedData]`.
- **Schemas** use `probatio` (`import probatio as vol`): HA's own voluptuous, which it also installs under the `voluptuous` name at runtime.
- **A new setting:** a field in its `core/config.py` section (unknown keys are refused) with its default, its `help` (the editor and the commented YAML show it) and `unit`, and a line in [configuration.md](/ha/vigie/configuration/#other-settings). A key read by a parser by hand is declared in `core/schema.py`; `tests/vigie/test_settings.py` checks the layout against the parsers. A list setting gets its item (a field, or a record's fields) in `core/schema.py`'s `_ITEMS`, so the editor edits it item by item; a new key of a zone goes in `_ZONE` (`test_a_zone_has_every_key_its_parser_reads` checks it). Mark it `apply="live"` only after checking that every reader takes it from the running Config (`vigie.cfg`, `engine.cfg`), not a copy made at startup.
- **A new command type** is held back by the rehearsal by default (`core.DRILL_ALLOWED`).
- **A new language:** a dict per module in `core/lang/`, a word list in `core/lang/whatsapp.py`, its name in `prompts.LANGUAGES`. `tests/vigie/test_i18n.py` checks every key exists. Entity ids never depend on the language.

## Docs

- Images in `docs/images/` are linked relatively. Screenshots are PNG. Those of the panel (`panel`, `llm-check`, `incident`, `overview`) and of the cards (`cards`, from `tools/vigie_ui/web/cards.html`: the cards without Bubble Card, on a fake `hass`) come from the demo: with `serve.py` running, `uv run tools/vigie_ui/screenshots.py` takes them again (Playwright, the installed Chrome). `phone.png` is two notifications from an Android phone, sent Vigie's notifications with the demo's texts and pictures, cut out of the phone's wallpaper. The drawings are SVG.
- Don't write settings' values as numbers in a diagram: name the setting.
