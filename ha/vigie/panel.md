---
title: "The panel, cards, entities and services"
nav-title: "The panel and the cards"
permalink: "/ha/vigie/panel/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/panel.md"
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

The live images and Frigate's frames they show are refused to other users too.

**The language** is your Home Assistant user's: French or English, as on the dashboard cards. The settings' names and their help stay in English, and what Vigie wrote in the journal stays in the house's [`language`](/ha/vigie/configuration/).

**An action that fails** says why at the bottom right, and stays there until you close it. When the connection to Home Assistant is lost, it may or may not have been done: check.

**When Home Assistant doesn't answer,** the top bar says "Alarm state unknown" and dims the rest: it is what was known last.

**When Vigie isn't running,** the page says so and dims what it showed: the alarm is off. If its configuration was refused, **Vigie tools › Settings** says why and still works, to fix it.

### Vigie: watching the house

![The Vigie panel on the demo house: the top bar, the period bar, the cameras with their timelines, the journal](/ha/vigie/assets/panel.png)

| Part | Shows |
|---|---|
| **Top bar** | The alarm state (a click opens [the keypad](#the-alarm-at-hand)), who is home, the internet (with [`internet.ping`](/ha/vigie/configuration/#internet); with a second link, whether it works by the other one; with [`internet.status`](/ha/vigie/configuration/#showing-the-connections-details), its details). While they apply: test mode, a visit, house privacy off, bypassed contacts, lost cameras, sirens not answering. What is going on now is in [a band below](#the-alarm-at-hand), which takes the place of the alarm state while it says it. **?** opens this documentation |
| **Period bar** | The time shown, live by default (the last `panel.timeline_hours`), as [a timeline](#timelines) of every zone together. Its calendar button [goes to a date and a time](#going-to-a-date-and-a-time). The **Pin timeline** button of the top bar keeps it in sight while you scroll (not on a phone held sideways, too low for it) |
| **Cameras** | One card per zone: its picture, [its sensors](#a-zones-sensors), and a timeline of its events. A zone without a camera has a barred camera in place of the picture; an event picked on its timeline is described there. A zone with [`hide_empty`](/ha/vigie/configuration/#zones) shows only while it has something to show |
| **Journal** | One entry per arm session (its mode, times and counts), each followed by its parts: a countdown, the alarm, the garden watch, a visit. A fire or a leak has an entry of its own: the detectors, whether someone has seen it, what didn't shut off |

#### On a camera's picture

- **Top left:** the picture's time, or a glowing dot when it is live. Next to it, what Vigie made of the camera:
  - live, "Checking…" while a person check runs, then its verdict for a minute. Nothing while disarmed, when no check runs;
  - on a past event, that event's status.
- **Bottom right:** the event's LLM check, images and clip, or "not answering" (at once for a camera whose ping fails; its dot is then grey), or "backup image" when its usual image fails or is frozen (`camera.fallback`).

**To step through the past,** on a card or in the viewer:

| | Where | Goes to |
|---|---|---|
| ◀ ▶ | On the picture | What comes just before or after: a picture of the capture, SD or HD, or an event. For a camera that isn't captured, its events only |
| ⏮ ⏭ | On the two ends of the timeline, when there is such an event | The previous or next event of that timeline |
| ← → | Keyboard | As ◀ ▶; with **Shift**, as ⏮ ⏭ |
| Swipe | On the picture | As ◀ ▶ |

Hold a button to step again and again. With ⏮ ⏭, the timelines slide to keep the event in sight. In the viewer, ◀ ▶ go through each of an event's own pictures, and the events that have none are skipped.

**A camera that stopped answering** shows the last picture it took, dimmed, with its time and when it was lost. A click opens it in the viewer, where ← goes back through the ones before. If it was lost while armed, that picture stays on its "Camera unreachable" event in the journal, as long as the journal is kept (`retention.keep`). A private camera shows nothing.

When every camera Vigie captures falls silent (Vigie or Home Assistant restarted), the page asks for the live images again, every 15 s at most.

An event without a picture of its own (a camera back online) shows the nearest capture image. A moment with no picture at all shows a barred image; hover it for the reason.

A click on the live pill (the dot and its age) makes the camera private, or shows it again. It asks first.

#### A zone's sensors

At the right of a zone's name: its camera, its sirens and speakers, its contacts, its smoke and leak detectors. Each group has an icon, then a dot per sensor.

| Dot | Means |
|---|---|
| Green | Reachable, closed, nothing detected |
| Yellow | Open |
| Red | No answer; glowing on a detector: it detects something |
| Grey | Bypassed: the alarm ignores it |

With more than 3 sensors in a group, those that look the same are drawn as a small stack of dots, followed by their number. The ones in trouble come first.

**A click opens the zone's list:** each sensor by its name, its state and since when. From there, open any sensor in Home Assistant: its device's page, or its own window when it has no device. With a mouse, hovering a dot names its sensors.

#### Timelines

A timeline shows the zone's events: person checks coloured by verdict, doors, tampering, Vigie's actions. Hover it for the time.

The grey curve along the bottom is the activity of its presence sensors: the higher, the more detections; the darker, the busier the moments around (a lone detection is faint, but never invisible). Every zone has the same scale, up to the busiest moment shown (at least 4 detections), so a quiet zone, or a quiet night, looks quiet. Hover it for the sensors and their detections at that time, click it for the first of them.

The period bar shows every zone's events together, and the activity of all their presence sensors, on its own scale: hover it for the zones that moved. Where events are too close to tell apart, the most serious is on top, and its tooltip names the others. In a camera's viewer, the bar becomes that zone's timeline.

An arm session is a band, on the period bar and on every timeline. Where something happened in it, that part of the band takes its colour, icon and name.

| Mark on a camera's timeline | Means |
|---|---|
| Hatched | No capture image, and no Frigate footage either |
| Red line along the bottom | Image requests failed, or the camera's ping was down |
| Amber line along the bottom | Capture slots were skipped, or Frigate's footage is missing |

The time under the pointer has a film beside it where the camera has video at that second: Frigate's footage, or a clip of its own.

Hover a line for the details. Under a hatched part, a line means the camera was failing; without one, it was private or Vigie wasn't running. The whole history is in [Camera health](#camera-health).

**Moving in time,** the same on the period bar, on a camera's timeline and in the viewer:

| Do this | To |
|---|---|
| Click or drag on the timeline, with the mouse or a finger | See that moment: on its camera, or from the period bar on every camera |
| Drag the hours under it, or scroll sideways (⇧ + wheel) | Slide the period |
| Ctrl + wheel, a trackpad's pinch, or two fingers | Zoom in or out around the pointer, from 5 min to 48 h. On the period bar zoomed out, only what is around the period changes, up to 48 h too |
| The zoom-out button of the period bar | See more before and after the period: a tenth of the bar on each side at each of the first four presses, then twice as much time, up to 24 h. The period becomes a window: drag it, or its handles. The zoom-in button goes back, a step at a time |

While the period bar is dragged, the cameras show Vigie's own images. Frigate's come once you let go.

**Clicking:**

| Click on | Shows |
|---|---|
| An event on a timeline | The event on its camera, or in the viewer when it is open. Again: back to live |
| A camera's picture | The viewer: the event's pictures, its clip's file and the vision model's answer |
| A session's name on a timeline (a band too narrow for one: the band), or its journal entry | The whole session: its events, and every timeline set to it, with a little room before and after so that the ⏮ ⏭ buttons don't cover its ends |
| The name of a part of it (a countdown, the alarm…), or its journal entry | That part alone |

#### Going to a date and a time

The calendar button of the period bar opens a month. A dot under a day is a kind of incident it had (the alarm, the garden watch, a visit), in its colour.

- **A day:** click it. The time of day stays.
- **The time:** click or drag on the day's bar, which shows its sessions and incidents, or use **−** and **+** (a minute each; hold them for more).
- **An incident:** click it on the bar to go to its start.
- **Keyboard:** the arrows move from day to day, Enter picks one.

The period moves around that moment, its length unchanged, and every camera shows it, cursors in sync or not. In a camera's viewer, that camera alone. The window stays open to adjust: close it with ✕, Escape or a click outside. The bar's live button comes back to now.

At the bottom, Vigie says what is left of that time: every image, one per camera every so often, or only those of events and incidents ([`retention`](/ha/vigie/configuration/#disk-use)).

#### From a notification

A tap on a notification opens the page on what it is about: the alarm, the garden watch, the visit or the fire in the journal, live while it goes on, or the camera that was lost. A siren, contact or detector that doesn't answer opens **Vigie tools**. The page is for admins: list the phones of the others in [`notify.without_panel`](/ha/vigie/configuration/#notifications), and a tap there never opens it.

#### Cameras recorded by Frigate

With `camera.frigate` set ([Vigie with Frigate](/ha/vigie/frigate/)), Frigate's footage fills in for the capture, on the card's timeline and on the viewer's bar:

- **A click** shows the capture image of that moment. If there is none near, it shows Frigate's frame of that second; without footage either, the nearest capture image.
- **Gaps in the footage** are marked in amber, however short. Time spent private isn't a gap: Frigate doesn't record then (`frigate.pause_in_privacy`).
- **The newest 10 minutes** are read again every minute, so recent footage takes a moment to show.
- **When Frigate doesn't answer,** the footage not read yet isn't marked as missing. The panel asks again after a minute.
- **Opening an alarm** in the journal puts these cameras on its start.
- **Frigate's detections** are on the timeline too with `frigate.events` ("Frigate · person"). One that Vigie checked is a single event with its verdict ([how](/ha/vigie/frigate/#on-the-timeline-to-look-back)).

In the viewer, ← → move by 10 s through Frigate's frames, and stop at the events on the way.

#### Cameras that upload their own clips

With `camera.recordings` set (a doorbell, by FTP), each clip is an event on the timeline, with its length ("Camera's own recording · 46 s"), and plays like Frigate's footage. With [`recordings.events: false`](/ha/vigie/configuration/#cameras), it is footage only: a thin line along the bottom of the timeline instead of an event. Click the line, then ▶.

- **▶ on its event** starts at the clip's beginning, which is often a few seconds before the camera's picture.
- **▶ from another moment** plays the clip when the clock is in one, the capture's images between two. Such a camera only records what it notices, so a gap isn't marked.
- **In the viewer,** ▶ plays it too. The film in the title opens the file itself.
- **A clip that is gone,** or in a format the browser can't play (H.265 in some), leaves the capture's images.
- **A new clip** shows about a minute after its end.

A camera that Frigate records too plays Frigate's footage.

#### Playing a past moment

A card showing a past moment has its controls at the bottom left:

| Control | Does |
|---|---|
| ▶ / ❚❚ | Plays, or holds the picture. **Space** does the same on the card last used |
| Speed | **Footage** (1×, with sound, 2×, 4×, 8×) plays the video: Frigate's, or the camera's own clip. **Images** (15× to 240×) steps through the capture's images |
| Sound (bottom right) | At 1×, while a video plays: mutes it, or makes this camera the one you hear. Remembered in this browser. Greyed: this recording has no sound. The browser may refuse the sound until you tap the button |
| ■ | Stops, back on the capture image of that moment |

- **Every camera together:** with **Keep cursors in sync** on, they all play on the same clock.
- **To move while playing,** use the card's timeline (below).
- **Without footage,** a camera shows its capture images, at any speed. In a gap in Frigate's footage, its latest one stays, tagged "no footage", until the video comes back.
- **Empty stretches,** where no camera playing has anything, are skipped. If nothing comes after one, playing goes on through it.
- **The selected period is no limit,** a session's or not: playing, dragging and skipping go past its ends, up to now, and the period moves along, keeping its length.

**In the viewer:** a click on a playing card opens it there, still playing, with the same controls, over the picture. Click the video to pause, and use the bar's live button to go back to live.

##### The timeline while playing

While a camera plays, or is paused, its timeline becomes its seek bar, until ■: a card's own, and the period bar in the viewer. Synced cameras all get it, and move together.

- **The moment played stays in the middle.** The timeline slides under it, and shows 1.5 min of playing at the speed chosen: 1.5 min at 1×, 3 min at 2×, 45 min at 30×.
- **Drag the timeline** to move in time: the picture follows, held until you let go. A click brings that moment to the middle; a click on an event opens it.
- **↺ and ↻,** at its ends, go back or forward by 5 s of playing: 5 s at 1×, 10 s at 2×, 2 min 30 s at 30×. They work while paused, and going back skips empty stretches too. The **← →** keys do the same. They take the place of ⏮ ⏭, which come back after ■, as ◀ ▶ and swipes do.
- **To move further,** the zoom button (beside ↻ on a card, or the bar's) shows the whole period: click or drag there, and zoom back in.

#### Live video

With `camera.live: image` (the default for a camera whose `image` is Frigate's) or `hd`, the card plays that camera entity's video instead of Vigie's images. A click opens it in the viewer.

- **Only while you watch:** the video runs while its card is on screen, open in the viewer, or heard. It stops when the card shows a past moment, and at once when the camera goes private.
- **Never blank:** while the video connects or is down, the card shows Vigie's images. "No live video" says why when you hover it, and the panel keeps trying.
- **Sound:** off until you tap the sound button, at the bottom right of the card or of the viewer. One camera at a time, a past moment playing included: the last one you asked for. It goes on when you scroll the page, and stops with the live view: a past moment, privacy, the page hidden, or another camera opened in the viewer. Greyed: this video has no sound.

The panel reads the video through Home Assistant's camera API (WebRTC, else HLS).

#### Zooming into a picture

In the viewer or on a camera card, also while it plays:

| | Touch | Mouse |
|---|---|---|
| Zoom | Pinch; double-tap in the viewer | Ctrl + wheel, or a trackpad pinch; double-click in the viewer |
| Move around | Drag | Drag |
| Back to the whole picture | The ×N button | The ×N button |

On a phone held upright, the viewer's picture or video grows taller with the zoom. The zoom stays on the same spot while you step through a camera's pictures. While a picture is zoomed, a swipe moves it; the arrow buttons still step.

#### The glow

On each camera, contact and siren:

| Glow | When |
|---|---|
| None | Disarmed, or nothing from it can set the alarm off now |
| Green | Watched: it would start something |
| Orange | In the arm session's last 5 min: the contact opened, someone was detected, or the camera or siren was unreachable |
| Red | Orange, and the camera or siren is still unreachable |

#### The alarm at hand

On both pages, a band under the top bar shows what needs someone now, with its button. Nothing while all is calm.

| Band | Its buttons |
|---|---|
| A fire or a leak, while a detector is on | **I've seen it**, while the house is being warned: the voice and the sirens stop, at the first click and without a code |
| The exit delay, with the time left and what is still open (bypassed once armed) | **Skip delay**; **Cancel** (a code) |
| The countdown, with the time left and what started it | **Disarm** (a code) |
| The alarm: how long it has lasted, what set it off, the sirens and their time left (or why nothing sounds: test mode), the cameras lost or tampering, the last summary's burglary likelihood. Its tooltip has the summary, the last camera check and the capture | **Disarm** (a code) |
| Someone in the garden (the garden watch): when they were last seen, and when the alarm goes off if they stay | **Disarm** (a code) |
| A [test alarm](/ha/vigie/modes/#test-alarm), with the time left. The alarm state stays in the top bar: disarmed | **Stop** |

**The keypad** opens from these buttons, or from the alarm's state in the top bar the rest of the time. It is the dashboards' [keypad card](#keypad), with the same rules and the four modes; the keyboard types the code too (Enter disarms). While armed, **Start a visit** under it starts a [visit](/ha/vigie/modes/#visits) of 1 h, longer while there is activity; **End the visit** ends it. It closes once the alarm is armed or disarmed.

### Vigie tools: checking, setting, testing

Four tabs. The address keeps the tab (`#overview`, `#settings`, `#monitor`, `#tests`), to bookmark one.

#### Overview

The configuration shown as the house it describes, to check it before relying on it.

![Vigie tools › Overview: the house, then a card per zone with what each part does in the mode picked](/ha/vigie/assets/overview.png)

- **Is everything working?** What is wrong now (a fire or a leak, a camera, siren or contact that doesn't answer, an entity missing, a sensor with a [low battery, an open case or no sign of life](/ha/vigie/configuration/#sensor-health)…). Monitoring shows the same list.
- **What the configuration lacks** (a camera without a ping, a zone without a siren, a siren whose full alarm was never tested, no main door, no residents…).
- **The house:** residents and whether they're home, the delays, the night times, the entry and garden zones, the vision model, notifications, WhatsApp, Drive, the codes (by name), the smoke and leak detectors with what they shut off, the presence simulation.
- **A card per zone:** its camera, contacts, presence sensors, smoke and leak detectors, sirens and speakers, each with its live state. Pick a mode (away, a countdown, night, home): each part then says what it would do, a door starting the countdown, a window ringing at once, a sensor asking the vision model, a leak detector starting the voice after a minute. The answer comes from Vigie's own rules, so it can't be wrong about them.

Each card's ⚙ opens its settings; **Add a zone** adds one. A click on a name opens the entity in Home Assistant.

#### Settings

- **At the top, the switches:** [test mode](/ha/vigie/modes/#test-mode) and its noise, house privacy (on by default; while it is off, an open-eye pill in the header says the cameras keep capturing). Hover a title for what it does. [Modes](/ha/vigie/modes/)
- **Below, the configuration editor**, as a form or as YAML. [Editing the configuration](/ha/vigie/configuration/#editing-the-configuration)
  - **The form's sections** are grouped by subject: the house, people and access, arming and modes, the alarm going off, messages, the vision model, pictures and storage, general.
  - **?**, on each section, opens the part of this documentation that says what it does, in a new tab (in the browser, from Home Assistant's Android app).
  - **YAML**, on an open section, zone or hazard, edits that part alone as YAML. [Editing the configuration](/ha/vigie/configuration/#editing-the-configuration)
  - **Save,** or **Save and apply:** Vigie starts again on what is saved, without a restart of Home Assistant, while armed too ([when it can't](/ha/vigie/configuration/#editing-the-configuration)).
  - **Names:** hover a setting's name (tap it on a phone) for its code name, the one of the YAML and of this documentation, and its limits. In a zone or a list, an underlined name has a few words of help there too.
  - **Advanced** unfolds a section's rarely used settings. One you changed stays with the others.
  - **To change in the configuration:** after an update, a card at the top lists the old forms and the values to fix. [Upgrading](/ha/vigie/upgrading/)
  - **Search:** keeps the settings whose name, code name, help or choices match the words typed, folded ones too; `required` keeps those that must be set.
  - **Save** and **Undo** appear once something is changed. **Changed** shows only what you changed and haven't saved. A dot marks each card holding such a change.
  - **Lists** (codes, phones, chats…) are edited item by item.
  - **Optional sections** (garden, WhatsApp, the vision model, Drive…) are turned on and off with their button.
  - **Zones** are edited one at a time. Pick the zone's area first: its entities are listed first, and **From the area** adds every one that fits.
  - **Hazards** (fire, leaks, your own): the voice and the sirens each have a switch. A situation (home, night, away) follows the default until you tick **its own**, which starts with both off; the words beside it sum it up ("Voice after 2 min").
  - **Spoken messages and notifications** are each a table of every kind, by subject. [Spoken messages and notifications](/ha/vigie/configuration/#spoken-messages-and-notifications)

#### Monitoring

From the answer to the details:

- **Is everything working?** The Overview's list of what is wrong now, armed or not, and the cameras to watch over the period shown. Under it, the key facts: cameras online, [the connection's details](/ha/vigie/configuration/#showing-the-connections-details), the alarm engine, the vision model's checks, Drive, WhatsApp, the disk (used and free). Click one for its details: the engine's stages, the models' calls and tokens, WhatsApp's chats, what Vigie keeps on the disk, by category, and for how long.
- **Camera health:** [below](#camera-health).
- **Activity:** what happened, in plain words, newest first, each row with the type of its [events](/ha/vigie/automations/#events) (on a narrow screen, once the row is open). Open a row for its picture, what the vision model saw, and each event as automations get it: its fields, the context, and a trigger to copy.
  - **AI requests:** the last 60 calls to the vision model. Open one for its pictures, prompt and answer.
  - **By type:** the same rows, of one event type.
  - **Event types:** every type Vigie fires, when, and the last one as an example. The place to start an automation from.

##### Camera health

Over 1 h, 3 h, 6 h, 24 h, 7 d or 30 d, in one of two views (the switch at the top right):

- **Per type** (the default): a strip per thing measured, with a lane per camera, so a trouble they all had at once lines up.
- **Per camera:** a strip per camera, with a lane per thing measured. Clicking a camera to watch, in the summary above, opens it.

Each strip has 60 to 120 bars, of 1 min to 6 h each. Beside each lane (over its end on a phone), its median, its p95 (95 % took less; not on a phone) and its errors: the share of pings lost, images failed or footage missing. For the signal, the p95 is the level it is at or above 95 % of the time. They are the whole period's, or those of the moment pointed at or of the range selected:

| Measure | What | Green | Darkest red |
|---|---|---|---|
| ping | The answer time of Vigie's pings (median), the pings lost | up to 25 ms, none lost | 500 ms, or no answer |
| still | The still image requests failed, the capture slots skipped or missed | none | 30 % failed |
| HD | The HD image requests failed (cameras with HD images) | none | 30 % failed |
| footage | What is missing in Frigate (cameras recorded by it) | none | 30 % missing |
| signal | The Wi-Fi signal (cameras with a `signal` sensor) | -55 dBm or better | -85 dBm |

The colour goes from green to dark red through amber, the same in every lane. A single failed image already shows. Grey: private. Hatched: not measured (Vigie wasn't running, or the measure didn't exist yet).

**Per camera, over each strip,** the camera in two words. The first of these that applies:

| It says | When |
|---|---|
| Offline | Its ping is down now, or it was lost while armed |
| Private | Its privacy is on now |
| No images | It answers, but Vigie has paused its image requests after repeated failures |
| No data | Nothing was measured in the period |
| Unreliable | 10 % or more of the images failed, or of the footage missing, over the period |
| Some gaps | 1 % or more of the images failed or of the footage missing, or 3 % of the pings lost |
| Weak signal | The median Wi-Fi signal is under -75 dBm |
| Slow | The median ping is over 100 ms |
| Good | None of these |

Beside it, why; for a good camera, its few problems counted over the period ("3 images failed"): a longer period counts more of them.

**Per camera, beside the strips** (at the bottom of a narrower window, after them on a phone), the camera pointed at or clicked. For its pings, still images and HD images: the median, the share of errors (on yellow, then on red from the limits of "Some gaps"), the p95, the longest, and the distribution. A chart's scale stays the same whatever the camera or the moment, so they compare (a period with measurements of an older version, less detailed, has wider steps for the images, and says so). Its signal is with its pings; its footage and problems follow.

**Per type, beside the strips** (after them on a narrower window), one chart per measure (footage has none) with every camera's distribution as a line, a colour per camera: the share of its measures at each step. Point at a camera's lane, its name, or near its line to bring it out; hover a chart for every camera's share at that step.

**In both views,** the figures and the charts are:

- **By default,** for the whole period. Per camera, also what is wrong with the one shown now, if anything (lost, paused, failing); hover it for the last error.
- **Point at a bar** for that moment, on every camera.
- **Click a bar, or drag over several** (a finger works too), to select them: the figures and the charts are then those of the whole selection, and stay while you move to the charts. Drag a selected range to slide it along, the same length. **Zoom in** shows the selection closer (its button in the periods' row goes back), **Clear** drops it.

**How Frigate's footage is measured:**

- Vigie measures it less than a minute later and keeps the result, so the strip covers the whole period even when Frigate keeps its footage for less.
- **Not counted as missing:** the time Frigate's recording was off (privacy, or by hand), gaps of up to 3 s, and the minute before a restart of Home Assistant.
- While Frigate doesn't answer, the camera says so. Its footage is measured once Frigate is back, for the last 6 h at most.

The measurements are kept for `retention.metrics`.

#### Tests

What to check before relying on the alarm, by question:

| Question | Tests |
|---|---|
| Does it all work together? | The [test alarm](/ha/vigie/modes/#test-alarm): a whole alarm, with the noise you choose. Only in [test mode](/ha/vigie/modes/#test-mode) |
| Can I hear it? | For each zone: the chime, the voice, the cameras' alarm sound, and each siren's full alarm |
| Will I be told? | A sample phone notification, a WhatsApp test |
| Do the cameras see? | For each camera: a vision-model check, a test capture. For all of them: the Drive upload |

**Full alarm** sounds a siren for 3 s exactly as the alarm would, at **full volume**, and stops it. Vigie keeps the date of the last success: the siren said it was sounding. Only your ears can tell that it did. It is refused unless the alarm is disarmed, and an alarm that starts meanwhile takes the siren over.

**Advanced**, folded: [simulated events](/ha/vigie/modes/#simulated-events) (only in test mode), any message on any speaker, an incident summary, WhatsApp replays, camera privacy. Tests for what isn't set up are left out, and each one asks before it runs.

## Repairs and diagnostics

**Repairs** (Home Assistant's **Settings › System › Repairs**) lists what stays wrong until someone acts: a configuration Vigie refuses (the alarm is off), an entity that doesn't exist or has been unavailable for more than a day, pings that can't be sent, a camera without an address to ping, a Frigate camera not found, a camera's clips that nobody deletes, a low battery, an open case, a sensor not heard from. Vigie looks every 10 minutes, for the first time 10 minutes after Home Assistant starts, and removes what is solved.

**Diagnostics** (**Settings › Devices & services › Vigie › ⋮ › Download diagnostics**) is a file to attach to a bug report: the configuration, the Overview's problems, the engine's state, the entities' states, the last losses. Codes, keys, phones, chats, residents, addresses and what you wrote to the vision model are left out. Your entities' and zones' names stay: read it before you post it.

## Dashboard cards

- **Added to every dashboard automatically:** no resource to add.
- **For everyone:** they only read states and call `alarm_control_panel.*`, so they work for non-admin users, such as a wall tablet.
- **Their look:** Bubble Card's when it's installed, else a lookalike of their own (`bubble: false` forces it).
- **Their language:** French or English, from the user's.
- **The arm buttons** of the keypad and the row are yours to choose: edit the card, then pick the modes and drag them in order (`modes` in YAML). The other options are in YAML only.

<img src="/ha/vigie/assets/cards.png" width="560" alt="The three cards without Bubble Card: the keypad, armed away, with a kitchen window bypassed; the alarm in one row; the sensors card, a row of icons for each zone's doors and windows, the kitchen window open, then the cameras, sirens and internet all working">

### Keypad

`custom:vigie-alarm-keypad-card`: arming and disarming. One screen per state:

| State | The card offers |
|---|---|
| Disarmed | The mode buttons, one tap each, no code. The open contacts, which will be bypassed |
| Arming | The exit delay's countdown, **Skip delay** (armed at once) and **Cancel** (the keypad, to disarm) |
| Armed | The keypad, to disarm. The bypassed contacts. Digits typed and left are forgotten after 15 s, and once disarmed |
| Visit | **Arm again** (through the exit delay, as the visitor leaves), and when the visit ends |
| Countdown, alarm | Red, the countdown, the keypad |

A fire or a leak shows above it in every state, with **I've seen it** (no code) while the house is being warned.

<img src="/ha/vigie/assets/hazard.png" width="280" alt="The keypad card, disarmed, with a leak under the sink on a red line above it, and the button I've seen it">

Any request that fails shows why, under the dots with a shake, or alone when the keypad isn't shown (arming, "I've seen it"): a wrong code, a locked code, a visitor's code used for something it can't do, a lost connection.

| Option | Default |
|---|---|
| `entity` | `alarm_control_panel.vigie` |
| `modes` | `[armed_night, armed_away, armed_vacation]`; also `armed_home` |

### Row

`custom:vigie-alarm-row-card`: the alarm in one line. Its state, tinted by mode; a line of detail (a fire or a leak first, what is open, the contacts that don't answer, the delay left, the visit's end); only the buttons the state allows. A hold opens the alarm's details.

| Option | Default |
|---|---|
| `entity` | `alarm_control_panel.vigie` |
| `modes` | `[armed_night, armed_away]`; also `armed_home`, `armed_vacation` |
| `privacy` | `switch.vigie_privacy` (`false`: no privacy button) |
| `tap` | `#alarme`: the pop-up a tap opens |

### Sensors

`custom:vigie-alarm-sensors-card`: a row per zone with an icon per contact, orange when open, dashed when bypassed, red when unavailable (a tap opens it), and in words what is open and what doesn't answer. A fire or a leak shows above. Then the health: cameras and sirens reachable, the internet, the sirens muted by test mode.

| Option | Default |
|---|---|
| `entity` | `binary_sensor.vigie_contacts_open` |
| `health` | `true` |

## Entities

| Entity | What |
|---|---|
| `alarm_control_panel.vigie` | The alarm. `armed_custom_bypass` ("Visit") during a visit; attributes `arm_mode`, `trigger_reason` and `trigger_zone` (while it goes off), `visit`, `visit_until`, `visit_limit` |
| `alarm_control_panel.vigie_google` | What Google Assistant sees ([Google Assistant](/ha/vigie/modes/#google-assistant)) |
| `sensor.vigie_level` | 0 quiet, 1 countdown, 2 garden watch, 3 alarm. Attributes: incident, sirens, sustain end, garden level, lost cameras, `internet_up` (the main link), `online` (any link), `sounds_on`, `test_mode` |
| `binary_sensor.vigie_sirens` | The alarm's sirens should be on (also while muted) |
| `binary_sensor.vigie_hazard_<key>` | A detector of this hazard is on ([Fire and leaks](/ha/vigie/how-it-works/#fire-and-leaks)). Attributes `name`, `labels`, `warning` |
| `button.vigie_hazard_seen` | "I've seen it": a fire's or a leak's voice and sirens stop. For every user |
| `binary_sensor.vigie_garden_watch` | The garden watch is running |
| `binary_sensor.vigie_camera_<zone>_unreachable` | A watched camera stopped answering pings |
| `binary_sensor.vigie_siren_<key>_unreachable` | A watched siren is unavailable in HA |
| `binary_sensor.vigie_presence_<zone>` | A 2 s pulse when a presence is confirmed (for the history) |
| `binary_sensor.vigie_contacts_open` | A contact of the configuration is open. Attributes `open`, `labels`, `zones` (for the sensors card). Arming is never blocked: open contacts are bypassed |
| `binary_sensor.vigie_lockdown` | The house must not respond: an away or vacation alarm going off (a test alarm counts) |
| `binary_sensor.vigie_problem` | Something Vigie needs is failing now. Attribute `issues` |
| `sensor.vigie_burglary_likelihood` | The last summary's likelihood (%), while its incident goes on |
| `switch.vigie_privacy` | House privacy, on by default ([Camera privacy](/ha/vigie/how-it-works/#camera-privacy)) |
| `switch.vigie_<zone>_privacy` | A camera without a shutter, kept private by Vigie: on while private |
| `switch.vigie_test_mode` | [Test mode](/ha/vigie/modes/#test-mode). Attribute `noise`. Admins and automations only |
| `event.vigie` | Vigie's events, for automations |

Entity ids are the same in every language. What automations can use, and Vigie's events: [Automations](/ha/vigie/automations/).

## Services

- **Admin only:** a call by a non-admin user (a dashboard button, their script, the mobile app) is refused. Automations and Vigie's own timers can call them.
- **In the developer tools,** the fields that name your zones, sirens, speakers or chats offer the configuration's values. A new zone shows once applied.

| Service | Does |
|---|---|
| `vigie_alarm.test_sounds` | Plays chimes, messages, the speakers' alarm sound and 3 s of a siren's full alarm (`siren_<siren>`, loud, only while disarmed) (`targets`) once, **even in test mode**. Run it before leaving test mode |
| `vigie_alarm.test_message` | One spoken message (`message`: a kind, or `<kind>.<seconds>` for one `before` entry of a timed kind) on one `speaker`, at a low `volume`, even if turned off |
| `vigie_alarm.test_notification` | A sample phone notification (`kind`), marked 🧪, with buttons that do nothing |
| `vigie_alarm.person_check` | One person check of a `room`, without the alarm; the result goes to the journal |
| `vigie_alarm.check_cameras` | One camera check (optional `rooms`), without the alarm |
| `vigie_alarm.garden_check` | One garden check, fed to the garden watch if it runs |
| `vigie_alarm.summary_test` | One incident summary of the last 15 min, notified |
| `vigie_alarm.simulate` | Only in [test mode](/ha/vigie/modes/#simulated-events). Injects an event (`scenario`: `contact_open`, `person_detected`, `human_seen`, `garden_person`, `camera_lost`, `internet_lost`, `main_link_lost`, `light_on`…). **Vigie reacts as to the real thing**, alarm included |
| `vigie_alarm.test_alarm` | Only in test mode. Starts (`minutes`, `cheap`) or stops the [test alarm](/ha/vigie/modes/#test-alarm). |
| `vigie_alarm.visit` | Starts (`action: start`, optional `minutes`) or ends (`action: end`, through the exit delay unless `exit_delay: false`) a [visit](/ha/vigie/modes/#visits), named `source` in the journal and the notifications. For an automation: a wall button, say |
| `vigie_alarm.trigger` | Sets off a **real alarm**, in any state, disarmed included, for a `reason` shown in the notification, the journal and the alert groups' message ([what it does](/ha/vigie/how-it-works/#set-off-by-an-automation)). Ends a visit first |
| `vigie_alarm.duress` | A **silent call for help** ([what follows](/ha/vigie/how-it-works/#a-silent-call-for-help)): those of `duress.to` are told, with the `reason`. `action`: `start` (the default), `stop`, or `test` (a message marked 🧪, nothing else) |
| `vigie_alarm.privacy` | Camera privacy on or off by hand, until the situation next changes (`on`; `rooms`, `all`, or neither: every camera Vigie drives) |
| `vigie_alarm.capture_test` | Sends some cameras' capture to Drive for `seconds`, as during an incident; `backfill` minutes adds the archives |
| `vigie_alarm.incident_report` | Builds an incident's report (`incident.html`) in its Drive folder now, for a past one: `folder`, e.g. `incident_20261129_171237`. Vigie does it by itself every minute while an incident goes on |
| `vigie_alarm.drive_test` | Uploads a tiny file to Drive and notifies the result |
| `vigie_alarm.purge` | Runs the purge now; without `apply: true`, a dry run listed in the journal |
| `vigie_alarm.drive_cleanup` | Lists Vigie's Drive folders past their time; `apply: true` moves them to Drive's bin |
| `vigie_alarm.delete_session` | Removes a finished session (a test alarm) from the journal; `pictures: true` also deletes its pictures and Drive folders |
| `vigie_alarm.whatsapp_check`, `vigie_alarm.whatsapp_test`, `vigie_alarm.whatsapp_simulate` | [WhatsApp](/ha/vigie/whatsapp/#checking-it) |
| `vigie_alarm.vacation_run` | Runs one [presence simulation](/ha/vigie/modes/#presence-simulation) `scenario` now |
