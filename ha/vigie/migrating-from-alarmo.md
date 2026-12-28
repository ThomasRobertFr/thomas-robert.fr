---
title: "Moving from Alarmo to Vigie"
nav-title: "Migrating from Alarmo"
permalink: "/ha/vigie/migrating-from-alarmo/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/migrating-from-alarmo.md"
---

Vigie is a complete alarm panel (`alarm_control_panel.vigie`): it does not sit on top of Alarmo, and the two should not run together. This guide moves an Alarmo setup over. Plan for one restart, and keep Alarmo installed until Vigie has been armed and disarmed once.

## What maps to what

| Alarmo | Vigie (its configuration) |
|---|---|
| Modes: away, home / night, vacation | `armed_away`, `armed_home` (home and awake), `armed_night` (someone is asleep), `armed_vacation`. There is no custom mode, and no list of sensors per mode: every contact counts in each. |
| Exit time per mode | `alarm.exit: {away, home, night, vacation}` (seconds; defaults 90 / 0 / 0 / 90) |
| Entry time | `alarm.entry` (default 2 min). Only a door with `main: true` gets the countdown when away; any other contact triggers at once. At night every contact gets the countdown. |
| Trigger time, then back to armed | `alarm.trigger_time` (default 30 min); Vigie returns to the armed mode, or to disarmed when [an automation set the alarm off](/ha/vigie/how-it-works/#set-off-by-an-automation) while disarmed |
| Sensors | Every contact of every zone is an alarm sensor in every mode. A zone's presence sensors (`sensors:`) count only away and on vacation, according to their `check:` |
| Sensor groups, "use exit delay", "allow open" | No equivalent. A contact still open when the exit delay ends is bypassed (you are notified); if it opens again later it is a sensor again |
| Users and their codes | `access: [{name, type: resident, code}]`, codes in `secrets.yaml` (4 to 8 digits). Alarmo stores its codes hashed: type them again |
| A guest's code | `{name: Guest, type: visitor, code: !secret guest_code}`: "disarm" with it starts a visit (the house records, nothing rings) instead of disarming |
| `code_arm_required` | Arming never needs a code with Vigie; disarming and changing mode do |
| Its notifications and actions | Built in (`notify.targets`): countdown, alarm, bypassed sensors, wrong codes. Remove Alarmo's notification automations |
| MQTT keypads | Not supported. Use HA's alarm panel card, or call `alarm_control_panel.alarm_disarm` on `alarm_control_panel.vigie` from your own automation |

## Steps

1. **Plan the configuration**, to write in **Vigie tools › Settings › YAML** at step 2 (start from [a minimal configuration](/ha/vigie/configuration/#a-minimal-configuration)):
   - one zone per room, with its contacts (the entrance door `main: true`), sirens and speakers;
   - `alarm:` with your delays, and `access:` with who has a code;
   - each resident's `presence` in `access`, and `night.at`, if you used automations to arm Alarmo by presence or by time: Vigie does both itself.
2. **Add the Vigie integration** (Settings › Devices & services), write the configuration in **Vigie tools › Settings › YAML**, then press **Save and start**. Vigie saves and starts only a configuration it accepts: an error names the setting to fix.
3. **Replace the entity everywhere:** `alarm_control_panel.alarmo` (or your area's entity) → `alarm_control_panel.vigie`, in dashboards, automations, scripts and voice assistants. Replace `alarmo-card` with Vigie's [keypad card](/ha/vigie/panel/#keypad).
   - Automations that called `alarmo.arm` with `force` or `skip_delay` use the standard `alarm_control_panel.alarm_arm_away` / `alarm_arm_home` / `alarm_arm_night` / `alarm_arm_vacation`.
   - Automations that read Alarmo's attributes: Vigie's entity has `arm_mode`, `delay`, `open_sensors`, `bypassed_sensors` and `changed_by` too; `binary_sensor.vigie_contacts_open` lists the open contacts before arming.
4. **Test without noise.** Vigie starts in [test mode](/ha/vigie/modes/#test-mode), the sirens muted. Arm, open the main door, disarm with your code; then try a wrong code and a window. The journal in the **Vigie** panel shows each step.
5. **Remove Alarmo:** delete its integration entry, then the files (HACS) and the `alarmo-card` resource. Turn **Test mode** off in Vigie tools › Settings.

## Google Assistant

Do not expose `alarm_control_panel.vigie` to Google. Add an entry of type `google` to `access`: Vigie then creates `alarm_control_panel.vigie_google`, on which "disarm" starts a visit and never disarms ([setup](/ha/vigie/setup/#google-assistant)).
