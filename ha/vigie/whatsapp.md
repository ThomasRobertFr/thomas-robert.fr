---
title: "WhatsApp"
nav-title: "WhatsApp"
permalink: "/ha/vigie/whatsapp/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/whatsapp.md"
---

What Vigie posts, who can send it commands, and how to check it works. Setting it up (WAHA, keys, chats): [setup.md](/ha/vigie/setup/#whatsapp-alert-groups-and-visitor-chats).

## Three kinds of chats

Being in a chat is the permission: there is no list of people. `alert_chats` and `visitor_chats` each take one chat id or a list.

- **Alert groups** (`alert_chats`): whoever should know, such as family, friends or neighbours, plus you and Vigie's number. Posts go there **only for an alarm going off while away or on vacation**: never at night or in home mode, never for a countdown. The exception is an alarm set off by `vigie_alarm.trigger` ([a panic button](/ha/vigie/how-it-works/#set-off-by-an-automation)): they are told of it in any state.
- **Fire and leaks** go where `hazards.<key>.notify` says: the alert groups, or any chat ([Fire and leaks](/ha/vigie/configuration/#fire-and-leaks)). A chat named only there receives the messages and can't send commands. One message per detection: what, where, when.
- **Visitor chats** (`visitor_chats`): a cleaner, guests. Nothing is posted there except answers, the visit's reminder and its end.
- **The test chat** (`test_chat`): your own chat with Vigie's number. Every command works there, and it gets what the alert groups would have got while their posts are held.

## What the alert groups get

1. **`whatsapp.start_after` (30 s) after the alarm goes off**, if it still is: a message naming the home (`whatsapp.home`), saying a summary with pictures follows every 2 minutes, to call the police if they notice anything, and to answer "stop" for a false alarm. For one set off by `vigie_alarm.trigger` with people home, it gives the reason and asks them to call home, then the emergency services. Someone who set it off by mistake has usually disarmed by then, and the groups never hear of it.
2. **Every summary:** the vision model's key picture, captioned "🧠 Likely burglary (80%) — …", then up to `summary_collages` (2) mosaics of 4 pictures, each labelled with its zone. The mosaics favour pictures with a person, then one per camera not shown yet.
3. **"✅ Alarm disarmed by …"** when someone disarms it. Nothing when the trigger time runs out.

**Held** while the sounds are off (a false alarm must not reach the groups) and while the silent alarm or a visit is on. What they would have got goes to the test chat. A whole incident or none of it: once one post is held, the rest of that incident is too, so turning the sounds on mid-alarm never starts a feed of pictures without its first message.

A fire's or a leak's message is also held to the test chat while the sounds are off, but not by the silent alarm or a visit.

## Keeping WhatsApp Business alive

WhatsApp Business on the phone can be put to sleep when it stays idle. With `whatsapp.keepalive: true` (needs `test_chat`), Vigie, **every Monday at 19:00** (fixed), sends a short message to the test chat (a failure is journalled) and a phone notification whose tap opens WhatsApp Business (Android). The notification is the useful part: Vigie sends through the Business number, so the Business app sees its own messages as sent by itself and is neither notified nor opened by them.

## Commands

Accents and case are ignored. Only a message that is just the command (at most 4 words) acts, so a conversation never does. A chat that isn't configured is ignored (journalled, its id masked).

| Chat | Command | Does |
|---|---|---|
| alert | `stop` (or `disarm`, `off`) | Disarms the alarm, **only once the groups were told of it**: never during the countdown, the first `start_after` seconds, or an alarm whose posts were held. Vigie never answers anything else in an alert group: people talk there. |
| visitor | `visit`, `visit 90`, `visit 2h30` (or `visitor`, `guest`) | A [visit](/ha/vigie/modes/#visits) for at least that long (default `visit_minutes`, 3 h; at most `visit_max_minutes`, 24 h), longer while someone moves. Only while armed. |
| visitor | `end` (or `done`) | Ends the visit through the exit delay: they're leaving. |
| visitor | `status`, `help` | The alarm's state; the commands. |
| test | all of the above | Answered. `stop` works during any countdown or alarm. |

Command words follow `language`. In French: désarmer, stop, statut, aide, visite, fin.

**Who sent it:** the journal and your notification name the sender by their WhatsApp profile name and the **last 4 digits of their number**. Anyone can pick any profile name; the digits can't be faked.

**What the permission means:** anyone in an alert group can disarm an alarm the groups were told of. Anyone in a visitor chat can start a visit of up to 24 h: silent, no vision checks, no alerts. You're notified of every command. Choose the members accordingly, and keep each group's "only admins can add members" setting on.

## Timed visits

A visit asked for from a chat keeps its end and its chat across restarts. A reminder goes to that chat 10 min before the end. At the end, if someone moved recently, the visit goes on ("⏳ Visit extended until …"), otherwise it ends. Turning a visit on or off from the panel clears its end.

## Checking it

- **Health:** Vigie asks WAHA for its session status 60 s after startup, daily at 12:00, after a failed send, and from the panel. Only `WORKING` sends and receives; `SCAN_QR_CODE` means the account was unlinked (the phone's WhatsApp not opened for about two weeks). When it goes bad, you get a **phone** notification saying the alert groups wouldn't be told, every day at noon while it lasts, and another when it's back.
- **Vigie tools › Metrics › WhatsApp:** status, messages sent and failed today, the last error, the last message sent and the last one received (proof that the webhook works).
- **`vigie_alarm.whatsapp_test`** (`chat: test`, `alert` or `visitor`): a test message to every chat of that kind.
- **`vigie_alarm.whatsapp_simulate`** (optional `session`, from the panel's journal): replays into the test chat what the alert groups would have got from that alarm, each message prefixed with its time ("🧪 [+0:30] …"). If nothing would have been sent, it says why (night mode, disarmed after 12 s…). Without a past alarm, a live run.
- A failed send is journalled, never retried, and never blocks anything else.
