---
title: "Configuring Vigie"
nav-title: "Configuration"
permalink: "/ha/vigie/configuration/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie/docs/configuration.md"
---

Vigie is configured in **Vigie tools › Settings**. The [Quick start](/ha/vigie/#quick-start) gets the alarm running with the few settings it needs. This page then adds the rest of the house, one part at a time.

- [Editing the configuration](#editing-the-configuration)
- [A minimal configuration](#a-minimal-configuration)
- [Zones](#zones)
- [Cameras](#cameras)
- [Presence sensors](#presence-sensors)
- [Sirens](#sirens)
- [Notifications](#notifications)
- [Night mode](#night-mode)
- [Disk use](#disk-use)
- [Other settings](#other-settings)

What each setting changes in Vigie's behaviour: [How it works](/ha/vigie/how-it-works/).

## Editing the configuration

**Vigie tools › Settings** shows the configuration in two ways:

- **Form:** a card per section and a field per setting, with its help, default and limits. The search box keeps the settings whose name or help matches. Type `required` to see only the settings that must be set.
- **YAML:** the whole configuration as one text, each setting with its help as a comment. **Check** tests it, **Save** saves it.

When you save:

- **Vigie checks everything first.** A configuration it refuses is never saved, and the panel names the wrong setting.
- **Settings marked *live* apply at once.** The others wait for the next restart, and a **Restart** button shows.
- **History** keeps the last 20 versions, to go back to one.

**Secrets:** write `!secret <key>` as a value (a code, an API key). The value stays in `secrets.yaml`; Vigie only stores and shows the reference.

**If Vigie refuses its configuration at startup** (after an update, say), the alarm doesn't run. A notification says why, and Settings stays available to fix it.

The examples below are YAML. The form has the same sections and names.

## A minimal configuration

One resident, two rooms. Paste it in **Settings › YAML**, adapt the entity ids, then **Check** and **Save**:

```yaml
alarm:
  codes:
    - {name: Me, code: !secret alarm_code}
notify:
  targets: [notify.mobile_app_my_phone]
language: en                        # en or fr
tts: {entity: tts.google_translate_en_com}

zones:
  living_room:
    contacts:
      - {entity: binary_sensor.front_door, name: Front door, main: true}   # starts the countdown
      - {entity: binary_sensor.living_room_window, name: Window}          # rings at once when away
    sirens: [siren.living_room]
    speakers: [{entity: media_player.living_room, volume: 0.6}]
  bedroom:
    night: "off"                    # someone sleeps here: no siren at night

entry: {zone: living_room}          # its speakers greet whoever comes in
arming: {residents: [person.me]}    # arms when you leave, disarms when you're back
```

A fuller example: [`vigie.example.yaml`](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/vigie.example.yaml).

## Zones

A zone is a place in the house, usually a room. Everything Vigie watches or controls belongs to a zone:

| In a zone | What for |
|---|---|
| `area` | The Home Assistant area of the room. Its entities are suggested first, and its lights are turned off during an alarm |
| `contacts` | Doors and windows. `name` is said in the messages. `main: true` marks a main door: it starts the countdown; the others ring at once while away |
| `camera` | Where Vigie looks: [Cameras](#cameras) |
| `sensors` | What detects someone: [Presence sensors](#presence-sensors) |
| `sirens` | [Sirens](#sirens) |
| `speakers` | Speakers for the spoken messages, each with its volume |
| `night` | At night: `full` (sirens and checks, the default), `check` (checks only), `"off"` (someone sleeps here) |

At least one contact in the house must be a main door. The zone's key (`living_room`) names its entities and its capture folder, so it can't be changed once the zone is added.

## Cameras

```yaml
zones:
  living_room:
    camera:
      image: camera.living_room_snapshot        # a fast still image: any camera.* entity
      hd: camera.living_room_hd                 # optional: one HD frame from the stream
      ping: binary_sensor.ping_living_room_cam  # optional: notices the camera going offline
```

- Only `image` is required. Without `hd`, the checks and the evidence use the still images.
- **Slow or fast camera:** the timeouts suit Tapo cameras (a still image in about 0.2 s, an HD frame in about 2.5 s). Change them with `timeouts: {direct, hd, hd_hold}`, in seconds.
- **A camera that uploads its own clips by FTP** (a doorbell): `recordings: /media/doorbell` reads a Reolink layout; `recordings: {path, folders, time}` describes another one.

## Presence sensors

A zone's `sensors` detect someone in it: a PIR motion sensor, a camera's own motion or person detection, a doorbell. Any `binary_sensor` works.

```yaml
zones:
  living_room:
    sensors:
      - {entity: binary_sensor.living_room_pir, kind: motion, check: true}       # the camera confirms first
      - {entity: binary_sensor.living_room_person, kind: person, check: trust}   # believed at once
```

`check` decides what a detection does while you're away:

| `check:` | A detection | Needs |
|---|---|---|
| `true` | is confirmed on the zone's camera by the vision model, then starts the countdown | a camera and a vision model |
| `trust` | starts the countdown at once. Cheap cameras fire on shadows, rain and pets: expect false alarms | a camera |
| `record` | sends pictures and a notification, never an alarm | a camera |
| `false` (default) | only leaves a mark on the zone's timeline | nothing |

- **`kind`:** `motion` (the default) or `person`. Once the alarm is going off, a `person` sensor counts as a sign that someone is inside; a `motion` one is checked by the vision model first.
- **`event_only: true`:** for a sensor that is `unavailable` until its first detection (some cameras' ONVIF sensors). Vigie then treats `unavailable` as "nothing detected".

With a vision model, add its section ([setup](/ha/vigie/setup/#gemini-vision-model)); a local model works too ([setup](/ha/vigie/setup/#an-openai-compatible-or-local-model)):

```yaml
gemini:
  api_key: !secret gemini_api_key
  fast: [gemini-3.5-flash-lite]
  strong: [gemini-3.5-flash]
```

## Sirens

A zone's `sirens` can be:

- **`siren.*` entities** (the simplest): any Home Assistant siren. Their tone, volume and duration are in `sounds.alarm.siren`.
- **Zigbee2MQTT sirens** exposed as separate entities: the NEO NAS-AB02B2 is found from `switch.<id>_alarm`. For another model, name its entities: `{entity: switch.…, duration: number.…, melody: select.…, volume: select.…}`.
- **A speaker playing an alarm sound** (`media_player.*`), with the sound files that ship with Vigie. Useful for a camera with a speaker, whose own siren often can't be held on.

## Notifications

```yaml
notify:
  targets: [notify.mobile_app_my_phone, notify.mobile_app_partner_iphone]
  critical: true      # iOS: alarm notifications ring through silent mode
```

Each notification goes to every target, with the right fields for Android and iOS, so one list works for both:

| Level | For | Android | iOS |
|---|---|---|---|
| alarm | the countdown, a person seen, a likely burglary | alarm channel: loud, through Do Not Disturb | critical alert with `critical: true`, else time-sensitive |
| important | a camera or siren offline, the garden watch, contacts bypassed at arming | high priority | time-sensitive |
| info | disarmed, the internet lost, a detection only recorded | default | default |
| low | the sirens muted | low priority | passive |

- **Android:** give the `alarm_stream` channel a loud sound in the Companion app's notification settings.
- **iOS:** allow the app's critical alerts.
- **A `script.*` target** receives `title`, `message` and `data`, to route notifications your own way.

## Night mode

```yaml
night:
  at: "22:00"        # armed night at this time if someone is home
  wake_at: "07:00"   # disarmed in the morning
  zone: bedroom      # optional: where someone sleeps
```

At night every contact starts the countdown, since you may be the one opening a window.

- **`night.zone`** is where the night messages are said ("Kitchen window open, night alarm"), on its speakers. Without one, nobody hears a warning at night: the phones still get the countdown notification.
- **A zone's `night`** decides whether its sirens ring at night: `"off"` where someone sleeps.

## Disk use

The cameras are captured all the time, so an incident has the pictures from before the countdown.

| | Default | Disk |
|---|---|---|
| Capture | an image every 10 s, an HD frame every 20 s | about 50 MB an hour per camera |
| Kept | every image for 1 h, then one per 30 min up to 24 h | about 60 MB per camera in all |
| Events and incidents | their pictures, 45 days | depends on how many |
| Visits | their capture, 15 days | |

- **More costs disk fast:** a day of every image (`retention.full: 86400`) is about 1.2 GB per camera.
- **To use less:** shorten `retention`, or capture less often (`capture`).
- **To stop capturing a camera at some moments,** use its privacy settings (`camera.privacy`): a camera with its shutter closed isn't captured.

The **Monitoring** tab of Vigie tools shows what each category takes.

## Other settings

Each one has its help and default in the editor. Unknown keys are refused, so a typo never goes unnoticed.

| Section | What it sets | More |
|---|---|---|
| `alarm` | Exit and entry delays, how long the alarm rings, the codes. A code with `visitor: true` starts a visit instead of disarming | [Visits](/ha/vigie/modes/#visits) |
| `language` | `en` or `fr`: notifications, WhatsApp, entity names, the journal, the spoken messages' defaults | |
| `messages` | Any spoken message, reworded | |
| `entry` | The entry zone and its `warnings` before the end of the countdown (one minute and 30 s by default) | |
| `sounds` | How each kind of siren sounds for the alarm, and the entry chime | [Sirens](#sirens) |
| `triggered` | The alarm going off: how long the sirens last after the last sign, the voice message's rhythm | [The alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off) |
| `blinds` | A cover closed when the alarm goes off | |
| `arming` | `residents`: arms when the last one leaves, disarms when one comes back | [Arming](/ha/vigie/how-it-works/#arming-and-disarming) |
| `visitors` | Visitors' devices, how long a visit lasts, the visitor card | [Visits](/ha/vigie/modes/#visits) |
| `garden` | The garden watch: its zone, floodlight and delays. No section, no garden watch | [The garden](/ha/vigie/how-it-works/#the-garden) |
| `lights` | Lights never turned off during an alarm (floodlights, decorations) | |
| `entrance_light` | A light turned on when someone comes in after dark | |
| `prompts` | What the vision model is told: `household` (who may come in, pets) and each zone's `note` | |
| `gemini` or `openai` | The vision model | [Setup](/ha/vigie/setup/#gemini-vision-model) |
| `person_check`, `summary` | How sure the vision model must be, and how often the incident summaries come | [The person check](/ha/vigie/how-it-works/#the-person-check) |
| `drive` | Off-site copies on Google Drive | [Setup](/ha/vigie/setup/#google-drive-off-site-copies) |
| `whatsapp` | Alert groups and visitor chats | [WhatsApp](/ha/vigie/whatsapp/) |
| `google_assistant` | Arming and disarming by voice | [Google Assistant](/ha/vigie/modes/#google-assistant) |
| `vacation` | The presence simulation | [Presence simulation](/ha/vigie/modes/#presence-simulation) |
| `tamper` | When a lost camera or internet counts as tampering | [Tampering](/ha/vigie/how-it-works/#tampering) |
| `capture`, `retention`, `storage` | How often cameras are captured, how long pictures are kept, where | [Disk use](#disk-use) |
| `panel` | The timelines' default length, an action called after each save | |
