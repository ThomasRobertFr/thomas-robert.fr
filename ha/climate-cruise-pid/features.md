---
title: "Features"
nav-title: "Features"
permalink: "/ha/climate-cruise-pid/features/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/custom_components/climate_cruise_pid/docs/features.md"
---

What Climate Cruise PID is, the entities it creates, its services and the PID panel.
The [README](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid#readme)
covers installation and a first configuration. The other pages are the
[tuning guide](/ha/climate-cruise-pid/tuning/) (how a PI controller works and how to set the gains),
[Configuration](/ha/climate-cruise-pid/configuration/) (every option), [How it behaves](/ha/climate-cruise-pid/behaviour/)
(control law, anti-windup, presets, writes, failures) and [Design notes](/ha/climate-cruise-pid/design/)
(hardware quirks, design choices).

Every temperature is in Home Assistant's own unit. Examples are in °C.

## Why this exists

An air conditioner regulates on its own internal sensor, which sits in the indoor unit
rather than in the room. Set it to 24 °C and the room settles somewhere else, often a
degree or two off, varying with the load. The usual fix is to put a PID loop on top,
closed on a sensor that is really in the room, and let it write a corrected setpoint
to the unit.

This integration:

- writes directly to a `climate` entity, with no template sensors and no automations;
- handles heat and cool in **one** entity, with independent gains, offset, integral
  and target for each;
- gates the integral on **what the unit is actually doing**, using the unit's own
  reported temperature and setpoint;
- copes with the awkward parts of real hardware: a temperature reading that is only
  conditionally meaningful, and a low-range ("8 °C") switch that extends the heating
  range downward.

It is deliberately narrow. For a radiator valve or a relay, use
[HA Smart Thermostat](https://github.com/ScratMan/HASmartThermostat). For presence
detection, open windows or power management, use
[Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat). How this
one differs from both: [Design notes](/ha/climate-cruise-pid/design/#design-choices).

**Not in scope:** autotune, PWM or switch output, window, presence or motion
detection, power management, a central boiler, several units per room, valve control,
automatic heat/cool switching and temperature presets.

## What you get

One **device** per regulated room, with one `climate` entity, ten diagnostic sensors and
three buttons, grouped on the device instead of loose in a list. The
climate entity takes the device's name: a device named "Living Room" gives
`climate.living_room`, and a sensor reading "Living Room PID I".

| Capability | Behaviour |
|---|---|
| `hvac_modes` | `off`, plus `heat` and/or `cool` as configured, plus `fan_only` when the AC offers it |
| `target_temperature` | The target you set, within `min_temp` / `max_temp`. **Remembered per mode.** |
| `current_temperature` | From `room_sensor`, never from the AC |
| `hvac_action` | `off`, `fan`, `heating`, `cooling` or `idle` |
| `fan_mode` | Mirrors the AC's fan modes and passes changes through |
| `preset_mode` | `none`, `eco` (when a mode sets `eco_offset`) and `boost` (when `high_power_switch` is set) |

How modes, per-mode targets, `fan_only` and presets behave:
[How it behaves](/ha/climate-cruise-pid/behaviour/#targets-modes-and-fan_only).

**Climate entity attributes.** All the values below are also on the climate entity, so
one `state_attr` call reads them in a template. It also carries `config_heat` and
`config_cool`, the full tuning in force for each mode (durations in seconds), and
`effective_target` (the value actually regulated, after the `eco` offset).

**Diagnostic entities** (category `diagnostic`, on the room's device):

| Entity | Meaning |
|---|---|
| `error` | Target minus room |
| `pid_p`, `pid_i`, `pid_e` | The three terms, in degrees of command |
| `setpoint_raw` | The command before rounding and clamping |
| `setpoint_sent` | The command after |
| `unit_state` | `idle`, `modulating`, `full_power` or `unknown` |
| `hold_reason` | Why the integral did or did not move: `integrating`, or one of the [hold reasons](/ha/climate-cruise-pid/behaviour/#hold-reasons) |
| `hold_remaining` | Seconds left of a target-change hold |
| `sample_dt` | Seconds between the last two cycles |

`hold_reason` separates "the loop ran and declined to integrate" from "the loop did
not run" (`off`, `starting`, or a missing input), which would otherwise look the same
on a chart.

## Services and buttons

| Service | Fields | Effect |
|---|---|---|
| `climate_cruise_pid.reload` | none | Re-read the YAML blocks and apply changes, with no restart. Rooms managed in the UI are not affected (saving **Configure** reloads them). Admin users only |
| `climate_cruise_pid.set_integral` | `value`, `mode` (default: active) | Force the integral, clamped to the mode's limits |
| `climate_cruise_pid.reset_integral` | `mode` (default: all) | Set it to zero |
| `climate_cruise_pid.clear_hold` | `mode` (default: all) | Drop an outstanding target-change hold |

The device also has three **buttons** (category `config`):

- **Reset integral** and **Clear hold**: the last two services, acting on the active
  mode, or on every mode while the entity is off.
- **Force update**: runs one control cycle immediately and writes the resulting
  setpoint without waiting out `sampling_period` or `min_setpoint_interval`, the
  same exemption a target change gets. A redundant write is still suppressed. It
  does nothing while the entity is `off` or in `fan_only`. Useful after a tuning
  change, to see its effect without watching the clock.

## The PID panel

**Climate Cruise PID** in the sidebar (admins only) shows how each room is regulating.

![The PID panel on a living room over three days](/ha/climate-cruise-pid/assets/pid-panel.png)

- **Data comes from the recorder.** The climate entity's attributes carry every
  control cycle, so the panel stores nothing of its own and can show as far back as
  the recorder keeps history. In live mode it follows each new cycle.
- **Charts** (shared time axis): the room temperature against the target and a
  ±0.3 °C band, with the AC's own reading and an outdoor sensor (picked on the page, searchable by name or entity id);
  the raw command, the sent setpoint and the setpoint the AC reports; the P, I and E
  terms with the integral limits; and strips for mode, unit state and hold reason.
  Holds, off periods and sensor outages are shaded, and target and mode changes are
  marked.
- **Metrics** over the range shown, on regulating time only: time within ±0.3 and
  ±0.5 °C, mean absolute error, worst overshoot, number of setpoint changes, time on
  hold, time with the integral at its limit, and the split of unit states.
- **Live status and actions**: current values, and Reset integral, Clear hold and
  Force update.
- **Tuning in force** for both modes, with the sampling and write intervals.
