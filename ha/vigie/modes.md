---
title: "Modes, visits and test alarms"
nav-title: "Modes, visits and test alarms"
permalink: "/ha/vigie/modes/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/modes.md"
---

Besides the alarm states, a few modes change what Vigie lets through: test mode, a visit, a test alarm. Each is switched from **Vigie tools › Settings** (or **Tests** for the test alarm), and survives a restart.

- [The modes compared](#the-modes-compared)
- [Test mode](#test-mode)
- [Test alarm](#test-alarm)
- [Simulated events](#simulated-events)
- [Visits](#visits)
- [Visitors' phones on the Wi-Fi](#visitors-phones-on-the-wi-fi)
- [The visitor card](#the-visitor-card)
- [Google Assistant](#google-assistant)
- [Presence simulation](#presence-simulation)

## The modes compared

| | Normal | Test mode | Test alarm (in test mode) | Visit |
|---|---|---|---|---|
| Sirens, alarm sounds | ✓ always loud | with the noise "everything" only, the speakers playing the quiet file; else logged, low-priority 🔇 notification | as test mode | skipped (nothing sets the alarm off) |
| Speech, chimes | ✓ | ✓, unless the noise is "none" | as test mode | skipped, except the visit's own messages |
| Lights, blinds, camera LEDs | ✓ | ✓ | held back | skipped |
| Capture, Drive, notifications | ✓ | ✓ | ✓, marked 🧪 | ✓ for the whole visit, its own folder (fewer notifications) |
| Vision checks, summaries, garden watch | ✓ | ✓ | ✓ | none: a detection is part of the visit |
| A presence, the alarm going off | ✓ | ✓ | held back | presence only: activity, never a countdown |
| WhatsApp alert groups | ✓ (away) | to the test chat instead | to the test chat | held |
| [Fire and leaks](/ha/vigie/how-it-works/#fire-and-leaks) | ✓ | the noise of test mode, chats to the test chat | a real one ends the test alarm | ✓ |

The filters apply in this order: the test alarm, visits, the alert groups' gate, a spoken message's own `enabled` ([Spoken messages and notifications](/ha/vigie/configuration/#spoken-messages-and-notifications)), test mode's noise. Fire and leaks go through the last one only. Once one post of an incident to the alert groups is held, the whole incident is.

## Test mode

**For a new installation:** the alarm really arms, for days or weeks, without waking the neighbours. And to see a whole alarm on purpose. **It is on after a first installation**: turn it off once you trust Vigie.

While it is on:

- **The alert groups are never told.** Your test chat gets their messages.
- **You choose the noise,** for everything that sounds: a break-in, a panic button, a fire or a leak.
  - **No noise:** nothing sounds.
  - **Voice only:** the spoken messages and the chimes; the sirens and the alarm sounds are muted.
  - **Everything, cameras quiet:** the sirens ring, and the speakers play their quiet alarm sound (`sounds.alarm.speaker.quiet`).
- **What is muted** is in the journal and notified at low priority: "🔇 Vigie (test mode): would have played …".
- **The rest works as usual:** arming, detections, pictures, notifications, lights and blinds. What a hazard shuts off (`shut_off`) is really shut off. So a detector can be tried with its own test button.
- **A real alarm's notification says what is muted.** It isn't marked 🧪: it may be a real burglar.
- **A [test alarm](#test-alarm) and [simulated events](#simulated-events) are possible.** Only what comes from them is marked 🧪.

The panel's top bar says **Test mode** on both pages. It never ends by itself. Turned on or off during an alarm, it applies at once.

**Off,** everything sounds, always loud, and nothing can be simulated.

From an automation: `switch.vigie_test_mode` (its attribute `noise` is `none`, `voice` or `quiet`).

The sound tests (**Vigie tools › Tests**: a chime, a message, a siren for 3 s) work with or without test mode.

## Test alarm

**Vigie tools › Tests › Start a test alarm** (3 min from the panel, 2 to 10 with the `vigie_alarm.test_alarm` action). Only in [test mode](#test-mode), while disarmed, and not when everyone just left (`arming.leave_after`: the house is about to arm). A whole away alarm runs through the real engine, at the real pace, while the real alarm stays disarmed: camera checks, capture, summaries, and the alert groups' messages (to your test chat).

- **The noise is test mode's:** with "everything", the sirens ring.
- **Held back:** lights, LEDs, blinds, and anything that would arm, disarm or trigger. Each is journalled ("🧪 test alarm, held back: …").
- **The cameras' shutters open** so they see something, and close again at the end.
- **Every phone notification is marked 🧪**, with no buttons, and never replaces a real one.
- **Its own folder:** `drill_<date>_<time>`, locally and on Drive.
- **It ends** after its duration, with **Stop**, "stop" in the test chat, with test mode, or at once on anything real: an arm or disarm request, a visit asked for (refused, as whenever the alarm is off), a resident leaving or coming home, night mode, a smoke or leak detector going off.
- **Cost:** the vision model at the alarm's rate, about $0.08 a minute for six cameras with Gemini. The **cheap** box uses the fast model instead.

## Simulated events

**Vigie tools › Tests › Advanced**, or the `vigie_alarm.simulate` action: a door opening, someone detected, a camera or the internet lost… Only in [test mode](#test-mode). Vigie reacts as to the real thing, in the alarm's present state: armed, a simulated door can set the alarm off. The notifications of all that follows from it are marked 🧪, and their buttons work.

## Visits

**A visit:** someone expected is in the house (a cleaner, a guest). The alarm **stays armed**, but nothing they do sets it off: doors and indoor detections are recorded and count as activity, never a countdown.

**Started**, only while the alarm is on (disarmed, someone who lives here is home), by:
- a visitor's code at the keypad (`type: visitor` in [`access`](/ha/vigie/configuration/#who-can-come-in));
- a visitor WhatsApp chat's "visit" ([WhatsApp](/ha/vigie/whatsapp/));
- a visitor's phone joining the Wi-Fi ([below](#visitors-phones-on-the-wi-fi));
- the NFC visitor card ([below](#the-visitor-card));
- "Hey Google, disarm the alarm" ([below](#google-assistant));
- **Start a visit** in the [Vigie panel](/ha/vigie/panel/#the-alarm-at-hand)'s alarm window, while armed (1 h);
- an automation calling `vigie_alarm.visit` (`action: start`), a wall button say, named in the notification by its `source`;
- **It's me / a visitor** on a person detected during a countdown, or **It's a visitor** on the alarm's notifications (as long as someone moves).

**Its own messages** are said in the entry zone even though a visit is silent: `visit_start`, `visit_ending` before its end (5 and 2 min, `messages.visit_ending.before`; also sent to your phone, 5 min before the end only, if you turn on `notifications.visit_ending` (`notifications.visit_ending.before`); each once, even when the visit is extended) and `visit_over` when the alarm is on again.

**During a countdown or the alarm** (the visitor set it off, then typed their code or tapped the card), the visit stops it at once: sirens, delays, the countdown notification. The house is armed again in its mode, as a visit.

**How long** (`visits.idle`, `visits.max`): a visit ends at the later of the time asked for and **20 min after the last activity**, but **at most 4 h** after it started, whoever asked for it. So a cleaner's visit ends 20 minutes after they leave; a long one goes on while someone moves; and a cat taken for a person can't keep the house in a visit for ever. Activity is a door or window opening or closing, an indoor detection (not the garden: passers-by, cats), or a visitor's phone on the Wi-Fi.

**Ending:**
- by itself, or with **End the visit** in the panel's alarm window: armed again at once, what is still open bypassed;
- the visitor leaving ("arm" with their code, Google "arm the alarm", a visitor chat's "end", `vigie_alarm.visit` with `action: end`): through the exit delay;
- a resident's code, or coming home: disarmed;
- **"Not expected → alarm"** on the visit's notification: the visit ends and the alarm goes off, as a real one.

You get "👋 Visit over", with how long it lasted and why it ended.

| | During a visit |
|---|---|
| Doors, windows, indoor detections | recorded, count as activity, never a countdown |
| Sounds, lights, blinds, LEDs | nothing |
| Capture and Drive | the whole visit, in its own `visit_<date>_<time>` folder, with the 30 min before. Kept `retention.visit` (15 days) |
| Vision checks, summaries, garden watch | none |
| A detection | "👋 Visit — person: &lt;zone&gt;" with the picture, at most once per zone per minute |
| Tampering alerts | kept |
| The alarm entity | `armed_custom_bypass` ("Visit"); the `arm_mode`, `visit`, `visit_until` and `visit_limit` attributes say the rest |
| The journal | a span of the arm session going on (its start and end as events); deleting the session deletes it |

**Who can start one:** anyone with a visitor's code, in a visitor chat, with a listed phone's IP on your Wi-Fi, able to tap the card, or able to talk to your Google speakers with the PIN. Enable only the ways you need. You are notified every time, with the "Not expected" button.

## Visitors' phones on the Wi-Fi

A visitor's `presence`, in [`access`](/ha/vigie/configuration/#who-can-come-in), lists what shows their phones at home. A phone joining the Wi-Fi **while armed away or vacation** starts a visit. Disarmed or at night, nothing (a guest staying the night would otherwise turn a real break-in into a visit).

- **A phone that is here counts as activity:** the visit ends `visits.idle` (20 min) after the last one left and nobody moved, and at most `visits.max` (4 h) after it started. If the Wi-Fi started it, it also ends at the disarm or in night mode.
- **Ended while a phone is still here** (by you, or by the 4 h): not started again until every phone has been gone `visits.idle`.
- A visitor arriving: the phone usually joins within the countdown, which then stops.
- **The device:** HA's Ping integration on the phone's IP gives a `device_tracker` with a "consider home" delay (set a few minutes: a sleeping phone misses pings). Reserve that IP in your router, and keep the phone's private Wi-Fi address fixed for your network. Any other `device_tracker.*` or `binary_sensor.*` works too.
- **Anyone on your Wi-Fi with that IP silences the house**, like the visitor card.

## The visitor card

With `visits.card: true`, any HA event `vigie_nfc_visitor` starts a visit. Typically an NFC card tapped on a phone left in the entrance, whose automation fires the event (on iOS, a Shortcuts NFC automation running the HA app's **Fire Event**). It never disarms; disarmed, nothing happens.

- On iOS the phone must be unlocked with its screen on.
- **The card itself proves nothing:** Vigie only sees an HA event. Anyone who can use that phone, and any HA user from anywhere (Developer tools, the API, the mobile app), can fire it. Sign the entrance phone in as a non-admin user.
- Harden it if you need: check the event's user, use HA's own `tag_scanned` event with a secret tag id, or lock the phone to the HA app (iOS Guided Access).
- Test: fire `vigie_nfc_visitor` from Developer tools › Events (it starts a real visit).

## Google Assistant

With an entry of type `google` in [`access`](/ha/vigie/configuration/#who-can-come-in), `alarm_control_panel.vigie_google` is what Google sees (expose it instead of `alarm_control_panel.vigie`). **Google never arms or disarms the alarm:**

- "Disarm the alarm" with the PIN starts a **visit**.
- "Arm the alarm" ends a visit through the exit delay; with no visit, it does nothing.
- Every armed state shows as armed away; a visit shows as disarmed.

The PIN, that entry's `code`, lives only in `secrets.yaml` (also HA's `secure_devices_pin`). Change it in `secrets.yaml`, then restart. 4 to 8 digits, never a keypad code: with a wrong one the alarm runs, and Google's commands are refused. Five wrong PINs lock every code for 2 minutes. Setup: [setup.md](/ha/vigie/setup/#google-assistant).

## Presence simulation

While you're away, the house looks lived in (`vacation:`). Each **scenario**:

- starts at `at` (HH:MM) or at `sun` (`sunrise`, `sunset`) plus `offset` seconds, moved each day by up to ± `random` seconds, on its `days` (default every day);
- runs its `steps` in order: `{turn_on: [...], brightness: 40}`, `{turn_off: [...]}`, `{open: [...]}`, `{close: [...]}`, `{wait: 5 min}` or `{wait: [2 min, 15 min]}` (random).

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
- Visits don't stop it: a cleaner inside sees the house as on any evening.
- A restart never runs a step twice. A step due while HA was down is not caught up.
- A light it turns on is never taken for an intruder's.
- Test: `vigie_alarm.vacation_run` with `scenario` runs one now, whatever the alarm state.
