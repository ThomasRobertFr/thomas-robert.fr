---
title: "Developing Vigie"
nav-title: "Development"
permalink: "/ha/vigie/development/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/development.md"
---

How the code is laid out, how to check a change, and the conventions. **Each module's docstring explains how its part works** (the camera queue, the capture, sirens, uploads, the purge…): read it before changing that part. What Vigie does, as a user sees it: [how it works](/ha/vigie/how-it-works/). For AI agents: the repository's root [AGENTS.md](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/AGENTS.md), with which page to update for each kind of change.

## The pieces

The engine has no Home Assistant code: events in, commands out. The HA layer feeds it, filters its commands, and runs them.

```mermaid
flowchart LR
  IN["<b>Events</b><br/>arm and disarm requests · contacts · presence sensors<br/>camera pings · siren availability · internet<br/>lights · residents · visitors' phones<br/>night times · sun · notification buttons"] --> E["<b>Engine</b><br/>core/engine.py"]
  E --> F["<b>Filters</b><br/>test alarm · visits<br/>alert groups' gate · test mode's noise"]
  MODE["<b>Modes</b><br/>panel · card · Google · WhatsApp"] --> F
  F --> OUT["<b>Outputs</b><br/>speech · sirens · lights · blinds · LEDs · privacy<br/>capture, Drive during an incident<br/>vision model · notifications · WhatsApp"]
  OUT -. "vision model verdicts" .-> E
```

## Where things are

