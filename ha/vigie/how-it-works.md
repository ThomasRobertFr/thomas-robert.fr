---
title: "How Vigie reacts"
nav-title: "How it works"
permalink: "/ha/vigie/how-it-works/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/how-it-works.md"
---

What Vigie does for each event, in each alarm state. The [README](/ha/vigie/) gives the overview; this page has the rules. To react to any of it from your own automations: [Automations](/ha/vigie/automations/). Settings are named as in the configuration ([configuration](/ha/vigie/configuration/)), with their default.

- [Alarm states](#alarm-states)
- [What each event does](#what-each-event-does)
- [Doors and windows](#doors-and-windows)
- [The person check](#the-person-check)
- [Without internet](#without-internet)
- [The garden](#the-garden)
- [The alarm going off](#the-alarm-going-off)
- [Fire and leaks](#fire-and-leaks)
- [Notifications](#notifications)
- [Tampering](#tampering)
- [Arming and disarming](#arming-and-disarming)
- [Camera privacy](#camera-privacy)

## Alarm states

Vigie is the alarm: `alarm_control_panel.vigie`. "Armed" means away, vacation, night or home; the mode only changes what each event does.

**Home mode** (`armed_home`) is for arming while you are in and awake, at any hour. What this page says of the night applies to it (every contact starts the countdown, nobody indoors sets anything off, `watch_during: night`), except:

- **No schedule:** `night.at` and `night.wake_at` leave it alone. You arm it and disarm it yourself; changing between home and night takes a code.
- **The garden isn't watched:** the person there may be you.
- **Every zone's sirens ring,** `night: "off"` ones too: nobody is asleep. As at night, once, for `night.sirens_for`.
- **The messages** are said in the entry zone, not the night zone: `home_door` instead of `night_door`, `armed` instead of `night_armed`, `night_intrusion`. `tamper` is said on every zone's speakers.

Every contact counts, in every mode: there is no list of contacts per mode.

```mermaid
stateDiagram-v2
  [*] --> disarmed
  disarmed --> arming: arm away or vacation
  disarmed --> armed: night time, night or home mode
  arming --> armed: exit delay over
  armed --> pending: a main door, any contact at night, or a person (away)
  pending --> triggered: entry delay over, or another contact (away)
  armed --> triggered: another contact (away), the garden watch
  triggered --> armed: trigger time over
  disarmed --> triggered: vigie_alarm.trigger
  triggered --> disarmed: trigger time over, if it went off while disarmed
  arming --> disarmed: disarm
  armed --> disarmed: disarm
  pending --> disarmed: disarm
  triggered --> disarmed: disarm
```

| Setting | Default |
|---|---|
| Exit delay (`alarm.exit`) | 90 s away and vacation, none at night and home |
| Entry delay (`alarm.entry`; at night `alarm.entry_night` if set) | 120 s |
| Entry delay when someone is indoors though no main door opened (`alarm.entry_no_door`) | 20 s |
| Trigger time (`alarm.trigger_time`), then back to armed (to disarmed if it went off while disarmed) | 30 min |

| Change | Vigie does |
|---|---|
| disarmed → arming or armed | The cameras that watch in that mode leave privacy ([Camera privacy](#camera-privacy)). The cameras and sirens that answer are watched; the others get one alert. Said in the entry zone: `arming` with the exit delay, then `open_at_arming` naming what is open (at night, in the night zone). Contacts still open when the exit delay ends are bypassed: "⚠️ Alarm armed with bypassed sensors". Arming away while the sirens won't sound (sounds off, the silent alarm, a visit): "🔕 Alarm on without sirens". |
| arming → armed | `armed` said in the entry zone, `night_armed` in the night zone (both off by default); the `armed` notification (off by default). |
| armed → pending | The incident starts: the capture goes to Drive with the 30 min before, camera LEDs on. The countdown notification and the welcome message (`no_door` instead, on every speaker, when nobody came in by a main door). |
| pending or armed → triggered | The alarm goes off ([below](#the-alarm-going-off)). A garden watch ends. |
| disarmed or arming → triggered | Only by the `vigie_alarm.trigger` service: [the alarm with people home](#set-off-by-an-automation). An exit delay is given up. |
| triggered → armed | The incident ends: sirens, checks and uploads stop. "✅ Alarm over": how long, who was seen, the last summary's likelihood, a button to the Drive folder. Cameras recorded by Frigate (`camera.frigate`): their footage of the incident is copied to Vigie's storage and the Drive folder, half a minute later. An alarm that went off while disarmed ends the same way, back to disarmed. |
| any → disarmed | The same, plus every timer cancelled, the cameras private again after their `watch_during` while house privacy is on (the default), and "Alarm disarmed." said after a countdown or an alarm while away. From away or vacation, the `disarmed` notification says who and how (a code, coming home, WhatsApp, the notification's button). |
| Home Assistant restarts | The saved state comes back, its delay going on (a countdown gets at least 30 s). An alarm still going off resumes as the same incident (same Drive folder), with the sirens only if someone was seen recently. The delay before arming an empty house goes on too (at least 30 s). A `night.at` or `night.wake_at` that passed less than an hour ago while Home Assistant was stopped is caught up. |

**Who disarms:** a code (keypad, card), the Disarm button of the countdown's or the alarm's notifications, "stop" in a WhatsApp alert group, or the first resident coming home (not while the alarm goes off). Arming needs no code; disarming does. Five wrong codes in a row lock every code for 2 minutes.

**Codes** (`alarm.codes`): a resident's code disarms. A visitor's code (`visitor: true`) never disarms: it starts a [visit](/ha/vigie/modes/#visits). The Google code only works through Google Assistant ([Google Assistant](/ha/vigie/modes/#google-assistant)).

## What each event does

A **sign** means someone is inside: while the alarm goes off away, it keeps the sirens on, or turns them back on.

| Event | Disarmed, exit delay | Away, vacation | Night | Countdown | Alarm going off |
|---|---|---|---|---|---|
| A main door opens | entrance light ¹, if disarmed less than 10 min ago | the entry countdown: notification, welcome message and chime, reminders 1 min and 30 s before the end · entrance light ¹ | the entry countdown: notification with "I'm leaving", message in the bedroom · entrance light ¹ | entrance light ¹ | sign |
| Another contact opens (window, back door) | – | alarm at once | countdown, message in the bedroom | away: alarm at once | sign |
| A contact bypassed at arming opens again | – | main door: the countdown · other: alarm at once | the countdown | – | sign |
| A zone's presence sensor | – | per its `check:` ([The person check](#the-person-check)) | the garden only | checked by the model, or trusted without one: first alert per zone | the same; a person is a sign |
| The garden camera detects something | – | floodlight at once | floodlight at once | floodlight at once | floodlight at once |
| A light switched on | – | – | – | – | away: turned off again, a message (at most one a minute), sign |
| A camera or siren offline for 60 s | – | alert | alert | alert | alert, strong sign |
| Internet lost for 60 s | – | alert | alert | alert | alert, strong sign |

¹ Only after dark, and only if the entrance light is off. Tampering never sets the alarm off on its own. During a [visit](/ha/vigie/modes/#visits) nothing does.

## Doors and windows

Contacts are listed per zone; `main: true` marks a door you come in through.

- **A main door** starts the entry countdown. The entry zone's speakers greet whoever came in, with a chime; then each `entry_warning` (`messages.entry_warning.before`: by default one minute and 30 seconds before the end) is said, with the chime again.
- **Someone indoors, no main door opened** (a broken window: confirmed by [the person check](#the-person-check) while away): they didn't come in like someone who lives here. The countdown is only `alarm.entry_no_door` (20 s, at most `alarm.entry`), and every speaker says `no_door` instead of the welcome. The full delay applies when a main door is open or bypassed, or when none is configured.
- **Any other contact**, while away, sets the alarm off at once, even during a main door's countdown.
- **At night, every contact** starts the countdown (you may be the one opening a window), and the night zone's speakers, if one is set, say which one opened.
- **A contact open at arming** is bypassed. When it closes, it is watched again, like any other. One that closed while Vigie was stopped (an HA restart) is watched again at the restart.
- **A contact back from `unavailable`** is compared with its last known state: closed before and open now, it was opened meanwhile, and counts as any opening. Open before too (a Zigbee2MQTT restart): nothing. This memory doesn't survive an HA restart.
- **The countdown notification** ("🚨 Alarm – countdown", alarm level) names what opened and the time left. Its buttons: **Disarm**, and at night **I'm leaving (away)**, which disarms and arms away. **Alarm now** sets the alarm off without waiting for the end. It turns into "Alarm disarmed." at the disarm and is cleared when the alarm goes off. Not sent when a contact sets the alarm off at once.
- **The entrance light** (`entrance_light`): a main door opening after dark, while the alarm is on or was disarmed less than `after_disarm` (10 min) ago, turns it on. Not during the exit delay (you're leaving), not while the alarm goes off.
- **The cameras' indicator LEDs** (`camera.led`) come on with the countdown and go off when it's over. The capture goes on meanwhile; a switch the camera refuses is tried again, up to three tries, with the capture leaving that camera alone until it is done, and a last failure is journalled.
- Every opening is a marker on its zone's timeline, with a burst of pictures from the zone's camera.

## The person check

A zone's sensor turns on (a PIR, a camera's own motion or person detection). Its `check:` decides what happens while armed:

| `check:` | Away, vacation (and the garden at night) | Countdown, alarm going off |
|---|---|---|
| `true` | The vision model looks at the zone's camera first (below) | the same, at most every 10 s. No answer from the model: a `person` sensor is trusted. [Without internet](#without-internet): at once |
| `trust` | A presence: the entry countdown starts, with a notification and the picture | trusted |
| `record` | Pictures and a notification, never an alarm | trusted (`person`) or pictures only (`motion`) |
| `false` (default) | A mark on the zone's timeline | the same |

Disarmed, while arming, and indoors at night: nothing. A detection less than `person_check.lock` (45 s) after the zone's last check only adds its pictures; the last one is checked when the lock ends, on the pictures of its moment, so a cat never hides whoever comes after it. A check needs a live picture taken after the detection: the capture's, else a new one from `image`, its `fallback`, then an HD frame. Without any, you get "no image", never "nobody". That check completes the detection's event on the timeline.

**Trusted** (during a countdown or the alarm): a presence, notified once per zone and incident ("🚨 Person detected — &lt;zone&gt;"), with the capture's latest picture.

With `check: true`:

```mermaid
flowchart TD
  D[A zone's sensor turns on] --> LK{"zone checked less than person_check.lock ago,<br/>or the garden watch running?"}
  LK -- yes --> EV["pictures kept,<br/>checked when the lock ends"]
  LK -- no --> IMG["the last 4 pictures of the zone's camera,<br/>plus an HD frame"]
  IMG --> F[fast model]
  F --> ESC{"a person, or unsure?"}
  ESC -- yes --> S["strong model double-checks, its answer wins"]
  ESC -- no --> V
  S --> V{"a person, confidence at least confirm_threshold?"}
  V -- no --> J[journal only]
  V -- "yes, countdown or alarm running" --> SIGN["a sign, no new countdown"]
  V -- "yes, the garden" --> GW["the garden watch"]
  V -- "yes, away" --> PR["the entry countdown,<br/>photo on your phone"]
  F -. "every model failed" .-> UN["LLM unavailable notification,<br/>no countdown"]
```

- **Thresholds:** `escalate_threshold` (0.3) sends the answer to the strong model, `confirm_threshold` (0.5) confirms a person.
- **No answer from any model:** "⚠️ Camera &lt;zone&gt; – LLM unavailable" with the picture; the alarm is not set off. No picture at all: "⚠️ Camera &lt;zone&gt; – no image".
- **The garden floodlight** (`garden.light`) comes on at any garden detection while armed, before any check.

## Without internet

A vision model in the cloud can't answer while the internet is down, and no notification can leave the house either. So Vigie decides from the detections themselves: one says little (a camera takes a cat for a person), but someone moving around sets the sensors off again and again.

This starts once `tamper.internet_ping` has been down for `tamper.internet_lost_after` (or `offline.after`, if set). Without an internet ping, or with `offline.enabled: false`, a detection the model can't check never starts anything. The model failing while the internet works is not this: the notification reaches you.

**With a second internet link** and a sensor for each (`offline.ping`, [setting it](/ha/vigie/configuration/#a-second-internet-link)), the main link alone being cut is not this either: it is [tampering](#tampering), and the model goes on checking. This starts only when no link works, and ends as soon as one does.

**Armed away or vacation,** a detection of a `check: true` sensor is recorded with its pictures, and counted. The countdown starts when a rule is met ([setting them](/ha/vigie/configuration/#without-internet)):

- **the sensor's own:** by default 3 detections within 45 s;
- **the joint rule:** the detections of every sensor together, whatever the zone, by default 3 within 45 s too.

Then it is the usual countdown for someone who came in by no door (`alarm.entry_no_door`), and the alarm.

- **Detections made just before the outage was noticed** count too, unless the model had time to answer "nobody".
- **Once per outage:** after one alarm, the detections start no other until the internet is back, or until you disarm. Doors and windows always do.
- **During a countdown or the alarm,** a `person` sensor is trusted at once, and a sensor on `offline: record` never. In an alarm the detections set off themselves, one detection is not a sign: it takes a rule met again, so a cat doesn't keep the sirens on. A door or a window opening ends that.
- **The garden:** one detection starts the watch's warning (floodlight, spots, the spoken warning). Without the model it goes no further: no alarm sound, no alarm. It ends `garden.end_after` after the last detection. A garden sensor on `check: trust` goes on as usual.
- **At night and in home mode,** nothing changes.

**Once it is back,** Vigie checks what it couldn't: the vision model looks at the pictures kept from the outage, 20 detections at most, the latest first. Then one notification sums it up: how long it lasted, whether the alarm went off and why, how many detections and where, who was seen, with the best picture.

- **If the alarm went off,** or is going off, a first notification comes at once. The one with the checks replaces it.
- **Someone seen in the last 5 minutes,** the house still armed away: the countdown starts, as for any person check (in the garden, the watch).
- **Nothing detected and no alarm:** no notification.
- **A sensor on `offline: record`** isn't checked.
- **If the model doesn't answer,** Vigie asks again for a couple of minutes, then says what wasn't checked.
- **After a restart,** or if the internet drops again before you were told, it is still one outage, told at the end.

The verdicts are on the timeline, on each detection ("Checked once the internet was back").

## The garden

The garden is not an alarm sensor: the person may be you coming home. Vigie warns first and rings later. In home mode, it isn't watched.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> idle
  idle --> warning: a person confirmed, armed (not home mode)
  warning --> sound: still seen after level2_after
  sound --> alarm: still seen after alarm_after
  warning --> idle: nobody for end_after, or disarm
  sound --> idle: nobody for end_after, or disarm
  alarm --> [*]: the full alarm
```

| Level | Vigie does |
|---|---|
| Warning | "🌳 Someone in the garden". Floodlight on; while away, `garden.spots` on too. "Warning, the alarm is on" on the garden speaker every `warn_every` (15 s). A check of the garden by the strong model every 30 s. |
| Sound (`level2_after`, 2 min) | The alarm sound on the garden speaker for `garden.siren_long`. At night, a message in the bedroom. |
| Alarm (`alarm_after`, 4 min) | The full alarm. |
| Back to idle | Nobody seen for `end_after` (2 min): "🌳 Garden: nobody left", spots off. A disarm, a visit, a countdown or the alarm also end it. |

- Each step needs a sighting at the last check (at most 45 s old). A failed check (no picture, the model down) is neither "seen" nor "nobody".
- With a `check: trust` sensor in the garden, its detections replace the checks.
- The garden speaker is kept out of the intrusion messages. The warning is spoken even with the sounds off.

## The alarm going off

| | Away, vacation | Night |
|---|---|---|
| Sirens | every zone's | only zones with `night: full` |
| Sirens stop | `triggered.sustain` (5 min) after the last sign; `strong_sustain` (10 min) after a strong one | after `night.sirens_for` (3 min) |
| Blinds (`blinds`) | closed | closed |
| Lights | every light off, and turned off again if switched on | untouched: someone is home |
| Voice | `intrusion` on every zone's speakers, every `triggered.message_every` (45 s); `person_seen` the first time a camera check sees someone in a zone, instead of the next `intrusion` | `night_intrusion` in the bedroom, once |
| Tampering | `tamper` on every zone's speakers | `tamper` in the night zone |
| Buttons on its notifications | **Disarm (false alarm)** (only while the alarm counts down or goes off: an old notification's button does nothing), **Silence the house** (the silent alarm until this alarm is over: the sirens stop, capture and your notifications go on, the alert groups are held), **Tell the alert groups now** (until they are told) | the same |
| Camera checks | every camera | every camera except zones with `night: "off"` |

### Set off by an automation

`vigie_alarm.trigger` with a `reason` sets off a real alarm in any state, disarmed included: a panic button ([recipe](/ha/vigie/automations/#recipes)). While away or on vacation, it is the alarm of the "Away, vacation" column. **When people are home** (disarmed, during the exit delay, in night or home mode, during a visit, which ends), it reacts in its own way:

- **Sirens:** every zone's, stopping and starting again with the signs, as away. A light switched on is not a sign.
- **Cameras:** they leave privacy; capture, checks, summaries and notifications as for any alarm.
- **Nothing else in the house:** nothing is said, the blinds and the lights are left alone, so that people can get out.
- **The WhatsApp alert groups** are told after `whatsapp.start_after`, with the reason, in night and home mode too.
- **It stops** with a disarm, or at the end of the trigger time. The house is then as before: disarmed, in night or home mode, or armed (after a visit). Everyone leaving doesn't stop it: the empty house is armed once it is over. No visit can start meanwhile, so a visitor's code doesn't stop it either.

**A night or home mode alarm going off already** becomes this one: every siren again, for a new trigger time, and the alert groups told `start_after` later. During any other alarm, the service does nothing.

The sounds switch and the silent alarm apply as usual: **with the sounds off, a panic button makes no noise**, and the alert groups are not told.

#### Testing it

1. **Quietly first:** turn the [sounds off](/ha/vigie/modes/#sounds-off) (`switch.vigie_sounds`), disarmed and with someone home, then press the button. The phones get "Alarm triggered" with your reason and "Would have played" for the sirens; the alert groups get nothing.
2. **Disarm** with a code or the notification's **Disarm (false alarm)**, and turn the sounds back on.
3. **Then for real,** if you want to hear it: warn the neighbours and the alert groups. Disarm before `whatsapp.start_after` (30 s) and the groups hear nothing.

The test leaves a session in the journal: `vigie_alarm.delete_session` removes it, with its pictures and Drive folder if `pictures: true`.

### Sirens and signs

```mermaid
stateDiagram-v2
  direction LR
  [*] --> ringing: the alarm goes off
  ringing --> quiet: away, no sign for triggered.sustain
  ringing --> quiet: night, after night.sirens_for
  quiet --> ringing: a sign (away)
  ringing --> [*]: disarm, or trigger time over
  quiet --> [*]: disarm, or trigger time over
```

- **Signs** (away): the alarm going off, a person seen by a camera check, confirmed by the person check or detected by a trusted sensor (`check: trust`, or a person sensor the model can't check), any contact opening, a light switched on.
- **Strong signs:** a watched camera or siren going offline, the internet going down.
- **Camera checks:** the strong model gets three images per camera: the room just before the incident, the still images of the last seconds tiled into one, and the latest HD frame. A round at once, then after 10, 15, 30, 60, 90 s, then every 2 min (`triggered.check_backoff`). **Each camera has its own pace:** someone seen on it starts it again from 10 s, and brings the others back to 30 s, since a camera can miss a person. It also reports signs of a burglary (a drawer opened, objects moved): that camera is looked at again sooner and the summary is told, but they are never a sign: the alarm itself changes the house. Zones with `check: false` (a doorbell facing the street) are only captured.
- **Summaries:** `summary.first_after` (30 s) after the alarm goes off, then every `summary.every` (2 min), the strong model looks at up to `summary.max_images` pictures together, with the events in between and its previous summary, and says how likely a burglary is. It is told how long the alarm has been going off: it can't know who a person is, so someone still there after 2 minutes without a disarm counts as at least possible (30 to 50%), someone opening drawers or carrying things as likely. If it is you, disarm. The wording is `prompts.summary`.
- **Wall buttons and remotes:** Vigie doesn't touch your automations. To block them during an away alarm, give them a condition on the alarm state. Lights listed in `lights.exclude` (floodlights, decorative lights) are left alone.

```mermaid
sequenceDiagram
  participant A as Alarm
  participant V as Vigie
  participant P as Phone
  participant W as Alert groups
  A->>V: countdown
  Note over V: pictures to Drive, with the 30 min before
  V->>P: countdown notification
  A->>V: triggered
  Note over V: sirens, blinds, lights off, voice
  loop camera check rounds
    V-->>P: a person seen, with the photo
  end
  V->>W: away, still going off after whatsapp.start_after
  loop every summary.every
    V->>P: summary, likelihood, key photo
    V->>W: the same summary with pictures
  end
  A->>V: disarmed, or trigger time over
  Note over V: everything stops
```

## Fire and leaks

A smoke or leak detector of a zone (`detectors`) works in **every alarm state, disarmed included**, beside the alarm: it never arms, disarms or triggers it, closes a blind or turns a light off. How to set it up: [Fire and leaks](/ha/vigie/configuration/#fire-and-leaks).

```mermaid
flowchart LR
  D["A detector goes off"] --> S["What <code>shut_off</code> lists<br/>is shut off, and tried again"]
  D --> N["<b>Notifications</b><br/>each entry of <code>notify</code>,<br/>after its delay"]
  D --> V["<b>Voice</b><br/>every zone's speakers"]
  D --> R["<b>Sirens</b><br/>every zone's"]
  D --> C["<b>Recording</b><br/>every camera, to its own<br/>Drive folder"]
```

- **Which steps, and when,** depend on the situation at the detection: `night` (night mode), `away` (armed away or vacation, or disarmed with every resident out), `home` (anything else, and any visit). It is looked at again when another detector goes off.
- **Voice and sirens alternate:** the sirens pause while the message is said. The pause is estimated from the message's length. Every zone's sirens sound, those of a zone with `night: "off"` and the garden's too.
- **The warning stops** when someone presses **I've seen it** (on the notification or the keypad card, no code), when a code is typed to disarm, when every detector is clear, or when the steps' `duration` is over. In that last case, the phones already told are told once more.
- **Another detector going off** during the warning adds its own steps: what sounds goes on, the phones are told again at once, and the voice says the new place next. With several detectors on, each message names one of them, in turn.
- **Once it was seen or every detector was clear,** another detector starts the warning again, and so does the same one after being clear for a minute.
- **The cameras:** those that watch when the alarm goes off (`privacy.watch_during`) leave privacy, whatever the state, then go private again. A camera that was private has no pictures from before. The recording ends `record_for` after the last detector went off, even if it is still on. It has its own session in the journal, kept like an incident's.
- **No vision model** looks at these pictures.
- **With an intrusion alarm at the same time,** both go on: disarming without a code, or the alarm ending, stops neither the fire's sirens nor its recording.
- **The silent alarm and visits don't silence it.** With the sounds off, the sirens are muted and the chats' messages go to the test chat; the voice and the phones go on. A rehearsal ends when a real detector goes off.
- **After a restart** it goes on where it was, without telling anyone twice. A detector that went off meanwhile counts.
- **A detector unavailable for 10 minutes** is notified, in any alarm state. For one that is unavailable whenever it has nothing to say, turn the `detector_lost` notification off: it still counts when it goes from unavailable to on. `binary_sensor.vigie_problem` and the Overview go on listing it.

Vigie adds to a detector's own siren, it doesn't replace it: it needs Home Assistant, the network and power.

**To try it,** turn the [sounds off](/ha/vigie/modes/#sounds-off) and press the detector's test button. What `shut_off` lists is really shut off.

## Notifications

Every notification goes to each `notify.targets` entry, at the level shown ([levels](/ha/vigie/configuration/#notifications)). Each is a kind you can turn off, reword or send elsewhere ([Spoken messages and notifications](/ha/vigie/configuration/#spoken-messages-and-notifications)).

| Notification | When | Repeats |
|---|---|---|
| 🚨 Alarm – countdown | a countdown starts | becomes "Alarm disarmed." at the disarm, cleared when the alarm goes off |
| 🚨 Alarm triggered, 🧠 Summary | the alarm goes off, each summary | with the alarm's buttons ([above](#the-alarm-going-off)) |
| ✅ Alarm over | the trigger time is over | – |
| Alarm disarmed by … | a disarm from away or vacation | – |
| 🔕 Alarm on without sirens | arming away with the sounds off, the silent alarm or a visit | – |
| 🛡️ Alarm on (off by default) | armed | – |
| 👋 Visit ends at … (off by default) | `before` the end of a visit that has one (5 min) | – |
| 🚨 Person detected — zone | the person check confirms someone (away), a countdown or an alarm included, or a trusted sensor then | once per zone and incident; during a countdown, its **Alarm now** button sets the alarm off, and its **It's me / a visitor** button starts a [visit](/ha/vigie/modes/#visits) lasting as long as someone moves, which stops the countdown |
| 🚨 Person seen — zone | a camera check round sees someone | at most once per zone per 25 s, each kept on the phone |
| 🔎 Changes seen | a camera check sees signs of a burglary | at most every 2 min, and every 10 min for the same camera |
| 🧠 Summary — likely burglary (80%) | `summary.first_after`, then every `summary.every` | replaces the previous one |
| 🔕 Alarm: sirens stopped / 🚨 someone still detected | the sirens stop (away), a sign turns them back on | – |
| 🌳 Someone in the garden | the garden watch | each level |
| ⚠️ Alarm armed with bypassed sensors | contacts open at arming | – |
| 📵 Camera unreachable, 🔕 Siren unreachable, 🚪 Contacts unreachable, 🌐 Internet down | tampering | once, then "back" |
| 🌐 Internet back: … | the internet is back, after an outage with detections or an alarm ([Without internet](#without-internet)) | twice when the alarm went off: at once, then with the checks |
| 🙈 Vigie can't see, 📵 Frigate gives no more images | images stopped while armed | once, then "back" |
| 🚨 Alarm still going off | HA restarted during an alarm | – |
| 🚨 The alarm is going off at home | a resident comes home during an alarm: it is not disarmed | with the alarm's buttons |
| 🔇 Vigie (sounds muted) | a siren that would have sounded, sounds off | – |
| WhatsApp alert groups | away only: start message, every summary, "Alarm disarmed" | [WhatsApp](/ha/vigie/whatsapp/) |

## Tampering

- **Cameras:** Vigie pings them every 5 s; a camera is down after 3 pings lost in a row, up at the first answer (or as its `camera.ping` entity says, if it has one). With `ping: false`, a camera is not pinged and never counts as lost. Those that answer at arming are watched; the others get one alert and are watched once they answer. No answer for `tamper.lost_after` (60 s): "📵 Camera unreachable", then "back" when it answers.
- **Sirens:** watched through their availability in HA. For a Zigbee2MQTT siren, turn on Z2M's per-device availability so a dead one shows within a minute or two. Only `unavailable` counts: `unknown` (available, no state sent yet) is reachable, so the short gap while HA restarts is no alert. Unavailable for `tamper.lost_after`: "🔕 Siren unreachable", then "back". Unreachable at arming: "🔕 Sirens unreachable at arming".
- **Contacts:** one that is `unavailable` in HA can't set the alarm off. Unavailable for `tamper.lost_after` while armed (also after a restart), or at arming: "🚪 Contacts unreachable", one notification naming all of them, then "back" once they all are.
- **Images:** a camera that answers pings but gives no live image for 60 s (longer when its images are far apart: 2.5 times `capture.every`, or `capture.hd_every` when only its HD frames are left) while armed: "🙈 Vigie can't see". Two Frigate cameras or more without their images for 90 s: "📵 Frigate gives no more images", once for all of them, while Vigie uses the cameras' own if they have some (`fallback`, `hd`); "back" once one of them is live again. Neither is a sign, nor counts as tampering. Private cameras and those that don't answer pings are left out, and so are the first 90 s after a start, after privacy or once a camera answers again. A camera whose privacy switch doesn't answer is told too: Vigie takes no image of it.
- **Internet** (`tamper.internet_ping`, [setting it](/ha/vigie/configuration/#internet)): lost for `internet_lost_after` (60 s) while armed: "🌐 Internet down". What the presence sensors do meanwhile: [Without internet](#without-internet). With [a second link](/ha/vigie/configuration/#a-second-internet-link), this is the main link's: the alert says so, and it stays a strong sign while the second one works.
- A reconnection is journalled but not counted: a session's tamper count is one per loss (a camera, a siren, the internet) or switched-on light.
- While the alarm goes off, each of these is a strong sign, except a lost contact (a radio outage takes them all). **None sets the alarm off on its own**: a Wi-Fi or router failure must not make noise.
- Exclude the ping sensors, if you have some, from the recorder.

## Arming and disarming

| Event | Vigie does |
|---|---|
| The last of `arming.residents` has been away for `leave_after` (60 s) | arms away, from disarmed, night or home mode |
| The first resident comes home | disarms, from armed or a countdown. While the alarm goes off: a notification only (someone may be inside), and disarmed once the alarm is over |
| `night.at`, someone home, disarmed | arms night |
| `night.wake_at` | disarms night mode (never home mode) |
| Arming again in the same mode during the exit delay | armed at once ("Skip delay" on the keypad card) |
| A visitor's phone joins the Wi-Fi, armed away | a [visit](/ha/vigie/modes/#visits) |

- **Residents** are `person.*` or `device_tracker.*` (present when `home`) or `binary_sensor.*` (present when on, for example a ping of a phone). The house is home while any of them is. Tracker glitches (`unknown`, `unavailable`) are ignored.
- Never list a device that stays home (a phone left in a drawer): the house would never arm.

## Camera privacy

Privacy keeps the cameras from seeing you at home. **House privacy is on by default** (`switch.vigie_privacy`, or Vigie tools › Settings): each camera then watches only in the situations of its `watch_during` and is private the rest of the time. By default a camera is private while the alarm is disarmed, and also at night in a zone set to `night: off` (someone sleeps there). Turn house privacy off and every camera watches all the time, so they keep capturing while you're home, except one you close by hand while disarmed: it stays closed until the next arming.

Each camera's privacy is set in `zones.<zone>.camera.privacy` ([Camera privacy](/ha/vigie/configuration/#camera-privacy)): `watch_during`, `auto`, and its shutter's switch if it has one (without one, Vigie keeps the camera private itself: no image, and Frigate doesn't record it).

| Situation in `watch_during` | When |
|---|---|
| `disarmed` | the alarm is disarmed. With it, the camera is never private |
| `night` | armed night or home, its exit delay and its entry countdown |
| `away`, `vacation` | armed away or vacation, their exit delay and entry countdown |
| `visit` | a [visit](/ha/vigie/modes/#visits) while armed |
| `triggered` | the alarm going off, whatever the mode, and [a fire or a leak](#fire-and-leaks), whatever the alarm's state |

The alarm going off wins over a visit, and a visit over the mode. The default is `night, away, vacation, visit, triggered`, without `night` in a `night: off` zone.

**A camera that doesn't watch gives the alarm nothing:** no images, no checks by the vision model, no evidence. Leave `triggered` (and `away`) in its list unless you really want it dark during an alarm.

| When | Cameras |
|---|---|
| The situation changes (arming, a disarm, an alarm, a visit starting or ending) | each camera Vigie drives watches or goes private after its `watch_during`. One starting to watch opens, then goes to its `normal_preset`: at once if it was already open, else once its shutter has opened. One going private goes to its `private_preset`, then private. A camera already as wanted is left alone, except that at an arming one watching goes back to its normal preset. The capture goes on meanwhile |
| House privacy switched | every camera watches (off), or each follows its `watch_during` again (on), at once |
| The panel's button on one camera | that camera, until the situation next changes or Home Assistant restarts. With house privacy off, one closed by hand stays closed at a disarm and at a restart while disarmed: the next arming opens it |
| Home Assistant restarts | a minute in, each camera Vigie drives is set as its `watch_during` wants (one whose switch doesn't answer yet is left as it is). House privacy off and disarmed: nothing changes |
| A fire or a leak | each camera Vigie drives with `triggered` in its `watch_during` opens, and stays open until the recording ends. Those it opened then go private again, unless the situation has them watch |
| `auto: false` | Vigie never changes it on its own; only the panel's button, its switch or your automations do |

A private camera is never captured or photographed, nor while it turns to its private preset; the panel shows no image of it.

A camera also recorded by Frigate (`camera.frigate`) is not recorded either: Vigie turns off its Frigate recordings switch while the camera is private and turns it on again when it leaves privacy, whoever made it private (it follows its privacy switch's state; also checked every 5 minutes, and after a restart). A state it can't read (unavailable) changes nothing. `frigate.pause_in_privacy: false` leaves Frigate alone ([recording and privacy](/ha/vigie/frigate/#recording-and-privacy)). Footage recorded before the shutter closed stays in Frigate until its own retention deletes it.

A preset move the camera refuses (busy, no answer) is tried again, up to three tries, with the capture leaving that camera alone until it is done; a preset the camera doesn't list counts as a failure, not a move. A move that still fails is written to the journal, on that camera's timeline.
