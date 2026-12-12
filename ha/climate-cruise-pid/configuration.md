---
title: "Configuration"
nav-title: "Configuration"
permalink: "/ha/climate-cruise-pid/configuration/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/custom_components/climate_cruise_pid/docs/configuration.md"
---

Every option of a `climate_cruise_pid` block. For a first setup, the
[README](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid#configuration)
has a minimal example and the [tuning guide](/ha/climate-cruise-pid/tuning/#tuning) explains how to choose
`offset`, `kp`, `ki` and `ke`.

A room is set up in one of two ways. Both take the same options, described below.

- **In the UI**: Settings › Devices & services › Add integration › Climate Cruise
  PID, or **Add device** on the integration's page once it is there. Fill in
  the form, or paste a YAML block. The form asks for the inputs and the unit's
  setpoint range first; ticking **Heating** or **Cooling** is then enough, since
  empty gains start at the tuning guide's usual values (`kp` 2 and `ki` 2 in heat,
  1.5 and 0.8 in cool). Everything else is in sections marked "Advanced (optional)".
  Edit the room later with **Configure**, with the form or as YAML; saving reloads
  it.
- **In YAML**, one block per room under `climate:`. After an edit, call
  `climate_cruise_pid.reload`; no restart is needed (see
  [Persistence and reload](/ha/climate-cruise-pid/behaviour/#persistence-and-reload)).

**Who manages a room.** While a YAML block has the room's `unique_id`, the YAML does:
**Configure** only says so. Remove the block and the room carries on with its last
settings, now editable with **Configure**; its entities, integral and targets stay.
Add a block with its `unique_id` again and the YAML takes over, replacing the
settings made in the UI. A room shown as YAML (**Configure** › Edit as YAML) can be
pasted under `climate:` as is, after adding `platform: climate_cruise_pid` and its
`unique_id`.

**Units.** Every temperature is in Home Assistant's unit (Settings › System ›
General), which is also the unit of the AC's `climate` entity. Room and outdoor
sensors in another unit are converted. Defaults that depend on the unit are given for
both in [the table at the end](#units).

## A complete example

Almost everything below has a default; this shows what each key looks like.

```yaml
climate:
  - platform: climate_cruise_pid
    name: Living Room
    unique_id: living_room_regulation

    # Inputs
    target_entity: climate.ac_living_room          # the AC
    room_sensor: sensor.living_room_temperature    # a sensor in the room
    outdoor_sensor: sensor.outdoor_temperature     # optional: feeds the ke term

    # What the user sees
    min_temp: 15
    max_temp: 28
    target_temp: 19                # initial target, if nothing is restored
    target_temp_step: 0.5

    # What is written to the AC
    command_min: 17
    command_max: 30
    command_step: 1

    # Timing
    sampling_period: '00:03:00'
    max_sample_gap: '00:15:00'
    min_setpoint_interval: '00:10:00'
    resync_interval: '00:10:00'

    # Optional hardware features
    high_power_switch: switch.ac_living_room_high_power
    low_range_switch: switch.ac_living_room_8_degc_mode
    low_range_threshold: 17
    low_range_excludes_boost: true

    heat:
      kp: 2.0
      ki: 1.5
      offset: -2.0
      ke: 0.3
      eco_offset: -1.5
      auto_off: false

    cool:
      kp: 1.5
      ki: 0.8
      offset: 0.5
```

At least one of `heat` / `cool` is required. Heat and cool share nothing but the
inputs: each has its own gains, integral, target and hold.

## Inputs

| Option | Default | Meaning |
|---|---|---|
| `name` | `Climate Cruise PID` | Name of the device. The climate entity takes it (`Living Room` gives `climate.living_room`) and the diagnostics are prefixed with it. |
| `unique_id` | the name | Keep it stable: it ties the entities, the stored integral and the targets together. |
| `target_entity` | **required** | The AC's own `climate` entity. |
| `room_sensor` | **required** | The temperature sensor in the room. It is the loop's feedback; the AC's own reading is never used as the room temperature. |
| `outdoor_sensor` | none | Outdoor temperature, for the `ke` term. Without it `ke` has no effect. |

## Thermostat (what you see)

| Option | Default (°C) | Meaning |
|---|---|---|
| `min_temp`, `max_temp` | 17, 30 | Range of the **room target** you can set. Not the same as `command_min`: frost protection is a manual job on the unit, not something to regulate. |
| `target_temp` | none | Initial target, used only when there is nothing to restore. If neither is available, the target starts at `min_temp`. |
| `target_temp_step` | 0.5 | Step of the target slider. |

## Command (what is written to the AC)

| Option | Default (°C) | Meaning |
|---|---|---|
| `command_min`, `command_max` | 17, 30 | Range of setpoints the AC accepts. With a low range (below), set `command_min` to its bottom (for example 5) rather than the normal floor. |
| `command_step` | 1 | Resolution of the AC's setpoint. The computed command is rounded to it. Use the unit's own resolution: 1 for whole degrees, 0.5 for half degrees. |

## Timing

| Option | Default | Meaning |
|---|---|---|
| `sampling_period` | 3 min | How often the loop computes a new command. |
| `max_sample_gap` | 15 min | A gap between two cycles longer than this skips integration for that cycle. |
| `min_setpoint_interval` | 10 min | Minimum time between two setpoint writes to the AC. A change of the target by the user bypasses it. |
| `resync_interval` | 10 min | How often the AC's real state is compared with what we intend, and corrected if someone changed it. |

How they work together: [Writing to the AC](/ha/climate-cruise-pid/behaviour/#writing-to-the-ac).

## Optional hardware features

| Option | Default | Meaning |
|---|---|---|
| `high_power_switch` | none | An on/off entity for the unit's high-power mode. Driven by the `boost` preset. See [Presets](/ha/climate-cruise-pid/behaviour/#presets-eco-and-boost). |
| `low_range_switch` | none | An on/off entity for a unit's extended low range (often labelled "8 °C mode"). See [Low range](/ha/climate-cruise-pid/behaviour/#low-range). |
| `low_range_threshold` | 17 | The lowest setpoint of the **normal** range, i.e. the boundary with the low range. |
| `low_range_settle` | 5 s | Time given to the low-range switch to reach the unit before the setpoint is written. |
| `low_range_excludes_boost` | `false` | Set to `true` if the unit cannot have the low range and high power on together. |

## Per mode: `heat:` and `cool:`

### Gains and starting point

| Option | Default | Meaning |
|---|---|---|
| `kp` | **required** | Degrees of command per degree of error. |
| `ki` | **required** | Degrees of command per degree of error **per hour**. |
| `offset` | 0 | Fixed starting bias of the command. |
| `ke` | 0 | Degrees of command per degree of `room − outdoor`. Needs `outdoor_sensor`. |
| `eco_offset` | 0 | Setback added to the target while the `eco` preset is on (for example `-1.5` in heat). When non-zero, the `eco` preset is offered. |

How to choose them: the [tuning guide](/ha/climate-cruise-pid/tuning/#tuning).
Gains are ratios and carry over between °C and °F unchanged; offsets and integral
limits are in degrees and scale by 1.8.

### Limits and anti-windup

These keep the integral from winding up. They rarely need changing; the rules
behind them are in [Anti-windup](/ha/climate-cruise-pid/behaviour/#anti-windup-when-the-integral-is-held).

| Option | Default (°C) | Meaning |
|---|---|---|
| `integral_min`, `integral_max` | −4, 4 | Hard bounds of the integral, a last-resort backstop rather than a tuning knob. The integral legitimately carries a few degrees. |
| `ac_modulation_lower_margin` | −3 | Lower edge of the band where the AC modulates (see [the response band](/ha/climate-cruise-pid/behaviour/#the-units-response-band)). Use whole degrees on a whole-degree unit, halves on a half-degree one. |
| `ac_modulation_upper_margin` | 5 | Upper edge of that band. The defaults are wide on purpose, so the band rarely holds the integral while a new room is being tuned; narrow it to the unit's real band once the room is tuned. |
| `integral_band` | 0 (off) | If non-zero, the integral only moves when `|error|` is within this band, and freezes when the room is further away. |
| `integral_hold_per_degree` | 45 min | How long the integral is frozen after a target change, per degree of change. |
| `integral_hold_base` | 0 | Fixed part of that hold. |
| `integral_hold_max` | 2 h | The hold never lasts longer than this. |
| `integral_hold_release_band` | 0.3 | The hold ends early as soon as `|error|` is within this band. |
| `overheat_protection` | `false` | Halve the integral whenever the error changes sign. Off by default: crossing the target is the normal end of an approach, so halving there throws away learned bias. |

A flat one-hour hold instead of a per-degree one: `integral_hold_per_degree: 0` and
`integral_hold_base: '01:00:00'`. Details: [After a target change](/ha/climate-cruise-pid/behaviour/#after-a-target-change).

### Auto-off

| Option | Default (°C) | Meaning |
|---|---|---|
| `auto_off` | `false` | Stop the unit (`hvac_mode: off`) when even its gentlest setting is too much, instead of parking it at a setpoint it will overshoot. See [Auto-off](/ha/climate-cruise-pid/behaviour/#auto-off). |
| `auto_off_margin` | 0.5 | Hysteresis before restarting: the raw command must climb this far past the stop point. |

## Units

| Option | °C | °F |
|---|---|---|
| `min_temp` / `max_temp` | 17 / 30 | 63 / 86 |
| `target_temp_step` | 0.5 | 1 |
| `command_min` / `command_max` / `command_step` | 17 / 30 / 1 | 63 / 86 / 1 |
| `low_range_threshold` | 17 | 63 |
| `integral_min` / `integral_max` | −4 / 4 | −7 / 7 |
| `ac_modulation_lower_margin` / `upper_margin` | −3 / 5 | −5 / 9 |
| `integral_hold_per_degree` | 45 min | 25 min |
| `integral_hold_release_band` | 0.3 | 0.5 |
| `auto_off_margin` | 0.5 | 1 |

Changing Home Assistant's unit reloads each room with the new defaults. Values you
set yourself are not converted.
