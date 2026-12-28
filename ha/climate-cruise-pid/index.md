---
title: "Climate Cruise PID"
nav-title: "Overview"
permalink: "/ha/climate-cruise-pid/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/README.md"
---

[![Release](https://img.shields.io/github/v/release/ThomasRobertFr/homeassistant_climate_cruise_pid)](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/releases)
[![HACS: default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://hacs.xyz)
[![Validate](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/actions/workflows/validate.yml/badge.svg)](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/ThomasRobertFr/homeassistant_climate_cruise_pid)](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/LICENSE)

[![Three days of a living room held at 19 °C while the command sent to the AC moves between 16 and 22 °C](/ha/climate-cruise-pid/assets/real-room-19c.svg)](https://www.thomas-robert.fr/ha/demo/#pid)

*Three days of heating a real living room at 19 °C. The room barely moves; the
command written to the AC does the moving.*

A Home Assistant integration that makes an air conditioner hold the temperature
you want **in the room**, not at the unit.

**The problem:** your AC tries to regulate on a sensor placed inside the unit: against the wall, close to the ceiling, in a box, next to electronics and thermal fluid. Ideally, you should be able to place a temperature sensor in the room and have the AC adapt to it. For some reason, manufacturers don't offer that on residential split units.

**Our solution:** place a wireless temperature sensor (Zigbee, Wi-Fi, BLE) in the room. Climate Cruise PID then regulates the AC using a "PI controller".

- **Writes straight to the AC's `climate` entity** (no template, no automations)
- **Heat and cool** supported (with separate tuning)
- **Advanced integral anti-windup** based on what the unit is doing (idle, modulating, flat out)
- **A monitoring panel** charts every control cycle, with metrics and quick actions

**Documentation:**
[Tuning guide](https://www.thomas-robert.fr/ha/climate-cruise-pid/tuning/) ·
[Configuration](https://www.thomas-robert.fr/ha/climate-cruise-pid/configuration/) ·
[Features](https://www.thomas-robert.fr/ha/climate-cruise-pid/features/) ·
[How it behaves](https://www.thomas-robert.fr/ha/climate-cruise-pid/behaviour/) ·
[Design notes](https://www.thomas-robert.fr/ha/climate-cruise-pid/design/)

## Requirements

- Home Assistant 2026.11 or later.
- An air conditioner that Home Assistant exposes as a `climate` entity accepting a
  target temperature.
- A temperature sensor **in the room** (any `sensor` entity that reports a
  temperature).
- Optional: an outdoor temperature sensor, and switches for the unit's high-power
  and low-range ("8 °C") modes.

It is developed and used daily on Toshiba Shorai heat pumps, and copes with their
quirks (see [Design notes](https://www.thomas-robert.fr/ha/climate-cruise-pid/design/#hardware-quirks)).
Other units that take a target temperature should work, but only that one is tested.
Reports from other units are welcome in the
[issues](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/issues).

## Installation

[![Open your Home Assistant instance and open this repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=ThomasRobertFr&repository=homeassistant_climate_cruise_pid&category=integration)

**HACS:** Climate Cruise PID is in the HACS default repositories. Use the button
above, or search for **Climate Cruise PID** in HACS. Install it, then restart.

**Manually:** copy `custom_components/climate_cruise_pid/` into your
`config/custom_components/`, then restart.

## Configuration

[![Open your Home Assistant instance and start setting up a new integration.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=climate_cruise_pid)

**In the UI:** use the button above, or go to Settings › Devices & services › Add integration › Climate Cruise PID.
Fill in the form (the AC, the room sensor, then tick **Heating** and/or **Cooling**:
empty gains start at usual values) or paste a YAML block. Edit the room later with
**Configure**.

**In YAML:** one block per room under `climate:`. A minimal heating and cooling
setup:

```yaml
climate:
  - platform: climate_cruise_pid
    name: Living Room
    target_entity: climate.ac_living_room          # the AC
    room_sensor: sensor.living_room_temperature    # a sensor in the room
    heat:
      kp: 2.0
      ki: 2.0
      offset: -1.5
    cool:
      kp: 1.5
      ki: 0.8
      offset: 0.5
```

Restart, then use `climate.living_room` instead of the AC's entity. After later
edits, `climate_cruise_pid.reload` applies them without a restart.

While a YAML block has a room's `unique_id`, the YAML manages that room; remove the
block and the room keeps running and becomes editable in the UI.

Temperatures are in Home Assistant's unit (°C or °F), and the defaults follow it.
Every other option (outdoor sensor, `eco`, `boost`, low range, auto-off, holds, rate
limits) is in [Configuration](https://www.thomas-robert.fr/ha/climate-cruise-pid/configuration/).

## How it works, and how to tune it

Every 3 minutes the controller looks at the **error**, the gap between your target
and the room temperature, and builds the **command** (the setpoint it writes to the
AC) from it:

```
command = target + offset + P + I      (+ E, optional)
```

- **offset** is your starting guess for how much the AC's setpoint differs from the
  room temperature you get.
- **P** reacts to the error *right now*.
- **I** reacts to an error that *stays*, and slowly removes it.
- **E** (optional) anticipates the weather from an outdoor sensor.

To start: set `offset` if you know it (leave 0 otherwise), `kp` around 2, `ki`
between 1 and 2, and watch the PID panel for a couple of days. The
[tuning guide](https://www.thomas-robert.fr/ha/climate-cruise-pid/tuning/)
explains each term with examples and has a table of what you see in the panel and
what to change.

## The PID panel

A **Climate Cruise PID** entry in Home Assistant's sidebar charts every control cycle of each room
from the recorder: the room against the target, the command sent, the P, I and E
terms, and why the integral was held (shaded). It also gives metrics over the range
shown (time within ±0.3 °C, mean error, overshoot) and the quick actions: reset the
integral, clear a hold, force an update.

![The PID panel on a living room over three days: temperatures and command on top, the P, I and E terms below, shaded areas where the integral is held](/ha/climate-cruise-pid/assets/pid-panel.png)

*The panel on a real living room over three days. The target drops to 17.5 °C each night (the `eco` preset) and returns in the morning.*

## Troubleshooting

Open the PID panel first: `hold_reason` and `unit_state` usually tell the story.

- **The room never quite reaches the target.** If `hold_reason` is `integral_clamped`,
  the offset is wrong: the integral has run out of room. Move `offset` by the amount
  I carries (see the tuning guide). If it is `unit_full_power`, the AC is already
  flat out, and the target may be beyond what it can do.
- **The room swings around the target.** `ki` is probably too high, or `kp` too high
  if the command jitters. See the symptom table in the tuning guide.
- **Nothing is written to the AC.** The entity is off or in `fan_only`, or an input
  is missing: the `control_blocked` attribute names it. Setpoints are also rate
  limited (10 minutes by default); a change of the target is sent at once.
- **Changes made on the AC's remote are undone.** By design: while regulating, the
  AC's mode, setpoint and fan are compared with the intended ones every 10 minutes
  and corrected.
- **The unit stops and restarts.** That is `auto_off`, which stops the unit when even
  its gentlest setting is too much.
- **The integral is back to zero after a reload.** Put it back with
  `climate_cruise_pid.set_integral`.

All hold reasons and failure behaviour are described in
[How it behaves](https://www.thomas-robert.fr/ha/climate-cruise-pid/behaviour/).

## Contributing

Issues and pull requests are welcome. The tests run with
`uv run --no-project --with pytest pytest -p no:cacheprovider tests -q`. The
[design notes](https://www.thomas-robert.fr/ha/climate-cruise-pid/design/#implementation-notes)
explain how the code is organised.

## License

[MIT](https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/LICENSE)
