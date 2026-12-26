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
- [Internet](#internet)
  - [A second internet link](#a-second-internet-link)
- [Notifications](#notifications)
- [Night mode](#night-mode)
- [Disk use](#disk-use)
- [Other settings](#other-settings)

What each setting changes in Vigie's behaviour: [How it works](/ha/vigie/how-it-works/). What to change after an update: [Upgrading](/ha/vigie/upgrading/).

## Editing the configuration

**Vigie tools › Settings** shows the configuration in two ways:

- **Form:** a card per section, grouped by subject (the house, arming, messages, the vision model…), and a field per setting, with its help, default and limits. The search box keeps the settings whose name or help matches. Type `required` to see only the settings that must be set.
- **YAML:** the whole configuration as one text, each setting with its help as a comment. **Check** tests it, **Save** saves it.

**One part as YAML:** in the form, the **YAML** button of a section, of a section inside it, or of a zone or a hazard and its own sections, shows that part alone as YAML, with what you changed and haven't saved. **Save** saves it with the form's other changes.

- **Keep its first line,** the part's key (`exit:`, `living_room:`…): only that key goes there. To rename a zone, edit `zones` or the whole YAML.
- **A section whose key is removed or commented out** takes its defaults again, or is off. A zone or a hazard is removed with its **✕** only.
- **Form** goes back to the fields, and drops what you changed in the YAML and haven't saved.

In both, the syntax is coloured, the lines are numbered, and the line Vigie refuses is marked. Tab indents; Shift+Tab leaves the box.

Short forms (`frigate: true`, `notify: [notify.mobile_app_phone]`, an empty `contacts:`) are accepted in the YAML. Vigie saves them written out, so the form and the YAML show each setting.

A YAML exported from an older Vigie can be pasted as it is, and an older saved version restored: Vigie converts its old keys (`entry.warnings`, a camera's `privacy: {normal_when, drive}`…) and saves the current ones. When a setting is there under both its old and its new key, the new one wins; the old one only fills in what the new one leaves out.

A section marked *off* in the form (`garden`, `whatsapp`, `gemini`…) shows its fields once turned on, and is saved with them: Vigie refuses one that is there without the settings it needs.

When you save:

- **Vigie checks everything first.** A configuration it refuses is never saved, and the panel names the wrong setting.
- **What you saved waits for Apply now,** a button beside the revision (and on the Overview tab). Save as many times as you like, then apply once.
- **History** keeps the last 20 versions, to go back to one.

**Apply now** starts Vigie again on the saved settings, new zones included. Home Assistant goes on.

- **It takes a few seconds, with no alarm meanwhile.** Vigie refuses unless the alarm is disarmed, with no rehearsal, fire or leak going on.
- **What Vigie was doing in the background stops:** a camera check, or the files of an incident still going to Drive. It asks first about the files.
- **A configuration Vigie would refuse is not applied,** e.g. when a secret has gone from `secrets.yaml`: Vigie goes on with the settings it runs.
- **A restart of Home Assistant applies the saved settings too.** You only need one after an update of Vigie, or to change [Google Home's PIN](/ha/vigie/setup/#google-assistant).

**Secrets:** the alarm codes, the API keys and WhatsApp's `webhook_id` and `hmac_key` go in `secrets.yaml`. In Vigie, write `!secret <key>`: it stores and shows the reference only. Vigie refuses to save the value itself, because its configuration may be copied, backed up or put in git. `secrets.yaml` is read at each save: a key you just added can be used in that save.

A configuration that already holds such a value still starts, and its other settings can be saved. To fix it, put the value in `secrets.yaml` and write the reference. The old value stays in the history and in any copy, so change the code or the key too. Going back to a version that holds it is refused.

**Alarm codes are in quotes**, in `secrets.yaml` too: `alarm_code: "012345"`. Without them, YAML reads a number, and another one when the code starts with 0: Vigie refuses to save with it.

**After an update**, a configuration that an older version accepted still starts, even when Vigie would no longer save it. Vigie then says what to change in the log, in a notification and at the top of Settings:

- **An old form of a setting** still works, and any save writes the new one: **Save the new forms** does it when you have nothing else to change.
- **A value Vigie would now refuse** must be fixed: until then every save is refused, with the setting's name and what to do.

Each old form and what replaces it: [Upgrading](/ha/vigie/upgrading/).

**If Vigie refuses its configuration at startup**, the alarm doesn't run. A notification says why, and Settings stays available to fix it: save, then press **Start Vigie**.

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
| `detectors` | Smoke, leak… detectors: [Fire and leaks](#fire-and-leaks) |
| `sirens` | [Sirens](#sirens) |
| `speakers` | Speakers for the spoken messages, each with its volume |
| `hide_empty` | `true`: its card is left out of the [Vigie panel](/ha/vigie/panel/) while it has nothing to show in the period on screen, no door open and no detector on. Useful for a zone with nothing but leak detectors |
| `night` | At night: `full` (sirens and checks, the default), `check` (checks only), `"off"` (someone sleeps here) |

At least one contact in the house must be a main door. The zone's key (`living_room`) is lowercase letters without accents, digits and `_`, not digits only. It names the zone's entities and its capture folder, so it can't be changed once the zone is added; `name` is what is shown.

## Cameras

```yaml
zones:
  living_room:
    camera:
      image: camera.living_room_snapshot        # a fast still image: any camera.* entity
      hd: camera.living_room_hd                 # optional: one HD frame from the stream
      signal: sensor.living_room_cam_rssi       # optional: its Wi-Fi signal (dBm), shown in its health
```

- Only `image` is required. Without `hd`, the checks and the evidence use the still images.
- **Its address:** Vigie pings each camera every 5 s, to notice it going offline ([Tampering](/ha/vigie/how-it-works/#tampering)) and to measure its network. It takes the address from the camera's own integration. Set `host: 192.168.1.40` when there is none to take: a camera behind a video recorder, or an integration without an address. Vigie's settings page notes the cameras it can't ping.
- **Another liveness sensor:** `ping: binary_sensor.…` decides whether the camera is reachable, instead of Vigie's ping (which still measures the times).
- **A camera that sleeps** (on battery) or never answers pings: `ping: false`. Vigie doesn't ping it, and doesn't tell when it stops answering.
- **Slow or fast camera:** the timeouts suit Tapo cameras (a still image in about 0.2 s, an HD frame in about 2.5 s). Change them with `timeouts: {direct, hd, hd_hold}`, in seconds.
- **A camera captured more or less often than the others:** `every` and `hd_every` (seconds) replace the global `capture.every` and `capture.hd_every` for that camera. `every` is at most 30 s, and `hd_every` at least `every`: when you raise `every` above the global `capture.hd_every`, set `hd_every` too.
- **Still images that don't come from the camera itself** (e.g. a video recorder's latest frame, while `hd` still reads the camera): `separate_queues: true`. By default a camera serves one request at a time, so a still image waits behind a slow HD frame and the capture skips its slots meanwhile. With separate queues, still images and HD frames each have their own queue: the capture keeps the same rhythm (an image every `capture.every`, an HD frame in place of one every `capture.hd_every`), but a still image no longer waits for an HD frame being taken. Leave it off when both come from the camera: most cameras can't take two requests at once.
- **When those still images fail:** `fallback` names another camera entity for the same view, e.g. the camera's own snapshot when `image` is a video recorder's. Vigie asks it at once when `image` fails, in turn with the HD frames, and goes back to `image` once it is live again. Without it, only the HD frames are left.
- **Frozen images:** a video recorder that lost a camera keeps serving its last image. When `image` is Frigate's, Vigie refuses a still image that stays the same for 5 s. `frozen: true` does it for another recorder, `frozen: false` never.
- **A live video in the panel** instead of Vigie's images: `live: image` plays the video of the `image` entity (e.g. a video recorder's restream), `live: hd` that of the `hd` entity. The panel opens it through Home Assistant's camera API (WebRTC, else HLS), only while the camera is on screen; Vigie's images go on underneath and show whenever the video is down. `hd` opens one more stream on the camera for as long as it is watched, which may slow its HD frames. `captures` (the default), or a `live` naming an entity the camera doesn't have: Vigie's images only. Details: [the panel](/ha/vigie/panel/#vigie-watching-the-house).
- **A camera that uploads its own clips by FTP** (a doorbell): `recordings: /media/doorbell` reads a Reolink layout; `recordings: {path, folders, time}` describes another one. Each clip is an event by default (`events` below). The panel plays them ([how](/ha/vigie/panel/#cameras-that-upload-their-own-clips)). The time in a clip's name must be that of its first second.
  - `events`, beside `path`: what each upload becomes.
    - `true` (the default): an event of the camera, "Recording".
    - `person` or `motion`: the same event, labelled with that type. It is only a label: clips come about a minute after they end, too late for an alarm. To check a detection or set off the alarm, use the zone's [sensors](#presence-sensors).
    - `false`: footage only. The clip plays on the camera's timeline (a thin line shows where), with no event: nothing in the ◀ ▶ arrows, the arm session or the incident report. It still goes to the incident's Drive folder, its picture can still be used by an incident's summaries, and it is deleted after `retention.recordings`. A picture sent without a clip isn't shown. Without Home Assistant's `ffmpeg`, or when Frigate records the camera too, these clips aren't shown either.
    - A change applies to new uploads; those already there keep their type.
  - `reindex: true`, beside `path` (off by default): Vigie rewrites each new clip with its index first, so it opens faster in the panel, mostly from outside. Nothing is re-encoded, and the camera's file is replaced only once the copy is proven to hold the same video and sound. It takes no more room, but writes each clip to the disk again. Useful for a camera whose clips have no index (a Reolink); `ffmpeg` does it.
- **A camera recorded all the time by [Frigate](https://frigate.video)** (through Frigate's Home Assistant integration): `frigate: true`, or `frigate: {camera: living_room}` to name its Frigate camera. The whole setup, step by step: [Vigie with Frigate](/ha/vigie/frigate/). With `true` (or `{}`), the name is that of the `image` entity when that entity is Frigate's; otherwise the Overview tab says what is missing. Absent, empty or `false`: off.
  - During an incident, Vigie sends Frigate's own files (about 10 s each, `<zone>_<date>_<time>_seg.mp4`) to the incident's Drive folder as Frigate writes them, 15 to 45 s after the fact, and those of the last `drive.backfill` as archives. It reads them from `files` (`/media/frigate/recordings`, the Frigate add-on's folder) and asks Frigate nothing. They stay in `<storage.root>/footage/<incident>/` too, as hard links: no extra room until Frigate deletes its own. Without that folder (Frigate on another machine), only the clips below.
  - When an incident ends, Vigie copies each such camera's footage of it, from `before` (60 s) before its start to its end, at most `max` (30 min), into its own storage (`<storage.root>/footage/<incident>/`, about 1.3 MB a minute for a sub-stream) and the incident's Drive folder. The copy is kept and deleted with the incident (`retention.keep`), whatever Frigate's own retention. `copy: false`: no copy.
  - `events: true` (off by default, needs detection on in Frigate): Frigate's detections (its review items) become the camera's events, as traces like a doorbell's clips: on its timeline with Frigate's thumbnail (copied, kept `retention.recordings`), ▶ playing the footage. One whose Frigate sensor already made an event (a `check`) joins it.
  - `pause_in_privacy` (on by default): Frigate stops recording the camera while it is private and records again when it leaves privacy (see [Camera privacy](#camera-privacy)). Vigie then owns the camera's Frigate recordings switch: it keeps it on whenever the camera isn't private. `false`: Vigie leaves it alone.
  - Vigie measures how much of the footage is missing and keeps it with the cameras' health ([Monitoring](/ha/vigie/panel/#monitoring)). It expects continuous recording in Frigate (`record.continuous`): with motion-only recording, the rest counts as missing.
  - Vigie never deletes Frigate's files.
  - It can sit beside `recordings` on the same camera: a doorbell can upload its clips and be recorded by Frigate.

### Camera privacy

While house privacy is on (the default), each camera watches only in the situations of its `watch_during` and is private the rest of the time: Vigie takes no image of it, the panel shows none, and Frigate doesn't record it. The rules: [Camera privacy](/ha/vigie/how-it-works/#camera-privacy).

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
        watch_during: [disarmed, night, away, vacation, visit, triggered]   # never private
```

- **`watch_during`:** when the camera watches, among `disarmed`, `night`, `away`, `vacation`, `visit` (a visit while armed) and `triggered` (the alarm going off, whatever the mode; a fire or a leak, whatever the alarm's state). Default: `[night, away, vacation, visit, triggered]`, so private while disarmed; in a zone set to `night: off`, without `night`, so private at night too. With `disarmed` in it, the camera is never private. Without `triggered` or `away`, the camera gives an alarm no images, checks or evidence.
- **`switch`:** the camera's privacy switch (a Tapo's privacy mode): Vigie closes and opens it. Without one, the camera has no shutter and Vigie keeps it private itself (its state is `switch.vigie_<zone>_privacy`). The camera still films then: clips it uploads on its own (`recordings`) still show on its timeline.
- **`auto`** (default true): Vigie makes the camera private or not after `watch_during`. `false`: never on its own; the panel's button, its switch or your automations do it. A camera left private that way stays dark during an alarm.
- **`preset_select`, `private_preset`, `normal_preset`:** a camera that can turn goes to `private_preset` before going private (none: it doesn't move), and back to `normal_preset` (`Normal`) when it starts watching.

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

### Without internet

While the internet is down, a cloud vision model can't check anything. Enough detections then start the countdown on their own ([what happens](/ha/vigie/how-it-works/#without-internet)). It needs [an internet ping](#internet). The defaults suit most sensors; each one can have its own:

```yaml
offline:
  rule: {detections: 3, within: 45}               # each sensor on its own
  joint: {detections: 3, within: 45, zones: 1}    # all of them together
zones:
  living_room:
    sensors:
      - {entity: binary_sensor.living_room_person, kind: person, check: true, offline: {detections: 2, within: 30}}
      - {entity: binary_sensor.living_room_nvr, kind: person, check: true, offline: {detections: 1, on_for: 10}}
  cat_corner:
    sensors:
      - {entity: binary_sensor.cat_corner_person, kind: person, check: true, offline: record}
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

**To try it:** turn the [sounds off](/ha/vigie/modes/#sounds-off), arm away, call `vigie_alarm.simulate` with `internet_lost`, wait `tamper.internet_lost_after`, then walk around. `internet_back` ends it.

## Sirens

A zone's `sirens` can be:

- **`siren.*` entities** (the simplest): any Home Assistant siren. Their tone, volume and duration are in `sounds.alarm.siren`.
- **Zigbee2MQTT sirens** exposed as separate entities: the NEO NAS-AB02B2 is found from `switch.<id>_alarm`. For another model, name its entities: `{entity: switch.…, duration: number.…, melody: select.…, volume: select.…}`.
- **A speaker playing an alarm sound** (`media_player.*`), with the sound files that ship with Vigie. Useful for a camera with a speaker, whose own siren often can't be held on.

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
      voice: {after: 0, duration: 1800, every: 45}
      sirens: {after: 0, duration: 1800}
    notify: [{to: [phones], level: alarm}]
    record_for: 1800
  leak:
    warn_default:
      voice: {after: 60, duration: 1800, every: 45}
      sirens: {after: 600, duration: 600}
    notify: [{to: [phones], level: important}]
    record_for: 1800
```

- **`warn_default`** says what sounds, in seconds: `after` the detection, for a `duration` from its own start. `every` is the time from one message to the next (at least 15; 0: said once). A step left out never comes.
- **`warn_home`, `warn_night`, `warn_away`** replace `warn_default` in their situation. **Each starts from nothing:** only the steps written in it happen. So `warn_away: {}` means notifications only.

  ```yaml
  hazards:
    leak:
      warn_night:
        voice: {after: 120}      # no sirens at night
      warn_away: {}              # nobody home: notifications only
  ```
- **`notify`** is a list; writing it replaces the default one, so keep `phones` in it. In each entry:
  - `to`: `phones` (`notify.targets`), `groups` (`whatsapp.alert_chats`), a `notify.*` or `script.*` action, a WhatsApp chat id. A chat named only here can't command Vigie.
  - `when`: among `home`, `night`, `away`. Left out: all.
  - `after`: seconds, unless someone has seen it by then. Left out: at once for phones, `whatsapp.start_after` for chats.
  - `level`: the phones' [level](#notifications).

  ```yaml
      notify:
        - {to: [phones]}
        - {to: [groups], when: [away], after: 300}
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
      warn_default: {voice: {after: 300}}
      warn_night: {}
  ```
- **The words** are the messages `fire`, `leak` and `hazard` (your own ones), with their speakers and volume: [Spoken messages](#spoken-messages). By default every zone's speakers say them.

What follows from a detection, step by step: [How it works](/ha/vigie/how-it-works/#fire-and-leaks).

## Internet

Vigie needs to know when the internet is down, for two things: a cut line may be [tampering](/ha/vigie/how-it-works/#tampering), and a cloud vision model can't be asked meanwhile ([Without internet](#without-internet)). Give it a ping:

1. In **Settings › Devices & services**, add the **Ping** integration with an address on the internet that always answers, such as `1.1.1.1`.
2. Name its `binary_sensor` in Vigie's configuration:

```yaml
tamper:
  internet_ping: binary_sensor.internet
  internet_lost_after: 60        # s down before the alert
```

Without it, Vigie notices neither.

### A second internet link

With a backup link (a 4G router, for example), **there is nothing more to set**: the ping above stays on when the backup takes over, so the vision model goes on checking. But Vigie then doesn't notice that the main line was cut, which may be tampering. To be alerted too, give it a sensor for each question:

```yaml
tamper:
  internet_ping: binary_sensor.main_link     # does the main link work? Off: tampering
offline:
  ping: binary_sensor.internet               # is there internet, by any link?
  after: 60
```

| `internet_ping` | `offline.ping` | Alert "Internet down", strong sign | Detections |
|---|---|---|---|
| on | on or off | no | checked by the model |
| off | on | yes | checked by the model |
| off | off | yes | [their own rules](#without-internet) |

**`offline.ping`** is an ordinary ping of an internet address, for example 8.8.8.8 with Home Assistant's Ping integration.

**`tamper.internet_ping`** can be any `binary_sensor` that is on while the main link works, and off when it doesn't, even on the backup. How to get one depends on what switches the links:

| Your setup | The sensor |
|---|---|
| The router's integration in Home Assistant shows the state of each link | That state: no ping needed. If it isn't a `binary_sensor` that is on when the link works, make one with a template (below) |
| The router can send an address through a link of your choice (a static route, a policy rule) | A ping of that address, always sent through the main link, with no fallback to the other one |
| You can only filter what goes through the backup link (its own firewall) | A ping of an address that the backup drops. For example, a small Linux router that switches to the backup link and drops the pings to 1.1.1.1 there: 1.1.1.1 answers through the main link only, 8.8.8.8 through both |
| The backup box does none of this | Perhaps a template on your public IP address, if the main link's never changes. An address your provider changes would be taken for a cut |

For the routes and the filters, choose an address that nothing else at home needs: neither your DNS server, nor the one `offline.ping` uses.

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

- **Check it before relying on it:** unplug the main line. `internet_ping` must go off and stay off, `offline.ping` must be on again once the backup has taken over.
- **`offline.after`** (empty: `tamper.internet_lost_after`) is how long neither sensor must be on before the detections' [own rules](#without-internet) apply. Make it longer than the switch from one link to the other plus the pings' interval: Home Assistant's ping sensors look every 30 s, so 60 s for a switch of 15 s.
- **`offline.ping` unavailable:** `tamper.internet_ping` decides alone. Vigie refuses the same sensor in both.
- **To try Vigie's side:** `vigie_alarm.simulate` with `main_link_lost` cuts the main link only, `internet_lost` both. `internet_back` ends either one: don't forget it, the sensors say nothing until they change.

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
| important | a camera or siren offline, the garden watch, contacts bypassed at arming, armed without sirens, the alarm over, disarmed after a countdown or an alarm | high priority | time-sensitive |
| info | disarmed from away, the internet lost, a detection only recorded | default | default |
| low | the sirens muted, armed | low priority | passive |

- **Android:** give the `alarm_stream` channel a loud sound in the Companion app's notification settings.
- **iOS:** allow the app's critical alerts.
- **A tap opens the Vigie panel** on what the notification is about ([From a notification](/ha/vigie/panel/#from-a-notification)); the Drive folder of "Alarm over" is a button. Only Home Assistant admins can open the panel: list the others' phones in `without_panel`, and a tap there opens the Drive folder when there is one, else the app.
- **A `script.*` target** receives `title`, `message` and `data`, to route notifications your own way.

## Spoken messages and notifications

Vigie has a fixed list of spoken messages and notifications, each a **kind**. You can turn a kind on or off, reword it, send it somewhere else, and set its level or volume. To say or send something Vigie doesn't, write an automation on [Vigie's events](/ha/vigie/automations/).

In **Settings**, the `messages` and `notifications` cards list every kind, by subject, one row each:

- **On or off:** a switch.
- **What is said:** Vigie's default in grey, your own wording in the text colour with a dot. A notification shows what it is for; its default wording isn't listed yet.
- **Where, or to whom:** a dashed tag is the default (the entry zone, every zone…); a coloured one is yours. So are the level and the times before the end.
- **Click a row** to edit it in place: the text (empty: the default; the kind's placeholders are inserted with a click), the speakers or recipients, the volume or level, the times. **All back to default** removes everything you set for it. **Hear it** says the saved text.
- **All / On / Off / Yours** filter the rows. Only what differs from the defaults is saved, as in the YAML below.

![Settings › messages: a row per kind, by subject; visit_ending opened, with its text, speakers, volume and times](/ha/vigie/assets/messages.png)

```yaml
messages:
  intrusion: You are being filmed. Leave now.     # a text alone: the new wording
  lights_off: {enabled: false}
  entry_warning:
    before: [90, {before: 30, text: "Thirty seconds. The siren is next."}]
  arming: {before: [30]}                          # also 30 s before the end of the exit delay
  armed: {enabled: true, volume: 0.4}
  person_seen: {speakers: [living, hall]}
notifications:
  summary: {level: important}
  changes_seen: {enabled: false}
  armed: {enabled: true, targets: [notify.mobile_app_my_phone]}
  bypassed: {title: "Left open: {labels}"}
  visit_ending: {before: [900]}
```

| Option | Spoken message | Notification |
|---|---|---|
| `enabled` | said or not | sent or not |
| text | `text` | `title`, `message` |
| where | `speakers`: zone keys (`garden`: with a garden watch, the garden warning's speakers), instead of the default ones | `targets`, instead of `notify.targets` |
| `level` | – | `alarm`, `important`, `info` or `low`, instead of Vigie's |
| `volume` | 0 to 1, instead of each speaker's | – |
| `before` | timed kinds: when, in seconds before the end | the same |

- **Every kind can be turned off**, the alarm's own ones too. Turning off `welcome`, `night_door` or `home_door` leaves a resident walking in with no spoken warning before the siren; turning off `countdown` or `triggered` leaves you without the alarm's notifications and their buttons.
- **Placeholders:** each kind lists its own; any other is refused. A literal brace is doubled: `{{`. A spoken message takes the name alone (`{seconds_left}`); a notification's `title` or `message` may format it (`{likelihood:.0%}`).
- **Timed kinds** (`entry_warning`, `arming`, `visit_ending`) take `before`: a list of seconds, or of `{before, text}` for a text of its own. A time that doesn't fit (a 60 s warning in a 45 s countdown) is skipped. For none at all, turn the kind off (`enabled: false`).
- **Without internet:** the messages whose words are known in advance are generated when Vigie starts or applies its settings, so a cloud voice still says them.
- **A spoken message turned off** is a mute of its own. The filters apply in this order: the [rehearsal](/ha/vigie/modes/#rehearsal), the [silent alarm](/ha/vigie/modes/#silent-alarm) (visits included), the message's own `enabled`, [sounds off](/ha/vigie/modes/#sounds-off) (sirens only). The visit's own messages (`visit_start`, `visit_ending`, `visit_over`) are said during the visit.
- **New kinds that are on by default** start talking after an update: `arming`, `open_at_arming`, the visit messages, `person_seen`, `tamper`. Turn off the ones you don't want.

### Spoken messages

| Kind | When | Where by default | Placeholders | Default |
|---|---|---|---|---|
| `welcome` | A countdown starts while away. | the entry zone | `{seconds_left}` | on |
| `no_door` | Instead of the welcome: someone is indoors while away though no main door opened (`alarm.entry_no_door`). | every zone's speakers | `{seconds_left}` | on |
| `entry_warning` | Before the end of an away countdown, with the entry chime. Timed: `before` [60, 30] s by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `disarmed` | Disarmed after a countdown or an alarm while away. | the entry zone | `{who}` | on |
| `night_door` | A contact opens at night (the countdown). | the night zone | `{label}` | on |
| `intrusion` | The alarm going off while away, again every triggered.message_every. | every zone's speakers | – | on |
| `home_door` | A contact opens in home mode (the countdown). | the entry zone | `{label}` | on |
| `night_intrusion` | The alarm going off at night or in home mode, once. | the night zone, or the entry zone in home mode | – | on |
| `lights_off` | A light switched on during an away alarm (turned off again). | every zone's speakers | – | on |
| `garden_warning` | The garden watch's first level. | the garden's speakers | – | on |
| `garden_night` | Someone still in the garden at night. | the night zone | – | on |
| `arming` | The exit delay starts; with `before`, also again before its end. Timed: no `before` by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `open_at_arming` | Arming with contacts open: they are ignored until disarmed. | the entry zone, or the night zone at night | `{labels}` | on |
| `armed` | The exit delay is over: armed away. Home mode armed. | the entry zone | – | off |
| `night_armed` | Night mode armed. | the night zone | – | off |
| `visit_start` | A visit starts. | the entry zone | `{who}` | on |
| `visit_ending` | Before the end of a visit that has an end. Timed: `before` [300, 120] s by default. | the entry zone | `{seconds_left}`, `{minutes_left}` | on |
| `visit_over` | A visit ends while the alarm is on. | the entry zone | – | on |
| `person_seen` | The alarm going off while away: someone seen in a zone for the first time (instead of the next intrusion message). | every zone's speakers | `{zone}` | on |
| `tamper` | The alarm going off: a watched camera or siren goes offline. | every zone's speakers, the night zone at night | `{name}` | on |
| `fire` | A detector of the fire hazard goes off: said again and again (hazards.fire.warn_….voice). | every zone's speakers | `{label}` | on |
| `leak` | A detector of the leak hazard goes off (hazards.leak.warn_….voice). | every zone's speakers | `{label}` | on |
| `hazard` | A detector of a hazard of your own goes off. | every zone's speakers | `{hazard}`, `{label}` | on |
| `test` | The Tests tab's test message. | the speaker picked | – | on |

### Notifications

The level shown is the one Vigie gives. Six kinds vary, their highest is shown: `hazard` and `hazard_unseen` (set, with who gets them, in [`hazards`](#fire-and-leaks) only), `summary` (`alarm` from a 40 % likelihood, else `important`), `person_detected` (`info` from a sensor with `check: record`), `disarmed` (`important` after a countdown or an alarm, else `info`) and `whatsapp_visit` (`important` when the end is postponed, else `info`).

| Kind | When | Level | Placeholders | Default |
|---|---|---|---|---|
| `countdown` | A countdown starts, with its Disarm, Alarm now (and at night or in home mode I'm leaving) buttons. | alarm | `{labels}`, `{seconds}` | on |
| `triggered` | The alarm goes off. | alarm | `{reason}` | on |
| `home_during_alarm` | A resident comes home while the alarm goes off: it is not disarmed. | alarm | – | on |
| `resume` | Home Assistant restarted during an alarm. | alarm | – | on |
| `person_detected` | The person check (or a trusted sensor) confirms someone. | alarm | `{zone}` | on |
| `person_seen` | A camera check round sees someone during the alarm. | alarm | `{zone}`, `{description}` | on |
| `no_image` | A detection the camera gave no image for: not checked. | alarm | `{zone}`, `{state}` | on |
| `llm_unavailable` | A detection the vision model couldn't check. | alarm | `{zone}`, `{state}` | on |
| `armed_quiet` | Armed away or vacation while the sirens won't sound: sounds off, silent alarm or a visit. | important | `{why}` | on |
| `camera_lost` | A watched camera stops answering. | important | `{name}`, `{seconds}` | on |
| `siren_lost` | A watched siren becomes unreachable. | important | `{name}`, `{seconds}` | on |
| `internet_lost` | The internet is down while armed (with a second link: the main one). | important | `{seconds}` | on |
| `internet_recap` | The internet is back: what was detected meanwhile, whether the alarm went off. Nothing happened: not sent. | alarm | `{minutes}`, `{detections}`, `{zones}`, `{reason}` | on |
| `camera_back` | A lost camera answers again. | info | `{name}` | on |
| `siren_back` | A lost siren is reachable again. | info | `{name}` | on |
| `cameras_down` | Cameras unreachable at arming. | info | `{zones}` | on |
| `camera_blind` | While armed: cameras that answer but give no live image, from any source. | important | `{zones}` | on |
| `camera_sees` | Those cameras give live images again. | info | `{zones}` | on |
| `frigate_down` | While armed: Frigate gives no live image of two cameras or more. It says whether the cameras' own are used. | important | `{zones}` | on |
| `frigate_back` | Frigate's images are live again. | info | `{zones}` | on |
| `sirens_down` | Sirens unreachable at arming. | info | `{sirens}` | on |
| `contacts_lost` | Door or window contacts unreachable, while armed or at arming. | important | `{labels}` | on |
| `contacts_back` | Every lost contact is reachable again. | info |  | on |
| `changes_seen` | A camera check sees signs of a burglary. | alarm | `{zones}`, `{changes}` | on |
| `summary` | The incident summary, with its likelihood. | alarm | `{label}`, `{likelihood}`, `{text}` | on |
| `sirens_stopped` | The sirens stop: no sign of anyone for a while. | info | `{minutes}` | on |
| `sirens_restarted` | A sign turns the sirens back on. | alarm | `{what}` | on |
| `incident_over` | The trigger time is over: back to armed (or disarmed, as before the alarm), with what was seen and the Drive link. | important | `{minutes}`, `{zones}`, `{label}`, `{likelihood}`, `{folder}` | on |
| `armed` | Armed: the mode, and what was bypassed. | low | `{mode}`, `{labels}` | off |
| `bypassed` | Armed with contacts open: ignored until disarmed. | important | `{labels}` | on |
| `leaving` | The countdown's I'm leaving button: armed away. | info | `{seconds}` | on |
| `disarmed` | Disarmed from away or vacation: who and how. | important | `{who}`, `{how}` | on |
| `code_refused` | A wrong alarm code (and the lock after too many). | important | `{what}` | on |
| `muted` | Sounds off: a siren that would have sounded. | low | `{what}` | on |
| `visit_started` | A visit starts. | info | `{end}`, `{source}` | on |
| `visit_person` | Someone seen during a visit (recorded, no alert). | important | `{zone}` | off |
| `visit_ending` | A visit ends soon. Timed: `before` [300] s by default (5 min). | info | `{seconds_left}`, `{minutes_left}`, `{until}` | off |
| `visit_over` | A visit is over. | info | `{duration}` | on |
| `silent_started` | The silent alarm is turned on. | info | `{end}`, `{source}` | on |
| `garden` | Someone in the garden while armed: the first level. | important | `{what}` | on |
| `garden_still` | Still someone in the garden: the outdoor siren. | important | `{minutes}` | on |
| `garden_clear` | Nobody left in the garden: the watch is over. | info | – | on |
| `hazard` | A smoke, leak… detector goes off. Who gets it and its level: hazards.&lt;key&gt;.notify. | alarm | `{hazard}`, `{label}` | on |
| `hazard_unseen` | The voice and the sirens of a hazard ended and nobody has seen it. To the same phones. | alarm | `{hazard}`, `{label}` | on |
| `hazard_over` | A hazard's recording ended, with its Drive link. | info | `{hazard}`, `{label}`, `{folder}` | on |
| `shut_off_failed` | What a hazard shuts off (hazards.&lt;key&gt;.shut_off) didn't answer. | alarm | `{hazard}`, `{name}` | on |
| `detector_lost` | A smoke, leak… detector is unavailable for a while, in any alarm state. | important | `{labels}` | on |
| `drive_failed` | Drive is out of reach, or refuses pictures. | important | `{error}` | on |
| `drive_back` | Drive answers again: what an outage held back is sent. | info | `{files}` | on |
| `whatsapp_down` | Vigie's WhatsApp is down. | important | `{text}` | on |
| `whatsapp_up` | Vigie's WhatsApp is back. | info | – | on |
| `whatsapp_keepalive` | The weekly reminder to open WhatsApp Business. | info | – | on |
| `whatsapp_disarm_failed` | A disarm asked from WhatsApp failed. | important | `{name}` | on |
| `whatsapp_visit` | A visit or silent alarm ended or extended from WhatsApp. | important | `{name}` | on |

Tests, rehearsals and the Tests tab's notifications have no kind: they are always sent.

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
- **Home mode** (`armed_home`) uses `alarm.entry_night` and `night.sirens_for`, but not the times, the zone nor the zones' `night: "off"` for the sirens. See [how it works](/ha/vigie/how-it-works/#alarm-states).

## Disk use

The cameras are captured all the time, so an incident has the pictures from before the countdown.

| | Default | Disk |
|---|---|---|
| Capture | an image every 10 s, an HD frame every 20 s | about 50 MB an hour per camera |
| Kept | every image for 1 h, then one per 30 min up to 24 h | about 60 MB per camera in all |
| Events and incidents | their pictures, 45 days | depends on how many |
| Visits | their capture, 15 days | |
| Camera health | a file per day, 30 days (`retention.metrics`) | about 1 MB a day, 0.3 MB more with Frigate cameras |
| Frigate footage (`camera.frigate`) | each incident's and of the 30 min before it, with the incident (45 days) | about 1.3 MB a minute per camera, twice that during the incident (files and clips) |

- **More costs disk fast:** a day of every image (`retention.full: 86400`) is about 1.2 GB per camera.
- **To use less:** shorten `retention`, or capture less often (`capture`).
- **To stop capturing a camera at some moments,** use its privacy ([Camera privacy](#camera-privacy)): a private camera isn't captured.

The **Monitoring** tab of Vigie tools shows what each category takes.

## Other settings

Each one has its help and default in the editor. Unknown keys are refused, and so is a key written twice in a section, so a typo never goes unnoticed. An on/off setting takes `true` or `false`, without quotes (`"false"` is refused); left empty, it takes its default.

| Section | What it sets | More |
|---|---|---|
| `alarm` | Exit and entry delays, how long the alarm rings, the codes. A code with `visitor: true` starts a visit instead of disarming | [Visits](/ha/vigie/modes/#visits) |
| `language` | `en` or `fr`: notifications, WhatsApp, entity names, the journal, the spoken messages' defaults | |
| `messages`, `notifications` | Each spoken message and notification: on or off, its words, where it goes | [Spoken messages and notifications](#spoken-messages-and-notifications) |
| `entry` | The entry zone: its speakers say the countdown's messages, its sirens chime | |
| `sounds` | How each kind of siren sounds for the alarm, and the entry chime | [Sirens](#sirens) |
| `triggered` | The alarm going off: how long the sirens last after the last sign, the voice message's rhythm | [The alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off) |
| `hazards` | Smoke, leaks and dangers of your own: how people are warned, who is told, what is shut off | [Fire and leaks](#fire-and-leaks) |
| `blinds` | A cover closed when the alarm goes off | |
| `arming` | `residents`: arms when the last one leaves, disarms when one comes back | [Arming](/ha/vigie/how-it-works/#arming-and-disarming) |
| `visitors` | Visitors' devices, how long a visit lasts, the visitor card | [Visits](/ha/vigie/modes/#visits) |
| `garden` | The garden watch: its zone, floodlight and delays. No section, no garden watch | [The garden](/ha/vigie/how-it-works/#the-garden) |
| `lights` | `exclude`: lights never turned off during an alarm (floodlights, decorations), as entities or `"*<suffix>"`. `ignore_automations`: automations that may switch lights | |
| `entrance_light` | A light turned on when someone comes in after dark | |
| `prompts` | What the vision model is told: `household` (who may come in, pets) and each zone's `note` | |
| `gemini` or `openai` | The vision model | [Setup](/ha/vigie/setup/#gemini-vision-model) |
| `person_check`, `summary` | How sure the vision model must be, and how often the incident summaries come | [The person check](/ha/vigie/how-it-works/#the-person-check) |
| `drive` | Off-site copies on Google Drive | [Setup](/ha/vigie/setup/#google-drive-off-site-copies) |
| `whatsapp` | Alert groups and visitor chats | [WhatsApp](/ha/vigie/whatsapp/) |
| `google_assistant` | Arming and disarming by voice | [Google Assistant](/ha/vigie/modes/#google-assistant) |
| `vacation` | The presence simulation | [Presence simulation](/ha/vigie/modes/#presence-simulation) |
| `offline` | How many person detections start the countdown while the internet is down | [Without internet](#without-internet) |
| `tamper` | When a lost camera or internet counts as tampering | [Internet](#internet), [Tampering](/ha/vigie/how-it-works/#tampering) |
| `capture`, `retention`, `storage` | How often cameras are captured, how long pictures are kept, where | [Disk use](#disk-use) |
| `panel` | The timelines' default length, an action called after each save | |
