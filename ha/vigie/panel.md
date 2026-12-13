---
title: "The panel, cards, entities and services"
nav-title: "The panel, cards, entities and services"
permalink: "/ha/vigie/panel/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie/docs/panel.md"
---

- [The Vigie panels](#the-vigie-panels)
- [Dashboard cards](#dashboard-cards)
- [Entities](#entities)
- [Services](#services)

## The Vigie panels

Two sidebar pages, for admins only.

![The Vigie panel on the demo house: the top bar, the period bar, the cameras with their timelines, the journal](/ha/vigie/assets/panel.webp)

**Vigie** is for watching:
- **The top bar:** the alarm state, home or away, internet, and while they apply: the countdown, the incident (sirens, time left), tampering, the silent alarm, the latest summary's burglary likelihood, the garden watch, bypassed contacts. **?** links to the documentation on the website.
- **The cameras**, in the configuration's zone order: the live picture, the zone's sirens and contacts, and a **timeline** of the zone's events (person checks coloured by verdict, doors, the presence sensors' pulses, tampering, Vigie's actions; a camera going private or active stays in the journal). A click anywhere on the timeline shows the capture at that moment; a click on the picture opens the viewer, with the event's pictures, its clip and the vision model's answer. In the viewer, pinch or double-tap the picture to zoom into it (with a mouse: double-click, ctrl + wheel or a trackpad pinch), drag to move around (on a phone held upright, the picture's box then grows taller with the zoom, down to the bottom of the screen); the zoom stays on the same spot while you step through that camera's pictures, and the ×N button above the picture goes back to the whole picture. The cameras' own pictures zoom too, with a pinch (or ctrl + wheel) and a drag: no double-tap there, since a tap opens the viewer; each card keeps its zoom until its ×N button. While a picture is zoomed, a swipe moves it instead of stepping (the arrow buttons still step). The **period bar** above the cameras picks the time shown (live by default, the last `panel.timeline_hours`); ▶ plays the capture as a film. On it and on every timeline, each arm session is a band; where something happened in it (a countdown, the alarm, the garden watch, a visit), that part of the band takes its colour, icon and name. A click on a session's band selects it and shows the whole session; a click on one of these parts shows that part alone. Zones without a camera show their timeline only.
- **The journal**, one entry per arm session (mode, times, counts; a visit is a span of the arm session it happens in, with a « visit » pill), each followed by one per span of it (a countdown, the alarm, the garden watch, a visit), with its own counts. Selecting a session shows its events and sets every timeline to it; selecting a span, its events and its time alone.

**Vigie tools** is for checking, setting and testing, in four tabs (the address keeps the tab: `#overview`, `#settings`, `#monitor`, `#tests`):
- **Overview:** the configuration as the house it describes, to check it before relying on it.
  - **Health:** what is wrong now. An entity that doesn't exist, one unavailable (a note only while its camera is in privacy mode; a presence sensor unavailable since the start is still a warning, with a hint: some cameras' detections only come back at their first event), a contact open (it would be bypassed at arming), sounds off, the silent alarm or a visit on. Also what the file leaves out: a camera without a ping (its loss goes unnoticed), a camera no sensor checks, a zone without a siren, no zone ringing at night, no main door, no residents, no internet ping.
  - **The house:** (each card's ⚙ opens its settings) residents and whether they're home, the delays, the night times, the entry and garden zones, the vision models, notifications and WhatsApp, Drive, the codes (by name), the presence simulation.
  - **One card per zone:** its camera (and its `check`, `summary`, `capture` flags), contacts, presence sensors, sirens and speakers, each with its live state. Its ⚙ button opens the zone in Settings, and **Add a zone** goes there to add one ([zones in the form](/ha/vigie/configuration/#editing-the-configuration)); zones apply at the next restart, and until then the tab shows the saved configuration, with a **Restart** button. A switch picks the mode: away (or vacation), an away countdown, night. Each contact and sensor shows what it does in that mode: the page asks the engine itself (a throwaway copy put in that mode and sent the event), so it can't drift from the rules. A main door starts the countdown, a window sets the alarm off at once, a sensor asks the vision model or is believed; a siren rings, chimes or stays silent at night. A click on a name opens the entity in Home Assistant.
- **Settings:** sounds, the loud camera alarm sound, house privacy, the silent alarm and visitor mode, each with a switch (hover a title for the details). Below them, the **configuration editor**: every setting, as a form (a card per section, with a search box that keeps the settings whose name or help holds the words typed; a **Changed** button shows only what is changed and not saved yet, and a card holding such a change carries a dot) or as one commented YAML text. Every save is checked by Vigie first; the settings marked live apply at once, the others at the next restart (a **Restart** button shows while some wait). **History** goes back to an earlier version. [Editing the configuration](/ha/vigie/configuration/#editing-the-configuration)
- **Monitoring:** the engine (its level, then one line per stage: the countdown, the garden watch, the alarm going off, the vision-model checks, the last camera check, the capture; a stage that isn't running says what starts it, with its settings), today's vision-model and Drive use, each camera's image requests (success rate, timings), disk use by category, WhatsApp, and the last 60 vision-model calls, loaded when the tab opens (**refresh** reloads them): open one for its prompt, pictures and answer (the pictures are fetched then).
- **Tests:** what to check before relying on the alarm, by question. The [rehearsal](/ha/vigie/modes/#rehearsal) runs the whole chain. **Can I hear it?** has a row per zone (chime, voice, alarm sound, at a low volume). **Will I be told?** sends a sample phone notification and a WhatsApp test. **Do the cameras see?** has a row per camera (an AI check, a test capture) and one for all of them (with the Drive upload). **Advanced**, folded: simulated events, any message on any speaker, an incident summary, WhatsApp replays, camera privacy. Tests for what the configuration doesn't set up are left out, and each asks before it runs.

![Vigie tools › Overview: the house, then a card per zone with what each part does in the mode picked](/ha/vigie/assets/overview.webp)

**The glow** on each camera, contact and siren:

| Glow | When |
|---|---|
| none | disarmed, or nothing can set off the alarm from it now |
| green | watched now: it would start something |
| orange | in the arm session's last 5 min: the contact opened, a person was detected, the camera or siren was unreachable |
| red | orange, and the camera or siren is still unreachable |

## Dashboard cards

Added to every dashboard automatically: no Lovelace resource to add. They look like Bubble Card rows when it's installed, and have their own lookalike otherwise (`bubble: false` forces it). They only read entity states and call `alarm_control_panel.*`, so they work for non-admin users, such as a wall tablet. French or English, from the user's HA language.

![The keypad and sensors cards with Bubble Card: disarmed, the arm buttons, a row per zone with its doors and windows, a kitchen window open, and the system health](/ha/vigie/assets/cards.webp)

**`custom:vigie-keypad-card`** (`entity`, default `alarm_control_panel.vigie`; `modes`, default `[armed_night, armed_away, armed_vacation]`). One screen per state:

| State | The card offers |
|---|---|
| disarmed | the mode buttons, one tap each (no code); the open contacts, "ignored at arming" |
| arming | the exit delay's countdown; **Skip delay** (armed at once); **Cancel** (the keypad, to disarm) |
| armed | the keypad, to disarm; the bypassed contacts |
| visit | **Arm again** (through the exit delay: the visitor leaving), and when the visit ends |
| pending, triggered | red; the countdown; the keypad |

Wrong codes, locked codes and a visitor's code used for something it can't do show under the dots, with a shake.

**`custom:vigie-row-card`** (`entity`; `modes`, default `[armed_night, armed_away]`; `privacy`, default `switch.vigie_privacy`, `false` for none; `tap`, default `#alarme`, the pop-up to open). The alarm in one row: its state, tinted by mode, a line of detail (what is open, the delay left, the visit's end), and only the buttons the state allows. A hold opens the alarm's more-info.

**`custom:vigie-sensors-card`** (`entity`, default `binary_sensor.vigie_contacts_open`; `health`, default true). A row per zone with an icon per contact (orange when open, dashed when bypassed, red when unavailable; a tap opens it), then health chips: cameras and sirens reachable, internet, sounds off.

## Entities

| Entity | What |
|---|---|
| `alarm_control_panel.vigie` | The alarm. `armed_custom_bypass` ("Visit") during a visit; attributes `arm_mode`, `visit`, `visit_until`, `visit_limit` |
| `alarm_control_panel.vigie_google` | What Google Assistant sees ([Google Assistant](/ha/vigie/modes/#google-assistant)) |
| `sensor.vigie_level` | 0 quiet, 1 countdown, 2 garden watch, 3 alarm. Attributes: incident, sirens, sustain end, garden level, lost cameras, internet, sounds |
| `binary_sensor.vigie_sirens` | The sirens should be on (also while muted) |
| `binary_sensor.vigie_garden_watch` | The garden watch is running |
| `binary_sensor.vigie_camera_<zone>_unreachable` | A watched camera stopped answering pings |
| `binary_sensor.vigie_siren_<key>_unreachable` | A watched siren is unavailable in HA |
| `binary_sensor.vigie_presence_<zone>` | A 2 s pulse when a presence is confirmed (for the history) |
| `binary_sensor.vigie_contacts_open` | A contact of the configuration is open. Attributes `open`, `labels`, `zones` (for the sensors card). Arming is never blocked: open contacts are bypassed |
| `binary_sensor.vigie_silent_alarm` | The silent alarm is on, visits included. Attributes `until`, `visitor` |
| `switch.vigie_privacy` | House privacy ([Camera privacy](/ha/vigie/how-it-works/#camera-privacy)) |

Entity ids never depend on the language.

## Services

**Every `vigie.*` service is admin-only:** a call made by a non-admin user (a dashboard button, a script they run, the mobile app) is refused. Automations and Vigie's own timers can call them. The fields that name your zones, sirens, speakers or chats offer the configuration's values in the developer tools; a new zone shows after a restart.

| Service | Does |
|---|---|
| `vigie.test_sounds` | Plays chimes, messages and the speakers' alarm sound (`targets`) once, **ignoring the mute**. Run it before turning sounds on |
| `vigie.test_message` | One spoken message (`message`) on one `speaker` at a low `volume` |
| `vigie.test_notification` | A sample of one phone notification (`kind`), marked 🧪, with buttons that do nothing |
| `vigie.person_check` | One person check of a `room`, without the alarm; the result goes to the journal |
| `vigie.check_cameras` | One camera check (optional `rooms`), without the alarm |
| `vigie.garden_check` | One garden check, fed to the garden watch if it runs |
| `vigie.summary_test` | One incident summary from the last 15 min, notified |
| `vigie.simulate` | Injects an event (`scenario`: `contact_open`, `person_detected`, `human_seen`, `garden_person`, `camera_lost`, `internet_lost`, `light_on`…). **Vigie reacts as to the real thing**, alarm included |
| `vigie.drill` | Starts (`minutes`, `cheap`) or stops the [rehearsal](/ha/vigie/modes/#rehearsal) |
| `vigie.privacy` | Camera privacy on or off (`on`, `rooms`, `all`) |
| `vigie.mark_closed` | Sets a contact whose "closed" message was lost back to closed in HA (its next real opening still counts) |
| `vigie.capture_test` | Sends the capture of some cameras to Drive for `seconds`, as during an incident; `backfill` minutes adds the archives |
| `vigie.drive_test` | Uploads a tiny file to Drive and notifies the result |
| `vigie.purge` | Runs the purge now; without `apply: true`, a dry run listed in the journal |
| `vigie.drive_cleanup` | Lists Vigie's Drive folders past their time; `apply: true` moves them to Drive's bin |
| `vigie.delete_session` | Removes a finished session (a test alarm) from the journal; `pictures: true` also deletes its alarm's pictures and Drive folders |
| `vigie.whatsapp_check`, `vigie.whatsapp_test`, `vigie.whatsapp_simulate` | [WhatsApp](/ha/vigie/whatsapp/#checking-it) |
| `vigie.vacation_run` | Runs one [presence simulation](/ha/vigie/modes/#presence-simulation) `scenario` now |
