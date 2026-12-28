---
title: "Vigie"
nav-title: "Overview"
permalink: "/ha/vigie/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/README.md"
---

[![HACS: custom repository](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://hacs.xyz)
[![Release](https://img.shields.io/github/v/release/ThomasRobertFr/homeassistant_vigie)](https://github.com/ThomasRobertFr/homeassistant_vigie/releases)
[![Validate](https://github.com/ThomasRobertFr/homeassistant_vigie/actions/workflows/validate.yml/badge.svg)](https://github.com/ThomasRobertFr/homeassistant_vigie/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/ThomasRobertFr/homeassistant_vigie)](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/LICENSE)

**A Home Assistant alarm that understands what is happening, acts on it and keeps evidence.** It talks to whoever comes in, rings for as long as someone is inside, and tells you what the cameras see.

[![The Vigie panel on the demo house: live cameras, their timelines and the journal](/ha/vigie/assets/panel.png)](https://www.thomas-robert.fr/ha/demo/#vigie)

## Why I made Vigie

- **A Home Assistant alarm setup ends up as a pile of automations** that nobody wants to touch again. In Vigie the logic is built in and tested; you only describe your house in one YAML file.
- **Handling false alarms was a mess too:** virtual sensors, more automations, extra integrations. Vigie handles them itself: each sensor is trusted, only recorded, or confirmed by a vision model.
- **Frigate was too demanding for my cheap cameras.** Vigie works from still images and the cameras' own detection, so it runs on the cameras you already have. If you're lucky to have Frigate you can [build on top of it](/ha/vigie/frigate/).
- **I started accumulating integrations to make it work**: Alarmo, Frigate, LLM Vision, Google Drive Uploader, WhatsApp.

The result is one integration centralizing everything.

## A break-in, minute by minute

Armed away, with the default settings:

![A break-in, armed away. 0 s: the front door opens, the speaker says "Welcome. You have two minutes to disarm.", your phone gets a notification with a Disarm button, and the last 30 minutes of pictures go to Drive. 1 min: "One minute left." 1 min 30: "Thirty seconds left." 2 min: sirens ring, blinds close, lights go off and stay off, every camera is checked and photos reach your phone. 2 min 30: your family's WhatsApp group is told, and the first summary says "burglary likely, 80 %". Then, until someone disarms: sirens while someone is inside, off 5 min after the last sign, and a new summary every 2 min](/ha/vigie/assets/breakin.svg)

## What makes it smart

### Checks before it rings

When a sensor detects someone (motion, person), Vigie confirms it on the camera with an AI vision model (Gemini, OpenAI, or a local model). Pets, shadows and rain no longer set the alarm off. In the garden, it gives you even more time to come in, but will eventually act on a robbery.

Optional: with reliable sensors and no pets, Vigie can trust them directly.

![Person checks in the journal: nobody in the living room or the kitchen; in the garden, the fast model leans to a person (89 %) and the strong model confirms it](/ha/vigie/assets/llm-check.png)

<details markdown="1">
<summary>How it works</summary>

A fast, cheap model looks first. If it sees someone, or isn't sure, a stronger model double-checks.

```mermaid
flowchart LR
  D["A zone's sensor<br/>detects someone"] --> F["Fast model<br/>looks at the zone's camera"]
  F -- "nobody, and sure" --> L["Logged only"]
  F -- "a person, or unsure" --> S["Strong model<br/>double-checks"]
  S -- "nobody" --> L
  S -- "a person" --> C["Entry countdown<br/>+ photo on your phone"]
```

Sensors (a PIR, a camera's motion or person detection, etc.) are organized by zone, ideally covered by a camera. You can trust sensors if they are reliable. Otherwise, the camera and a vision model allows to confirm. You can also just use detections as a record and for notifications.

In the garden, you get more time before the alarm starts: the person may be you coming home.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> watching
  watching --> warning: a person, armed
  warning --> sound: still there after level2_after
  sound --> alarm: still there after alarm_after
  warning --> watching: nobody for end_after
  sound --> watching: nobody for end_after
```

- **Warning:** floodlight, "Warning, the alarm is on" from the garden speaker, a notification. The garden is checked every 30 s.
- **Sound:** the alarm sound on the garden speaker.
- **Alarm:** the full alarm.

The three delays are `garden` settings (2 min, 4 min and 2 min by default), editable in Vigie tools.

Details: [the person check](/ha/vigie/how-it-works/#the-person-check), [the garden](/ha/vigie/how-it-works/#the-garden).

</details>

### Talks before it rings

When a main door opens, a speaker greets whoever came in and counts down before the sirens. You disarm calmly; an intruder knows they've been noticed. Windows and secondary doors ring at once while you're away.

![The countdown: a greeting, then reminders, then the sirens](/ha/vigie/assets/countdown.svg)

<details markdown="1">
<summary>How it works</summary>

```mermaid
stateDiagram-v2
  [*] --> disarmed
  disarmed --> arming: arm away
  arming --> armed: exit delay over
  disarmed --> armed: night time
  armed --> countdown: a main door, or a person seen
  armed --> alarm: a window or another door (away)
  countdown --> alarm: entry delay over
  alarm --> armed: trigger time over
  armed --> disarmed: disarm
  countdown --> disarmed: disarm
  alarm --> disarmed: disarm
```

- **Exit delay** 90 s, **entry delay** 2 min, **trigger time** 30 min: all configurable.
- **At night** every contact starts the countdown (you may be the one opening a window), and the message is said in the bedroom.
- **A contact left open** when arming is ignored. If it closes and opens again, it counts again.
- **Disarm** with a code, from the notification, by replying "stop" in a WhatsApp alert group, or by coming home.

Details: [alarm states](/ha/vigie/how-it-works/#alarm-states), [doors and windows](/ha/vigie/how-it-works/#doors-and-windows).

</details>

### Turns the house against the intruder, for as long as they stay

When the alarm goes off, sirens ring, blinds close, every light goes off and stays off, and a voice keeps repeating that the intruder is being filmed. It doesn't stop after a fixed time: it lasts while there are signs of someone inside, stops 5 minutes after the last one, and starts again at the next. Tampering with the setup (a camera or siren going offline, the internet dropping) keeps it going longer.

![The house during an alarm: sirens follow the signs of someone inside; lights stay off](/ha/vigie/assets/sirens.svg)

<details markdown="1">
<summary>How it works</summary>

```mermaid
stateDiagram-v2
  direction LR
  [*] --> ringing: the alarm goes off
  ringing --> quiet: no sign for 5 min (away)
  quiet --> ringing: a new sign
  ringing --> quiet: after 3 min (people home)
  ringing --> [*]: disarm
  quiet --> [*]: disarm
```

- **Signs:** a door or window opening, someone detected by a zone's sensor or seen on a camera, a light switched on.
- **Strong signs** (10 min): a camera or siren going offline during the incident, the internet going down. On its own, tampering never sets the alarm off.
- **Away:** blinds closed, lights off (turned off again if someone switches one on), the voice message every 45 s.
- **With people home:** the sirens ring for 3 minutes (at night, only in the zones where nobody sleeps), one message is said, and the blinds and lights are left alone, so that people can get out.
- **Sirens:** any `siren.*`, Zigbee2MQTT sirens, or a speaker playing an alarm sound (handy for cameras with a speaker).

Details: [the alarm going off](/ha/vigie/how-it-works/#the-alarm-going-off), [tampering](/ha/vigie/how-it-works/#tampering).

</details>

### Tells you what's going on

You get photos of each person seen and, every 2 minutes, a summary: a vision model looks at all the pictures together and says how likely a burglary is, and why. Family or neighbours in a WhatsApp group get the same, and can disarm the alarm from there.

<img src="/ha/vigie/assets/phone.png" width="640" alt="Two notifications on an Android phone: a person seen in the kitchen, with the vision model's description and the photo; then a summary, likely burglary (90 %), with its key photo">

<details markdown="1">
<summary>How it works</summary>

```mermaid
sequenceDiagram
  participant H as House
  participant V as Vigie
  participant P as Your phone
  participant G as WhatsApp group
  H->>V: a door opens
  V->>P: countdown, with a Disarm button
  H->>V: entry delay over
  loop every camera, every 10 s to 2 min
    V->>P: a person seen, with the photo
  end
  V->>G: still ringing after whatsapp.start_after
  loop every 2 min
    V->>P: summary, burglary likelihood, key photo
    V->>G: the same summary
  end
  P->>V: disarm
  V->>G: alarm disarmed
```

- Every camera is checked as soon as the alarm goes off, then less and less often (10 s up to 2 min). A person seen starts the checks again at 10 s.
- Notifications work on Android and iOS: alarm-level ones ring through Do Not Disturb.
- The group is only told after 30 s, so you can disarm a mistake first.

Details: [notifications](/ha/vigie/how-it-works/#notifications), [WhatsApp](/ha/vigie/whatsapp/).

</details>

### Keeps evidence in the cloud

The cameras are captured to local disk all the time. As soon as a countdown starts, Vigie uploads the past 30 minutes to Google Drive, then every new picture as it is taken. If the internet goes down, what is missing follows once it is back.

![The panel during a break-in: the incident on every camera's timeline, one camera unplugged, the others still capturing](/ha/vigie/assets/incident.png)

<details markdown="1">
<summary>How it works</summary>

- **Capture:** an image every 10 s and an HD frame every 20 s per camera.
- **Retention:** every image for 1 h, then one per 30 min up to 24 h (about 60 MB per camera in all); an event's or incident's pictures for 45 days (all configurable).
- **Off-site:** during an incident, each picture goes to the incident's Drive folder as it is taken. So does the video of the cameras [Frigate](/ha/vigie/frigate/) records on the same machine.
- **The panel** shows each camera's timeline, the journal grouped by arm session, and every vision-model check with its pictures.

Details: [disk use](/ha/vigie/configuration/#disk-use), [the panel](/ha/vigie/panel/).

</details>

### Arms and disarms itself, so you never forget to

Most alarms stay off because arming them is a chore. Vigie arms when the last person leaves, disarms when someone comes back, and switches to night mode at bedtime.

When a cleaner or guests come while you're out, they can use visitor's mode in many ways (card, code, WhatsApp, voice, device, ...).

![A day with Vigie: armed when you leave, a cleaner's visit, disarmed when you're back, night mode](/ha/vigie/assets/day.svg)

<details markdown="1">
<summary>How it works</summary>

| When | Vigie |
|---|---|
| The last resident has been away for 60 s | arms away |
| The first resident comes back | disarms |
| Bedtime, someone home | arms night |
| Wake-up time | disarms night mode |

**Visits:** doors and people never set the alarm off. Everything is recorded in the visit's own folder, with no sound and few notifications. A visit ends 20 min after the last movement (4 h at most). It starts from:
- the panel or the keypad card, while armed
- a visitor's code
- a visitor's phone joining the Wi-Fi
- a message in a visitor WhatsApp chat
- an NFC card
- "Hey Google, disarm the alarm"

You are notified each time, with a "Not expected" button that sets off the alarm.

Details: [arming](/ha/vigie/how-it-works/#arming-and-disarming), [visits](/ha/vigie/modes/#visits).

</details>

### Warns of fire and leaks, even disarmed

Give Vigie your smoke and leak detectors and it uses what it already has: the speakers say what is wrong and where, the sirens wake you up, your phones and the people you choose are told, and every camera is recorded. It can also shut the water off, and checks that it is.

<img src="/ha/vigie/assets/hazard.png" width="300" alt="The keypad card, disarmed, with a leak under the sink on a red line above it, and the button I've seen it">

<details markdown="1">
<summary>How it works</summary>

```mermaid
flowchart LR
  D["A detector goes off,<br/>whatever the alarm's state"] --> S["Water or gas shut off,<br/>tried again until it is"]
  D --> N["Phones and<br/>WhatsApp chats"]
  D --> V["Voice: what, and where"]
  V --> R["Sirens, between<br/>two messages"]
  D --> C["Every camera recorded<br/>to its own Drive folder"]
  N --> X["I've seen it:<br/>voice and sirens stop"]
```

- **Smoke:** the sirens and the voice at once. **A leak:** your phone at once, the voice after 1 min, the sirens after 10 min.
- **Yours to set,** apart for when you're home, asleep or away: which steps, when, for how long, and who is told.
- **It is not an intrusion:** the alarm stays as it was, the blinds and the lights are left alone, and disarming doesn't silence a fire unless you type your code.
- **Your own hazards** too: a gas detector, a freezer, leaks that can wait until morning.

It adds to your detectors' own sirens, it doesn't replace them: it needs Home Assistant, the network and power.

Details: [setting it up](/ha/vigie/configuration/#fire-and-leaks), [what happens then](/ha/vigie/how-it-works/#fire-and-leaks).

</details>

### And also

- **Pretends you're home** on vacation: scheduled lights and blinds, at random times.
- **Test mode:** Vigie runs for days without waking the neighbours, and a test alarm shows you all of it.
- **A silent call for help:** a second code disarms as usual, and discreetly tells the people you chose.
- **Watches its own parts:** you hear about a low battery, a sensor that went quiet or a camera that is down before you leave.

## What you need

![The base: contacts, a speaker, sirens, cameras and your phone. Plus a vision model, if your sensors give false alarms: it ignores a cat and raises the alarm for a person](/ha/vigie/assets/setup.svg)

- **The base:** door and window contacts, a speaker with TTS, sirens, cameras, and the HA Companion app on your phones. Your presence sensors (PIRs, the cameras' own detection) are trusted, or only recorded, sensor by sensor.
- **A vision model, if your sensors give false alarms** (pets, cheap cameras, shadows, rain). It also watches the cameras during an alarm and writes the summaries. A cloud model (Gemini, OpenAI) costs a few euros at most; a [local model](/ha/vigie/setup/#an-openai-compatible-or-local-model) keeps the pictures at home.
- **Optional:** smoke and leak detectors, and a valve Vigie can close ([fire and leaks](/ha/vigie/configuration/#fire-and-leaks)), [Google Drive](/ha/vigie/setup/#google-drive-off-site-copies) for off-site copies, [WhatsApp](/ha/vigie/setup/#whatsapp-alert-groups-and-visitor-chats) (through WAHA) for alert groups, [Google Assistant](/ha/vigie/setup/#google-assistant).

Vigie also runs without cameras (doors and sirens only), but you lose most of what makes it different. Requires Home Assistant 2026.x.

## Quick start

1. **Install Vigie.** Search for **Vigie** in HACS and install it. If HACS doesn't list it yet, add `https://github.com/ThomasRobertFr/homeassistant_vigie` as a custom repository (type *Integration*) first. Or copy `custom_components/vigie_alarm/` into `/config/custom_components/`.
2. **Add it:** **Settings › Devices & services › Add integration › Vigie**. Two panels appear in the sidebar, **Vigie** and **Vigie tools**, and a notification says Vigie has no configuration yet.
3. **Fill in what Vigie needs** in **Vigie tools › Settings**. Type `required` in the search box: only the settings that must be set are left.
   - **People and codes** (`access`): each resident, with a name, a code, and their `person` entity to arm when everyone has left. Write `!secret alarm_code` to keep the code in `secrets.yaml`.
   - **Phones** (`notify.targets`): your phones' `notify.mobile_app_…` services.
   - **Voice** (`tts.entity`): the text-to-speech entity for the spoken messages.
   - **Zones**: one per room. Pick the room's area, and **From the area** adds its doors, windows, sirens and speakers. Mark the front door as a **main** door: it starts the countdown instead of the alarm, and the speaker of its zone greets whoever comes in.
4. **Press Save and start.** Vigie checks the configuration first and points at what is wrong, then the alarm starts. Later, **Save and apply** uses your changes without restarting Home Assistant.
5. **Check it** in **Vigie tools › Overview**: each zone with its parts, what each one does when you're away or asleep, and what is missing or unavailable. Then **Vigie tools › Tests** to hear the speakers and get a test notification.

   ![Vigie tools › Overview: the house's settings, then each zone's camera, doors and windows, sensors and sirens, with what each does at night](/ha/vigie/assets/overview.png)
6. **Add the cards to a dashboard:** `custom:vigie-alarm-keypad-card`, `custom:vigie-alarm-row-card` and `custom:vigie-alarm-sensors-card`. [The cards](/ha/vigie/panel/#dashboard-cards)

   <img src="/ha/vigie/assets/cards.png" width="560" alt="The dashboard cards: the keypad, armed away, with a kitchen window bypassed; the alarm in one row; a row of icons for the doors and windows of each zone, the kitchen window open, then the cameras, sirens and internet all working">

Then: [cameras, presence sensors and notifications](/ha/vigie/configuration/), and the [vision model](/ha/vigie/setup/#gemini-vision-model). Prefer YAML? **Settings › YAML** takes [a minimal configuration](/ha/vigie/configuration/#a-minimal-configuration) or the fuller [`vigie.example.yaml`](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/vigie.example.yaml).

## Before you rely on it

- **It starts in test mode:** the sirens are muted and your alert groups are never told, for a fire too. Turn it off in Vigie tools › Settings once you've watched for false alarms for a while. [Test mode](/ha/vigie/modes/#test-mode)
- **Updating?** What changes in your settings and automations: [Upgrading](/ha/vigie/upgrading/).
- **Privacy and cost.** With a cloud model, pictures of your home go to its provider; an alarm costs about $0.08 a minute with Gemini. A local model keeps them at home. [Setup](/ha/vigie/setup/#gemini-vision-model)
- **Disk.** About 60 MB per camera with the default retention; more if you keep more. [Capture and retention](/ha/vigie/configuration/#disk-use)
- **Not a certified fire alarm.** Keep detectors that ring on their own: Vigie warns only while Home Assistant, the network and power are up. [Fire and leaks](/ha/vigie/how-it-works/#fire-and-leaks)
- **Who can silence it.** Several things can start a visit or disarm: only enable the ones you need. [Visits](/ha/vigie/modes/#visits)
- **WhatsApp through WAHA** uses an unofficial protocol. Use a dedicated number.

Tested with Tapo cameras, a Reolink doorbell, NEO Zigbee sirens, Google and Nest speakers, and Android phones.

## Documentation

The full documentation is on [www.thomas-robert.fr/ha/vigie](https://www.thomas-robert.fr/ha/vigie/), with a [live demo](https://www.thomas-robert.fr/ha/demo/#vigie). The same pages are in this repository:

**Setting it up**, in this order:
1. [Configuration](/ha/vigie/configuration/): zones, cameras, presence sensors, sirens, fire and leaks, notifications, disk use.
2. [Modes, visits and test alarms](/ha/vigie/modes/): the test mode it starts in, how a cleaner or a guest comes in, and the test alarm. Read it before relying on the alarm.
3. [External services](/ha/vigie/setup/): the vision model, Google Drive, WhatsApp, Google Assistant.
4. [Vigie with Frigate](/ha/vigie/frigate/), if you have it or want it: footage in the panel, incident video, detections.

**Using it:**
- [The panel and the cards](/ha/vigie/panel/): what each page shows, the dashboard cards, entities and services.
- [WhatsApp](/ha/vigie/whatsapp/): alert groups, visitor chats, commands.

**Going further:**
- [How it works](/ha/vigie/how-it-works/): what Vigie does for each event, in each alarm state.
- [Upgrading](/ha/vigie/upgrading/): what to do after an update.
- [Migrating from Alarmo](/ha/vigie/migrating-from-alarmo/).
- [Development](/ha/vigie/development/): the code layout, checks and conventions. For AI agents: [AGENTS.md](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/AGENTS.md).

## Licence

[MIT](https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/LICENSE).
