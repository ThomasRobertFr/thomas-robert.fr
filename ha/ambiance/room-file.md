---
title: "The room file"
nav-title: "Room file"
permalink: "/ha/ambiance/room-file/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/room-file.md"
---

Each room's settings live in one YAML file in your config folder (`ambiance/<room>.yaml` unless you chose another path when adding the room). The editor writes it for you; this page is the reference for reading it or editing it by hand.

After a hand edit, apply it with `ambiance.reload`; no restart is needed. If the file has an error, the room **keeps its previous settings** and **Settings › Repairs** says what's wrong, until a reload succeeds.

## Structure

The room's name is its device's name, set when it's added; the file holds the rest.

```yaml
enabled: true                # optional. false = test mode: everything computed, nothing sent
default_fade: "00:45"        # optional: how long ramps last when a keyframe doesn't say
lights:                      # short name -> light entity
  ceiling: light.bedroom_ceiling
  bedside: light.bedside_lamp
timeline:                    # keyframes, in day order
  - at: "07:00"
    name: Wake-up
    fade: "00:30"
    ease: ease-in-out
    ladder: morning          # optional: the dimmer ladder from this keyframe on
    ceiling: off             # a target for every lamp
    bedside: {b: 67, k: 2000}
  - at: "sunset-01:00 in 17:00..20:00"
    name: Evening
    fade: full
    ceiling: {b: 60}
    bedside: {b: 100, k: 2300}
presets:                     # optional named states; lamps not listed are off
  Reading: {bedside: {b: 100, k: 3000}}
ladders:                     # optional dimmer ladders
  default: {up: [bright], down: [{step: dim, span: 2}]}
  morning: {up: [Reading], down: [dim]}
wake:                        # optional defaults for ambiance.wake
  duration: "00:30"
  start: {bedside: {b: 1, rgb: [255, 40, 0]}}
  order: [bedside, ceiling]
```

A complete example: [bedroom.yaml](https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/bedroom.yaml), the room in the README's picture.

**Always quote times** (`"07:00"`): Home Assistant's YAML reads a bare `07:00` as a number. The editor writes them quoted.

## Lamp targets

What one lamp should do, in a keyframe, a preset or a dimmer step.

| Target | Meaning |
|---|---|
| `off` | Off. |
| `on` | On, without touching brightness or colour. Meant for on/off-only lamps (relays, plugs). |
| `{b: 40}` | Brightness 1–100 %, no colour. |
| `{b: 40, k: 2700}` | Brightness and colour temperature in kelvin, clamped to the lamp's range. |
| `{b: 40, rgb: [255, 120, 20]}` | Brightness and a colour. |
| `{b: 40, effect: Candle}` | Brightness and a lamp effect (a Hue effect, a Govee scene…), by the name the lamp lists. |

`k`, `rgb` and `effect` exclude each other. `b: 0` means off.

## Keyframes

A keyframe is the ambiance the room reaches at a time of day.

**Time (`at`):**
- `"07:00"`, `"sunset"`, `"sunset-01:00"`, `"sunrise+00:30"`;
- any of them clamped between two times: `"sunset-01:00 in 17:00..20:00"` follows the sun, but never before 17:00 or after 20:00.
- The time is when the ambiance is **reached**: the fade happens before it.

**Fade (`fade`):** how long the ramp to this keyframe lasts.
- `"HH:MM"`, or a number of minutes; `full` for the whole time since the previous keyframe; `0` for an instant change.
- Without `fade`, the room's `default_fade` (45 minutes unless set).
- A ramp never starts before the previous keyframe; until it starts, the previous ambiance holds.

