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
privacy: {switch: switch.living_room_privacy, watch_during: [away, vacation, visit, triggered]}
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
privacy: {watch_during: [disarmed, night, away, vacation, visit, triggered]}
```

**Vigie's own alarm sounds, named by their address:** `/vigie_static/sounds/…` is now `/vigie_alarm_static/sounds/…` (`sounds.alarm.speaker`).

**Settings that do nothing any more:** `person_check.stuck_reset_after`, and a sensor's `stuck_reload`. Vigie ignores them and a save removes them.

### Stricter checks

A save refuses these; an older version accepted them. A configuration that has one still starts, as follows:

| Setting | Refused in a save | What Vigie does with it at a start | Write |
|---|---|---|---|
| `alarm.codes[].code` | A code without quotes, in `secrets.yaml` too | Uses the number YAML reads. **If the code starts with 0, it is another number: the code you type is refused** | `alarm_code: "012345"` |
| Any on/off setting | A text or a number (`"false"`, `0`) | Any text counts as true, even `"false"`; `0` as false | `true` or `false`, without quotes |
| `garden`, `whatsapp` | An empty section (`{}`) | Off | Its settings, or no section |
| `gemini`, `openai` | An empty section, `gemini` without `api_key`, or an empty one beside the other | Off; the other one is used | Its settings, or no section |
| `lights.exclude`, `lights.ignore_automations` | What is not an entity (nor `*suffix`, for `exclude`); `*` alone | `*` leaves out every light; the rest has no effect | `[light.porch, "*_floodlight"]` |
| `zones.<key>` | A key with an accent, or digits only | Uses it; some of its entities may be missing | `entree: {name: Entrée}` |
| `zones.<key>.sirens` | A zone named like another zone's second siren (`hall_2` beside a `hall` with two sirens) | Gives one of the two sirens another name; both sound (2.0.0 lost one) | Another key for the zone |
| `night.sirens_for` | Longer than the siren's own sound, in a house without cameras | The siren stops by itself, sooner | At most `sounds.alarm.….duration` or `length` |
| `messages` | A placeholder with a format or a part of it (`{seconds_left:03d}`, `{who[0]}`) | Says it; Vigie's own words if that fails | `{seconds_left}` |
| `messages` (1.0.0) | A number; `{label}` where the message has none | Says the number; Vigie's own words | A text in quotes, without `{label}` |
| `notifications` | A placeholder with a part of it (`{zone[0]}`) | Sends it; Vigie's own words if that fails | `{zone}` (a format is fine: `{likelihood:.0%}`) |

A zone's key can't be changed in the form: in **Settings › YAML**, write the zone under its new key, and change it in `entry.zone`, `night.zone`, `garden.zone` and the messages' `speakers`.

**Google Home's PIN** (`google_assistant.pin_secret`) is in quotes too in `secrets.yaml`. Without them it works as YAML reads it: another PIN when it starts with 0.

A save also refuses a new code or API key written as a value: write `!secret <key>`. One already there can stay ([Secrets](/ha/vigie/configuration/#editing-the-configuration)).

### Different defaults

- **House privacy is on by default,** and covers every camera, with or without a shutter: private while the alarm is off, and at night too in a `night: "off"` zone (Vigie takes and shows no image of it). After an update, the house privacy switch stays as it was. For a camera that must always watch, set its `watch_during` to every situation, as above.
- **An on/off setting left empty** (`capture:`) takes its default; it meant `false`.
- **`normal_when: away` at night:** the camera stays private when armed at night, until the alarm goes off. 2.0.0 opened its shutter and only left out the move to its normal preset. To have it watch at night, add `night` to its `watch_during`.

### Different behaviour

- **With house privacy off, a camera you closed by hand stays closed until the next arming,** as in 2.0.0. It also opens when you turn house privacy off, or when Home Assistant restarts while armed.
- **A resident coming home no longer stops an alarm that is going off:** someone may be inside. They get a notification with the alarm's buttons, and Vigie disarms once the alarm is over. From armed, or during a countdown, coming home disarms as before.
- **Someone confirmed indoors though no main door opened** gets a countdown of 20 s, not the full `alarm.entry`. Set `alarm.entry_no_door` to the value of `alarm.entry` to keep the full delay.
- **Vigie pings every camera whose integration gives its address,** and tells you when one stops answering while armed. 2.0.0 only watched the cameras with a `ping` entity. A watched camera lost during an alarm is a strong sign, which can start the sirens again. For a camera that sleeps (on battery) or never answers pings, write `ping: false`.
- **During a countdown or an alarm, a camera's person detection with `check: true` is checked by the vision model** before it counts. It was trusted at once. It still is when the model or the camera's image can't be reached. With `check: trust` it needs no check, but it then also sets the alarm off by itself while armed away.
- **A detection that stays on is no longer reset:** `stuck_reload` does nothing any more. While its sensor stays on, a new person isn't noticed. If your camera has this problem, reload its integration with an automation.
- **The `vigie_alarm.privacy` action:** `away` does nothing any more. Without `rooms` or `all`, `on: true` makes every camera Vigie drives private, with house privacy off too.

## After 2.1.0

Nothing to change in your settings. What behaves differently:

- **Summaries rate a stranger higher.** The vision model can't know who a person is, so it no longer calls them a resident. Someone still in the house 2 minutes into an alarm, not disarmed, counts as a possible burglary (about 30 to 50%), someone opening drawers or carrying things as a likely one. The WhatsApp alert groups get these summaries too. If it is you, disarm. A `prompts.summary` of your own is kept as it is.
- **Frigate's video goes to Drive during the incident,** with that of the last `drive.backfill` before it, when Home Assistant can read Frigate's recordings folder (`frigate.files`, the add-on's by default). It takes more room on Drive and on your disk: about 1.3 MB a minute per camera. `frigate: {copy: false}` turns it off, with the clips after the incident.
- **Pictures an outage holds back are sent later,** in `late_<time>.tar.gz` archives, and you get a notification when they are (`drive_back`).

## After 2.2.0

Nothing to change in your settings. What behaves differently:

- **An old image is no longer taken for a live one.** When a camera's `image` is Frigate's, Vigie refuses a still image that stays the same for 5 s, and a check without any live image says "no image", never "nobody". `frozen: false` turns this off for a camera. Give each Frigate camera a [`fallback`](/ha/vigie/frigate/#when-frigate-fails), its own still image: Vigie uses it when Frigate fails.
- **New notifications while armed,** on by default: `frigate_down` and `frigate_back`, `camera_blind` and `camera_sees`. `binary_sensor.vigie_problem` has the matching issues `frigate`, `fallback:<zone>` and `blind:<zone>`: an automation that acts on any problem sees them too.
- **A detection by Frigate is one event** when its sensor is in the zone's `sensors` and `frigate.events` is on: the check's, with Frigate's thumbnail.
- **Home mode is new** (`armed_home`): the alarm armed by hand while you are in and awake ([how it works](/ha/vigie/how-it-works/#alarm-states)). `alarm_control_panel.vigie` now supports it, so dashboards and voice assistants may offer it. The cards show its button only once you add it to their `modes`.
- **`vigie_alarm.trigger` is new:** it sets off a real alarm in any state, disarmed included, for a panic button ([how it works](/ha/vigie/how-it-works/#set-off-by-an-automation)). An alarm set off while disarmed ends with the event `alarm_over`, back to disarmed, without a `disarmed` event, and its `arm_mode` is null.
- **Fire and leaks are new:** give a zone `detectors` and Vigie warns in every alarm state ([Fire and leaks](/ha/vigie/configuration/#fire-and-leaks)). Without one, nothing changes. A camera with `triggered` in its `watch_during` (the default) then leaves privacy for the recording, even while you're home. An automation that sent a smoke or leak detector to `vigie_alarm.trigger` can go.
- **`hide_empty` is new on a zone:** its card leaves the panel while it has nothing to show.
- **What doesn't answer is no longer shown as fine.** The row and sensors cards name the contacts that are unavailable, and Monitoring lists them, with the sirens and cameras, armed or not.

## After 2.3.0

Nothing to change in your settings, unless someone who isn't a Home Assistant admin gets the notifications. What behaves differently:

- **Without internet, person detections can start the countdown.** While you're away with the internet down, the vision model can't check a detection. Three within 45 s now start the countdown, then the alarm ([Without internet](/ha/vigie/how-it-works/#without-internet)). It needs `tamper.internet_ping`. For a camera that often takes a pet for a person, set `offline: record` on its sensor ([settings](/ha/vigie/configuration/#without-internet)); `offline: {enabled: false}` keeps the former behaviour. With a second internet link, set [`offline.ping`](/ha/vigie/configuration/#a-second-internet-link): the model is then still asked when only the main link is cut.
- **During an alarm without internet,** a `person` sensor counts as a sign at once, instead of after the model was waited for.
- **Once the internet is back, a new notification** (`internet_recap`, on by default) says what was detected meanwhile and whether the alarm went off. The vision model checks up to 20 detections of the outage first, which costs what the checks would have.
- **The garden watch without internet** gives its warning at the first detection, and goes no further until the model answers again.
- **A tap on a notification opens the panel on what it is about.** "Alarm over" used to open the Drive folder: it is now a button of the notification. The panel is for admins only: list the other phones in [`notify.without_panel`](/ha/vigie/configuration/#notifications), and theirs still opens Drive.
- **The panel follows your Home Assistant user's language,** French or English.
- **The panel can arm and disarm,** with the same codes as the keypad card.
- **Settings are applied without restarting Home Assistant:** save, then press **Apply now** while the alarm is disarmed ([how](/ha/vigie/configuration/#editing-the-configuration)). The delays and the few other settings that applied as soon as they were saved now wait for it too.

## How long old forms are accepted

An old form, or a value now refused in a save, is accepted at a start for at least **6 months** after the release that replaces it. It is dropped only in a major version (3.0, 4.0…), and this page then says what to change before updating.
