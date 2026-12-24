---
title: "Features"
nav-title: "Features"
permalink: "/ha/ambiance/features/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/features.md"
---

## Modes

A room is always in one of five modes, shown by `sensor.<room>_ambiance` and its select.

| Mode | What the room does |
|---|---|
| **Off** | Nothing is sent. The room turns off when its last lamp does, whoever turned it off. |
| **Auto** | Follows the timeline, moved by the dimmer level. |
| **Preset** | Holds a preset. |
| **Manual** | Something other than Ambiance changed a lamp (the app, a dashboard, voice, another automation). Ambiance stops sending and leaves your change alone. |
| **Wake** | A wake-up ramp is running (`ambiance.wake`). It ends in auto. |

Manual never expires on its own. The room goes back to auto when it's turned on again (`room_on`, `room_toggle`, the room light, the select's Auto, or the auto switch while it's on).

## The room's device

Each room is a device, named after the room, with four entities. Their ids come from the room's name; rename them freely.

### `light.<room>`: the room as one light

The device's main entity, named after the room ("Bedroom"), so dashboards and voice assistants see the room as a light.

- **On** turns the room on in auto, **off** turns it off, **toggle** does either.
- **Brightness is the dimmer**, on a scale shared by every room: 1 % is dimmer −3, the middle (50 %) is auto, 100 % is +3. Moving the slider works like dimmer presses: in auto it moves along the ladder; from off it turns the room on at that level; in manual or preset it shifts every lit lamp.
- **Colour** shows the average colour of the lit lamps. Setting a colour puts the colour lamps on it, and the room in manual.
- Its details dialog lists the room's lamps, like a light group's.
- Attributes: `level`, and `dimmer`, a one-line summary for dashboards: "Evening", "Evening → Night" while ramping, "↑ Bright · +1", "Manual", "Off"…

### The other entities

- `select.<room>_ambiance`: Off, Auto, Manual, and the room's presets.
- `switch.<room>_ambiance_auto`: back to auto, when the room is on.
- `sensor.<room>_ambiance`: the mode. Attributes: `keyframe`, `next_keyframe`, `next_at`, `ramping`, `level`, `level_label`, `level_range`, `enabled`, `preview`…

## Actions

Actions take the room as their **target**: its device, its room light, or an area, floor or label holding rooms. They also accept `room: <key>` (the room's name in snake_case, e.g. `living_room`). Most act on several rooms; those that return a response take one.

| Action | What it does |
|---|---|
| `ambiance.room_on` | Turns the room on in auto, from any mode, dimmer back to 0. Options: `transition`, `preset`, `skip` (see [wall relays](#wall-relays)). |
| `ambiance.room_off` | Turns every lamp off. Options: `transition`, `skip`. |
| `ambiance.room_toggle` | Off if any lamp is on, else `room_on`. Meant for wall switches. |
| `ambiance.set_preset` | Applies a preset (`preset`). |
| `ambiance.set_auto` | Back to auto, if the room is on. |
| `ambiance.dim` | One dimmer press: `step` 0.5 up, -0.5 down. Up from off turns the room on at the bottom of its ladder; in manual, it shifts the lit lamps' brightness. |
| `ambiance.dim_start` / `dim_stop` | Hold and release: half a step per second, stopping on its own after 15 s. Option: `direction` (`up` or `down`). |
| `ambiance.set_level` | Jumps to a dimmer `level`. |
| `ambiance.wake` | A wake-up ramp from off; see [wake-up](/ha/ambiance/room-file/#wake-up). Options: `duration`, `start`, `order`, `ease`. |
| `ambiance.capture` | Returns the lamps' current states as lamp targets, ready to paste into the room file. |
| `ambiance.preview` / `preview_end` | Shows given lamp targets on the lamps without changing the mode, then puts the room back. The editor's **Show in room** uses it. |
| `ambiance.reload` | Re-reads the room files: every room, or the targeted ones. Admin users only. |

### Wall relays

A wall switch's relay can be a lamp of the room (it feeds some lamps, and Ambiance turns it on and off with the rest) and drive the room through an automation. That automation needs two precautions, or it can loop, with the room turning on and off endlessly:

- **`skip` the relay**, so that a press never sends a command back to the relay. On a slow network such a command can land after the next press, undo it, and look like a new press.
- **Ignore the changes Ambiance caused**: every command Ambiance sends has a context with a `parent_id`; a press at the switch has none. Home Assistant gives any change in the 5 seconds after a command that command's context, so a press in those 5 seconds is ignored too.

```yaml
triggers:
  - {trigger: state, entity_id: light.wall_relay, from: "off", to: "on", id: "on"}
  - {trigger: state, entity_id: light.wall_relay, from: "on", to: "off", id: "off"}
conditions:
  - "{{ trigger.to_state.context.parent_id is none }}"
actions:
  - action: "ambiance.room_{{ trigger.id }}"
    data: {room: kitchen, skip: light.wall_relay}
```

## Test mode

With `enabled: false` in its file (the editor's **Active** box unticked), a room computes everything, including its modes, dimmer and entities, but sends no command to its lamps. Use it to try a timeline before it drives the lamps.

## The timeline card

```yaml
type: custom:ambiance-timeline-card
room: bedroom
title: Bedroom   # optional
```

One lane per lamp over 24 hours, as in the editor, with a line at the current time.

## Limitations

- Wake-up settings aren't in the editor yet; they're edited in the file, and the editor keeps them.
- Wall switches and dimmers go through your own automations.
- A room has one timeline for every day of the week.