| Path | What it is |
|---|---|
| `core/` | **Everything without Home Assistant**, unit-tested. No `homeassistant` import is allowed here. |
| `core/config.py` | The configuration → `Config` (one sub-object per section), every startup check, and each key's unit (`_opt`). |
| `core/engine.py` | The state machine. **The decisions are here.** |
| `core/commands.py`, `core/const.py` | The commands (`Say`, `SirensOn`, `CheckCameras`…), what test mode and a visit hold back; alarm states, timers, tags. |
| `core/events.py` | The public events: their types, the context every one carries, lockdown. The engine records its own in `Engine.events`, beside its commands; `bus.py` fires them. |
| `core/prompts.py`, `core/summary.py` | The vision model's prompts, schemas and answers; the incident summary. |
| `core/capture_plan.py`, `core/capstore.py`, `core/camqueue.py`, `core/retention.py` | The capture's timing, its files and index, one camera's request queues, how long things are kept. |
| `core/cam_metrics.py` | The cameras' health: per camera and minute, their requests, capture slots, pings, signal and missing Frigate footage; the day files and their bins. |
| `core/cam_ping.py` | Vigie's own pings: when a camera counts as down. |
| `core/clients.py` | The vision model's and Google Drive's HTTP clients. |
| `core/sessions.py`, `core/area.py` | Arm sessions, event statuses, the panel's glow; which zone timeline an event goes on. |
| `core/visit.py`, `core/presence.py`, `core/vacation.py`, `core/doors.py`, `core/recordings.py`, `core/moving.py` (the files follow `storage.root`), `core/frigate.py`, `core/whatsapp.py` | The rules of each feature, apart from their HA side. |
| `core/offline.py` | Without internet: which person detections to believe (the rules of `offline`). The engine feeds it and decides what follows |
| `core/outage.py`, `outage.py` | Once the internet is back: what is still to check, and the notification; the checks, and an outage kept over a restart |
| `core/hazards.py` | Fire, leaks and the house's own hazards: a state machine of its own, beside the engine's. `hazards.py` feeds it, runs its commands, and keeps the sirens, the capture and the privacy it shares with the alarm from ending with the other's. |
| `core/sensor_health.py`, `core/repairs.py`, `core/diagnostics.py` | The sensors' batteries, tamper switches and last signs of life; what goes in Home Assistant's Repairs (its words: `translations/`, `issues`); what the diagnostics download (`diagnostics.py`) hides. |
| `core/duress.py` | A silent call for help (a duress code, `vigie_alarm.duress`): beside the alarm too. `duress.py` runs its commands; its docstring lists what would give it away. A new journal line, entity or panel answer about a capture must not show its recording |
| `core/convert.py` | The settings renamed, merged or removed: an older document put in the current shape, with a warning for each. |
| `core/setting_names.py`, `core/durations.py` | The settings' words, for the form and the YAML's comments; `20 min` read and written. |
| `core/tolerance.py` | What a public release accepted and a save now refuses: a warning at a start. |
| `core/schema.py` | The configuration's layout for the editor: sections and keys, from `config.py`'s declarations (plus the keys parsers read by hand). |
| `core/document.py` | The configuration as a document: YAML in and out (`!secret` kept as references), an older one converted (`current`: a document goes through it before `parse_config`, which takes the current shape only), the short forms written out (`expand`), the commented YAML, whole or one part of it (`render_part`, `with_part`), changes by path. |
| `config_store.py`, `config_panel.py` | The Store (`.storage/vigie_alarm.config`: revisions, history) and the editor's websocket commands. `vigie_alarm/config_apply` reloads the config entry: Vigie has one Config from its start to its unload, never changed in place. |
| `core/setup.py` | The tools panel's Overview tab: each zone's parts, what they do per mode (asked to a throwaway `Engine`, not restated), and the problems seen now. `panel.py` builds it from the saved configuration while a change isn't applied. |
| `core/lang/` | Every text, `FR` and `EN` with the same keys. |
| `core/page.py` | Assembles the panel page from `www/panel.html`, `www/panel.css` and `www/js/*.js`. |
| `core/panel_state.py` | The panel's `vigie_alarm/state` and `vigie_alarm/config` answers, built from plain data: `panel.py` and `config_panel.py` give them Home Assistant's states, the UI demo its generated week's. |
| `__init__.py`, `services.py` | Setup and the services (all admin-only; their choices from `core/service_options.py`). |
| `vigie.py` | The `Vigie` class: start, stop, `handle()` (the filters) and `_execute()` (one branch per command). |
| `listeners.py`, `journal.py`, `bus.py` (the public events), `leds.py`, `capture.py`, `cameras.py`, `cloud.py`, `resend.py`, `incident.py`, `privacy.py`, `tts.py`, `doors.py`, `recordings.py`, `frigate.py`, `purge.py`, `health.py`, `ping.py`, `sensor_health.py`, `repairs.py`, `sources.py`, `whatsapp.py`, `household.py`, `vacation.py`, `card.py`, `drill.py`, `hazards.py`, `duress.py`, `testing.py` | One mixin of `Vigie` each, named after its topic. |
| `sirens.py` | `Sirens`, an object of its own (`Vigie.sirens`): it gets Home Assistant, the configuration, the journal and the background tasks, and knows nothing else of Vigie. |
| `base.py` | Typing only: the attributes and methods one mixin calls on another, for pyright. |
| `alarm_control_panel.py`, `binary_sensor.py`, `sensor.py`, `switch.py`, `button.py`, `event.py` | The entities: no polling, written at every Vigie update. |
| `panel.py`, `www/` | The two sidebar panels and their websocket commands. `www/vendor/`: hls.js (the footage player, and a live video's HLS where the browser has no player of its own; loaded only when a video plays), unmodified, with its licence. |
| `cards/vigie-alarm-cards.js` | The dashboard cards, loaded on every dashboard by `__init__.py`. |
| `tools/vigie_ui/` | The panel without Home Assistant, to work on it: see [Working on the panel](#working-on-the-panel). |
| `tests/vigie/` | One test file per feature; `test_example_config.py` checks that `vigie.example.yaml` (repository root) is accepted. `test_optional_backends.py` runs a house with no camera, vision model, Drive or WhatsApp; `test_no_llm.py` one with cameras and no vision model. `test_releases.py` starts a configuration of each public release (`releases/`). |

## Checking a change

```bash
./tools/vigie_check.sh
```

It runs the unit tests, ruff, pyright (against Home Assistant from PyPI, `pyrightconfig.json`) and the scripts' syntax. Beside them it runs, inside a real Home Assistant, `tests/vigie/test_config_store.py` (the configuration's Store and editor commands), `tests/vigie/test_ha_images.py` (a camera's images failing), `tests/vigie/test_ha_safety.py` (the sirens, notifications and arming when a device or service fails, a visit over a restart), `tests/vigie/test_ha_drill.py` (the test alarm, and what something real does meanwhile), `tests/vigie/test_ha_hazards.py` (a fire or a leak with an intrusion, a visit, a restart) `tests/vigie/test_ha_offline.py` (the detections without internet, and what is told once it is back), `tests/vigie/test_ha_upkeep.py` (the sirens' test, the sensors' health, Repairs, the diagnostics) and `tests/vigie/test_ha_duress.py` (a duress code leaves the same traces as a plain one). **All must pass with nothing reported**: pyright's 0 errors is the rule, not a goal. Then restart HA and check its log for `vigie` errors.

## Working on the panel

```bash
uv run tools/vigie_ui/serve.py      # http://127.0.0.1:4014
```

The real page (`www/`) in a fake Home Assistant (`tools/vigie_ui/web/fake_ha.js`), on a week of a demo house made
by Vigie's own engine: nights, away days with pets and false alarms, a visit, a garden watch, a break-in with a
camera unplugged. `?moment=alarm` opens the week at the break-in's alarm; `?view=tools`, Vigie tools; `?view=tools&cameras=7`, its Monitoring tab with
more cameras (up to 12). The page is
assembled again at each load (edit `www/` and reload) and the week is generated again when `core/`, the
generator or the house changes. Writes (settings, actions) stay in the page.

| Path in `tools/vigie_ui/` | What it is |
|---|---|
| `house/` | The demo house: its Vigie configuration (`vigie.yaml`), its entities (`entities.yaml`: names, areas, devices, states at the start), its cameras' pictures by hour (`pictures/<zone>/HH_i.jpg`, blurred), the fake Frigate footage of its living room (`footage/<zone>/`: 40 s of HLS with a faint noise as its sound, played from any moment) and the one clip its garden camera uploads each time (`footage/garden/clip.mp4`). |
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
- **A new setting:** a field in its `core/config.py` section (unknown keys are refused) with its default, its `unit` (`s` for a duration: it is then written `20 min`), its words in `core/setting_names.py`, for the form and the YAML's comments (its name; a hint of one short line, only when the name doesn't say enough, without a code name or YAML; its choices in words; in `NOTES`, what only the YAML must say), their French in `www/js/fr.js`, and a line in [configuration.md](/ha/vigie/configuration/#other-settings). A key read by a parser by hand is declared in `core/schema.py`; `tests/vigie/test_settings.py` checks the layout against the parsers. A new top-level section gets its group and icon in `www/js/config.js`'s `CFG_GROUPS` (`tests/vigie/test_panel_js.py` checks it). A list setting gets its item (a field, or a record's fields) in `core/schema.py`'s `_ITEMS`, so the editor edits it item by item; a new key of a zone goes in `_ZONE` (`test_a_zone_has_every_key_its_parser_reads` checks it). A secret (a key, a code) gets `secret=True` on its reader, or in its `info` in `core/schema.py`: a save then takes a `!secret` reference only, and the journal never says it.
- **A setting renamed, removed or checked more strictly:** a public release may have saved the old one, and an update never stops an alarm. It needs its conversion (a function of `core/convert.py`, which also words its warning) or its tolerance (`stricter` in `core/tolerance.py`), a line in [upgrading.md](/ha/vigie/upgrading/) and a case in `tests/vigie/test_releases.py`.
- **A new command type** is held back by the test alarm by default (`core.DRILL_ALLOWED`).
- **The panel's texts** are written in English where they are used, through `$t` (`` $t`Lost at ${hour}` ``) or `$n` when they count (`$n(3, "# image", "# images")`), and `www/js/fr.js` gives the French of each, by its English. `tests/vigie/test_panel_i18n.py` fails on a text of `$t`, `$n` or `panel.html` without its French, and on a French nobody uses: a text written without `$t` is the one thing it can't see. The settings' words (`core/setting_names.py`) and the help of the kinds of messages (`core/messages.py`) are translated there too, by their English; the commented YAML is in English.
- **A new language:** a dict per module in `core/lang/`, a word list in `core/lang/whatsapp.py`, its name in `prompts.LANGUAGES`. `tests/vigie/test_i18n.py` checks every key exists. Entity ids never depend on the language.

## Docs

- Images in `docs/images/` are linked relatively. Screenshots are PNG. Those of the panel (`panel`, `llm-check`, `incident`, `overview`) and of the cards (`cards`, from `tools/vigie_ui/web/cards.html`: the cards without Bubble Card, on a fake `hass`) come from the demo: with `serve.py` running, `uv run tools/vigie_ui/screenshots.py` takes them again (Playwright, the installed Chrome). `phone.png` is two notifications from an Android phone, sent Vigie's notifications with the demo's texts and pictures, cut out of the phone's wallpaper. The drawings are SVG.
- Don't write settings' values as numbers in a diagram: name the setting.
