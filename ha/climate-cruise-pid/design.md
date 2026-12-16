---
title: "Design notes"
nav-title: "Design notes"
permalink: "/ha/climate-cruise-pid/design/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/custom_components/climate_cruise_pid/docs/design.md"
---

Why the controller is shaped the way it is, the hardware behaviour it has to
tolerate, and notes for people working on the code. None of this is needed to use
the integration.

## Hardware quirks

The first two points will not apply to every unit. They are the kind of thing the
design has to tolerate.

**The unit's `current_temperature` can be only conditionally trustworthy.** It
nominally reports the room temperature, but it comes from a sensor in the indoor
unit. On some units, in heating, once the unit is satisfied the fan stops while
refrigerant keeps leaking into the indoor coil, by design according to the manual.
The reading then climbs to nonsense: 35 °C with the room at 20 °C. Toshiba Shorai
units do this. Consequences:

- It is never used as the room temperature. A sensor in the room is required.
- It *is* usable as an "is the unit doing anything" signal, because the failure
  reports high exactly when the unit has stopped, which is the conclusion we want
  (see [the response band](/ha/climate-cruise-pid/behaviour/#the-units-response-band)).
- Nothing equivalent happens in cooling. The band margins describe the unit's
  modulating range, a separate matter, so they are the same in both modes.

**Units generally report and accept whole degrees, some half degrees.** Set
`ac_modulation_lower_margin` and `ac_modulation_upper_margin` to the unit's own
resolution: whole degrees on a unit that reports whole degrees (a finer margin would
be false precision), halves on one that reports halves.

**The integral legitimately carries several degrees, and the amount moves.** A
modulating unit needs a standing gap between its internal reading and its setpoint to
deliver steady output, and that gap grows with the heat load. The integral therefore
absorbs a load term that varies with the outdoor temperature and solar gain, not just
a fixed sensor bias. So `integral_min` / `integral_max` are a runaway backstop rather
than a tuning knob, and windup prevention cannot be based on magnitude: it keys off
whether the unit can actually act.

The `offset` you measure (set the unit to a fixed command, wait for equilibrium, take
`command − room`) is an equilibrium figure that bundles sensor bias and typical load.
It is a feedforward, not a physical constant, equivalent to a fixed recalibration of
the unit's own sensor.

**Some switches are linked.** On a Toshiba Shorai, the low range ("8 °C mode") and
high power are two values of one field, so turning one on clears the other. Hence
[`low_range_excludes_boost`](/ha/climate-cruise-pid/behaviour/#low-range). Such units also engage high
power by themselves when a mode starts, and can report it on without anyone asking.
Hence the switch [only follows the preset](/ha/climate-cruise-pid/behaviour/#presets-eco-and-boost) and is
never read as a choice.

## Design choices

**Gating on what the unit does, not on output magnitude.** The classic anti-windup
freezes the integral when the controller's own output hits a limit. For an AC that is
the wrong signal. The interesting cases are the target being unreachable in this mode
(cooling cannot warm a room), the unit sitting satisfied and idle, or the unit
already flat out, and none of these show up as the output reaching a limit. The
reading and setpoint the unit reports say what it is doing, so that is what gates the
integral.

**The integral is never reset on a target change.** It carries learned bias and load,
and neither changed because the target moved. Only the reset service, the button
and `overheat_protection` reduce it. The hold after a target change exists to stop
integration during the transient, not to forget anything.

**Overheat protection is off by default.** Crossing the target is the normal end of
an approach, not evidence that the accumulated bias was wrong. Halving the integral
there throws away something the loop must then earn back.

**Release the hold early.** `integral_hold_release_band` is what makes the generous
per-degree hold safe: arriving at the target ends it at once. Unlike
`integral_band`, it cannot misfire when the unit is working but underpowered and
parked short of target.

**One entity, two modes, separate state.** A target good for heating is rarely
good for cooling, and a mode unused for months must not integrate across the gap.
Heat and cool therefore each keep their own gains, offset, integral, target and
hold.

**An outdoor sensor going missing keeps its last value.** The room sensor is the
feedback, so losing it stops control. The outdoor temperature moves slowly and only
feeds `E`, so a stale value is better than dropping several degrees of command.

**No state class on the diagnostic sensors.** A `state_class` makes Home Assistant
generate long-term statistics, and its history chart then plots 5-minute (later
hourly) buckets instead of the raw states, which hides the sampling cadence these
sensors exist to show. Without it every recorded point is plotted, at the cost of no
long-term statistics. Note that Home Assistant only records a state when its value
changes, so a flat `pid_i` produces no new points however often the loop runs.

**Static configuration is not recorded.** `config_heat` and `config_cool` never
change at runtime, and writing about 15 static values per mode into every state row
is wasted recorder space, so they are in `_unrecorded_attributes`.

**Why not an existing PID thermostat.** Both common ones are good; neither fits an
AC directly.

- [HA Smart Thermostat](https://github.com/ScratMan/HASmartThermostat) is a proper PID
  but drives a *switch*: its output is a percentage. An AC takes a target
  temperature, so you would add template sensors to rescale it and an automation to
  write it, per room and per mode, since one instance heats or cools. Its anti-windup
  also freezes the integral on output saturation, the wrong signal for an AC (above).
- [Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat) drives
  climate entities directly and is far more featureful. In its Expert mode the PID
  coefficients are configured globally and shared, so rooms can't be tuned
  independently, and there is no per-mode feedforward offset.

## Implementation notes

For contributors.

**Two sources, one entry data.** Home Assistant devices belong to config entries: the
entity platform skips `device_info` when `config_entry` is None, which is always the
case for a bare YAML platform. So each `climate:` block is pushed through a
`SOURCE_IMPORT` flow, and the entities are created from the resulting entry. A room
made in the UI (the `user` step) keeps a sparse block,
the same keys as YAML with only what the user set, in the entry's **options**;
`async_setup_entry` rebuilds the entry's **data** from it each time, through the same
schema and `prepare_import` as YAML. The platforms only ever read `entry.data`.
Keeping the block sparse lets the unit defaults follow Home Assistant's unit, and lets
**Edit as YAML** show a block that pastes into `climate.yaml`. `form.py` holds the
form's layout and the form ↔ block conversions, free of Home Assistant imports.

**Ownership needs no state.** A room belongs to YAML while a block has its
`unique_id`, else to the UI. The import step always wins: it replaces the data and
clears the options. The options flow reads `configuration.yaml` through Home
Assistant's loader when opened (`async_yaml_blocks`, includes and packages resolved)
and stops if a block, even an invalid one, claims the room, or if the configuration
can't be read. A room whose block is gone and that has no options yet is shown from
its data: `form.block_from_data` drops every value equal to its default
(`climate.default_data`) and turns seconds back into `'HH:MM:SS'`; the first save
writes the options. A UI room's `unique_id` is a random hex string that the flow
keeps: the YAML editor hides it and puts it back on save.

**Durations in entry data.** Config entries must be JSON-serialisable and
`cv.time_period` yields `timedelta`, so every duration is converted to seconds on the
way in and back to `timedelta` in the entity.

**Import replaces, never merges.** `_abort_if_unique_id_configured(updates=...)`
merges into the existing entry data, so a key *deleted* from YAML would silently stay
in effect (dropping `low_range_switch` from a block would leave it working). The
import step replaces the entry's data wholesale.

**Platform setup order.** The climate platform is forwarded and awaited on its own
before the sensor and button platforms, because those read the controller object that
the climate platform publishes into `hass.data`.

**Entry versions.** The entity is built from the stored entry data, and the YAML import
that refreshes it can land afterwards, so stored data must always be readable by the
running version. A change to the stored keys bumps the config flow's `VERSION` and adds
a step to `async_migrate_entry`. For a room made in the UI that step must rewrite the
block in `options`: its `data` is rebuilt from the block at every setup.

**Units.** The unit-dependent defaults live in `units.py` and are applied by
`prepare_import` with Home Assistant's unit, which is stored in the entry
(`temperature_unit`) and is the climate entity's native unit.

**The panel.** `panel.py` registers the iframe panel, serves `www/panel.html` with
`no-store` (editing the page needs only a reload), and adds the
`climate_cruise_pid/rooms` websocket command that returns each room's entities,
intervals and tuning. The page borrows the frontend's websocket connection, so it
needs no token. Plotly ships in `www/` (`plotly-<version>.min.js`, MIT, with its licence) and is
served next to the page under a versioned URL, so the panel loads nothing from the internet.
