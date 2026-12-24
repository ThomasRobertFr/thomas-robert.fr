---
title: "Ambiance"
nav-title: "Overview"
permalink: "/ha/ambiance/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/README.md"
---

[![HACS: custom repository](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://hacs.xyz)
[![Validate](https://github.com/ThomasRobertFr/homeassistant_ambiance/actions/workflows/validate.yml/badge.svg)](https://github.com/ThomasRobertFr/homeassistant_ambiance/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/ThomasRobertFr/homeassistant_ambiance)](https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/LICENSE)

[![A living room's day in Ambiance's editor: the spots, the wall calendar and the sofa lamp, then the table, stairs, dragon and lava lamps, each following its own brightness, colour and effect from keyframe to keyframe](/ha/ambiance/assets/living-room.svg)](https://www.thomas-robert.fr/ha/demo/#ambiance)

**Design how each room should feel at every moment of the day, and let Home
Assistant play it.**

Circadian tools such as Adaptive Lighting move every lamp along the same curve of
brightness and colour temperature. Ambiance works with **ambiances**: for each moment
of the day, which lamps are on, how bright, in which colour or effect. The room fades
smoothly from one ambiance to the next, and your wall switch always turns it on in the
right one. A dimmer moves through ambiances you designed as well (movie watching setup, reading light,
nightlight), not just darker or brighter.

## Features

### A timeline per room, every lamp with its own part

- **Keyframes** at fixed or sun-relative times, clamped if you like (`"sunset-01:00 in 17:00..20:00"`), each with its own fade length and easing curve.
- **Per lamp:** brightness, colour temperature, colour or a lamp effect (Hue, Govee…). Lamps take turns: the ceiling for the day, the bedside lamp for the evening, a red glow for the night.
- **Fades that look even:** brightness in perceived lightness, colours in OKLab. A lamp coming on starts from its minimum, in its target colour.
- **Presets** for the moments outside the timeline (reading, cleaning, a film), from the room's select or an action.

![The keyframe panel: the Evening keyframe at sunset, clamped between 17:30 and 20:00, with a target for each lamp](/ha/ambiance/assets/keyframe.svg)

### Dimmers that change the ambiance

A dimmer press moves along a **ladder** of ambiances chosen for the time of day, blending between them. By day, going down turns the ceiling off and warms the bedside lamp before dimming it; at night, going up brings a nightlight, then a reading light, before the ceiling.

![The bedroom's day at each dimmer level, lamp by lamp: auto in the middle, brighter levels above, darker levels below](/ha/ambiance/assets/dimmer.svg)

### A visual editor

An **Ambiance** panel in the sidebar draws each room's day with the real engine.

- **▶ Play** runs the day at high speed; **Show in room** puts any moment on your real lamps.
- Edit keyframes, presets, lamps and dimmer ladders, with warnings for dimmer steps that go the wrong way.
- **Save** applies at once, and keeps your YAML's comments and layout. The file stays yours to edit by hand.

![The Ambiance editor panel on a bedroom: the timeline, the play bar, the Evening keyframe, the room's dimmer ladders and its lamps](/ha/ambiance/assets/editor.png)

### At home in Home Assistant

- **Each room is a device**, added from Settings › Devices & services, with its settings in a YAML file.
- **The room as one light:** `light.<room>` turns the room on and off, and its brightness slider is the dimmer, for dashboards and voice assistants.
- **Stays out of your way:** a change made from anywhere else puts the room in manual until you turn it back on.
- **Actions** for switches, dimmers and automations, targeting a room's device, its light, or a whole area or floor. A **wake-up** action brings lamps on one by one.
- **Safe edits:** a file with an error keeps the room on its previous settings and shows up in Repairs. A **test mode** computes everything and sends nothing.
- A **timeline card** for dashboards.

**Documentation:**
[Getting started](/ha/ambiance/getting-started/) ·
[Room file](/ha/ambiance/room-file/) ·
[Features](/ha/ambiance/features/) ·
[How it behaves](/ha/ambiance/behaviour/) ·
[Design notes](/ha/ambiance/design/)

## Requirements

- Home Assistant 2026.11 or later.
- Lamps that Home Assistant controls as `light` entities. On/off-only lamps (relays, smart plugs) work too.

## Installation

[![Open your Home Assistant instance and open this repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=ThomasRobertFr&repository=homeassistant_ambiance&category=integration)

- **HACS:** search for **Ambiance** in HACS (or use the button above) and install it, then restart Home Assistant. If HACS doesn't list it yet, add `https://github.com/ThomasRobertFr/homeassistant_ambiance` as a custom repository (type *Integration*) first.
- **By hand:** copy `custom_components/ambiance/` into your config's `custom_components/` folder, then restart.

## Quick start

1. **Add a room:** Settings › Devices & services › Add integration › **Ambiance**. Give it a name, pick its lamps and, optionally, its area. Ambiance writes a starter file, `ambiance/<room>.yaml`, with a simple day: bright from 07:00, dimmer and warmer from sunset.
2. **Shape its day** in the **Ambiance** panel in the sidebar: add keyframes, set each lamp, press **Play** to watch the day, then **Save**.
3. **Wire your switches** to `ambiance.room_toggle`, and your dimmers to `ambiance.dim`. Your room's device is the target.

[Getting started](/ha/ambiance/getting-started/) walks through each step.

## Troubleshooting

- **The room's entities are unavailable:** its file has an error. **Settings › Repairs** says which; fix it in the panel or by hand, then run `ambiance.reload`.
- **The lamps stopped following the timeline:** the room is in **manual**, because something else changed a lamp. Turn the room on again (switch, `ambiance.room_on`, or the room light) to go back to auto. `sensor.<room>_ambiance` shows the mode.
- **Nothing reaches the lamps:** the room may be in test mode (`enabled: false` in its file, or the panel's **Active** box unticked).
- **A dimmer step goes the wrong way:** the panel's **Dimmer ladders** section warns about steps that only dim when going up.

## Contributing

Issues and pull requests are welcome. How the code is organised, how to run the tests, and the tools that come with this repository: [design notes](/ha/ambiance/design/).

## License

[MIT](https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/LICENSE).
