---
title: "Getting started"
nav-title: "Getting started"
permalink: "/ha/ambiance/getting-started/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/getting-started.md"
---

From an installed integration to a room that lights itself through the day and answers its wall switch.

## 1. Add a room

**Settings › Devices & services › Add integration › Ambiance.** The form asks for:

- the room's **name**. It names the room's device and entities: *Living Room* gives `light.living_room`.
- its **lamps**: the `light` entities Ambiance drives. A lamp belongs to one room only.
- its **area** (optional): the device goes there.
- its **file** (optional): where the room's settings live, relative to your config folder. Empty means `ambiance/<room>.yaml`.

A new file starts with a simple day: lamps bright from 07:00, dimmer and warmer from sunset. To use a file you already have, give its path; the lamps you picked are then ignored and the file's are used.

Add each room the same way. Each room is a device with four entities:

| Entity | What it is |
|---|---|
| `light.<room>` | The whole room as one light, and the device's main entity. On turns the room on in its current ambiance; the brightness slider is the dimmer. |
| `select.<room>_ambiance` | The room's mode: Off, Auto, Manual, or one of its presets. |
| `switch.<room>_ambiance_auto` | Back to auto (when the room is on). |
| `sensor.<room>_ambiance` | The mode, with the current and next keyframe, the dimmer level and more as attributes. |

Deleting the room's device entry removes these entities and keeps its file.

## 2. Shape its day in the editor

Open **Ambiance** in the sidebar (administrators only). Each room is a tab.

**The timeline** draws one lane per lamp over 24 hours: its height is the brightness, its colour the lamp's colour, hatching a lamp effect. Blue markers are keyframes; the bars above them show each ramp.

![The timeline](/ha/ambiance/assets/timeline.svg)

- **Click a keyframe marker** to edit it, **drag** it to move it. Click elsewhere to place the cursor, then **+ Add keyframe at cursor**.
- **▶ Play** (or the space bar) runs the day at the speed you pick.
- **● Show in room** puts the moment under the cursor on your real lamps, and follows the cursor, playback and your edits until you stop it. Nothing is saved, and the room's mode doesn't change.
- **Save** (⌘S / Ctrl+S) checks the file, writes it, keeping your comments and layout, and applies it at once.

**The keyframe panel** sets one keyframe: its time (fixed, or relative to sunrise or sunset, optionally clamped between two times), how long the fade to it lasts and its easing curve, the dimmer ladder it uses, and a target for each lamp.

![The keyframe panel: the Evening keyframe at sunset, clamped between 17:30 and 20:00](/ha/ambiance/assets/keyframe.svg)

**The room panel** holds the room's settings: test mode (**Active** unticked computes everything and sends nothing), the default fade, presets and the dimmer ladders.

The same settings can be edited by hand: see [the room file](/ha/ambiance/room-file/).

## 3. Turn it on

A new room is **off**: Ambiance doesn't light a room on its own. Turn it on with the room light, the select, or `ambiance.room_on`. From then on it follows the timeline (**auto**) until it's turned off.

## 4. Wire switches and dimmers

Ambiance doesn't listen to switches itself: an automation calls its actions, with the room's device or its room light as the target. The trigger depends on your switch.

| Button | Action |
|---|---|
| On/off, or a single button | `ambiance.room_toggle` |
| Up / down press | `ambiance.dim` with `step: 0.5` / `step: -0.5` |
| Up / down hold, then release | `ambiance.dim_start` with `direction: up` / `down`, then `ambiance.dim_stop` |

For example:

```yaml
actions:
  - action: ambiance.room_toggle
    target:
      entity_id: light.bedroom
```

Each dimmer press moves half a step along the room's ladder for that time of day; see [dimmer ladders](/ha/ambiance/room-file/#dimmer-ladders).

## 5. Add the timeline card (optional)

```yaml
type: custom:ambiance-timeline-card
room: bedroom
title: Bedroom   # optional
```

It draws the room's day like the editor, with a line at the current time. It's registered automatically: there's no resource to add.

## Next

- [The room file](/ha/ambiance/room-file/): every setting, and the rules the file must follow.
- [Features](/ha/ambiance/features/): modes, entities and actions.
- [How it behaves](/ha/ambiance/behaviour/): what Ambiance sends, and when.
