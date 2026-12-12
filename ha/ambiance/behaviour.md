---
title: "How it behaves"
nav-title: "How it behaves"
permalink: "/ha/ambiance/behaviour/"
integration: "ambiance"
source: "https://github.com/ThomasRobertFr/homeassistant_ambiance/blob/main/custom_components/ambiance/docs/behaviour.md"
---

What Ambiance sends to your lamps, and when. Read this when a lamp does something you didn't expect.

## In auto

- **Commands go out when a change becomes visible**, every 20 seconds to 10 minutes, each with a transition as long as the gap to the next one. Lamps fade smoothly between commands instead of stepping.
- **Turning a lamp on or off, or switching its effect, can't fade.** That change is never sent ahead of time: it goes out without a fade at the first moment it's due, up to 20 seconds late.
- **The dimmer level stays** until the room is turned on again (`room_on` puts it back to 0), and follows the ladder of each keyframe as the day goes on.

## Fades

How a ramp between two ambiances is blended, so that it looks even:

- **Brightness** in perceived lightness (CIE L\*), so the end of a fade doesn't seem to rush.
- **Colour temperature** in mired.
- **Colours**, and colour temperature to colour, in OKLab, so a fade from amber to red doesn't pass through grey or pink.
- **A lamp coming on** starts at 1 % in its target colour. **A lamp going off** fades to 1 %, then turns off at the keyframe.
- **On/off lamps** stay on for the whole ramp if they're on at either end, so a ramp never has a dark gap.
- **Effects** can't be blended: they switch at the keyframe while the brightness fades. With the same effect on both sides, only the brightness moves, and the effect isn't restarted.

## Manual changes

- **Any light command to one of the room's lamps that Ambiance didn't send** puts the room in manual: from the app, a dashboard, voice, another automation or a scene. Ambiance then sends nothing until the room is turned on again.
- **A lamp turned on physically while the room is off** also counts.
- The room light's own commands never count, whatever sends them.

## Off stays off

When the room is off, nothing is sent. When the last lamp turns off, whoever turned it off, the room is off.

## Dimmer

- `ambiance.dim` moves half a step per press (or the `step` you give). In auto the level is limited to what the current ladder reaches, so extra presses do nothing.
- In manual or preset, a press shifts every lit lamp's perceived brightness instead.
- Up from off turns the room on at the bottom of its ladder.
- `dim_start` moves half a step per second until `dim_stop`, and stops on its own after 15 seconds if the release never comes.

## Wake-up

`ambiance.wake` only acts on a room that's off. Lamps come on one after the other over the first two thirds of the wake, from their `start` state, and the room reaches the timeline's ambiance at the end, in auto.

## Preview from the editor

While the editor shows a moment on the lamps (**Show in room**), the room's mode is kept, and its own commands and manual detection pause. It ends with **Stop showing**, any room action (a switch, a dimmer, a dashboard), closing the editor, or 2 minutes without an update. The lamps then go back to what the mode wants: the timeline in auto or wake, the preset, or the lamps as they were in off or manual. A preview is shown even in test mode, and isn't saved: a restart during one comes back in the real mode.

## After a restart

A room with a lamp on comes back in the mode it was in; a room whose lamps are all off is off. A room whose lamps haven't reported yet (Zigbee lamps can stay unknown for a while) keeps its mode and sends nothing until one does. A lamp that comes back online gets its current target at once.

## When a file has an error

The room's entities are unavailable after a start, or keep running on the previous settings after a reload. **Settings › Repairs** names the error, and the issue goes away once a reload succeeds.

## Lamp quirks Ambiance handles

- **Govee lamps** accept a brightness change on top of a running effect without restarting it, and keep reporting a stale colour while an effect runs; the room light's colour ignores lamps running an effect.
- **Zigbee one-shot effects** (`blink`, `okay`, `stop_effect`…) aren't offered in the editor.
- **Some bulbs report `on` in the middle of a fade to off.** A lamp already near zero is turned off without a fade.
