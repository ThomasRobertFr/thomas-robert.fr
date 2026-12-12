---
title: "How a PI controller works, and how to tune it"
nav-title: "Tuning guide"
permalink: "/ha/climate-cruise-pid/tuning/"
integration: "climate-cruise-pid"
source: "https://github.com/ThomasRobertFr/homeassistant_climate_cruise_pid/blob/main/custom_components/climate_cruise_pid/docs/tuning.md"
---

How the controller decides what to tell the AC, in plain terms, and how to choose
`offset`, `kp`, `ki` and `ke`. For every option, see [Configuration](/ha/climate-cruise-pid/configuration/).
For the exact rules, see [How it behaves](/ha/climate-cruise-pid/behaviour/).

## How a PI controller works

*It's quite hard to grasp how a PI controller works, and hard to find a good explanation. To tune it, it's better to have some understanding, so we'll try to give you that. The examples below are all in heating mode. Cooling works the same way, in the other direction.*

Every 3 minutes, we look at the **error**, the gap between your target temperature and the room's temperature. We adjust **P** and **I**, and build the **command** (the setpoint we write to the AC) from that:

```
command = target + offset + P + I      (+ E, optional)
```

### **offset**

The **average gap** of your AC.

`offset = 2` is saying "it's on average 18 °C when I set it to 20 °C, so I need to set it to 22".

### **P** (proportional) `= kp × error`

**Base reaction to the *current* error.**

`kp = 2` is like saying "it's 0.5 °C too cold right now, I'll add 1 °C to the usual command, then come back to the initial one".

- **What it does:** speeds up recovery from a loss of heat.
- **Why it's not enough:** it can't remove a lingering error.

For example, if we have a target of 20, but it's 19.5 and `kp = 2`: `command = 20 (target) + 2 (offset) + 2 * 0.5 = 23`. But imagine the current conditions are so that a command of 23 actually gets you stuck at 19.5, nothing will change, you will never reach 20.

### **I** (integral) `+= ki × error × time`

**React to the error *staying* away from the target.** A small error that lasts keeps adding up slowly until the command is high enough to make the error disappear. It is slow on purpose: we have to wait and see the effect of the command.

`ki = 2` is like saying "it's been 0.5 °C too cold for an hour already, the command is clearly not enough, I'll add 1 °C to it and see".

- **What it does:** corrects a lingering error until it is gone.
- **The problem:** slow reaction (on purpose), and it can accumulate when the AC can't do better.

### **E** (outdoor, optional) `= ke × (room − outdoor)`

**Anticipate based on the weather.** If it's colder outside, it raises the heating command right away: we know that's what we usually need.

### Anti-windup strategies

**I** is the main solution to the problem; we could work with only that. But sometimes it causes problems. If it accumulates too far for no reason, you are "stuck" on a very distant command and it takes a long time to come back to normal values. For example:

- **Unit idle:** You want 20 °C during spring, on a sunny day, your room is at 22 °C even though the AC is set to 16 °C. It's not a good idea to keep decreasing **I**: the AC is already doing nothing.
- **Unit at full power:** You want 22 °C during a cold wave, it's −15 °C outside, your room is at 19 °C, the AC is set to 26 °C already. The AC is already doing its maximum possible work, it's not a good idea to keep increasing **I**.
- **Target change:** You just turned on the heating to 20 °C after you were away, the room is at 15 °C. It's not useful to already start increasing **I**. **P** is already very large and trying to make the room heat as fast as possible. Let's wait a bit and see where the room settles before trying to correct. Same if you make any target change.
- **I clamped:** The simplest strategy: you set bounds for I (`integral_min` and `integral_max`) and it can't go further. No logic, just a last resort to avoid going too far.

In those cases, **we "hold" the integration of I** because we know we don't have anything to compensate.

## Tuning

Tune **heat and cool separately**. Change **one number at a time**. Watch a couple of days in the monitoring panel. Leave the target constant during your tests. Set a first version in that order, then iterate:

**1. `offset`: set if you know, ignore otherwise.**

You probably have the experience of what temperature you need to set on your AC to reach the temperature you want. Use that to set the offset. If you don't know, leave it at 0: we will get this information later.

**2. `kp`: how hard to react to the current error.**

It is *degrees of command per degree of error*. Ask yourself: if the room is
0.5 °C off, how much do I want to change what the AC is told? `kp = 2` says 1 °C.
Typical values are 1.5 to 3.

- **Too low:** the room drifts away from the target before the controller pushes
  back, and the I term does all the work.
- **Too high:** the command flips on sensor noise (a 0.1 °C step times `kp`), the
  AC keeps getting a new command, and the room starts to oscillate.

**3. `ki`: how fast to remove a leftover error.**

It is *degrees of command per degree of error, per hour*. `ki = 2` means 0.5 °C of
error that lasts an hour adds 1 °C. Typical values are 0.5 to 2.5.

A handy way to think about it: the I term catches up with the P term after
`kp / ki` hours (`kp = 2`, `ki = 2` is one hour). Keep that at least as long as
your room takes to react to the AC (often 30 to 60 minutes), so the I term doesn't
pile on before the last change has had its effect.

- **Too low:** after a weather change the room stays off target for hours.
- **Too high:** the room overshoots, then undershoots, in a slow wave with a period of an hour or more. Some oscillation is inevitable, but if the waves are too big, reduce `ki`.

**4. Later: re-adjust the offset, and add the weather term `ke`**

In the panel, **I** should hover around zero on average. If it sits at a constant shift, it means it is constantly providing what the `offset` should. Add that amount to `offset`.

An AC in heating mode needs more command when it is cold outside. Without help, **I** relearns that slowly at every change of weather. The optional **E** term does it directly: each degree of gap between inside and outside adds `ke` °C to the command.

1. Set an `outdoor_sensor` on the room, and display it in the panel.
2. Watch a few days with varied weather. If **I** rises when it gets colder, add that rise per °C to `ke`. For example, **I** up 2 °C for 5 °C colder: `ke: 0.4`.
3. Refine in small steps. **I** falling when it gets colder means `ke` is too high.

**Warning: rework your `offset` after changing `ke`.** Your house is not at its equilibrium when inside = outside, where `E` would be zero. Observe the equilibrium point (e.g. **I** around 0 when it's 15 °C outside for a 19 °C target): there, `ke = 0.4` adds `0.4 × 4 = 1.6` °C to every command. Compensate by lowering `offset` by `ke × (target − equilibrium outdoor temperature)`. After that first fix and a few days, you can redo the `offset` adjustment by observing the new **I**.

**What you see, and what to change**

| In the panel | Likely cause | Try |
|---|---|---|
| Room slowly drifts off, then creeps back over hours | `ki` too low | raise `ki` by ~30 % |
| Slow wave around the target, period 1 h or more | `ki` too high (or `kp / ki` too short) | lower `ki` by ~30 % |
| Command changes at nearly every write, fast jitter | `kp` too high | lower `kp` by ~30 % |
| Room clearly off after each disturbance, little reaction | `kp` too low | raise `kp` by ~30 % |
| I sits against its limit for hours | `offset` is wrong | shift `offset` by the amount I carries |
| I rises when it is cold outside and falls when it is warm | the outdoor term is too weak | raise `ke` (see step 4), or add an `outdoor_sensor` |

The panel's metrics (time within ±0.3 °C, mean absolute error, number of command
changes) turn "looks better" into a number. After editing, run
`climate_cruise_pid.reload`. After a reload, check the I value in the panel and put it back with
`climate_cruise_pid.set_integral` if it was lost.