**Easing (`ease`):** the shape of the ramp.
- `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, or `"bezier(x1, y1, x2, y2)"` (like CSS `cubic-bezier`);
- `{b: <ease>, colour: <ease>}` shapes brightness and colour separately.

**Dimmer ladder (`ladder`):** which ladder the dimmer uses from this keyframe on (`default` if not set).

How the fade looks is described in [How it behaves](/ha/ambiance/behaviour/#fades).

## Presets

Named ambiances, used three ways: from the room's select, with `ambiance.set_preset` (or `room_on` with `preset:`), and as dimmer steps.

- **Lamps not listed are off.**
- **Every keyframe is also a preset**, under its own name.

## Dimmer ladders

A dimmer press doesn't just make the room darker or brighter: it moves along a **ladder** of ambiances, chosen for the time of day.

![The bedroom's day at each dimmer level, lamp by lamp, from +3 at the top to −3 at the bottom](/ha/ambiance/assets/dimmer.svg)

*[The example bedroom](https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/bedroom.yaml), lamp by lamp at each dimmer level: auto is outlined, brighter levels are above it, darker ones below. Going down by day, the ceiling goes out and the bedside lamp warms, then it turns amber, then to the red night glow. Going up at night, a nightlight comes first, then a reading light, then the ceiling.*

- The room's **level** is 0 in plain auto. `up` lists the steps above the timeline, closest first; `down` the steps below.
- **Each press moves half a step**, and between steps the lamps blend like a keyframe ramp.
- **`span`** (0.5 to 10, default 1) is how many presses a step is from the previous one: `{step: dim, span: 2}` reaches the minimum in 4 half presses instead of 2.

**Steps:**
- a preset or keyframe name, or `{step: <name>, span: n}`;
- an ambiance written in place: `{name: Nightlight, span: 2, bedside: {b: 20, rgb: [255, 120, 20]}}` (lamps not listed are off);
- `dim`: every lit lamp at its minimum, same colours;
- `bright`: every lit lamp at 100 %.

**Which ladder applies:** the keyframe's `ladder`, or `default`. A room without a `default` ladder gets `{up: [bright], down: [{step: dim, span: 2}]}`. During a ramp between two keyframes with different ladders, both are blended, so nothing jumps.

**Steps should climb:** each step brighter than the one below it, the keyframe's own ambiance included, or "up" dims something. The editor's ladder section and the checker warn about a step that dims some lamp and brightens none; the room still loads. A step that swaps lamps (spots off, lamps up) can't be ranked: check those in the editor's **Dimmer view**, whose lanes should rise from left to right.

## Wake-up

`ambiance.wake` brings a room that's off up to the timeline's ambiance at the end of the wake, lamps coming on one after the other. The `wake` block holds its defaults; the action's fields override them.

| Key | Meaning |
|---|---|
| `duration` | How long the wake lasts (`"HH:MM"` or minutes; 30 minutes by default). |
| `start` | Where lamps start, as lamp targets (default: off). |
| `order` | The order lamps come on in; lamps not listed come on with the first. |
| `ease` | The ramp's easing (default `ease-in`). |

## Rules

A file that breaks one of these is refused:

- At least two keyframes, in day order. They **never cross or come less than 10 minutes apart on any day of the year**: sun times move with the seasons, so the check runs over a whole year. Fix a clash with a clamp.
- A target for every lamp in every keyframe, and no unknown lamp.
- **No keyframe with every lamp off.** In auto the room would turn itself off and stay off; end the evening with `ambiance.room_off` instead.
- `ladder:` names an existing ladder; ladder steps name a preset, a keyframe, `dim` or `bright`.
- Lamp keys are lowercase snake_case, and their entities are `light.` entities.
- **A lamp belongs to one room**: two rooms would fight over it. A room light (`light.<room>`) can't be a lamp of another room.

## Checking a file without Home Assistant

The repository's `tools/ambiance_check.py` checks room files with the integration's own code: the rules above, over every day of the year, and the dimmer warnings. It comes with the repository, not with a HACS install:

```bash
uv run tools/ambiance_check.py --config /path/to/config            # every room of that config
uv run tools/ambiance_check.py --lat 48.85 --lon 2.35 --tz Europe/Paris bedroom.yaml
```

It exits with code 1 on errors, not on warnings.
