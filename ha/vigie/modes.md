---
title: "Modes, visits and rehearsals"
nav-title: "Modes, visits and rehearsals"
permalink: "/ha/vigie/modes/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/modes.md"
---

Besides the alarm states, a few modes change what Vigie lets through: muting the sirens, a silent alarm, a visit, a rehearsal. Each is switched from **Vigie tools › Settings** (or **Tests** for the rehearsal), and survives a restart.

- [The modes compared](#the-modes-compared)
- [Sounds off](#sounds-off)
- [Silent alarm](#silent-alarm)
- [Visits](#visits)
- [Visitors' phones on the Wi-Fi](#visitors-phones-on-the-wi-fi)
- [The visitor card](#the-visitor-card)
- [Google Assistant](#google-assistant)
- [Rehearsal](#rehearsal)
- [Presence simulation](#presence-simulation)

## The modes compared

| | Normal | Sounds off | Silent alarm | Visit | Rehearsal |
|---|---|---|---|---|---|
| Sirens, alarm sounds | ✓ | logged, low-priority 🔇 notification | skipped | skipped (nothing sets the alarm off) | held back |
| Speech, chimes | ✓ | ✓ | skipped | skipped, except the visit's own messages | held back |
| Lights, blinds, camera LEDs | ✓ | ✓ | skipped (the entrance light still comes on) | skipped | held back |
| Capture, Drive, notifications | ✓ | ✓ | ✓ | ✓ for the whole visit, its own folder (fewer notifications) | ✓, marked 🧪 |
| Vision checks, summaries, garden watch | ✓ | ✓ | ✓ | none: a detection is part of the visit | ✓ |
| A presence, the alarm going off | ✓ | ✓ | ✓ | presence only: activity, never a countdown | held back |
| WhatsApp alert groups | ✓ (away) | to the test chat instead | held | held | to the test chat |
| [Fire and leaks](/ha/vigie/how-it-works/#fire-and-leaks) | ✓ | sirens muted, chats to the test chat | ✓ | ✓ | ✓, a real one ends the rehearsal |

The filters apply in this order: the rehearsal, the silent alarm (visits included), the alert groups' gate, a spoken message's own `enabled` ([Spoken messages and notifications](/ha/vigie/configuration/#spoken-messages-and-notifications)), sounds off. Fire and leaks go through the last one only. Once one post of an incident to the alert groups is held, the whole incident is.

## Sounds off

**Sounds** can be turned off, for example while you don't yet know how often false alarms happen. **Vigie starts with the sounds off**: turn them on once you trust it. From an automation: `switch.vigie_sounds`.

- **Muted:** the sirens only (Zigbee sirens, `siren.*`, the speakers' alarm sound, the garden's), for a fire or a leak too. Each one is journalled and notified at low priority: "🔇 Vigie (sounds muted): would have played …".
- **Never muted:** spoken messages and the entry chime (a message can be turned off on its own: `messages.<kind>.enabled`).
- The WhatsApp alert groups get nothing while the sounds are off: the test chat gets it instead, so a false alarm never reaches them.

**Loud camera alarm sound** picks the sound file the speakers play: loud, or quiet for tests.

## Silent alarm

**The alarm still goes off**, but nothing is seen or heard in the house. Vigie records, checks, uploads, summarises and notifies you as usual. For someone who can't disarm, or to watch without scaring.

- Skipped: spoken messages, chimes, sirens, lights (the entrance light still comes on), blinds, camera LEDs. One journal line per batch.
- Turned off during an alarm, what it held back comes at once: the sirens (if sounds are on), the camera LEDs.
- The WhatsApp alert groups are held.
- **A fire or a leak is not silenced:** its voice, sirens and messages go on.
- Turned on during an alarm, the sirens stop at once.
- **Silence the house**, a button of the alarm's notifications, turns it on until that alarm is over (never for the next one).
- On, or for 1, 2 or 3 hours. Its entity: `binary_sensor.vigie_silent_alarm`. From an automation: `switch.vigie_silent_alarm` or `vigie_alarm.silent` ([Automations](/ha/vigie/automations/)).

## Visits

**A visit:** someone expected is in the house (a cleaner, a guest). The alarm **stays armed**, but nothing they do sets it off: doors and indoor detections are recorded and count as activity, never a countdown.

**Started**, only while the alarm is on (disarmed, someone who lives here is home), by:
- a visitor's code at the keypad (`alarm.codes[].visitor`);
- a visitor WhatsApp chat's "visit" ([WhatsApp](/ha/vigie/whatsapp/));
- a visitor's phone joining the Wi-Fi ([below](#visitors-phones-on-the-wi-fi));
- the NFC visitor card ([below](#the-visitor-card));
- "Hey Google, disarm the alarm" ([below](#google-assistant));
- **Vigie tools › Settings › Visitor mode** (on, or 1, 2 or 3 hours).
- an automation calling `vigie_alarm.visit` (`action: start`), a wall button say, named in the notification by its `source`;
- **It's me / a visitor** on a person detected during a countdown (as long as someone moves).

**Its own messages** are said in the entry zone even though a visit is silent: `visit_start`, `visit_ending` before its end (5 and 2 min, `messages.visit_ending.before`; also sent to your phone, 5 min before the end only, if you turn on `notifications.visit_ending` (`notifications.visit_ending.before`); each once, even when the visit is extended) and `visit_over` when the alarm is on again.

**During a countdown or the alarm** (the visitor set it off, then typed their code or tapped the card), the visit stops it at once: sirens, delays, the countdown notification. The house is armed again in its mode, as a visit.

**How long** (`visitors.idle`, `visitors.max`): a visit ends at the later of the time asked for and **20 min after the last activity**, but **at most 4 h** after it started (or the time asked for, if later). So a cleaner's visit ends 20 minutes after they leave; a long one goes on while someone moves; and a cat taken for a person can't keep the house in a visit for ever. Activity is a door or window opening or closing, or an indoor detection (not the garden: passers-by, cats). The panel's plain "on" has no end.

**Ending:**
- by itself, or from the panel: armed again at once, what is still open bypassed;
- the visitor leaving ("arm" with their code, Google "arm the alarm", a visitor chat's "end", `vigie_alarm.visit` with `action: end`): through the exit delay;
- a resident's code, or coming home: disarmed;
- **"Not expected → alarm"** on the visit's notification: the visit ends and the alarm goes off, as a real one.

You get "👋 Visit over", with how long it lasted and why it ended.

| | During a visit |
|---|---|
| Doors, windows, indoor detections | recorded, count as activity, never a countdown |
| Sounds, lights, blinds, LEDs | nothing (the entrance light still comes on) |
| Capture and Drive | the whole visit, in its own `visit_<date>_<time>` folder, with the 30 min before. Kept `retention.visit` (15 days) |
| Vision checks, summaries, garden watch | none |
| A detection | "👋 Visit — person: &lt;zone&gt;" with the picture, at most once per zone per minute |
| Tampering alerts | kept |
| The alarm entity | `armed_custom_bypass` ("Visit"); the `arm_mode`, `visit`, `visit_until` and `visit_limit` attributes say the rest |
| The journal | a span of the arm session going on (its start and end as events); deleting the session deletes it |

**Who can start one:** anyone with a visitor's code, in a visitor chat, with a listed phone's IP on your Wi-Fi, able to tap the card, or able to talk to your Google speakers with the PIN. Enable only the ways you need. You are notified every time, with the "Not expected" button.

## Visitors' phones on the Wi-Fi

`visitors.devices` lists entities (`entity: label`) that show a visitor's phone at home. A phone joining the Wi-Fi **while armed away or vacation** starts a visit with no end. Disarmed or at night, nothing (a guest staying the night would otherwise turn a real break-in into a visit).

- The visit ends `visitors.off_after` (15 min) after the last phone left, or at the disarm or night mode, only if the Wi-Fi started it.
- Turned off by someone else while a phone is still here: not started again until every phone has been gone `off_after`.
- A visitor arriving: the phone usually joins within the countdown, which then stops.
- **The device:** HA's Ping integration on the phone's IP gives a `device_tracker` with a "consider home" delay (set a few minutes: a sleeping phone misses pings). Reserve that IP in your router, and keep the phone's private Wi-Fi address fixed for your network. Any other `device_tracker.*` or `binary_sensor.*` works too.
- **Anyone on your Wi-Fi with that IP silences the house**, like the visitor card.

## The visitor card

With `visitors.card: true`, any HA event `vigie_nfc_visitor` starts a visit. Typically an NFC card tapped on a phone left in the entrance, whose automation fires the event (on iOS, a Shortcuts NFC automation running the HA app's **Fire Event**). It never disarms; disarmed, nothing happens.

- On iOS the phone must be unlocked with its screen on.
- **The card itself proves nothing:** Vigie only sees an HA event. Anyone who can use that phone, and any HA user from anywhere (Developer tools, the API, the mobile app), can fire it. Sign the entrance phone in as a non-admin user.
- Harden it if you need: check the event's user, use HA's own `tag_scanned` event with a secret tag id, or lock the phone to the HA app (iOS Guided Access).
- Test: fire `vigie_nfc_visitor` from Developer tools › Events (it starts a real visit).

## Google Assistant

With a `google_assistant:` section, `alarm_control_panel.vigie_google` is what Google sees (expose it instead of `alarm_control_panel.vigie`). **Google never arms or disarms the alarm:**

- "Disarm the alarm" with the PIN starts a **visit**.
- "Arm the alarm" ends a visit through the exit delay; with no visit, it does nothing.
- Every armed state shows as armed away; a visit shows as disarmed.

The PIN lives only in `secrets.yaml` (`google_assistant.pin_secret`, default `google_alarm_pin`, also HA's `secure_devices_pin`). Change it in `secrets.yaml`, then restart. 4 to 8 digits, never a keypad code (Vigie refuses one at startup). Setup: [setup.md](/ha/vigie/setup/#google-assistant).

## Rehearsal

**Vigie tools › Tests › Rehearse a break-in** (3 min from the panel, 2 to 10 with the `vigie_alarm.drill` service), only while disarmed, and not when everyone just left (`arming.leave_after`: the house is about to arm). A whole away alarm runs through the real engine, at the real pace, while the real alarm stays disarmed: camera checks, capture, summaries, and the alert groups' messages (to your test chat).

- **Held back:** sirens, speech, chimes, lights, LEDs, and anything that would arm, disarm or trigger. Each is journalled ("🧪 drill, held back: …").
- **The blinds open** so the cameras see something, and close again at the end.
- **Every phone notification is marked 🧪**, with no buttons, and never replaces a real one.
- **Its own folder:** `drill_<date>_<time>`, locally and on Drive.
- **It ends** after its duration, with **Stop**, "stop" in the test chat, or at once on anything real: an arm or disarm request, a visit asked for (refused, as whenever the alarm is off), a resident leaving or coming home, night mode, a smoke or leak detector going off.
- **Cost:** the vision model at the alarm's rate, about $0.08 a minute for six cameras with Gemini. The **cheap** box uses the fast model instead.

## Presence simulation

While you're away, the house looks lived in (`vacation:`). Each **scenario**:

- starts at `at` (HH:MM) or at `sun` (`sunrise`, `sunset`) plus `offset` seconds, moved each day by up to ± `random` seconds, on its `days` (default every day);
- runs its `steps` in order: `{turn_on: [...], brightness: 40}`, `{turn_off: [...]}`, `{open: [...]}`, `{close: [...]}`, `{wait: 300}` or `{wait: [120, 900]}` (random).

```yaml
vacation:
  when: [armed_vacation]          # add armed_away to run it on any absence
  scenarios:
    - name: Evening lights
      sun: sunset
      offset: -600
      random: 900
      steps:
        - {turn_on: [light.living_room], brightness: 60}
        - {wait: [3600, 7200]}
        - {turn_off: [light.living_room]}
        - {close: [cover.living_room]}
```

- A step runs only while the alarm is in one of `vacation.when`'s states. Disarmed, in a countdown or while the alarm goes off, it is skipped; the next steps run as planned.
- The silent alarm and visits don't stop it: a cleaner inside sees the house as on any evening.
- A restart never runs a step twice. A step due while HA was down is not caught up.
- A light it turns on is never taken for an intruder's.
- Test: `vigie_alarm.vacation_run` with `scenario` runs one now, whatever the alarm state.
