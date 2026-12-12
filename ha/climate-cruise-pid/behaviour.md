---
title: "How it behaves"
nav-title: "How it behaves"
permalink: "/ha/climate-cruise-pid/behaviour/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/custom_components/climate_cruise_pid/docs/behaviour.md"
---

What the controller computes, when it stops integrating, and when and how it
writes to the AC. For an intuitive explanation of P, I and E, see the
[tuning guide](/ha/climate-cruise-pid/tuning/#how-a-pi-controller-works).
For the options, see [Configuration](/ha/climate-cruise-pid/configuration/).

## Control law and sampling

Every `sampling_period` (3 minutes by default) the loop computes a new command. All
terms are in **degrees of AC command**.

```
error   = target - room                       (positive: room too cold)
p       = kp * error
e       = ke * (room - outdoor)
raw     = target + offset + p + integral + e
command = clamp(round_to_step(raw, command_step), command_min, command_max)
```

Raising the setpoint warms the room in both modes (in cooling it means less
cooling), so one sign convention covers both. `ke > 0` is correct in both: cold
outside raises the heating command, hot outside lowers the cooling one.

Unless the integral is held ([below](#anti-windup-when-the-integral-is-held)), each
cycle adds to it, then clamps it to `integral_min` / `integral_max`:

```
integral += ki * error * dt        (dt in hours)
```

`dt` is measured, not assumed. A gap longer than `max_sample_gap` skips integration
for that cycle.

`E` uses the room temperature, not the target, so it also lowers the effective
proportional gain on the room to `kp − ke`.

Heat and cool keep **independent** gains, offset, integral, target, hold and
timestamp. Switching modes never touches the other mode's state, and a mode unused
for months cannot integrate across the gap on its first cycle back. With a
[low range](#low-range), the command's range depends on the mode.

## Anti-windup: when the integral is held

The integral is **frozen, never zeroed**, whenever accumulating cannot help. One rule
covers most cases: *hold when you are against a limit and the error asks to go past
it*. The opposite direction is always free, because moving away from a limit is what
unsticks the unit.

### The unit's response band

A modulating AC only responds to a setpoint change within a band around its own
reading. The controller reads where its setpoint sits in that band, from the AC's
`current_temperature` (`internal`) and its reported `temperature` (`ac_setpoint`,
falling back to our last written value):

```
demand = ac_setpoint - internal      (heat)
demand = internal - ac_setpoint      (cool)

demand < ac_modulation_lower_margin   ->  idle
within the band                       ->  modulating
demand > ac_modulation_upper_margin   ->  full_power
```

`demand` is the distance along the axis that increases the unit's output (raising the
setpoint when heating, lowering it when cooling), so cooling is heating with one
sign flipped. The margins are the edges of the modulating band, hence the strict
comparisons. With the defaults (`-3` and `5`) and `internal = 20` in heating: idle
at 16 or below, modulating 17 to 25, full power at 26 or above. Cooling with
`internal = 24`: full power at 18 or below, modulating 19 to 27, idle at 28 or
above. The defaults are deliberately wider than a typical unit's band: on an untuned
room a narrow band would freeze the integral before it has found the offset. The result is published as `unit_state`, or `unknown` if either number is
missing.

`internal` says what the unit is **doing**, never what it is **able** to do. A unit
whose reading is inflated (see [Hardware quirks](/ha/climate-cruise-pid/design/#hardware-quirks)) can
still restart when the setpoint is nudged up, so the "wants more output" direction
is never blocked by the band.

### Hold reasons

First match wins; the result is published as `hold_reason`.

| Reason | When | Why |
|---|---|---|
| `no_time_delta` | First cycle, or `dt ≤ 0`. | Nothing to integrate over. |
| `sample_gap_too_long` | `dt > max_sample_gap`. | Don't integrate across an outage. |
| `target_change_hold` | Within the [hold after a target change](#after-a-target-change). | Let the room react to the new target first. |
| `auto_off` | Heating, `auto_off` on, unit stopped, and the error asks for less output. | A stopped unit delivers nothing; going further is windup. |
| `unit_idle` | `unit_state` is `idle` and the error asks for **less** output (heat: `error < 0`; cool: `error > 0`). Not applied in heating with `auto_off` (see [Auto-off](#auto-off)). | The unit already delivers nothing, as in summer when the target is unreachable in this mode. The other direction is not held: moving the setpoint back toward `internal` is what restarts the unit. |
| `unit_full_power` | `unit_state` is `full_power` and the error asks for **more** output (heat: `error > 0`; cool: `error < 0`). | The unit is flat out. Backing off does reduce output, so that direction stays free. |
| `command_saturated` | `raw` is past the command range in the direction the error pushes (`raw > command_max` with `error > 0`, or below the floor with `error < 0`). | Fallback when `internal` is unavailable and the two rules above cannot be evaluated. In heating with `auto_off`, the floor is the auto-off point rather than `command_min`. |
| `outside_integral_band` | `integral_band` is set and `|error|` exceeds it. | Integrate only when close to the target. This is the inverse of a deadband (a neutral zone *around* the setpoint); it is called `integral_band` to avoid the confusion. |
| `integral_clamped` | The integral is at `integral_max` with `error > 0`, or at `integral_min` with `error < 0`. | The last-resort bound. The clamp is applied silently when reached, so the following cycle, still pushing that way, is the first to report the hold. |

Other values of `hold_reason` mean the loop is not integrating, but not for one of the
reasons above:

| Value | Meaning |
|---|---|
| `integrating` | Running, and integration was allowed this cycle. |
| `off` | The entity is `off` or in `fan_only`: no loop at all. |
| `starting` | A mode was selected and the first cycle has not finished. |
| a blocked reason | An input is missing (see [Unavailable inputs](#unavailable-inputs)). |

Without `internal` the two unit rules are skipped, and `command_saturated` and
`integral_clamped` carry the load.

### After a target change

When `target_temperature` changes, integration is held for

```
duration = min(integral_hold_base + integral_hold_per_degree * |delta|,
               integral_hold_max)
```

(defaults: 0, 45 min per °C, 2 h). The idea is to let P do the work while the room
travels to the new target, and not wind up the integral during the transient.

- **`delta` is measured from the anchor**, the target in effect when the current
  hold began, not from the previous target. A slider dragged from 21 to 23 in
  0.5 °C steps within a few seconds therefore counts as one change of 2.0 (a
  90-minute hold), not four of 0.5.
- **The clock restarts on each change** while the size accumulates, so nudging the
  target again half an hour later extends the hold.
- **Strictly per mode.** Heat and cool have separate targets, so a change to one
  says nothing about the other. The hold is armed against the mode that owns the
  target: the active one, or the last active one while off.
- Entering or leaving `eco` is a target change, and holds are computed on the
  effective targets. Switching between heat and cool is not.

`hold_remaining` reads 0 in exactly these cases:

1. **Early release:** the first cycle where `|error| ≤ integral_hold_release_band`
   (0.3 °C by default). It jumps straight to 0, so the duration is a ceiling rather
   than a sentence: full protection on a slow approach, automatic release on a fast
   one.
2. **Expiry:** the hold time has passed.
3. **Return to the anchor:** a change whose `delta` from the anchor is 0.
4. **`clear_hold`:** the service or the button.
5. **Restart with nothing stored:** a hold that was never persisted comes back as 0.

It is frozen, not counting down, while the entity is `off`, in `fan_only`, or
control is paused by a missing input.

## Targets, modes and `fan_only`

- **Mode selection is manual only.** There is no automatic switch between heat and
  cool.
- **Each mode remembers its own target**, restored when you switch. A heating
  target is never dragged into cooling. While the entity is off, the last active
  mode owns the displayed target. Switching modes does **not** arm a hold: from the
  incoming mode's point of view the target has not moved since it last ran.
- **`fan_only`** is offered when the AC lists it. Nothing is regulated: the mode and
  the current fan speed are passed to the unit once, then it is left alone exactly
  as when off, including no resync, so a change made on the unit's own remote is not
  overwritten. `hvac_action` is `fan`. The target can still be set; it is remembered
  against the last regulating mode.
- **Fan modes** are mirrored from the AC. The last known lists are kept while the AC
  is `unavailable`, so a cloud dropout does not make them flap.

## Presets: `eco` and `boost`

`preset_mode` is **owned** by this entity, not a mirror of the AC. It defaults to
`none` and is restored across restarts.

**`eco`** is offered when a mode sets `eco_offset`. While on, the controller
regulates to `target + eco_offset` for the active mode. The user-facing target is
untouched, so a target changed during eco is still the one restored afterwards. The
value actually regulated is exposed as `effective_target`. A mode without
`eco_offset` regulates to its plain target even while eco is on. It is meant to be
driven by an automation (night, away).

**`boost`** drives `high_power_switch`: on in `boost`, off otherwise. Presets are
exclusive: `eco` turns the switch off, and `boost` leaves `eco`.

The preset is the only input: the switch follows it, never the other way round.
High power turned on or off elsewhere (the unit's remote or app, the unit itself
when a mode starts, the switch entity) is put back by the next resync (below), so
it lasts at most `resync_interval`. While not regulating (`off`, `fan_only`, or
stopped by auto-off) the switch is left alone. To boost, set the `boost` preset.

## Low range

Some units have a mode, often labelled "8 °C", exposed as a separate switch, that
changes which setpoints the unit accepts. On a Toshiba Shorai, with the switch off it
takes 17 to 30 °C, and with it on 5 to 16 °C: in effect the switch extends the
heating range downward. Without support for it, a command below the normal floor
would be clamped there and the room would run warm.

Set `low_range_switch`, `low_range_threshold` (the lowest setpoint of the normal
range) and `command_min` (the true floor, 5 rather than 17). Then:

| Mode | Command range | Switch |
|---|---|---|
| No `low_range_switch` | `[command_min, command_max]` | untouched |
| Heat | `[command_min, command_max]` | **on** when `command < low_range_threshold`, else **off** |
| Cool | `[max(command_min, threshold), command_max]` | **off** |

Cooling never uses the low range. The switch is only flipped on a real transition,
and only as part of a write that was already going ahead.

**Write sequence.** Flipping the switch can make the unit jump to a default
temperature, so on a transition the switch is written first, `low_range_settle` (5 s
by default) is allowed for it to reach the unit, and only then is the setpoint
written. If the switch is unavailable, the setpoint write is skipped and retried:
each range only accepts its own setpoints.

**`low_range_excludes_boost`.** On some units the low range and high power are two
values of one field (`ac_merit_a` on a Shorai), so turning one on clears the other.
With the option on, the `boost` preset is only applied to the high-power switch
while the low range is off (the low range wins, since setpoints below the threshold
are rejected without it), boost comes back by itself when the command climbs out of
the low range, and the flips the low range causes are put back rather than read as
someone's choice.

## Auto-off

With `auto_off: true`, when the **raw** command leaves the writable range in the
direction meaning "less output than the unit's gentlest setting", the unit is
stopped with `hvac_mode: off` instead of being parked at a setpoint it would
overshoot. The boundary sits half a `command_step` beyond the range, where the
*rounded* command would leave it: `raw < command_min − step/2` in heat,
`raw ≥ command_max + step/2` in cool. With the defaults that is 16.5, since a raw of
16.9 is written as 17, a valid command. It is evaluated on `raw` because the clamped
command can never leave the range.

- **The loop keeps running** while the unit is stopped. Our entity stays in
  `heat` / `cool`; only the AC is off. When the command comes back into range, the
  AC is restarted, writing `hvac_mode` and then immediately the setpoint, since a
  stopped unit cannot be trusted to have kept it.
- **Hysteresis:** `auto_off_margin` (0.5 by default) is one-sided: the raw command
  must climb that far past the boundary before restarting. With a step of 1 that
  brings `raw` back to exactly 17.0 (30.0 in cool), so the restart writes the unit's
  gentlest setting. In room terms the margin is `margin / kp`.
- Both transitions bypass `min_setpoint_interval` and the resync timer: stopping and
  starting a compressor should not wait ten minutes.
- The state survives a restart, so a stopped unit is not briefly started again. It
  is reported as the `auto_off` attribute and as `hvac_action: idle`.

**Where it fires.** In cooling, it is the useful case: an unreachable summer target
pushes `raw` well past `command_max`, and stopping beats sitting at 30. In heating
it only fires where `command_min` is a real floor. With a low range, `command_min`
is 5, so `raw` practically never falls below it and `auto_off` is inert.

**Heating with `auto_off`: units that keep heating while idle.** On such units (see
[Hardware quirks](/ha/climate-cruise-pid/design/#hardware-quirks)), "idle" is not the end of the
less-output axis, so enabling it changes the gating as well as stopping the unit:

- **`unit_idle` no longer holds the integral on the way down.** It keeps going
  down until `raw` reaches the auto-off point. Otherwise only P would drag it
  there, and a small overshoot never gets there: the unit would sit at its floor,
  leaking heat into a room that is already too warm.
- **Once stopped, the less-output direction is held** (`auto_off`), including inside
  the restart hysteresis.
- **The more-output direction is never held.** The room cooling below target
  integrates up towards the restart.

In cooling, `auto_off` only stops the unit, and `unit_idle` keeps holding as usual.

## Writing to the AC

The loop computes a command every cycle but writes far less often, so it does not
chatter at the unit.

**When a setpoint is written.** The rounded command differs from the last one
written **and** either `min_setpoint_interval` (10 min) has passed or the change
came from the user setting the target. A user change skips the rate limit, which
exists to stop chattering, not to make the UI feel slow; it still sends nothing if
the rounded command did not move. The *Force update* button is exempt in the same
way (see [Services](/ha/climate-cruise-pid/features/#services-and-buttons)).

**Resync.** While in `heat` or `cool`, changes made to the AC elsewhere (its own
remote, another automation) are ignored as input and overwritten. At most every
`resync_interval` the loop compares the AC's reported `hvac_mode`, `temperature`,
`fan_mode` and high-power switch with what it intends, and writes only what
differs. If everything matches, nothing is written at all.

**When off.** Turning our entity off sends `hvac_mode: off` to the AC once. While off
(and in `fan_only`) the AC's state is ignored and nothing is written, so turning the
AC on by hand is left alone.

## Unavailable inputs

Nothing fails loudly: the AC simply keeps the last setpoint it received, and control
resumes when the input comes back. The `control_blocked` attribute names the missing
input, and a warning is logged once on the way in and once on the way out.

| Input | Missing at startup | Lost while running |
|---|---|---|
| **Room sensor** | No control until it appears; a cycle starts the moment it does. | The reading is **dropped** and control stops. It is the feedback signal: regulating on a reading that stopped being true an hour ago is worse than not regulating. |
| **AC** | No control; retried every sampling period, so an integration that loads late self-heals. | Control stops; integration timing is forgotten. |
| **Outdoor sensor** | The `ke` term is 0 until it appears. | **The last value is kept.** Outdoor temperature moves slowly, so a stale value is a far better feedforward than letting `ke × (room − outdoor)` collapse to zero, which would silently drop several degrees of command. |
| **AC's `current_temperature`** | `unit_state` is `unknown`; only `command_saturated` and `integral_clamped` gate the integral. | Same. |
| **Low-range switch** | The setpoint write is skipped for that cycle and retried. | Same. |
| **High-power switch** | Preset assertion is skipped on resync; `preset_mode` still reports our intent. | Same. |

In every case integration timing is forgotten, so the first cycle after recovery
reports `no_time_delta` and cannot integrate across the outage.

## Persistence and reload

**Restored across a restart:** `hvac_mode`, `fan_mode`, `preset_mode`, the per-mode
targets and which mode last owned one, the auto-off state, and per mode the
integral and any outstanding target-change hold. Gains come from the configuration.

**Not restored on purpose:** sample timestamps, so the first cycle after a restart
cannot integrate across the downtime.

**Reload.** For a room managed in the UI, saving **Configure** reloads it. For YAML
rooms, `climate_cruise_pid.reload` re-reads `configuration.yaml`, validates each
block and applies it:

- A block whose data is unchanged is left running untouched, so reloading with no
  edits costs nothing.
- An edited block rebuilds its room. After a reload, check `pid_i` and put it back with
  `climate_cruise_pid.set_integral` if it was lost.
- A new block creates a new room.
- A block that has disappeared leaves its room running, **not deleted**: it keeps its
  last settings and is now managed in the UI (see
  [Who manages a room](/ha/climate-cruise-pid/configuration/)). Removing the entry would discard its
  stored integral and targets, and a block is as likely to be commented out for five
  minutes as retired for good. Delete the room in Devices & services if that is
  intended.
- A block with the `unique_id` of a room edited in the UI takes it back: its UI
  settings are replaced, and a warning is logged.
- An invalid block is ignored and logged.
