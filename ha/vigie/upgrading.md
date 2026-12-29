---
title: "Upgrading Vigie"
nav-title: "Upgrading"
permalink: "/ha/vigie/upgrading/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/upgrading.md"
---

What to do after an update, and what changes in your configuration.

- [In short](#in-short)
- [From 1.x to 2.0](#from-1x-to-20)
- [After 2.0.0](#after-200)
  - [Old forms, still accepted](#old-forms-still-accepted)
  - [Stricter checks](#stricter-checks)
  - [Different defaults](#different-defaults)
  - [Different behaviour](#different-behaviour)
- [After 2.1.0](#after-210)
- [After 2.2.0](#after-220)
- [After 2.3.0](#after-230)
- [After 2.4.0](#after-240)
  - [Who can come in](#who-can-come-in)
  - [Settings renamed or merged](#settings-renamed-or-merged)
  - [Settings that are gone](#settings-that-are-gone)
  - [Test mode](#test-mode)
  - [The entrance light](#the-entrance-light)
  - [What else behaves differently](#what-else-behaves-differently)
- [After 2.5.0](#after-250)
- [How long old forms are accepted](#how-long-old-forms-are-accepted)

## In short

**From 2.0.0 on, the alarm that ran before an update runs after it.** (From 1.x, you add Vigie once more: [see below](#from-1x-to-20).) Vigie converts the old forms of your settings, and starts with what an older version accepted.

When something is to be changed, Vigie says it in three places: a notification, the top of **Vigie tools › Settings**, and Home Assistant's log. Each line names the setting and what to write instead. It never shows a value.

- **An old form** (*replaced by…*): press **Save the new forms**, or save any other change. Vigie writes the new form.
- **A value to fix** (a code without quotes, an empty section…): the alarm runs, but Vigie refuses every save until it is fixed. The refusal says how. When there are several, fix them all, then save once, in the form or in the YAML.
- **Something in `secrets.yaml`:** fix it there, then restart Home Assistant.

## From 1.x to 2.0

2.0.0 changes the integration's domain from `vigie` to `vigie_alarm`, as another integration already uses `vigie`. Home Assistant sees a new integration, so you add it once more. **The alarm is off between steps 1 and 4.**

1. In **Settings › Devices & services**, delete the **Vigie** entry. Your configuration and your journal stay on the disk. If you skip this step, the new entities are named `alarm_control_panel.vigie_2`, and so on.
2. Update Vigie in HACS. It goes in `custom_components/vigie_alarm/`. Remove `custom_components/vigie/` if it is still there.
3. Restart Home Assistant.
4. In **Settings › Devices & services**, choose **Add integration › Vigie**. Vigie finds its configuration and its journal under their old names (`.storage/vigie.config`, `.storage/vigie.journal`) and takes them over. The alarm starts.
5. Change the names in your automations, scripts and dashboards:

| | 1.x | 2.0 |
|---|---|---|
| Actions | `vigie.*` | `vigie_alarm.*` |
| Bus event | `vigie_event` | `vigie_alarm_event` |
| Cards | `custom:vigie-keypad-card`, `custom:vigie-row-card`, `custom:vigie-sensors-card` | `custom:vigie-alarm-keypad-card`, `custom:vigie-alarm-row-card`, `custom:vigie-alarm-sensors-card` |
| The panel's address | `/vigie` | `/vigie_alarm` |

The entities keep their names (`alarm_control_panel.vigie`, `event.vigie`…).

## After 2.0.0

### Old forms, still accepted

Vigie converts them each time it starts, and a save writes the new form. When a setting is there under both its old and its new key, the new one wins; the old one only fills in what the new one leaves out.

**The countdown's warnings** (1.0.0's form): `entry.warnings`, `messages.last60` and `messages.last30` are now in `messages.entry_warning`.

```yaml
# before
entry:
  zone: living_room
  warnings:
    - {before: 60, message: "One minute before the siren."}
# after
entry: {zone: living_room}
messages:
  entry_warning:
    before:
      - {before: 60, text: "One minute before the siren."}
```

`warnings: []` (none) becomes `entry_warning: {enabled: false}`.

**A camera's privacy:** `drive` is now `auto`, and `normal_when` is now `watch_during`, the list of the situations when the camera watches ([Camera privacy](/ha/vigie/configuration/#camera-privacy)).

```yaml
# before
privacy: {switch: switch.living_room_privacy, normal_when: away}
# after
privacy: {switch: switch.living_room_privacy, watch_during: [away, vacation, visit]}
```

```yaml
# before: something else moves the shutter
privacy: {switch: switch.living_room_privacy, drive: false}
# after
privacy: {switch: switch.living_room_privacy, auto: false}
```

```yaml
# before: never private
privacy:
# after
privacy: {watch_during: [disarmed, home_and_night, away, vacation, visit]}
```

**Vigie's own alarm sounds, named by their address:** `/vigie_static/sounds/…` is now `/vigie_alarm_static/sounds/…` (`sounds.alarm.speaker`).

**Settings that do nothing any more:** `person_check.stuck_reset_after`, a sensor's `stuck_reload`. Vigie ignores them and a save removes them. Those that went later: [After 2.4.0](#after-240).

### Stricter checks

A save refuses these; an older version accepted them. A configuration that has one still starts, as follows:

| Setting | Refused in a save | What Vigie does with it at a start | Write |
|---|---|---|---|
| `access[].code` (before: `alarm.codes`) | A code without quotes, in `secrets.yaml` too | Uses the number YAML reads. **If the code starts with 0, it is another number: the code you type is refused** | `alarm_code: "012345"` |
| Any on/off setting | A text or a number (`"false"`, `0`) | Any text counts as true, even `"false"`; `0` as false | `true` or `false`, without quotes |
| `garden`, `whatsapp` | An empty section (`{}`) | Off | Its settings, or no section |
| `gemini`, `openai` | An empty section, `gemini` without `api_key`, or an empty one beside the other | Off; the other one is used | Its settings, or no section |
| `lights.exclude`, `lights.ignore_automations` | What is not an entity (nor `*suffix`, for `exclude`); `*` alone | `*` leaves out every light; the rest has no effect | `[light.porch, "*_floodlight"]` |
| `zones.<key>` | A key with an accent, or digits only | Uses it; some of its entities may be missing | `entree: {name: Entrée}` |
| `zones.<key>.sirens` | A zone named like another zone's second siren (`hall_2` beside a `hall` with two sirens) | Gives one of the two sirens another name; both sound (2.0.0 lost one) | Another key for the zone |
| `home_and_night.sirens_for` (before: `night.sirens_for`) | Longer than the siren's own sound, in a house without cameras | The siren stops by itself, sooner | At most `sounds.alarm.….duration` or `length` |
| `messages` | A placeholder with a format or a part of it (`{seconds_left:03d}`, `{who[0]}`) | Says it; Vigie's own words if that fails | `{seconds_left}` |
| `messages` (1.0.0) | A number; `{label}` where the message has none | Says the number; Vigie's own words | A text in quotes, without `{label}` |
| `notifications` | A placeholder with a part of it (`{zone[0]}`) | Sends it; Vigie's own words if that fails | `{zone}` (a format is fine: `{likelihood:.0%}`) |

A zone's key can't be changed in the form: in **Settings › YAML**, write the zone under its new key, and change it in `entry.zone`, `night.zone`, `garden.zone` and the messages' `speakers`.

**Google Home's PIN** (the `code` of type `google`) is in quotes too in `secrets.yaml`. Without them it works as YAML reads it (another PIN when it starts with 0), and a save refuses it. A PIN that isn't in `secrets.yaml`, isn't 4 to 8 digits or is a keypad code is refused in a save too; at a start the alarm runs, and Google's commands are refused.

A save also refuses a new Gemini or OpenAI key written as a value: write `!secret <key>`. One already there can stay ([Secrets](/ha/vigie/configuration/#editing-the-configuration)).

### Different defaults

- **House privacy is on by default,** and covers every camera, with or without a shutter: private while the alarm is off, and at night too in a `night: "off"` zone (Vigie takes and shows no image of it). After an update, the house privacy switch stays as it was. For a camera that must always watch, set its `watch_during` to every situation, as above.
- **An on/off setting left empty** (`capture:`) takes its default; it meant `false`.
- **`normal_when: away` at night:** the camera stays private when armed at night, until the alarm goes off. 2.0.0 opened its shutter and only left out the move to its normal preset. To have it watch at night, add `home_and_night` to its `watch_during`.

### Different behaviour

- **With house privacy off, a camera you closed by hand stays closed until the next arming,** as in 2.0.0. It also opens when you turn house privacy off, or when Home Assistant restarts while armed.
- **A resident coming home no longer stops an alarm that is going off:** someone may be inside. They get a notification with the alarm's buttons, and Vigie disarms once the alarm is over. From armed, or during a countdown, coming home disarms as before.
- **Someone confirmed indoors though no main door opened** gets a countdown of 20 s, not the full `alarm.entry`. Set `alarm.entry_no_door` to the value of `alarm.entry` to keep the full delay.
- **Vigie pings every camera whose integration gives its address,** and tells you when one stops answering while armed. 2.0.0 only watched the cameras with a `ping` entity. A watched camera lost during an alarm is a strong sign, which can start the sirens again. For a camera that sleeps (on battery) or never answers pings, write `ping: false`.
- **During a countdown or an alarm, a camera's person detection with `check: ai` (before: `true`) is checked by the vision model** before it counts. It was trusted at once. It still is when the model or the camera's image can't be reached. With `check: trust` it needs no check, but it then also sets the alarm off by itself while armed away.
- **A detection that stays on is no longer reset:** `stuck_reload` does nothing any more. While its sensor stays on, a new person isn't noticed. If your camera has this problem, reload its integration with an automation.
- **The `vigie_alarm.privacy` action:** `away` does nothing any more. Without `rooms` or `all`, `on: true` makes every camera Vigie drives private, with house privacy off too.

## After 2.1.0

Nothing to change in your settings. What behaves differently:

- **Summaries rate a stranger higher.** The vision model can't know who a person is, so it no longer calls them a resident. Someone still in the house 2 minutes into an alarm, not disarmed, counts as a possible burglary (about 30 to 50%), someone opening drawers or carrying things as a likely one. The WhatsApp alert groups get these summaries too. If it is you, disarm. A `prompts.summary` of your own is kept as it is.
- **Frigate's video goes to Drive during the incident,** with that of the last `drive.backfill` before it, when Home Assistant can read Frigate's recordings folder (`frigate.files`, the add-on's by default). It takes more room on Drive and on your disk: about 1.3 MB a minute per camera. `frigate: {copy: false}` turns it off, with the clips after the incident.
- **Pictures an outage holds back are sent later,** in `late_<time>.tar.gz` archives, and you get a notification when they are.

## After 2.2.0

Nothing to change in your settings. What behaves differently:

- **An old image is no longer taken for a live one.** When a camera's `image` is Frigate's, Vigie refuses a still image that stays the same for 5 s, and a check without any live image says "no image", never "nobody". `frozen: false` turns this off for a camera. Give each Frigate camera a [`fallback`](/ha/vigie/frigate/#when-frigate-fails), its own still image: Vigie uses it when Frigate fails.
- **New notifications while armed,** on by default: `frigate_down` and `camera_blind`, each followed by one when it is over. `binary_sensor.vigie_problem` has the matching issues `frigate`, `fallback:<zone>` and `blind:<zone>`: an automation that acts on any problem sees them too.
- **A detection by Frigate is one event** when its sensor is in the zone's `sensors` and `frigate.events` is on: the check's, with Frigate's thumbnail.
- **Home mode is new** (`armed_home`): the alarm armed by hand while you are in and awake ([how it works](/ha/vigie/how-it-works/#alarm-states)). `alarm_control_panel.vigie` now supports it, so dashboards and voice assistants may offer it. The cards show its button only once you add it to their `modes`.
- **`vigie_alarm.trigger` is new:** it sets off a real alarm in any state, disarmed included, for a panic button ([how it works](/ha/vigie/how-it-works/#set-off-by-an-automation)). An alarm set off while disarmed ends with the event `alarm_over`, back to disarmed, without a `disarmed` event, and its `arm_mode` is null.
- **Fire and leaks are new:** give a zone `detectors` and Vigie warns in every alarm state ([Fire and leaks](/ha/vigie/configuration/#fire-and-leaks)). Without one, nothing changes. The cameras then leave privacy for the recording, even while you're home. An automation that sent a smoke or leak detector to `vigie_alarm.trigger` can go.
- **`hide_empty` is new on a zone:** its card leaves the panel while it has nothing to show.
- **What doesn't answer is no longer shown as fine.** The row and sensors cards name the contacts that are unavailable, and Monitoring lists them, with the sirens and cameras, armed or not.

## After 2.3.0

Nothing to change in your settings, unless someone who isn't a Home Assistant admin gets the notifications. What behaves differently:

- **Without internet, person detections can start the countdown.** While you're away with the internet down, the vision model can't check a detection. Three within 45 s now start the countdown, then the alarm ([Without internet](/ha/vigie/how-it-works/#without-internet)). It needs [an internet ping](/ha/vigie/configuration/#internet). For a camera that often takes a pet for a person, set `offline: record` on its sensor ([settings](/ha/vigie/configuration/#without-internet)); `offline: {enabled: false}` keeps the former behaviour. With a second internet link, set [`internet.main_link`](/ha/vigie/configuration/#a-second-internet-link) beside `internet.ping`: the model is then still asked when only the main link is cut.
- **During an alarm without internet,** a `person` sensor counts as a sign at once, instead of after the model was waited for.
- **Once the internet is back, a new notification** (`internet_recap`, on by default) says what was detected meanwhile and whether the alarm went off. The vision model checks up to 20 detections of the outage first, which costs what the checks would have.
- **The garden watch without internet** gives its warning at the first detection, and goes no further until the model answers again.
- **A tap on a notification opens the panel on what it is about.** "Alarm over" used to open the Drive folder: it is now a button of the notification. The panel is for admins only: list the other phones in [`notify.without_panel`](/ha/vigie/configuration/#notifications), and theirs still opens Drive.
- **The panel follows your Home Assistant user's language,** French or English.
- **The panel can arm and disarm,** with the same codes as the keypad card.
- **Settings are applied without restarting Home Assistant:** [how](/ha/vigie/configuration/#editing-the-configuration). The delays and the few other settings that applied as soon as they were saved now wait for it too.

## After 2.4.0

Vigie converts the settings below each time it starts, and a save writes the new forms: **Save the new forms**, in **Vigie tools › Settings**, does it for all of them. One to do by hand before you update: [the entrance light](#the-entrance-light), if you used it.

### Who can come in

It is now one list, `access` ([Who can come in](/ha/vigie/configuration/#who-can-come-in)). It replaces `alarm.codes`, `arming.residents`, `visitors.devices` and `google_assistant`. The rest of `visitors` is now `visits`.

```yaml
# before
alarm: {entry: 60, codes: [{name: Alice, code: !secret alarm_code}, {name: Cleaner, code: !secret cleaner_code, visitor: true}]}
arming: {residents: [person.alice], leave_after: 60}
visitors: {devices: {device_tracker.cleaner_phone: Cleaner}, card: true}
google_assistant: {pin_secret: google_alarm_pin}
# after
access:
  - {name: Alice, type: resident, code: !secret alarm_code, presence: person.alice}
  - {name: Cleaner, type: visitor, code: !secret cleaner_code, presence: [device_tracker.cleaner_phone]}
  - {name: Google, type: google, code: !secret google_alarm_pin}
alarm: {entry: 60}
arming: {leave_after: 60}
visits: {card: true}
```

A resident is named after their entity (`person.anna_lee`: Anna Lee). Only exactly the same name makes one entry: someone whose code has another name gets two, one with the code and one with the presence. Both work; put them together when you like.

### Settings renamed or merged

| Before | Now |
|---|---|
| `night.sirens_for` | `home_and_night.sirens_for`: it was already home mode's too |
| `alarm.entry_night` | `alarm.entry_home_and_night` |
| `messages.night_intrusion` | `messages.home_and_night_intrusion` |
| `night` in a camera's `watch_during` | `home_and_night` |
| A zone's `night: check` | `night: silent` |
| A sensor's `check: true` | `check: ai` (`false` is written `"off"`, and both are accepted) |
| A zone's `check: false` | `camera.alarm: false` |
| A zone's `summary: false` | `camera.alarm: false` leaves a camera out of the checks and the summaries, both together. **Alone, `summary: false` does nothing any more:** the camera is then in the summaries |
| `tamper.internet_ping` | `internet.ping`; with a second link, `internet.main_link` |
| `offline.ping` | `internet.ping` |
| `tamper.internet_lost_after`, `offline.after` | `internet.lost_after`, one delay for both. When both are set, `tamper.internet_lost_after` is kept |
| `notifications.bypassed`, `cameras_down`, `sirens_down`, `sensors_weak` | `notifications.armed_problems`: one notification at arming, a line for each thing wrong. Off if the four were off, and sent to the `targets` of `bypassed`; words of your own are not kept |

With a second internet link:

```yaml
# before
tamper: {internet_ping: binary_sensor.main_link, internet_lost_after: 30}
offline: {ping: binary_sensor.internet, after: 60}
# after
internet: {main_link: binary_sensor.main_link, ping: binary_sensor.internet, lost_after: 30 s}
```

**Look at `internet.lost_after` then:** it must be longer than the switch from one link to the other ([A second internet link](/ha/vigie/configuration/#a-second-internet-link)). Vigie can also ping by itself: write an address instead of the sensor (`ping: 8.8.8.8`).

**Durations are written with their unit:** `30 s`, `20 min`, `4 h`, `45 d`. A plain number still works, in the unit it had.

**New defaults,** for what you left out:

- **`entry.zone`** is the zone of the main doors.
- **A camera whose `image` is Frigate's** has `separate_queues` on, and shows its live video in the panel (`live: image`). `live: captures` shows Vigie's images, as before.

### Settings that are gone

Vigie ignores them, and a save removes them.

| Gone | What happens instead |
|---|---|
| `triggered` in a camera's `watch_during` | A camera always watches during an alarm, a fire or a leak. **One that didn't have it now does.** To keep a camera private even then: `auto: false`, and close it yourself |
| `triggered.strong_sustain` | Twice `triggered.sustain`: 10 min by default, as before |
| `triggered.siren_refresh` | Vigie works it out from the sirens' own durations |
| `garden.siren_short` | The spoken warning comes first, then the siren after `garden.level2_after` |
| `garden.trigger` | Put that sensor in the garden's zone, with `check: trust`. **Until you do, it no longer starts the garden watch** |
| `person_check.trusted_notify_every` | Always 2 min |
| `visits.off_after` | A visitor's phone on the Wi-Fi counts as activity: the visit ends `visits.idle` after it left |
| `whatsapp.visit_minutes`, `visit_max_minutes` | A visit asked for without a duration is of 1 h, longer while there is activity; `visits.max` is the most, for every visit |
| `notifications.camera_back`, `camera_sees`, `siren_back`, `contacts_back`, `frigate_back`, `drive_back`, `whatsapp_up` | "It is back" follows the setting of its loss (`camera_lost`, `camera_blind`…): the same phones, and none when the loss is off |
| `notifications.armed_quiet`, `silent_started` | The panel's top bar says that test mode is on |
| `entrance_light` | [An automation](#the-entrance-light) |

**Refused in a save,** and accepted at a start:

| Setting | What Vigie does with it at a start | Write |
|---|---|---|
| An `access[].stay` longer than `visits.max` | The visit ends at `visits.max` | A shorter `stay`, or a longer `visits.max` |
| `check: ai` on a sensor whose camera has `alarm: false` | The same as before | Another `check`, or `alarm: true` |

### Test mode

[It](/ha/vigie/modes/#test-mode) replaces the switches made for testing: **Sounds**, **Loud camera alarm sound**, the silent alarm and the rehearsal, which is now the **test alarm**. Vigie converts what you had:

| Before | After |
|---|---|
| Sounds on | Test mode off. The camera speakers always play the loud file then, even if you had chosen the quiet one |
| Sounds off | Test mode on, with the voice only: the same noise as before, for a fire too |

- **A test alarm and simulated events need test mode.** `vigie_alarm.test_alarm` and `vigie_alarm.simulate` are refused without it. A test alarm now makes test mode's noise: it was always silent. Choose "No noise" to keep it so.
- **The notifications of a simulated event are marked 🧪.**
- **These names are gone, with nothing kept of the old ones.** If one of your automations or dashboards uses them, change it:

| Gone | Instead |
|---|---|
| `switch.vigie_sounds` | `switch.vigie_test_mode`, its opposite, with the attribute `noise` |
| `switch.vigie_silent_alarm`, `vigie_alarm.silent` | Nothing: the silent alarm is gone. Disarm, or start a visit |
| `binary_sensor.vigie_silent_alarm` (on during a visit) | The attributes `visit` and `visit_until` of `alarm_control_panel.vigie` |
| `vigie_alarm.drill` | `vigie_alarm.test_alarm`, with the same fields |
| The event `rehearsal`, and `rehearsal` in every event and on `alarm_control_panel.vigie` | `test_alarm` |
| `silent` in every event | Nothing |
| `sounds_on` in every event | `test_mode`, and the switch's `noise` |

- **"It's a visitor" replaces "Silence the house"** on the alarm's notifications: a visit starts, which stops the alarm and leaves the house armed.
- **The notification "Alarm on without sirens" (`armed_quiet`) is gone.** The panel's top bar says that test mode is on.

### The entrance light

Vigie no longer turns a light on when a main door opens after dark: `entrance_light` does nothing. If you used it, copy [the recipe](/ha/vigie/automations/#recipes) and put your door and your light in it, before you update.

### What else behaves differently

- **Every visit ends by itself,** `visits.max` (4 h) after it started at the latest. The panel's visitor mode had no end, and one from WhatsApp could last 24 h. For longer visits, raise `visits.max`.
- **A visit is started from the panel's alarm window,** with **Start a visit**, while armed: 1 h, longer while there is activity. "Visitor mode" is gone from the settings.
- **Settings are applied while armed too.** **Save and apply** does both; when the alarm is on, it asks first, then comes back as it was after a few seconds ([when it can't](/ha/vigie/configuration/#editing-the-configuration)).
- **The settings have names,** in French or English; hover one for its code name, the YAML's. The rarely used ones are under **Advanced**.
- **The Overview and Monitoring show the same list** of what is wrong now.
- **When a camera is cut during an alarm, the spoken message is another one:** "You have been filmed. The pictures are already online." It no longer says that the tampering was noticed.
- **The alarm with people home has one set of rules,** at night and in home mode:
  - **The blinds are left open,** as people may need to get out. They were closed.
  - **"Tell the alert groups now" is on its notifications.** The WhatsApp groups are still never told by themselves then.
  - **In home mode, no zone is spared:** the cameras of `night: "off"` zones are checked too, and `tamper` is said in the entry zone only.
- **A panic button (`vigie_alarm.trigger`) sets off that same alarm.** Armed, it is the alarm of the mode; disarmed, home mode's. With people home, the sirens now ring once for `home_and_night.sirens_for` (3 min) instead of as long as there are signs, a message is said, and the alert groups are told by the notification's button instead of by themselves. During a visit while armed away, the alarm is the away one: blinds closed and lights off. While the alarm already goes off, at night too, the action does nothing.
- **While the alarm goes off, a camera is checked in one way.** A detection of a `check: ai` sensor brings its camera's next check forward, instead of starting a person check beside it. For your automations: it is no longer followed by `check_result` or `llm_unavailable` then, but by `round_person` if someone is seen. "Person detected" is for before the alarm, "Person seen" for during it: if you turned one of them off or gave it its own recipients (`person_detected`, `person_seen`), look at the other. A camera with `alarm: false` is never sent to the model during an alarm, even when a sensor of its zone detects someone.
- **Frigate's video of an incident is kept once.** Its files of about 10 s stay, and are kept without Drive too. The clips of 5 min that came after the incident, with the same video, are only made for a camera whose files Vigie can't read (Frigate on another machine).
- **The panel shows every image, SD and HD,** live and in the past. The HD button, which was on, is gone.
- **The panel's ◀ ▶ step from picture to picture,** and the new ⏮ ⏭ at the ends of a timeline from event to event ([how](/ha/vigie/panel/#on-a-cameras-picture)). The arrows button is gone. With the keyboard: ← →, and Shift for the events.
- **The alarm codes and WhatsApp's keys can be written as they are,** without `!secret` ([Secrets](/ha/vigie/configuration/#editing-the-configuration)).
- **Google's PIN always goes through the codes' check:** a wrong one is in the journal and notified, and five in a row lock every code for 2 minutes. Before, only with a `google: true` code.
- **The cameras' losses share a notification,** and so do the sirens'. A camera that comes and goes sounds once, then only updates it ([Tampering](/ha/vigie/how-it-works/#tampering)). `tamper.group_for: 0 s` gives each its own again.
- **New notification,** on by default: `contact_tampered` (a contact's own tamper switch, while armed). The one at arming also names the sensors with a low battery, an open case or no sign of life ([Sensor health](/ha/vigie/configuration/#sensor-health)).
- **The `tamper` event has a new `what`:** `case`, a contact's case opened (`lost: true`) or closed.
- **Vigie has entries in Home Assistant's Repairs,** and a [diagnostics download](/ha/vigie/panel/#repairs-and-diagnostics).
- **A silent call for help is new** (`duress`, `access[].duress_code`, `vigie_alarm.duress`): off until you say who is told ([how to set it up](/ha/vigie/configuration/#a-silent-call-for-help)).

## After 2.5.0

- **Vigie asks Frigate itself, no longer with the login of Frigate's integration.** If a camera has `frigate`, set [Frigate's address](/ha/vigie/frigate/#3-configure-vigie): **Vigie tools › Settings › Pictures and storage › Frigate**, the same as the integration's (with the add-on, `http://ccab4aaf-frigate:5000`). Until then, the Overview and Repairs say so, and these are missing: stills of the footage, `frigate.events`, the missing footage in camera health, and the clips of a Frigate on another machine. The video plays, incidents keep their files and recording pauses in privacy as before.
- **Set each camera's address** (`camera.host`): **Vigie tools › Settings**, in its zone. Vigie used to look for it in the settings of the camera's integration, and no longer does. Until then, Vigie doesn't ping the camera: **its loss isn't noticed** (the Overview and Repairs say so), unless `camera.ping` names a sensor. With such a sensor, only the ping times are missing from the camera's health.
- **With several Frigates,** Vigie asks one of them only ([Variations](/ha/vigie/frigate/#variations)).
- **The purge only deletes the files Vigie wrote.** It used to delete every old file in `storage.root`. If something else puts files there, clean them up yourself from now on.
- **The default picture folder is `/media/vigie_alarm`,** for a new installation. Yours doesn't change: if you had left the default, `/media/cameras` is now written in your settings (`storage.root`).
- **Changing `storage.root` moves Vigie's files** to the new folder, on the same disk ([Disk use](/ha/vigie/configuration/#disk-use)). They used to stay in the old one, out of the panel.
- **The pictures of person checks and door openings are in `<storage.root>/events/<day>/`.** They were loose in the folder; those there are moved at the first start.
- **A camera's own clips (`camera.recordings`) are copied into Vigie's folder,** `<storage.root>/clips/`, and the camera's files are no longer touched. `reindex: true` only rewrites Vigie's copy.
  - **If the camera uploads inside `storage.root`,** the purge deleted its clips. It no longer does, so that folder grows. Repairs asks you to choose: `files: move`, and Vigie takes each new clip and deletes it after `retention.recordings`; or `files: copy`, and you clean the folder up ([Cameras](/ha/vigie/configuration/#cameras)).
  - **The clips already there** stay in the camera's folder in both cases. Vigie copies those it still shows, an incident's older ones included, a minute after it starts. Once the journal says so ("copied into Vigie's folder"), you can delete everything that was in the camera's folder.
- **"Mark closed" is gone,** from the panel and as the action `vigie_alarm.mark_closed`: remove it from your automations. It showed as closed a door whose "closed" message was lost, but Vigie could then miss its next opening. Instead, open and close the door once: its sensor reports both again.

## How long old forms are accepted

An old form, or a value now refused in a save, is accepted at a start for at least **6 months** after the release that replaces it. It is dropped only in a major version (3.0, 4.0…), and this page then says what to change before updating.
