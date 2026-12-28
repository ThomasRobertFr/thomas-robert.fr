---
title: "Automations: Vigie's events and entities"
nav-title: "Automations"
permalink: "/ha/vigie/automations/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/automations.md"
---

Vigie tells your own automations what it does: an event for each thing that happens, and entities for its state. Use them to flash a light at the countdown, block your wall buttons during an alarm, or turn the sirens on once you trust Vigie. Their names and fields are stable: new ones may be added, none is renamed.

- [Events](#events)
- [Entities](#entities)
- [Visits](#visits)
- [Recipes](#recipes)

## Events

Every event is fired twice, with the same data:

- **`vigie_alarm_event` on Home Assistant's event bus**, for YAML automations (`trigger: event`, `event_type: vigie_alarm_event`, filtered with `event_data: {type: …}`);
- **the `event.vigie` entity**, which the automation editor offers ("Vigie event, event type: countdown"). Its state is the time of the last event; the data are its attributes.

A [test alarm](/ha/vigie/modes/#test-alarm)'s events are fired too, with `test_alarm: true`. A restart replays none: it only fires `resumed` when it finds the countdown or the alarm going on.

### What each event carries

Its `type`, its own fields (below), then the **context**, the same on every event:

| Field | Value |
|---|---|
| `state` | The alarm's state: `disarmed`, `arming`, `armed_away`, `armed_home`, `armed_night`, `armed_vacation`, `pending` (the countdown) or `triggered`. A visit keeps the armed state: see `visit` |
| `arm_mode` | `armed_away`, `armed_home`, `armed_night` or `armed_vacation`; null when disarmed, and while an alarm set off from disarmed (`vigie_alarm.trigger`) goes off |
| `visit` | A visit is going on |
| `visit_source` | Who started it (a code's name, the visitor card, a WhatsApp sender…); null without a visit |
| `test_mode` | [Test mode](/ha/vigie/modes/#test-mode) is on (it is after a first installation). What it mutes: the `noise` of `switch.vigie_test_mode` |
| `lockdown` | The house must not respond: see `binary_sensor.vigie_lockdown` |
| `test_alarm` | The event comes from a test alarm: the real alarm is disarmed |
| `session_id` | The arm session in Vigie's journal (for `disarmed`: the one it closed), or null |
| `incident` | The incident going on (its capture folder, from the countdown on), or null |

### Types

**The alarm's states**

| `type` | When | Its fields |
|---|---|---|
| `arming` | The exit delay starts | `mode`, `by` (who armed), `delay` (s), `open` (names of the contacts open now, which will be bypassed) |
| `armed` | Armed: the exit delay is over, or there was none | `mode`, `by`, `bypassed` (names of the contacts left open) |
| `disarmed` | Disarmed | `by`, `from` (the state it left) |
| `countdown` | The entry countdown starts | `reason` (`contact` or `presence`), `opened` (the contact's name), `entity`, `zone`, `deadline` (epoch s), `delay` (s) |
| `triggered` | The alarm goes off | `reason` (as in the notification), `zone` (what set it off, if known) |
| `alarm_over` | The trigger time is over: back to armed, or to disarmed if the alarm went off while disarmed (no `disarmed` event then) | `ended` (the incident that ended), `minutes`, `zones` (where someone was seen) |
| `house_empty` | The last resident has left | `arms_in` (s before Vigie arms away; null when it won't: already armed away), `open` (names of the contacts open now) |
| `resumed` | Home Assistant restarted during the countdown or the alarm, and Vigie took it up again | `sirens` (they sound again: someone was seen recently) |
| `lockdown` | Lockdown starts or ends | `on` |

**Zone sensors and checks.** A zone sensor's detection fires `detection`; when the vision model looks, its verdict fires `check_result`; when Vigie concludes someone is there, `person_confirmed` follows. While the alarm goes off, the model's look is the camera's next round instead (below): no `check_result`, but `round_person` if someone is seen.

| `type` | When | Its fields |
|---|---|---|
| `detection` | A zone sensor with a `check:` turns on while Vigie watches its zone (armed away, the garden at night, the countdown, the alarm going off). None for `check: "off"` sensors, nor while disarmed | `zone`, `sensor` (entity), `kind` (`person` or `motion`), `then` (`check`: the vision model looks, or while the alarm goes off its camera's next round comes sooner · `trusted`: believed without a check · `record` · `visit`: pictures of the visit · `pictures`: pictures only), `locked` (the zone was checked less than `person_check.lock` ago, 10 s during a countdown or an alarm: no check at once) |
| `check_result` | The vision model's verdict on a detection, whatever it is | `zone`, `result` (`person`, `nobody`, `unavailable`: no model answered, `no_image`), `confidence` (0–1), `description`, `models` (`fast → strong` when escalated), `escalated`, `image`, `outcome` (what Vigie did: `countdown`, `sign`, `garden`, `none`) |
| `person_confirmed` | Vigie concludes someone is in a zone: confirmed by a check (before the alarm: during one, see `round_person`), a trusted sensor during a countdown or an alarm (once per zone), or enough detections without internet | `zone`, `source` (`check`, `trusted`, or `offline`: enough detections [without internet](/ha/vigie/how-it-works/#without-internet)), `confidence` (0–1, a check's), `description` (a check's), `image` |
| `llm_unavailable` | A check got no answer from the vision model (also a `check_result`) | `zone`, `why` (`no_answer`, `no_image`) |

**While the alarm goes off.** Vigie also looks at every camera itself, in rounds: at once, then after 10, 15, 30 s and so on (`triggered.check_backoff`). A zone sensor's detection only brings its camera's next round forward.

| `type` | When | Its fields |
|---|---|---|
| `round_person` | A round sees someone | `zones`, `description`, `image` |
| `round_changes` | A round sees signs of a burglary between a camera's two last pictures (a drawer opened, objects moved). Never a sign: the alarm itself changes the house | `zones` (zone → what changed) |
| `sign` | A sign that someone is inside, while an away alarm goes off: it keeps the sirens on, or turns them back on | `what` (`contact`, `light`, `person`, `tamper`), `zone`, `entity`, `strong` (a camera or siren lost, the internet down: keeps them on longer) |
| `sirens` | The sirens should start or stop (also while muted: see `test_mode`) | `on`, `reason` (on: `triggered`, `resumed`, `sign` · off: `sustain_over`, `night_timer`, `alarm_over`, `disarmed`, `visit`) |
| `summary` | An incident summary | `likelihood` (0–1), `text`, `image` |

**The rest**

| `type` | When | Its fields |
|---|---|---|
| `garden_level` | The garden watch changes level | `level`: 0 over, 1 warning, 2 alarm sound (the full alarm is a `triggered` event) |
| `tamper` | A watched camera, siren, contact or the internet is lost, or back; a contact's case opened, or closed | `what` (`camera`, `siren`, `contact`, `internet`, `case`), `key` (the zone, siren or contact entity), `lost` (`case`: opened) |
| `visit_started` | A visit starts | `source`, `until` (epoch s: its end, as planned then), `stopped_alarm` (it stopped a countdown or an alarm) |
| `visit_ended` | A visit ends | `reason`, `minutes`, `exit_delay` (the exit delay runs before the house is armed again) |
| `hazard` | A smoke, leak… detector goes off | `hazard` (`fire`, `leak`, or your own key), `zone`, `entity`, `label`, `situation` (`home`, `night`, `away`) |
| `hazard_seen` | Someone has seen it: the voice and the sirens stop | `hazard`, `by` |
| `hazard_shut_off` | Something it shuts off is in the state wanted, or didn't answer | `hazard`, `entity`, `done` |
| `hazard_over` | Its recording is over | `hazards`, `minutes`, `ended` (its folder) |
| `test_alarm` | A test alarm starts or ends (its own events come in between, with `test_alarm: true`) | `on`, `minutes`, `reason` (how it ended: `time over`, `stopped`, `aborted: …`) |
| `code_refused` | A wrong code, or a code that can't do that | `what` (`disarm`…), `reason`, `user`, `locked` (every code now locked for a while) |

`image` is the notification's picture: a Home Assistant media URL, which needs a signed-in session to open.

## Entities

What your automations can read or switch. Entity ids are the same in every language. The full list, with the cards, is in [the panel's page](/ha/vigie/panel/#entities).

| Entity | For an automation |
|---|---|
| `alarm_control_panel.vigie` | The alarm. Attributes: `arm_mode`, `open_sensors`, `bypassed_sensors`, `changed_by`, `trigger_reason` and `trigger_zone` (while it goes off), `visit`, `visit_until`, `visit_limit` |
| `binary_sensor.vigie_lockdown` | **On while the house must not respond:** an away or vacation alarm going off. A test alarm counts (it tests your automations too). Off at night and in home mode (you're home), and for an alarm [set off while disarmed](/ha/vigie/how-it-works/#set-off-by-an-automation). Attribute `since` |
| `binary_sensor.vigie_sirens` | The alarm's sirens should be on (also while muted) |
| `binary_sensor.vigie_hazard_<key>` | A detector of this hazard (`fire`, `leak`, your own) is on. Attributes `name`, `labels`, `warning` (nobody has seen it yet) |
| `button.vigie_hazard_seen` | "I've seen it": the voice and the sirens stop. For every user, without a code |
| `binary_sensor.vigie_problem` | Something Vigie needs is failing now. Attribute `issues`: `camera_lost:<zone>`, `siren_lost:<key>`, `contact_lost:<entity>`, `detector_lost:<entity>`, `internet`, `whatsapp`, `frigate` (no live image from two of its cameras or more), `fallback:<zone>` (its usual image fails, seen another way), `blind:<zone>` (no live image at all) |
| `sensor.vigie_burglary_likelihood` | The last summary's likelihood (%), while its incident goes on. Attributes `text`, `image`, `at`, `incident` |
| `sensor.vigie_level` | 0 quiet, 1 countdown, 2 garden watch, 3 alarm |
| `switch.vigie_test_mode` | [Test mode](/ha/vigie/modes/#test-mode). Attribute `noise`: `none`, `voice` or `quiet`. **Admins and automations only** |
| `switch.vigie_privacy` | House privacy: the cameras private while disarmed (on by default) |
| `switch.vigie_<zone>_privacy` | A camera without a shutter, kept private by Vigie: on while private |
| `event.vigie` | The events above |

**Never expose `switch.vigie_test_mode` to a voice assistant:** anyone near a speaker could silence the alarm. It is a config entity, so Assist and Google leave it out unless you add it.

Arm and disarm with `alarm_control_panel.*` actions. Start or end a visit with `vigie_alarm.visit`, and set the alarm off with `vigie_alarm.trigger` ([services](/ha/vigie/panel/#services)). `alarm_control_panel.alarm_trigger` only works while armed, and takes no reason.

## Visits

- **A visit** keeps the alarm armed while someone expected is inside. The alarm entity shows it as `armed_custom_bypass` ("Visit"), with `arm_mode` the mode underneath. A visit is never `triggered`: one started during a countdown or an alarm stops it, and nothing sets the alarm off while it lasts.
- `alarm_control_panel.vigie_google` shows a visit as disarmed, on purpose ([Google Assistant](/ha/vigie/modes/#google-assistant)).

For the common case, gate on `binary_sensor.vigie_lockdown` and ignore all this.

## Recipes

**Wall buttons and scenes do nothing during an alarm** ("not on" rather than "off": if Vigie isn't running, the entity is unavailable and the buttons still work):

```yaml
conditions:
  - condition: not
    conditions:
      - condition: state
        entity_id: binary_sensor.vigie_lockdown
        state: "on"
```

**A panic button** ([what the alarm does then](/ha/vigie/how-it-works/#set-off-by-an-automation)), whether the alarm is on or off:

```yaml
triggers:
  - trigger: state
    entity_id: event.bedroom_button
    not_from: unavailable
conditions:
  - condition: state
    entity_id: event.bedroom_button
    attribute: event_type
    state: long_press
actions:
  - action: vigie_alarm.trigger
    data: {reason: "Panic button, bedroom"}
```

An automation can call it; a dashboard button pressed by a non-admin user is refused. To let them, have the button toggle a helper (`input_button`) that this automation watches. [Test it](/ha/vigie/how-it-works/#testing-it) before relying on it.

**A silent call for help** ([what follows](/ha/vigie/how-it-works/#a-silent-call-for-help)): the same automation with another button and

```yaml
actions:
  - action: vigie_alarm.duress
    data: {reason: "Button under the desk"}
```

Nothing sounds or shows in the house, so don't add anything to it that does. A duress code or this action fires `{type: duress}` on the bus (`on`, `by`: whose code, `reason`), for something of your own such as a call. It is never on `event.vigie` nor in Vigie's list of events, which people in the house could see.

**A light comes on when you open the door after dark**, while the alarm is on or was disarmed less than 10 min ago. Not as you leave, nor while the alarm goes off:

```yaml
triggers:
  - trigger: state
    entity_id: binary_sensor.front_door
    from: "off"
    to: "on"
conditions:
  - condition: numeric_state
    entity_id: sun.sun
    attribute: elevation
    below: 5  # about 30 min before sunset in winter
  - condition: state
    entity_id: light.hallway
    state: "off"
  - condition: or
    conditions:
      - condition: state
        entity_id: alarm_control_panel.vigie
        state: [armed_away, armed_home, armed_night, armed_vacation, armed_custom_bypass, pending]
      - condition: template
        value_template: >-
          {{ is_state('alarm_control_panel.vigie', 'disarmed')
             and now() - states.alarm_control_panel.vigie.last_changed < timedelta(minutes=10) }}
actions:
  - action: light.turn_on
    target: {entity_id: light.hallway}
```

**A smoke or leak detector** needs no automation: put it in its zone ([Fire and leaks](/ha/vigie/configuration/#fire-and-leaks)). To add something of your own, such as every light on so that people can get out:

```yaml
triggers:
  - trigger: event
    event_type: vigie_alarm_event
    event_data: {type: hazard, hazard: fire}
actions:
  - action: light.turn_on
    target: {entity_id: all}
```

**A light flashes red at the countdown:**

```yaml
triggers:
  - trigger: event
    event_type: vigie_alarm_event
    event_data: {type: countdown}
actions:
  - action: light.turn_on
    target: {entity_id: light.hallway}
    data: {color_name: red, flash: long}
```

**Be told when a check finds nobody** (Vigie itself stays quiet then):

```yaml
triggers:
  - trigger: event
    event_type: vigie_alarm_event
    event_data: {type: check_result, result: nobody}
actions:
  - action: notify.mobile_app_phone
    data:
      message: "{{ trigger.event.data.zone }}: nobody ({{ trigger.event.data.description }})"
```

**A message on another speaker when a visit starts:**

```yaml
triggers:
  - trigger: event
    event_type: vigie_alarm_event
    event_data: {type: visit_started}
actions:
  - action: tts.speak
    target: {entity_id: tts.google_translate_en_com}
    data:
      media_player_entity_id: media_player.kitchen
      message: "Hello {{ trigger.event.data.source }}, the alarm stays on."
```

**Leave test mode after a month without a false alarm:** turn `switch.vigie_test_mode` off from an automation, or by hand.

**Arm night mode on your own schedule** (later at weekends): leave `night.at` and `night.wake_at` empty, and call `alarm_control_panel.alarm_arm_night`, then `alarm_disarm` with a code, from your automation.

**Ignore test alarms:** add the condition `{{ not trigger.event.data.test_alarm }}`.
