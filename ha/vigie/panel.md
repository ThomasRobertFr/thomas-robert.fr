---
title: "The panel, cards, entities and services"
nav-title: "The panel and the cards"
permalink: "/ha/vigie/panel/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie/docs/panel.md"
---

- [The Vigie panels](#the-vigie-panels)
  - [Vigie: watching the house](#vigie-watching-the-house)
  - [Vigie tools: checking, setting, testing](#vigie-tools-checking-setting-testing)
- [Dashboard cards](#dashboard-cards)
- [Entities](#entities)
- [Services](#services)
- Events, for automations: [Automations](/ha/vigie/automations/)

## The Vigie panels

Vigie adds two pages to the sidebar, for admins only:

- **Vigie**, to watch the house: cameras, timelines, the journal.
- **Vigie tools**, to check the setup, change the settings and test the alarm.

### Vigie: watching the house

![The Vigie panel on the demo house: the top bar, the period bar, the cameras with their timelines, the journal](/ha/vigie/assets/panel.png)

| Part | Shows |
|---|---|
| **Top bar** | The alarm state, who is home, the internet. While they apply: the countdown, the alarm and its time left, tampering, the silent alarm, the latest burglary likelihood, the garden watch, bypassed contacts. **?** opens this documentation |
| **Period bar** | The time shown: live by default (the last `panel.timeline_hours`). ▶ plays the capture as a film |
| **Cameras** | One card per zone: the live picture, the zone's sirens and contacts, and a timeline of its events (person checks coloured by verdict, doors, presence sensors, tampering, Vigie's actions). A zone without a camera shows its timeline only |
| **Journal** | One entry per arm session (its mode, times and counts), each followed by its parts: a countdown, the alarm, the garden watch, a visit |

On the period bar and every timeline, an arm session is a band. Where something happened in it, that part of the band takes its colour, icon and name.

Along the bottom of a camera's timeline, a thin line marks where its image requests failed (red, also while its ping was down) or capture slots were skipped (amber); hover it for the details. Where the capture has no image (hatched), it tells a camera failing from privacy or Vigie not running. The whole history: [Camera health](#monitoring).

**Clicking:**

| Click on | Shows |
|---|---|
| A timeline | The capture at that moment |
| A camera's picture | The viewer: the event's pictures, its clip and the vision model's answer |
| A session's band, or its journal entry | The whole session: its events, and every timeline set to it |
| A part of a band (a countdown, the alarm…), or its journal entry | That part alone |

**Zooming into a picture,** in the viewer or on a camera card:

| | Touch | Mouse |
|---|---|---|
| Zoom | Pinch; double-tap in the viewer | Ctrl + wheel, or a trackpad pinch; double-click in the viewer |
| Move around | Drag | Drag |
| Back to the whole picture | The ×N button | The ×N button |

The zoom stays on the same spot while you step through a camera's pictures. While a picture is zoomed, a swipe moves it; the arrow buttons still step.

**The glow** on each camera, contact and siren:

| Glow | When |
|---|---|
| None | Disarmed, or nothing from it can set the alarm off now |
| Green | Watched: it would start something |
| Orange | In the arm session's last 5 min: the contact opened, someone was detected, or the camera or siren was unreachable |
| Red | Orange, and the camera or siren is still unreachable |

### Vigie tools: checking, setting, testing

Four tabs. The address keeps the tab (`#overview`, `#settings`, `#monitor`, `#tests`), to bookmark one.

#### Overview

The configuration shown as the house it describes, to check it before relying on it.

![Vigie tools › Overview: the house, then a card per zone with what each part does in the mode picked](/ha/vigie/assets/overview.png)

- **Health:** what is wrong now (an entity missing or unavailable, a contact open, the sounds off, the silent alarm or a visit on), and what the configuration leaves out (a camera without a ping, a zone without a siren, no main door, no residents…).
- **The house:** residents and whether they're home, the delays, the night times, the entry and garden zones, the vision model, notifications, WhatsApp, Drive, the codes (by name), the presence simulation.
- **A card per zone:** its camera, contacts, presence sensors, sirens and speakers, each with its live state. Pick a mode (away, a countdown, night): each part then says what it would do, a door starting the countdown, a window ringing at once, a sensor asking the vision model. The answer comes from Vigie's own rules, so it can't be wrong about them.

Each card's ⚙ opens its settings; **Add a zone** adds one. A click on a name opens the entity in Home Assistant.

#### Settings

- **At the top, the switches:** sounds, the loud camera alarm sound, house privacy, the silent alarm, visitor mode. Hover a title for what it does. [Modes](/ha/vigie/modes/)
- **Below, the configuration editor**, as a form or as YAML. [Editing the configuration](/ha/vigie/configuration/#editing-the-configuration)
  - **Search:** keeps the settings whose name or help match the words typed; `required` keeps those that must be set.
  - **Changed:** shows only what you changed and haven't saved. A dot marks each card holding such a change.
  - **Lists** (codes, phones, chats…) are edited item by item.
  - **Optional sections** (garden, WhatsApp, the vision model, Drive…) are turned on and off with their button.
  - **Zones** are edited one at a time. Pick the zone's area first: its entities are listed first, and **From the area** adds every one that fits.
  - **Spoken messages and notifications** are each a table of every kind, by subject. [Spoken messages and notifications](/ha/vigie/configuration/#spoken-messages-and-notifications)

#### Monitoring

- Six cards, two by two: **the engine** and **camera health**, **today's use** and **disk use**, **the last events** and **the vision-model calls** (these two lists scroll in their card).
- **The engine:** its level, then one line per stage (the countdown, the garden watch, the alarm, the vision-model checks, the capture). A stage that isn't running says what starts it.
- **Today's use** of the vision model and Drive.
- **Camera health:** a strip per captured camera over 6 h, 24 h, 7 d or 30 d, about 100 bars (3 min to 6 h each). Green, all requests worked; red, some failed (light red under 5 %, red under 25 %, dark red beyond); amber, capture slots skipped (the camera paused after failures) or missed (a slow request ran past them); grey, privacy on; hatched, no data (Vigie wasn't running); an orange band along the top, the camera's ping said down. A ruler under each strip marks every bar. The colours are the Home Assistant theme's. Point anywhere on a strip: that bar glows on every camera and the panel below gives each one's success rate, durations (median, p95) and what went wrong; a click pins it, **Zoom in** looks closer. Each camera's name sits at the start of its strip. With nothing pointed at or pinned, the panel shows the whole period: each camera's success rate, durations and problems, and under its name what it is doing now when something is wrong (lost, paused after failures, failures in a row; hover it for the last error). **Worst moments** lists the period's three worst stretches (a camera failing, or Vigie not running); a click zooms on one. Kept `retention.metrics`.
- **Disk use** by category.
- **WhatsApp:** its state.
- **The last events** fired for automations ([Automations](/ha/vigie/automations/)): their type, fields and context; open one for all of it.
- **The last 60 vision-model calls:** open one for its prompt, pictures and answer.

#### Tests

What to check before relying on the alarm, by question:

| Question | Tests |
|---|---|
| Does it all work together? | The [rehearsal](/ha/vigie/modes/#rehearsal): a whole alarm, without the noise |
| Can I hear it? | For each zone: the chime, the voice, the alarm sound, at a low volume |
| Will I be told? | A sample phone notification, a WhatsApp test |
| Do the cameras see? | For each camera: a vision-model check, a test capture. For all of them: the Drive upload |

**Advanced**, folded: simulated events, any message on any speaker, an incident summary, WhatsApp replays, camera privacy. Tests for what isn't set up are left out, and each one asks before it runs.

## Dashboard cards

- **Added to every dashboard automatically:** no resource to add.
- **For everyone:** they only read states and call `alarm_control_panel.*`, so they work for non-admin users, such as a wall tablet.
- **Their look:** Bubble Card's when it's installed, else a lookalike of their own (`bubble: false` forces it).
- **Their language:** French or English, from the user's.

<img src="/ha/vigie/assets/cards.png" width="560" alt="The three cards without Bubble Card: the keypad, armed away, with a kitchen window bypassed; the alarm in one row; the sensors card, a row of icons for each zone's doors and windows, the kitchen window open, then the cameras, sirens and internet all working">

### Keypad

`custom:vigie-keypad-card`: arming and disarming. One screen per state:

| State | The card offers |
|---|---|
| Disarmed | The mode buttons, one tap each, no code. The open contacts, which will be bypassed |
| Arming | The exit delay's countdown, **Skip delay** (armed at once) and **Cancel** (the keypad, to disarm) |
| Armed | The keypad, to disarm. The bypassed contacts |
| Visit | **Arm again** (through the exit delay, as the visitor leaves), and when the visit ends |
| Countdown, alarm | Red, the countdown, the keypad |

A wrong code, a locked code, or a visitor's code used for something it can't do shows under the dots, with a shake.

| Option | Default |
|---|---|
| `entity` | `alarm_control_panel.vigie` |
| `modes` | `[armed_night, armed_away, armed_vacation]` |

### Row

`custom:vigie-row-card`: the alarm in one line. Its state, tinted by mode; a line of detail (what is open, the delay left, the visit's end); only the buttons the state allows. A hold opens the alarm's details.

| Option | Default |
|---|---|
| `entity` | `alarm_control_panel.vigie` |
| `modes` | `[armed_night, armed_away]` |
| `privacy` | `switch.vigie_privacy` (`false`: no privacy button) |
| `tap` | `#alarme`: the pop-up a tap opens |

### Sensors

`custom:vigie-sensors-card`: a row per zone with an icon per contact, orange when open, dashed when bypassed, red when unavailable (a tap opens it). Then the health: cameras and sirens reachable, the internet, sounds off.

| Option | Default |
|---|---|
| `entity` | `binary_sensor.vigie_contacts_open` |
| `health` | `true` |

## Entities

| Entity | What |
|---|---|
| `alarm_control_panel.vigie` | The alarm. `armed_custom_bypass` ("Visit") during a visit; attributes `arm_mode`, `trigger_reason` and `trigger_zone` (while it goes off), `visit`, `visit_until`, `visit_limit` |
| `alarm_control_panel.vigie_google` | What Google Assistant sees ([Google Assistant](/ha/vigie/modes/#google-assistant)) |
| `sensor.vigie_level` | 0 quiet, 1 countdown, 2 garden watch, 3 alarm. Attributes: incident, sirens, sustain end, garden level, lost cameras, internet, sounds |
| `binary_sensor.vigie_sirens` | The sirens should be on (also while muted) |
| `binary_sensor.vigie_garden_watch` | The garden watch is running |
| `binary_sensor.vigie_camera_<zone>_unreachable` | A watched camera stopped answering pings |
| `binary_sensor.vigie_siren_<key>_unreachable` | A watched siren is unavailable in HA |
| `binary_sensor.vigie_presence_<zone>` | A 2 s pulse when a presence is confirmed (for the history) |
| `binary_sensor.vigie_contacts_open` | A contact of the configuration is open. Attributes `open`, `labels`, `zones` (for the sensors card). Arming is never blocked: open contacts are bypassed |
| `binary_sensor.vigie_silent_alarm` | The silent alarm is on, visits included. Attributes `until`, `visitor` |
| `binary_sensor.vigie_lockdown` | The house must not respond: an away or vacation alarm going off, not silent (a rehearsal counts) |
| `binary_sensor.vigie_problem` | Something Vigie needs is failing now. Attribute `issues` |
| `sensor.vigie_burglary_likelihood` | The last summary's likelihood (%), while its incident goes on |
| `switch.vigie_privacy` | House privacy ([Camera privacy](/ha/vigie/how-it-works/#camera-privacy)) |
| `switch.vigie_sounds`, `switch.vigie_silent_alarm` | The panel's sounds and silent alarm switches, for automations. Admins and automations only |
| `event.vigie` | Vigie's events, for automations |

Entity ids are the same in every language. What automations can use, and Vigie's events: [Automations](/ha/vigie/automations/).

## Services

- **Admin only:** a call by a non-admin user (a dashboard button, their script, the mobile app) is refused. Automations and Vigie's own timers can call them.
- **In the developer tools,** the fields that name your zones, sirens, speakers or chats offer the configuration's values. A new zone shows after a restart.

| Service | Does |
|---|---|
| `vigie.test_sounds` | Plays chimes, messages and the speakers' alarm sound (`targets`) once, **ignoring the mute**. Run it before turning the sounds on |
| `vigie.test_message` | One spoken message (`message`: a kind, or `<kind>.<seconds>` for one `before` entry of a timed kind) on one `speaker`, at a low `volume`, even if turned off |
| `vigie.test_notification` | A sample phone notification (`kind`), marked 🧪, with buttons that do nothing |
| `vigie.person_check` | One person check of a `room`, without the alarm; the result goes to the journal |
| `vigie.check_cameras` | One camera check (optional `rooms`), without the alarm |
| `vigie.garden_check` | One garden check, fed to the garden watch if it runs |
| `vigie.summary_test` | One incident summary of the last 15 min, notified |
| `vigie.simulate` | Injects an event (`scenario`: `contact_open`, `person_detected`, `human_seen`, `garden_person`, `camera_lost`, `internet_lost`, `light_on`…). **Vigie reacts as to the real thing**, alarm included |
| `vigie.drill` | Starts (`minutes`, `cheap`) or stops the [rehearsal](/ha/vigie/modes/#rehearsal) |
| `vigie.visit` | Starts (`action: start`, optional `minutes`) or ends (`action: end`, through the exit delay unless `exit_delay: false`) a [visit](/ha/vigie/modes/#visits), named `source` in the journal and the notifications. For an automation: a wall button, say |
| `vigie.silent` | The [silent alarm](/ha/vigie/modes/#silent-alarm) on (`action: on`, optional `minutes`) or off, named `source`. Never ends or replaces a visit |
| `vigie.privacy` | Camera privacy on or off (`on`, `rooms`, `all`) |
| `vigie.mark_closed` | Sets back to closed a contact whose "closed" message was lost (its next real opening still counts) |
| `vigie.capture_test` | Sends some cameras' capture to Drive for `seconds`, as during an incident; `backfill` minutes adds the archives |
| `vigie.drive_test` | Uploads a tiny file to Drive and notifies the result |
| `vigie.purge` | Runs the purge now; without `apply: true`, a dry run listed in the journal |
| `vigie.drive_cleanup` | Lists Vigie's Drive folders past their time; `apply: true` moves them to Drive's bin |
| `vigie.delete_session` | Removes a finished session (a test alarm) from the journal; `pictures: true` also deletes its pictures and Drive folders |
| `vigie.whatsapp_check`, `vigie.whatsapp_test`, `vigie.whatsapp_simulate` | [WhatsApp](/ha/vigie/whatsapp/#checking-it) |
| `vigie.vacation_run` | Runs one [presence simulation](/ha/vigie/modes/#presence-simulation) `scenario` now |
