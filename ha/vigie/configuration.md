---
title: "Configuring Vigie"
nav-title: "Configuration"
permalink: "/ha/vigie/configuration/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/configuration.md"
---

Vigie is configured in **Vigie tools › Settings**. The [Quick start](/ha/vigie/#quick-start) gets the alarm running with the few settings it needs. This page then adds the rest of the house, one part at a time.

- [Editing the configuration](#editing-the-configuration)
- [A minimal configuration](#a-minimal-configuration)
- [Zones](#zones)
- [Cameras](#cameras)
  - [Camera privacy](#camera-privacy)
- [Presence sensors](#presence-sensors)
  - [Without internet](#without-internet)
- [Sirens](#sirens)
- [Fire and leaks](#fire-and-leaks)
- [Who can come in](#who-can-come-in)
- [A silent call for help](#a-silent-call-for-help)
- [Internet](#internet)
  - [A second internet link](#a-second-internet-link)
- [Sensor health](#sensor-health)
- [Cameras that restart every day](#cameras-that-restart-every-day)
- [Notifications](#notifications)
- [Spoken messages and notifications](#spoken-messages-and-notifications)
- [Night mode](#night-mode)
- [Disk use](#disk-use)
- [Other settings](#other-settings)

This page says what can be written. What Vigie then does: [How it works](/ha/vigie/how-it-works/). What to change after an update: [Upgrading](/ha/vigie/upgrading/).

## Editing the configuration

**Vigie tools › Settings** shows the configuration in two ways:

- **Form:** a card per section, grouped by subject (the house, arming, messages, the vision model…), and a field per setting, with its name, a few words of help when it needs them, and its default in grey. Hover a name (tap it on a phone) for its code name, the one of the YAML and of this page, and its limits. The form is in your Home Assistant user's language, French or English.
  - **Search** keeps the settings whose name, code name, help or choices match. Type `required` to see only the settings that must be set.
  - **Advanced,** at the end of a section or a zone, unfolds the settings rarely changed. One you changed stays with the others.
- **YAML:** the whole configuration as one text, each setting with the form's words, its values and its limits as a comment, in English. **Check** tests it.

**One part as YAML:** in the form, the **YAML** button of an open section, zone or hazard shows that part alone as YAML, with what you changed and haven't saved. **Save** saves it with the form's other changes.

- **Keep its first line,** the part's key (`garden:`, `living_room:`…): only that key goes there. To rename a zone, edit `zones` or the whole YAML.
- **A section whose key is removed or commented out** takes its defaults again, or is off. A zone or a hazard is removed with its **✕** only.
- **Form** goes back to the fields, and drops what you changed in the YAML and haven't saved.

In both, the syntax is coloured, the lines are numbered, and the line Vigie refuses is marked. Tab indents; Shift+Tab leaves the box.

Short forms (`frigate: true`, `notify: [notify.mobile_app_phone]`, an empty `contacts:`) are accepted in the YAML. Vigie saves them written out, so the form and the YAML show each setting.

**Durations** are written with their unit: `30 s`, `20 min`, `4 h`, `45 d`. A plain number is in seconds, except for `sensor_health.unheard_after` and `still_after` (days) and `panel.timeline_hours` (hours).

A YAML exported from an older Vigie can be pasted as it is, and an older saved version restored: Vigie converts its old keys (`entry.warnings`, a camera's `privacy: {normal_when, drive}`…) and saves the current ones. When a setting is there under both its old and its new key, the new one wins; the old one only fills in what the new one leaves out.

A section marked *off* in the form (`garden`, `whatsapp`, `gemini`…) shows its fields once turned on, and is saved with them: Vigie refuses one that is there without the settings it needs.

When you save:

- **Vigie checks everything first.** A configuration it refuses is never saved, and the panel names the wrong setting.
- **Save** only saves. **Save and apply** also has Vigie use the settings, with those you had saved before. The Overview tab has an **Apply now** button while saved settings wait.
- **History** says when and from where the configuration was saved, and keeps the last 20 versions, to go back to one.

**Applying** starts Vigie again on the saved settings, new zones included. Home Assistant goes on.

- **It takes a few seconds, with no alarm meanwhile.** While armed, Vigie asks first, then comes back in the same mode, with the exit delay, the visit and the contacts ignored as they were. What happens in those few seconds isn't seen: a door opened then doesn't set the alarm off, even if it stays open.
- **It is refused** during a countdown, an alarm, a fire or a leak, a test alarm, while a detection is being checked or the garden watched, and while an incident is being closed. Your settings are saved all the same: apply them later.
- **The files of an incident still going to Drive:** Vigie asks first, as applying stops them.
- **A configuration Vigie would refuse is not applied,** e.g. when a secret has gone from `secrets.yaml`: Vigie goes on with the settings it runs.
- **A restart of Home Assistant applies the saved settings too.** You only need one after an update of Vigie, or to change [Google Home's PIN](/ha/vigie/setup/#google-assistant).

**Secrets:** any setting can be `!secret <key>`: Vigie then stores and shows the reference only, and reads the value in `secrets.yaml` (at each save too: a key you just added can be used in that save).

- **The vision model's key** (`gemini.api_key`, `openai.api_key`) must be written so: whoever has it can spend your money, and Vigie's configuration may be copied, backed up or put in git. One already saved as a value still starts, and the other settings can be saved. To fix it, write the reference, and change the key: the old value stays in the history and in any copy.
- **The alarm codes and WhatsApp's keys** can be written as they are.

**Write codes in quotes** in YAML, `secrets.yaml` included: `alarm_code: "012345"`. The form does it for you. Without them, YAML reads a number, and another one when the code starts with 0: Vigie refuses to save with it.

**After an update**, a configuration that an older version accepted still starts, even when Vigie would no longer save it. Vigie then says what to change in the log, in a notification and at the top of Settings:

- **An old form of a setting** still works, and any save writes the new one: **Save the new forms** does it when you have nothing else to change.
- **A value Vigie would now refuse** must be fixed: until then every save is refused, with the setting's name and what to do.

Each old form and what replaces it: [Upgrading](/ha/vigie/upgrading/).

**If Vigie refuses its configuration at startup**, the alarm doesn't run. A notification says why, and Settings stays available to fix it: then press **Save and start**.

The examples below are YAML. The form has the same sections, under the same code names.

## A minimal configuration

One resident, two rooms. Paste it in **Settings › YAML**, adapt the entity ids, then **Check** and **Save and start**:

```yaml
access:
  - {name: Me, type: resident, code: !secret alarm_code, presence: person.me}   # arms when you leave, disarms when you're back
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
```

The zone of the main door, `living_room`, is the entry zone: its speakers greet whoever comes in. Write `entry: {zone: …}` when the main doors are in several zones, or when theirs has no speaker.

A fuller example: [`vigie.example.yaml`](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/vigie.example.yaml).

## Zones

A zone is a place in the house, usually a room. Everything Vigie watches or controls belongs to a zone. What then happens there, in each alarm state: [What each event does](/ha/vigie/how-it-works/#what-each-event-does).

| In a zone | What for |
|---|---|
| `area` | The Home Assistant area of the room. Its entities are suggested first, and its lights are turned off during an alarm |
| `contacts` | Doors and windows. `name` is said in the messages. `main: true` marks a main door: it starts the countdown; the others ring at once while away |
| `camera` | Where Vigie looks: [Cameras](#cameras) |
| `sensors` | What detects someone: [Presence sensors](#presence-sensors) |
| `detectors` | Smoke, leak… detectors: [Fire and leaks](#fire-and-leaks) |
| `sirens` | [Sirens](#sirens) |
| `speakers` | Speakers for the spoken messages, each with its volume |
| `hide_empty` | `true`: its card is left out of the [Vigie panel](/ha/vigie/panel/) while it has nothing to show in the period on screen, no door open and no detector on. Useful for a zone with nothing but leak detectors |
| `night` | At night: `full` (sirens and checks, the default), `silent` (checks only), `"off"` (someone sleeps here) |

At least one contact in the house must be a main door. The zone's key (`living_room`) is lowercase letters without accents, digits and `_`, not digits only. It names the zone's entities and its capture folder, so it can't be changed once the zone is added; `name` is what is shown.

## Cameras

```yaml
zones:
  living_room:
    camera:
      image: camera.living_room_snapshot        # a fast still image: any camera.* entity
      hd: camera.living_room_hd                 # optional: one HD frame from the stream
      host: 192.168.1.40                        # its address, to notice when it goes offline
      signal: sensor.living_room_cam_rssi       # optional: its Wi-Fi signal (dBm), shown in its health
```

- Only `image` is required, and `host` is advised. Without `hd`, the checks and the evidence use the still images.
- **Its address:** Vigie pings each camera every 5 s, to notice it going offline ([Tampering](/ha/vigie/how-it-works/#tampering)) and to measure its network. Give its IP address or its name in `host`: the camera's own, not a video recorder's. Reserve the IP address in your router (DHCP), so that it doesn't change; if it does, change `host` too. Without `host`, Vigie doesn't ping the camera; the Overview and Repairs say so, unless `ping` (below) is set.
- **Another liveness sensor:** `ping: binary_sensor.…` decides whether the camera is reachable, instead of Vigie's ping (which still measures the times, if `host` is set).
- **A camera that sleeps** (on battery) or never answers pings: `ping: false`. Vigie doesn't ping it, and doesn't tell when it stops answering.
- **Slow or fast camera:** the timeouts suit Tapo cameras (a still image in about 0.2 s, an HD frame in about 2.5 s). Change them with `timeouts: {direct, hd, hd_hold}`.
- **A camera captured more or less often than the others:** `every` and `hd_every` replace the global `capture.every` and `capture.hd_every` for that camera. `every` is at most 30 s, and `hd_every` at least `every`: when you raise `every` above the global `capture.hd_every`, set `hd_every` too.
- **A camera that isn't part of the alarm** (a doorbell that sees the street): `alarm: false`. During an alarm the vision model doesn't look at it, its pictures aren't in the summaries, and someone it sees doesn't make a visit last longer. It still records, its pictures are still evidence, and Vigie still tells when it is lost. Its zone's doors and sirens stay part of the alarm. A sensor of its zone can't have `check: ai`.
- **Still images that don't come from the camera itself** (a video recorder's latest frame, while `hd` still reads the camera): `separate_queues: true`, already so when `image` is Frigate's. Otherwise a camera serves one request at a time, so a still image waits behind a slow HD frame and the capture skips its slots meanwhile. With separate queues, still images and HD frames each have their own queue: the capture keeps the same rhythm (an image every `capture.every`, an HD frame in place of one every `capture.hd_every`), but a still image no longer waits for an HD frame being taken. Leave it off when both come from the camera: most cameras can't take two requests at once.
- **When those still images fail:** `fallback` names another camera entity for the same view, e.g. the camera's own snapshot when `image` is a video recorder's. Vigie asks it at once when `image` fails, in turn with the HD frames, and goes back to `image` once it is live again. Without it, only the HD frames are left.
- **Frozen images:** a video recorder that lost a camera keeps serving its last image. When `image` is Frigate's, Vigie refuses a still image that stays the same for 5 s. `frozen: true` does it for another recorder, `frozen: false` never.
- **A live video in the panel** instead of Vigie's images: `live: image` plays the video of the `image` entity (e.g. a video recorder's restream), `live: hd` that of the `hd` entity. The panel opens it through Home Assistant's camera API (WebRTC, else HLS), only while the camera is on screen or heard (its sound button); Vigie's images go on underneath and show whenever the video is down. `hd` opens one more stream on the camera for as long as it is watched, which may slow its HD frames. `image` is the default when `image` is Frigate's, `captures` for the others. With `captures`, or a `live` naming an entity the camera doesn't have, Vigie's images only. Details: [the panel](/ha/vigie/panel/#vigie-watching-the-house).
- **A camera that uploads its own clips by FTP** (a doorbell): `recordings: /media/doorbell` reads a Reolink layout; `recordings: {path, folders, time}` describes another one. Each clip is an event by default (`events` below). The panel plays them ([how](/ha/vigie/panel/#cameras-that-upload-their-own-clips)). The time in a clip's name must be that of its first second.
  - `files`, beside `path`: what Vigie does with the camera's files.
    - `copy` (the default): it never changes, moves or deletes them, and keeps its own copy for `retention.recordings` (7 days). On the same disk, the copy takes no room while the original exists: both are the same data (a hard link), and each can be deleted without the other. So deleting yours doesn't delete Vigie's, nor free the room before its time. On another disk, it is a real copy. The camera's folder keeps growing unless you, or another tool, clean it up.
    - `move`: Vigie takes them away once uploaded, and deletes them after `retention.recordings`. Choose it if nothing else needs them. It only takes away the clips that come from then on: those already there are yours to clean up.
    - Either way, the first time Vigie looks at the folder, it copies the clips of the last `retention.recordings` that are already there: they are on the timeline at once, and you can delete the originals.
    - Left out, it is `copy`, and [Repairs](/ha/vigie/panel/#repairs-and-diagnostics) asks you to choose: write either, the notice goes.
  - `folders` and `time` say where the date is, with `%Y` (or `%y`), `%m`, `%d`, `%H`, `%M`, `%S`: `folders` for the day's sub-folder (`"%Y/%m/%d"` by default, `""` for none), `time` for the file's name (`"%Y%m%d%H%M%S"` by default), wherever it is in it. The name needs the hour, minute and second; the date can be in either. For `2026-12-29/14-30-05.mp4`: `folders: "%Y-%m-%d"`, `time: "%H-%M-%S"`. Only `.mp4`, `.jpg` and `.jpeg` files are read.
  - `events`, beside `path`: what each upload becomes.
    - `true` (the default): an event of the camera, "Recording".
    - `person` or `motion`: the same event, labelled with that type. It is only a label: clips come about a minute after they end, too late for an alarm. To check a detection or set off the alarm, use the zone's [sensors](#presence-sensors).
    - `false`: footage only. The clip plays on the camera's timeline (a thin line shows where), with no event: nothing for ⏮ ⏭, the arm session or the incident report. It still goes to the incident's Drive folder, its picture can still be used by an incident's summaries, and it is deleted after `retention.recordings`. A picture sent without a clip isn't shown. Without Home Assistant's `ffmpeg`, or when Frigate records the camera too, these clips aren't shown either.
    - A change applies to new uploads; those already there keep their type.
  - `reindex: true`, beside `path` (off by default): Vigie rewrites each new clip with its index first, so it opens faster in the panel, mostly from outside. Nothing is re-encoded, and the camera's file is replaced only once the copy is proven to hold the same video and sound. It takes no more room, but writes each clip to the disk again. Useful for a camera whose clips have no index (a Reolink); `ffmpeg` does it.
- **A camera recorded all the time by [Frigate](https://frigate.video)** (its Home Assistant integration is needed, and its address in the section `frigate`): `frigate: true`, or `frigate: {camera: living_room}` to name its Frigate camera. The whole setup, step by step: [Vigie with Frigate](/ha/vigie/frigate/). With `true` (or `{}`), the name is that of the `image` entity when that entity is Frigate's; otherwise the Overview tab says what is missing. Absent, empty or `false`: off.
  - During an incident, Vigie keeps Frigate's own files (about 10 s each, `<zone>_<date>_<time>_seg.mp4`) in `<storage.root>/footage/<incident>/` as Frigate writes them, 15 to 45 s after the fact: from `before` (1 min) before its start to its end, at most `max` (30 min). They are kept and deleted with the incident (`retention.keep`), whatever Frigate's own retention. They are hard links: no extra room until Frigate deletes its own, then about 1.3 MB a minute for a sub-stream. `copy: false`: none are kept.
  - With Drive, each one also goes to the incident's Drive folder at once, and those of the last `drive.backfill` before it as archives.
  - Vigie reads them from `files` (`/media/frigate/recordings`, the Frigate add-on's folder) and asks Frigate nothing. For a camera whose files it can't read there (Frigate on another machine), it asks Frigate for the same footage once the incident is over, in clips of 5 min.
  - `events: true` (off by default, needs detection on in Frigate): Frigate's detections (its review items) become the camera's events, as traces like a doorbell's clips: on its timeline with Frigate's thumbnail (copied, kept `retention.recordings`), ▶ playing the footage. One whose Frigate sensor already made an event (a `check`) joins it.
  - `pause_in_privacy` (on by default): Frigate stops recording the camera while it is private and records again when it leaves privacy (see [Camera privacy](#camera-privacy)). Vigie then owns the camera's Frigate recordings switch: it keeps it on whenever the camera isn't private. `false`: Vigie leaves it alone.
  - Vigie measures how much of the footage is missing and keeps it with the cameras' health ([Monitoring](/ha/vigie/panel/#monitoring)). It expects continuous recording in Frigate (`record.continuous`): with motion-only recording, the rest counts as missing.
  - Vigie never deletes Frigate's files.
  - It can sit beside `recordings` on the same camera: a doorbell can upload its clips and be recorded by Frigate.

### Camera privacy

Each camera's own rules, applied while house privacy is on (the default). What private means, and when a camera watches: [Camera privacy](/ha/vigie/how-it-works/#camera-privacy).

```yaml
zones:
  living_room:
    camera:
      image: camera.living_room_snapshot
      privacy:                                  # optional
        switch: switch.living_room_privacy      # the camera's privacy mode (its shutter): on closes it
        preset_select: select.living_room_move_to_preset
        private_preset: Wall                    # it turns there before going private
  street:
    camera:
      image: camera.doorbell
      privacy:
        watch_during: [disarmed, home_and_night, away, vacation, visit]   # never private
```

- **`watch_during`:** when the camera watches, among `disarmed`, `home_and_night` (home mode and night mode), `away`, `vacation` and `visit` (a visit while armed). It always watches during an alarm, a fire or a leak. Default: `[home_and_night, away, vacation, visit]`, so private while disarmed; in a zone set to `night: "off"`, without `home_and_night`. With `disarmed` in it, the camera is never private.
- **`switch`:** the camera's privacy switch (a Tapo's privacy mode): Vigie closes and opens it. Without one, the camera has no shutter and Vigie keeps it private itself (its state is `switch.vigie_<zone>_privacy`). The camera still films then: clips it uploads on its own (`recordings`) still show on its timeline.
- **`auto`** (default true): Vigie makes the camera private or not after `watch_during`. `false`: never on its own; the panel's button, its switch or your automations do it. A camera left private that way stays private during an alarm too: the only way to have one that never watches it.
- **`preset_select`, `private_preset`, `normal_preset`:** a camera that can turn goes to `private_preset` before going private (none: it doesn't move), and back to `normal_preset` (`Normal`) when it starts watching.

## Presence sensors

A zone's `sensors` detect someone in it: a PIR motion sensor, a camera's own motion or person detection, a doorbell. Any `binary_sensor` works.

```yaml
zones:
  living_room:
    sensors:
      - {entity: binary_sensor.living_room_pir, kind: motion, check: ai}         # the camera confirms first
      - {entity: binary_sensor.living_room_person, kind: person, check: trust}   # believed at once
```

`check` decides what a detection does while you're away:

| `check:` | A detection | Needs |
|---|---|---|
| `ai` | is confirmed on the zone's camera by the vision model, then starts the countdown | a camera and a vision model |
| `trust` | starts the countdown at once. Cheap cameras fire on shadows, rain and pets: expect false alarms | a camera |
| `record` | sends pictures and a notification, never an alarm | a camera |
| `"off"` (default) | only leaves a mark on the zone's timeline | nothing |

- **`kind`:** `motion` (the default) or `person`. Once the alarm is going off, a `person` sensor counts as a sign that someone is inside; a `motion` one is checked by the vision model first.
- **`event_only: true`:** for a sensor that is `unavailable` until its first detection (some cameras' ONVIF sensors). Vigie then treats `unavailable` as "nothing detected".

With a vision model, add its section ([setup](/ha/vigie/setup/#gemini-vision-model)); a local model works too ([setup](/ha/vigie/setup/#an-openai-compatible-or-local-model)):

```yaml
gemini:
  api_key: !secret gemini_api_key
  fast: [gemini-3.5-flash-lite]
  strong: [gemini-3.5-flash]
```

### Without internet

While the internet is down, a cloud vision model can't check anything. Enough detections then start the countdown on their own ([what happens](/ha/vigie/how-it-works/#without-internet)). It needs [an internet ping](#internet). The defaults suit most sensors; each one can have its own:

```yaml
offline:
  rule: {detections: 3, within: 45 s}               # each sensor on its own
  joint: {detections: 3, within: 45 s, zones: 1}    # all of them together
zones:
  living_room:
    sensors:
      - {entity: binary_sensor.living_room_person, kind: person, check: ai, offline: {detections: 2, within: 30 s}}
      - {entity: binary_sensor.living_room_nvr, kind: person, check: ai, offline: {detections: 1, on_for: 10 s}}
  cat_corner:
    sensors:
      - {entity: binary_sensor.cat_corner_person, kind: person, check: ai, offline: record}
```

**A rule** (`offline.rule`, or a sensor's `offline`, where what you leave out is `offline.rule`'s):

| Key | Default | |
|---|---|---|
| `detections`, `within` | 3, 45 s | How many detections of the sensor, in how long |
| `on_for` | 0 s | A detection counts once the sensor has stayed on this long |
| `apart` | 0 s | A detection sooner than this after the last one doesn't count |

**A sensor's `offline`** can also be a word: `record` (never counts, for a camera that mostly sees pets) or `trust` (one detection is enough). `joint: false` keeps its detections out of the joint rule. A `motion` sensor is on `record` unless it has its own `offline`.

**The joint rule** (`offline.joint`): `detections`, `within`, and `zones`, in how many different zones at least. Two sensors of the same zone within 10 s count once: a camera and a video recorder seeing the same cat. `enabled: false` turns it off.

**Choosing them:** look at a sensor's past detections on its zone's timeline.

- It sees pets often: a longer count, or `record`.
- It pulses, a second or two each time: count the detections.
- It stays on while someone is there (Frigate, many PIRs): `detections: 1` with an `on_for` longer than what a pet makes. The journal keeps how long each detection lasted (`lasted`, in seconds, in `.storage/vigie_alarm.journal`).
- It flickers: `apart`.

**To try it:** turn on [test mode](/ha/vigie/modes/#test-mode), arm away, call `vigie_alarm.simulate` with `internet_lost`, wait `internet.lost_after`, then walk around. `internet_back` ends it.

## Sirens

The sirens sound when the alarm goes off ([when they start and stop](/ha/vigie/how-it-works/#sirens-and-signs)), and for [a fire or a leak](#fire-and-leaks). Those of the entry zone also chime during a countdown while away.

A zone's `sirens` can be:

- **`siren.*` entities** (the simplest): any Home Assistant siren. Their tone, volume and duration are in `sounds.alarm.siren`.
- **Zigbee2MQTT sirens** exposed as separate entities: the NEO NAS-AB02B2 is found from `switch.<id>_alarm`. For another model, name its entities: `{entity: switch.…, duration: number.…, melody: select.…, volume: select.…}`.
- **A speaker playing an alarm sound** (`media_player.*`), with the sound files that ship with Vigie. Useful for a camera with a speaker, whose own siren often can't be held on.

**How each kind sounds** is in `sounds`: `sounds.alarm` for the alarm, `sounds.chime` for the entry chime. Each has the Zigbee sirens' melody and volume, the speakers' sound files and the other sirens' own data. By default, only the Zigbee sirens chime.

## Fire and leaks

Put each detector in its zone (the zone needs no camera) and say which hazard it is:

```yaml
zones:
  kitchen:
    detectors:
      - {entity: binary_sensor.kitchen_smoke, hazard: fire}                     # name: the zone's, when left out
      - {entity: binary_sensor.kitchen_leak, hazard: leak, name: Under the sink}
```

That is enough: `fire` and `leak` are built in. These are their defaults, to change in `hazards`:

```yaml
hazards:
  fire:
    warn_default:
      voice: {after: 0 s, duration: 30 min, every: 45 s}
      sirens: {after: 0 s, duration: 30 min}
    notify: [{to: [phones], level: alarm}]
    record_for: 30 min
  leak:
    warn_default:
      voice: {after: 1 min, duration: 30 min, every: 45 s}
      sirens: {after: 10 min, duration: 10 min}
    notify: [{to: [phones], level: important}]
    record_for: 30 min
```

- **`warn_default`** says what sounds: `after` the detection, for a `duration` from its own start. `every` is the time from one message to the next (at least 15 s; 0: said once). A step left out never comes.
- **`warn_home`, `warn_night`, `warn_away`** replace `warn_default` in their situation. **Each starts from nothing:** only the steps written in it happen. So `warn_away: {}` means notifications only.

  ```yaml
  hazards:
    leak:
      warn_night:
        voice: {after: 2 min}    # no sirens at night
      warn_away: {}              # nobody home: notifications only
  ```
- **`notify`** is a list; writing it replaces the default one, so keep `phones` in it. In each entry:
  - `to`: `phones` (`notify.targets`), `groups` (`whatsapp.alert_chats`), a `notify.*` or `script.*` action, a WhatsApp chat id. A chat named only here can't command Vigie.
  - `when`: among `home`, `night`, `away`. Left out: all.
  - `after`: this long after the detection, unless someone has seen it by then. Left out: at once for phones, `whatsapp.start_after` for chats.
  - `level`: the phones' [level](#notifications).

  ```yaml
      notify:
        - {to: [phones]}
        - {to: [groups], when: [away], after: 5 min}
  ```
- **`shut_off`** lists what Vigie shuts off at the detection, in every situation: a `switch`, a `valve`, a `fan`… It asks again every `retry_every` (15 s) until the entity is in the state wanted, at most `tries` (5) times, then sends an alarm notification. `to` is `closed` for a valve and `off` for the others when left out. Vigie never opens it again.

  ```yaml
      shut_off:
        - {entity: switch.water_main}
        - {entity: valve.garden, tries: 10}
  ```
- **A hazard of your own** (a gas detector, a freezer, leaks that can wait) has any other key, a `name` and a `warn_default`. Its other keys default to the leak's.

  ```yaml
  hazards:
    small_leak:
      name: Small leak
      warn_default: {voice: {after: 5 min}}
      warn_night: {}
  ```
- **The words** are the messages `fire`, `leak` and `hazard` (your own ones), with their speakers and volume: [Spoken messages](#spoken-messages). By default every zone's speakers say them.

What follows from a detection, step by step: [How it works](/ha/vigie/how-it-works/#fire-and-leaks).

## Who can come in

`access` lists each person once, with what they can do:

```yaml
access:
  - {name: Alice, type: resident, presence: person.alice, code: !secret alice_code, notify: notify.mobile_app_alice}
  - {name: Cleaner, type: visitor, code: !secret cleaner_code, stay: 2 h}
  - {name: Grandma, type: visitor, presence: [device_tracker.grandma_phone]}
  - {name: Google, type: google, code: !secret google_alarm_pin}
```

| `type` | `code` | `presence` | Only for this type |
|---|---|---|---|
| `resident` | Disarms | One entity. The house is armed when the last one leaves and disarmed when the first one is back ([Arming](/ha/vigie/how-it-works/#arming-and-disarming)) | `notify`, `duress_code` |
| `visitor` | Starts a [visit](/ha/vigie/modes/#visits), never disarms | Their phones: one arriving while armed starts a visit ([how](/ha/vigie/modes/#visitors-phones-on-the-wi-fi)) | `stay` |
| `google` | Google's PIN: starts a visit, by voice only ([Google Assistant](/ha/vigie/modes/#google-assistant)) | | |

- **`name`**: shown in the journal and the notifications. Each is different.
- **`code`**: 4 to 8 digits, in quotes, or `!secret <key>` for one kept in `secrets.yaml` ([Secrets](#editing-the-configuration)). At least one resident has one. A resident or a visitor may have a code, a presence, or both.
- **`presence`**: a `person.*` or `device_tracker.*` (home), or a `binary_sensor.*` (on).
- **`stay`**: a visit by their code lasts at least this long, `visits.max` at most. Without it: while there is activity.
- **`notify`**: their own phone, a `notify.*` action or a `script.*`, only used where `residents` are told, in [`duress.to`](#a-silent-call-for-help). Who gets Vigie's notifications is `notify.targets`.
- **`duress_code`**: [a silent call for help](#a-silent-call-for-help).

## A silent call for help

A code to type when someone forces you to disarm ([what it does](/ha/vigie/how-it-works/#a-silent-call-for-help)):

```yaml
access:
  - {name: Alice, type: resident, code: !secret alice_code, duress_code: !secret alice_duress}
duress:
  to: [residents, notify.mobile_app_neighbour, 33600000000@c.us]
```

- **`residents`** are the [residents](#who-can-come-in) with a `notify` and a `presence`, only while they are surely out, and never the one whose code was typed. With everyone home, nobody would be told: name someone else too.
- **The others are for people who are never in the house.** The message would show on a phone there: `phones` and a resident's own phone are refused, and `groups` reaches everyone in your alert groups, you included if you are in them.
- **Choose a code you can't type by mistake** and will remember under stress. One digit away from your own is too close.
- It is for residents' codes, not a visitor's nor Google's.
- Without a duress code, `duress.to` is enough for [a hidden button](/ha/vigie/automations/#recipes).
- **Test it:** `vigie_alarm.duress` with `action: test` sends them a message marked 🧪.

| `duress` | Default | |
|---|---|---|
| `to` | none | `residents`, `notify.*` or `script.*` actions, WhatsApp chat ids, `groups` |
| `record_for` | 30 min | how long the cameras are recorded and stay out of privacy |
| `again` | `[1 min, 3 min, 10 min]` | when they are told again, with new pictures, until someone presses **I'm on it**. `[]`: told once. None comes after `record_for` |
| `open_cameras` | off | also open the private cameras (it can be seen) |

## Internet

Vigie needs to know when the internet is down, for two things: a cut line may be [tampering](/ha/vigie/how-it-works/#tampering), and a cloud vision model can't be asked meanwhile ([Without internet](#without-internet)). Give it an address on the internet that always answers. Vigie pings it every 5 s:

```yaml
internet:
  ping: 8.8.8.8
  lost_after: 1 min        # down this long: the alert, and the detections no longer go to the vision model
```

Without `ping`, Vigie notices neither. Instead of an address, `ping` can be a `binary_sensor` that is on while the internet works.

### A second internet link

With a backup link (a 4G router, for example), **there is nothing more to set**: the address above still answers when the backup takes over, so the vision model goes on checking. But Vigie then doesn't notice that the main line was cut, which may be tampering. To be alerted too, say what answers through the main link alone:

```yaml
internet:
  ping: 8.8.8.8            # is there internet, by any link?
  main_link: 1.1.1.1       # does the main link work? No answer: tampering
  lost_after: 30 s
```

| `main_link` | `ping` | Alert "Internet down", strong sign | Detections |
|---|---|---|---|
| answers | answers or not | no | checked by the model |
| no answer | answers | yes | checked by the model |
| no answer | no answer | yes | [their own rules](#without-internet) |

**`main_link`** is an address, or any `binary_sensor` that is on while the main link works, and off when it doesn't, even on the backup. How to get one depends on what switches the links:

| Your setup | `main_link` |
|---|---|
| The router can send an address through a link of your choice (a static route, a policy rule) | That address, always sent through the main link, with no fallback to the other one |
| You can only filter what goes through the backup link (its own firewall) | An address that the backup drops. For example, a small Linux router that switches to the backup link and drops the pings to 1.1.1.1 there: 1.1.1.1 answers through the main link only, 8.8.8.8 through both |
| The router's integration in Home Assistant shows the state of each link | That sensor: no ping needed. If it isn't a `binary_sensor` that is on when the link works, make one with a template (below) |
| The backup box does none of this | Perhaps a template on your public IP address, if the main link's never changes. An address your provider changes would be taken for a cut |

For the routes and the filters, choose an address that nothing else at home needs: neither your DNS server, nor the one in `ping`.

A template, for a router whose sensor names the link in use:

```yaml
template:
  - binary_sensor:
      - name: Main link
        unique_id: main_link
        device_class: connectivity
        state: "{{ is_state('sensor.router_active_link', 'main') }}"
        availability: "{{ has_value('sensor.router_active_link') }}"
```

- **`lost_after`** must be longer than the switch from one link to the other: 30 s for a switch of 15 s. With a sensor of Home Assistant's own Ping integration, which looks every 30 s, add those 30 s.
- **Check it before relying on it:** unplug the main line. `main_link` must stop answering and stay so; `ping` must answer again before `lost_after`, once the backup has taken over.
- **`ping` unknown** (a sensor that is unavailable): `main_link` decides alone. Vigie refuses the same address or sensor in both.
- **To try Vigie's side:** in [test mode](/ha/vigie/modes/#test-mode), `vigie_alarm.simulate` with `main_link_lost` cuts the main link only, `internet_lost` both. `internet_back` ends either one: don't forget it, the pings say nothing until then.

### Showing the connection's details

If your router, or a script, says more than up or down (the link in use, a signal), give Vigie a sensor with that text. The panel shows it as it is, under the internet's icon and in Monitoring. **It decides nothing:** the alert and the detections go by `ping` and `main_link` only.

```yaml
internet:
  status: sensor.internet_status      # e.g. "Fibre OK, 4G ready (-73 dBm)"
```

To write that text from several entities, make [a template sensor](https://www.home-assistant.io/integrations/template/).

## Sensor health

A contact with a flat battery stays "closed" for ever, and a window it watches no longer sets anything off. Vigie looks at what your contacts, detectors, presence sensors and sirens say of themselves. There is nothing to configure: it finds their battery, their tamper switch and their `last_seen` on their device in Home Assistant, as long as those entities are enabled.

```yaml
sensor_health:
  battery: 15          # %: low from here down
  unheard_after: 2 d   # without a sign of it, for a sensor with a last_seen
  still_after: 30 d    # without any of its values changing, for the others
  at_arming: true
```

- **Turn on `last_seen` in Zigbee2MQTT** (Settings › Advanced, ISO 8601), then enable each sensor's *Last seen* entity in Home Assistant if it isn't. It is the only sure sign of life.
- **Without it,** Vigie notes when a battery sensor's values last changed. A window nobody opens may also change nothing for a month, so it is only a note in the Overview. The count starts when Vigie first sees the sensor.
- **Where it shows:** Vigie tools › Overview, Home Assistant's [Repairs](/ha/vigie/panel/#repairs-and-diagnostics), and the notification at arming (`armed_problems`), when there is something new to say, else once a week.

A contact's tamper switch opened while armed is an alert at once: [Tampering](/ha/vigie/how-it-works/#tampering).

## Cameras that restart every day

Many cameras restart by themselves each night, and each is then lost for a minute. Give Vigie the time it happens:

```yaml
tamper:
  camera_restarts: ["05:30-06:05"]
  group_for: 30 min    # the losses that follow each other share one notification
```

A camera lost in that window is only told if it is still gone after it, or at once if a countdown or the alarm starts. The sirens and the contacts are watched as usual. Keep the window short: a camera really cut then is told later.

## Notifications

```yaml
notify:
  targets: [notify.mobile_app_my_phone, notify.mobile_app_partner_iphone]
  critical: true      # iOS: alarm notifications ring through silent mode
  without_panel: [notify.mobile_app_partner_iphone]   # not a Home Assistant admin: a tap never opens the Vigie panel
```

Each notification goes to every target (or to its kind's own `targets`: [below](#spoken-messages-and-notifications)), with the right fields for Android and iOS, so one list works for both:

| Level | For | Android | iOS |
|---|---|---|---|
| alarm | the countdown, a person seen, a likely burglary | alarm channel: loud, through Do Not Disturb | critical alert with `critical: true`, else time-sensitive |
| important | a camera or siren offline, the garden watch, armed with something wrong, the alarm over, disarmed after a countdown or an alarm | high priority | time-sensitive |
| info | disarmed from away, the internet lost, a detection only recorded | default | default |
| low | what test mode mutes, armed | low priority | passive |

- **Android:** give the `alarm_stream` channel a loud sound in the Companion app's notification settings.
- **iOS:** allow the app's critical alerts.
- **A tap opens the Vigie panel** on what the notification is about ([From a notification](/ha/vigie/panel/#from-a-notification)); the Drive folder of "Alarm over" is a button. Only Home Assistant admins can open the panel: list the others' phones in `without_panel`, and a tap there opens the Drive folder when there is one, else the app.
- **A `script.*` target** receives `title`, `message` and `data`, to route notifications your own way.

## Spoken messages and notifications

Vigie has a fixed list of spoken messages and notifications, each a **kind**. You can turn a kind on or off, reword it, send it somewhere else, and set its level or volume. To say or send something Vigie doesn't, write an automation on [Vigie's events](/ha/vigie/automations/).

In **Settings**, the `messages` and `notifications` cards list every kind, by subject, one row each:

- **On or off:** a switch.
- **What is said:** Vigie's default in grey, your own wording in the text colour with a dot. A notification's row shows its own wording only: open it for what it is for.
- **Where, or to whom:** a dashed tag is the default (the entry zone, every zone…); a coloured one is yours. A notification without a tag of a phone goes to every phone. So are the level and the times before the end.
- **Click a row** to edit it in place: the text (empty: the default; the kind's placeholders are inserted with a click), the speakers or recipients, the volume or level, the times. **All back to default** removes everything you set for it. **Hear it** says the saved text.
- **All / On / Off / Yours** filter the rows. Only what differs from the defaults is saved, as in the YAML below.

![Settings › messages: a row per kind, by subject; visit_ending opened, with its text, speakers, volume and times](/ha/vigie/assets/messages.png)

```yaml
messages:
  intrusion: You are being filmed. Leave now.     # a text alone: the new wording
  lights_off: {enabled: false}
  entry_warning:
    before: [90 s, {before: 30 s, text: "Thirty seconds. The siren is next."}]
  arming: {before: [30 s]}                        # also 30 s before the end of the exit delay
  armed: {enabled: true, volume: 0.4}
  person_seen: {speakers: [living, hall]}
notifications:
  summary: {level: important}
  changes_seen: {enabled: false}
  armed: {enabled: true, targets: [notify.mobile_app_my_phone]}
  armed_problems: {title: "Armed, but look at this"}
  visit_ending: {before: [15 min]}
```

| Option | Spoken message | Notification |
|---|---|---|
| `enabled` | said or not | sent or not |
| text | `text` | `title`, `message` |
| where | `speakers`: zone keys (`garden`: with a garden watch, the garden warning's speakers), instead of the default ones | `targets`, instead of `notify.targets` |
| `level` | – | `alarm`, `important`, `info` or `low`, instead of Vigie's |
| `volume` | 0 to 1, instead of each speaker's | – |
| `before` | timed kinds: when, before the end | the same |

- **Every kind can be turned off**, the alarm's own ones too. Turning off `welcome`, `night_door` or `home_door` leaves a resident walking in with no spoken warning before the siren; turning off `countdown` or `triggered` leaves you without the alarm's notifications and their buttons.
- **Placeholders:** each kind lists its own; any other is refused. A literal brace is doubled: `{{`. A spoken message takes the name alone (`{seconds_left}`); a notification's `title` or `message` may format it (`{likelihood:.0%}`).
- **Timed kinds** (`entry_warning`, `arming`, `visit_ending`) take `before`: a list of durations, or of `{before, text}` for a text of its own. A time that doesn't fit (a 1 min warning in a 45 s countdown) is skipped. For none at all, turn the kind off (`enabled: false`).
- **Without internet:** the messages whose words are known in advance are generated when Vigie starts or applies its settings, so a cloud voice still says them.
- **The voice** (`tts`) is one of Home Assistant's text-to-speech engines, `tts.entity`; its `options` choose the voice, for an engine that has several. A message not said within `tts.timeout` (10 s) is given up.
- **A spoken message turned off** is a mute of its own. The filters apply in this order: the [test alarm](/ha/vigie/modes/#test-alarm), [visits](/ha/vigie/modes/#visits), the message's own `enabled`, [test mode](/ha/vigie/modes/#test-mode)'s noise. The visit's own messages (`visit_start`, `visit_ending`, `visit_over`) are said during the visit.
- **A return follows its loss:** `camera_lost`, `camera_blind`, `siren_lost`, `contacts_lost`, `frigate_down`, `drive_failed` and `whatsapp_down` each decide for the notification that says it is over too: the same phones, and none when the loss is off. Its level is `info`, its words are Vigie's.

### Spoken messages

| Kind | When | Where by default | Placeholders | Default |
|---|---|---|---|---|
| `welcome` | A countdown starts while away. | the entry zone | `{seconds_left}` | on |
| `no_door` | Instead of the welcome: someone is indoors while away though no main door opened (`alarm.entry_no_door`). | every zone's speakers | `{seconds_left}` | on |
| `entry_warning` | Before the end of an away countdown, with the entry chime. Timed: `before` [1 min, 30 s] by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `disarmed` | Disarmed after a countdown or an alarm while away. | the entry zone | `{who}` | on |
| `night_door` | A contact opens at night (the countdown). | the night zone | `{label}` | on |
| `intrusion` | The alarm going off while away, again every triggered.message_every. | every zone's speakers | – | on |
| `home_door` | A contact opens in home mode (the countdown). | the entry zone | `{label}` | on |
| `home_and_night_intrusion` | The alarm going off at night, in home mode, or set off while disarmed (a panic button): once. | the night zone, or the entry zone in home mode | – | on |
| `lights_off` | A light switched on during an away alarm (turned off again). | every zone's speakers | – | on |
| `garden_warning` | The garden watch's first level. | the garden's speakers | – | on |
| `garden_night` | Someone still in the garden at night. | the night zone | – | on |
| `arming` | The exit delay starts; with `before`, also again before its end. Timed: no `before` by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `open_at_arming` | Arming with contacts open: they are ignored until disarmed. | the entry zone, or the night zone at night | `{labels}` | on |
| `armed` | The exit delay is over: armed away. Home mode armed. | the entry zone | – | off |
| `night_armed` | Night mode armed. | the night zone | – | off |
| `visit_start` | A visit starts. | the entry zone | `{who}` | on |
| `visit_ending` | Before the end of a visit. Timed: `before` [5 min, 2 min] by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `visit_over` | A visit ends while the alarm is on. | the entry zone | – | on |
| `person_seen` | The alarm going off while away: someone seen in a zone for the first time (instead of the next intrusion message). | every zone's speakers | `{zone}` | on |
| `tamper` | The alarm going off: a watched camera or siren goes offline. | every zone's speakers; at night the night zone, in home mode the entry zone | `{name}` | on |
| `fire` | A detector of the fire hazard goes off: said again and again (hazards.fire.warn_….voice). | every zone's speakers | `{label}` | on |
| `leak` | A detector of the leak hazard goes off (hazards.leak.warn_….voice). | every zone's speakers | `{label}` | on |
| `hazard` | A detector of a hazard of your own goes off. | every zone's speakers | `{hazard}`, `{label}` | on |
| `test` | The Tests tab's test message. | the speaker picked | – | on |

### Notifications

Those that repeat, replace one another or carry buttons: [how they behave](/ha/vigie/how-it-works/#notifications).

The level shown is the one Vigie gives. Seven kinds vary, their highest is shown: `hazard` and `hazard_unseen` (set, with who gets them, in [`hazards`](#fire-and-leaks) only), `summary` (`alarm` from a 40 % likelihood, else `important`), `person_detected` (`info` from a sensor with `check: record`), `disarmed` (`important` after a countdown or an alarm, else `info`), `armed_problems` (`important` when a contact is open or doesn't answer, else `info`) and `whatsapp_visit` (`important` when the end is postponed, else `info`).

| Kind | When | Level | Placeholders | Default |
|---|---|---|---|---|
| `countdown` | A countdown starts, with its Disarm, Alarm now (and at night or in home mode I'm leaving) buttons. | alarm | `{labels}`, `{seconds}` | on |
| `triggered` | The alarm goes off. | alarm | `{reason}` | on |
| `home_during_alarm` | A resident comes home while the alarm goes off: it is not disarmed. | alarm | – | on |
| `resume` | Home Assistant restarted during an alarm. | alarm | – | on |
| `person_detected` | Before the alarm goes off: the person check (or a trusted sensor) confirms someone. | alarm | `{zone}` | on |
| `person_seen` | While the alarm goes off: a camera check sees someone, or a trusted sensor detects them. | alarm | `{zone}`, `{description}` | on |
| `no_image` | A detection the camera gave no image for: not checked. | alarm | `{zone}`, `{state}` | on |
| `llm_unavailable` | A detection the vision model couldn't check. | alarm | `{zone}`, `{state}` | on |
| `camera_lost` | A watched camera stops answering. Its return is told to the same phones. | important | `{name}`, `{seconds}` | on |
| `siren_lost` | A watched siren becomes unreachable. Its return is told to the same phones. | important | `{name}`, `{seconds}` | on |
| `internet_lost` | The internet is down while armed. | important | `{seconds}` | on |
| `internet_recap` | The internet is back: what was detected meanwhile, and whether the alarm went off. Nothing happened: not sent. | alarm | `{minutes}`, `{detections}`, `{zones}`, `{reason}` | on |
| `camera_blind` | While armed: cameras that answer but give no live image, from any source. Their return is told too. | important | `{zones}` | on |
| `frigate_down` | While armed: Frigate gives no live image of two cameras or more. It says whether the cameras' own are used. Its return is told too. | important | `{zones}` | on |
| `contacts_lost` | Door or window contacts unreachable while armed. Their return is told too. | important | `{labels}` | on |
| `contact_tampered` | While armed: a contact's own tamper switch says its case was opened. | important | `{label}` | on |
| `changes_seen` | A camera check sees signs of a burglary. | alarm | `{zones}`, `{changes}` | on |
| `summary` | The incident summary, with its likelihood. | alarm | `{label}`, `{likelihood}`, `{text}` | on |
| `sirens_stopped` | The sirens stop: no sign of anyone for a while. | info | `{minutes}` | on |
| `sirens_restarted` | A sign turns the sirens back on. | alarm | `{what}` | on |
| `incident_over` | The trigger time is over: back to armed (or disarmed, as before the alarm), with what was seen and the Drive link. | important | `{minutes}`, `{zones}`, `{label}`, `{likelihood}`, `{folder}` | on |
| `armed` | Armed, and nothing is wrong (else: armed_problems, when it is on). | low | `{mode}`, `{labels}` | off |
| `armed_problems` | Armed, but something is wrong, a line each: contacts open (ignored until disarmed), cameras, sirens or contacts that don't answer, sensors to look at (sensor_health.at_arming). | important | `{mode}`, `{problems}` | on |
| `leaving` | The countdown's I'm leaving button: armed away. | info | `{seconds}` | on |
| `disarmed` | Disarmed from away or vacation: who and how. | important | `{who}`, `{how}` | on |
| `code_refused` | A wrong alarm code (and the lock after too many). | important | `{what}` | on |
| `muted` | Test mode: a siren (or a message) that would have sounded. | low | `{what}` | on |
| `visit_started` | A visit starts. | info | `{end}`, `{source}` | on |
| `visit_person` | Someone seen during a visit (recorded, no alert). | important | `{zone}` | off |
| `visit_ending` | A visit ends soon. Timed: `before` [5 min] by default. | info | `{seconds_left}`, `{minutes_left}`, `{until}` | off |
| `visit_over` | A visit is over. | info | `{duration}` | on |
| `garden` | Someone in the garden while armed: the first level. | important | `{what}` | on |
| `garden_still` | Still someone in the garden: the outdoor siren. | important | `{minutes}` | on |
| `garden_clear` | Nobody left in the garden: the watch is over. | info | – | on |
| `hazard` | A smoke, leak… detector goes off. Who gets it and its level: hazards.&lt;key&gt;.notify. | alarm | `{hazard}`, `{label}` | on |
| `hazard_unseen` | The voice and the sirens of a hazard ended and nobody has seen it. To the same phones. | alarm | `{hazard}`, `{label}` | on |
| `hazard_over` | A hazard's recording ended, with its Drive link. | info | `{hazard}`, `{label}`, `{folder}` | on |
| `shut_off_failed` | What a hazard shuts off (hazards.&lt;key&gt;.shut_off) didn't answer. | alarm | `{hazard}`, `{name}` | on |
| `detector_lost` | A smoke, leak… detector is unavailable for a while, in any alarm state. | important | `{labels}` | on |
| `drive_failed` | Drive is out of reach, or refuses pictures. Its return is told too. | important | `{error}` | on |
| `whatsapp_down` | Vigie's WhatsApp is down. Its return is told too. | important | `{text}` | on |
| `whatsapp_keepalive` | The weekly reminder to open WhatsApp Business. | info | – | on |
| `whatsapp_disarm_failed` | A disarm asked from WhatsApp failed. | important | `{name}` | on |
| `whatsapp_visit` | A visit ended from WhatsApp. | important | `{name}` | on |

Tests, test alarms and the Tests tab's notifications have no kind: they are always sent.

## Night mode

```yaml
night:
  at: "22:00"        # armed night at this time if someone is home
  wake_at: "07:00"   # disarmed in the morning
  zone: bedroom      # optional: where someone sleeps
```

At night every contact starts the countdown, since you may be the one opening a window, and nobody moving indoors sets anything off ([what each event does](/ha/vigie/how-it-works/#what-each-event-does)).

- **`night.zone`** is where the night messages are said ("Kitchen window open, night alarm"), on its speakers. Without one, nobody hears a warning at night: the phones still get the countdown notification.
- **A zone's `night`** decides whether its sirens ring at night: `"off"` where someone sleeps.
- **Home mode** (`armed_home`) shares two settings with the night, `alarm.entry_home_and_night` (the entry delay) and `home_and_night.sirens_for` (how long the sirens sound), but not the times, the zone nor the zones' `night: "off"`. See [how it works](/ha/vigie/how-it-works/#alarm-states).

## Disk use

The cameras are captured all the time, so an incident has the pictures from before the countdown.

| | Default | Disk |
|---|---|---|
| Capture | an image every 10 s, an HD frame every 20 s | about 50 MB an hour per camera |
| Kept (`retention`) | every image for 1 h (`full`), then one per 30 min (`thin_every`) up to 24 h (`thin_until`) | about 60 MB per camera in all |
| Events and incidents | their pictures, 45 days (`retention.keep`) | depends on how many |
| Visits | their capture, 15 days | |
| Camera health | a file per day, 30 days (`retention.metrics`) | about 1 MB a day, 0.3 MB more with Frigate cameras |
| The cameras' own clips (`camera.recordings`) | 7 days (`retention.recordings`) | their size; with `files: copy`, none more while the original is there, on the same disk |
| Frigate footage (`camera.frigate`) | each incident's and of the 30 min before it, with the incident (45 days) | about 1.3 MB a minute per camera |

- **Where:** in `storage.root`, `/media/vigie_alarm` by default. Give Vigie a folder of its own: a save refuses a new one that already holds other files. When you change it, Vigie moves its files there as the change is applied, and leaves the others where they are. It only does so on the same disk: from or to a network drive, its files stay in the old folder, still shown in the panel but no longer deleted by Vigie. The journal says which.
- **What is in it:**

  | Folder | What |
  |---|---|
  | `capture/<day>/<zone>/` | The images captured all the time |
  | `events/<day>/` | The pictures of person checks and door openings |
  | `clips/<zone>/<day>/` | The clips a camera uploads itself (`camera.recordings`) |
  | `footage/<incident>/` | Frigate's video of an incident |
  | `frigate/<day>/` | The thumbnails of Frigate's detections |
  | `incident_…`, `drill_…`, `test_…`, `garden_…` | The pictures of the checks made during an alarm, a test or a garden watch |
  | `metrics/` | The cameras' health |
  | `tmp/`, `tests/` | What is being sent to Drive, for a moment |
- **Vigie only deletes the files it wrote,** which it knows by their folder and their name. Any other file in `storage.root` is left alone.
- **More costs disk fast:** a day of every image (`retention.full: 1 d`) is about 1.2 GB per camera.
- **To use less:** shorten `retention`, or capture less often (`capture`).
- **To stop capturing a camera at some moments,** use its privacy ([Camera privacy](#camera-privacy)): a private camera isn't captured.

The **Monitoring** tab of Vigie tools shows what each category takes.

## Other settings

Each one has its default in the editor. Unknown keys are refused, and so is a key written twice in a section, so a typo never goes unnoticed. An on/off setting takes `true` or `false`, without quotes (`"false"` is refused); left empty, it takes its default.

| Section | What it sets | More |
|---|---|---|
| `alarm` | Exit and entry delays, how long the alarm rings | [Alarm states](/ha/vigie/how-it-works/#alarm-states) |
| `language` | `en` or `fr`: notifications, WhatsApp, entity names, the journal, the spoken messages' defaults | |
| `messages`, `notifications` | Each spoken message and notification: on or off, its words, where it goes | [Spoken messages and notifications](#spoken-messages-and-notifications) |
| `entry` | The entry zone: its speakers say the countdown's messages, its sirens chime. Left out: the zone of the main doors | [Doors and windows](/ha/vigie/how-it-works/#doors-and-windows) |
| `home_and_night` | How long the sirens sound with people home | [Night mode](#night-mode) |
| `sounds` | How each kind of siren sounds for the alarm (`alarm`), and the entry chime (`chime`: the entry zone's sirens; `chime.zigbee: null`: the Zigbee ones don't chime). A `siren.*` takes `siren.turn_on`'s own data | [Sirens](#sirens) |
| `tts` | The voice: the `tts.*` entity, the `options` passed to `tts.speak`. A message not said within `timeout` (10 s) is given up | [Spoken messages and notifications](#spoken-messages-and-notifications) |
| `triggered` | The alarm going off: how long the sirens last after the last sign, the voice message's rhythm | [The alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off) |
| `hazards` | Smoke, leaks and dangers of your own: how people are warned, who is told, what is shut off | [Fire and leaks](#fire-and-leaks) |
| `duress` | A silent call for help: who is told, how often, how long the cameras are recorded | [A silent call for help](#a-silent-call-for-help) |
| `blinds` | A cover closed when the alarm goes off while away | [The alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off) |
| `access` | Who can come in: residents, visitors and Google, their codes, what says they are here | [Who can come in](#who-can-come-in) |
| `arming` | How long after the last resident left the house is armed | [Arming](/ha/vigie/how-it-works/#arming-and-disarming) |
| `visits` | How long a visit lasts (`idle`, `max`), the visitor card | [Visits](/ha/vigie/modes/#visits) |
| `garden` | The garden watch: its zone, floodlight and delays. No section, no garden watch | [The garden](/ha/vigie/how-it-works/#the-garden) |
| `lights` | `exclude`: lights never turned off during an alarm (floodlights, decorations), as entities or `"*<suffix>"`. `ignore_automations`: automations that may switch lights | [The alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off) |
| `prompts` | What the vision model is told: `household` (who may come in, pets), and Vigie's own instructions if you want to rewrite them (`person`, `camera_check`, `summary`, `garden_note`), with `{household}`, `{language}` and `{garden_note}` filled in; `person` must keep `{frames}` | [The person check](/ha/vigie/how-it-works/#the-person-check) |
| `gemini` or `openai` | The vision model | [Setup](/ha/vigie/setup/#gemini-vision-model) |
| `person_check`, `summary` | How sure the vision model must be, and how often the incident summaries come | [The person check](/ha/vigie/how-it-works/#the-person-check), [the summaries](/ha/vigie/how-it-works/#sirens-and-signs) |
| `drive` | Off-site copies on Google Drive | [Setup](/ha/vigie/setup/#google-drive-off-site-copies) |
| `whatsapp` | Alert groups and visitor chats | [WhatsApp](/ha/vigie/whatsapp/) |
| `vacation` | The presence simulation | [Presence simulation](/ha/vigie/modes/#presence-simulation) |
| `offline` | How many person detections start the countdown while the internet is down | [Without internet](#without-internet) |
| `internet` | What says that the internet works, and when it counts as cut | [Internet](#internet) |
| `tamper` | When a lost camera or siren counts as tampering | [Tampering](/ha/vigie/how-it-works/#tampering) |
| `sensor_health` | When a sensor's battery is low, and after how long without a sign of it Vigie says so | [Sensor health](#sensor-health) |
| `capture`, `retention`, `storage` | How often cameras are captured, how long pictures are kept, where | [Disk use](#disk-use) |
| `frigate` | The Frigate video recorder's address, and its login if it has one | [Vigie with Frigate](/ha/vigie/frigate/#3-configure-vigie) |
| `panel` | The timelines' default length (`timeline_hours`); `on_save`, an action called with `{message}` after each save, e.g. a git commit | |
