---
title: "Setting up Vigie's external services"
nav-title: "External services"
permalink: "/ha/vigie/setup/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/setup.md"
---

Vigie works without any of these. Each one adds a feature:

| Service | Adds | Cost | Section of the configuration |
|---|---|---|---|
| [A vision LLM](#gemini-vision-model): Gemini, or [OpenAI-compatible / local](#an-openai-compatible-or-local-model) | Checking camera detections before alarming, watching every camera during an alarm, incident summaries | Gemini: pay per use, about $0.08 per minute of alarm. Local: free | `gemini:` or `openai:` |
| [Google Drive](#google-drive-off-site-copies) | An off-site copy of every picture from the countdown on, plus the 30 minutes before | Free (your Drive quota) | `drive:` |
| [WhatsApp](#whatsapp-alert-groups-and-visitor-chats) | Alert groups (family, neighbours) with summaries and pictures, "stop" to disarm, visitor chats | Free, needs a second phone number | `whatsapp:` |
| [Google Assistant](#google-assistant) | "Hey Google, disarm the alarm" starts a visit | Free, needs HA's Google Assistant integration | `google_assistant:` |

Secrets go in `secrets.yaml` and are referenced with `!secret`. The sections below go in the configuration (**Vigie tools › Settings**: turn the section on in the form, or paste it in the YAML); save, then press [**Apply now**](/ha/vigie/configuration/#editing-the-configuration).

## Gemini (vision model)

Vigie needs one vision model, from Gemini (below) or from any [OpenAI-compatible API](#an-openai-compatible-or-local-model). What follows holds for both.

### What it changes

| | Without a vision model | With Gemini |
|---|---|---|
| A camera's person detection while armed away | Depends on the sensor's `check:` (below) | Its pictures go to a fast model, then to a strong one if the first says "human" or is unsure. A confirmed person starts the alarm's countdown. |
| During an alarm | The cameras' own detections keep the sirens on | Also: every camera is checked every 10 s to 2 min ("person seen", "changes seen" notifications) |
| Incident summaries | None | Every 2 min: what is happening and how likely a burglary is, with the key picture (also posted to WhatsApp alert groups) |
| Garden watch | Driven by the camera's detections | A Gemini check of the garden every 30 s |

A zone sensor's `check:` chooses what a detection does while armed:

| `check:` | While armed away (the garden: also at night) | Needs Gemini |
|---|---|---|
| `true` | LLM check, as above | yes |
| `trust` | The detection is believed: the alarm's countdown indoors, the garden watch outside. Cheap cameras' detections fire on shadows, rain and pets, so expect false alarms. | no |
| `record` | Pictures and a notification, never an alarm | no |
| `false` (default) | Only a mark on the zone's timeline | no |

While the countdown or the alarm runs, a `kind: person` sensor is always trusted (it keeps the sirens on).

### Setting it up

1. Create an API key at [Google AI Studio](https://aistudio.google.com/apikey). Use a paid tier: the free tier's rate limits are too low for an alarm, and Google may use free-tier inputs (your pictures) to improve its models.
2. In `secrets.yaml`:
   ```yaml
   gemini_api_key: "AIza..."
   ```
3. In the configuration:
   ```yaml
   gemini:
     api_key: !secret gemini_api_key
     fast: [gemini-3.5-flash-lite]      # the person check's first opinion (cheap)
     strong: [gemini-3.5-flash]         # double checks, alarm checks, summaries
   ```
   Each list is a fallback chain: if a model fails (quota, overload, timeout), the next one is tried.
4. Optional: tell Gemini about your home with `prompts.household` (who may come in, pets, the entry delay). It is used in the summaries.
5. Save, press **Apply now**, then test from **Vigie tools › Tests**: under **Do the cameras see?**, "Ask the AI" on a camera's row runs its person check, and on the **All cameras** row one real check of every camera. The result is in the journal, and every call is in **Vigie tools › Monitoring › LLM calls**.

Today's calls, tokens and errors per model are shown in **Vigie tools › Monitoring**.

### An OpenAI-compatible or local model

Instead of `gemini:`, an `openai:` section sends the same requests to any API that speaks OpenAI's `chat/completions` with images and JSON-schema output: OpenAI itself, OpenRouter, or a model running at home with [Ollama](https://ollama.com/) or vLLM. Use one section or the other, not both.

```yaml
openai:
  url: http://192.168.1.20:11434/v1   # Ollama; default https://api.openai.com/v1
  api_key: !secret openai_api_key     # leave out for a local server without a key
  fast: [qwen3-vl:8b]                 # the person check's first opinion
  strong: [qwen3-vl:32b]              # double checks, alarm checks, summaries
```

- **The model must see images and follow a JSON schema** (`response_format: json_schema`). Most current vision models served by Ollama, vLLM, OpenAI and OpenRouter do. Vigie asks for temperature 0: a model that refuses it (some reasoning models do) fails every call, so pick a non-reasoning vision model and check its first calls.
- **A local model keeps every picture at home**, but it needs a GPU to answer in a few seconds: the camera checks give each call up to 30 s, the person check up to 40 s. When a model fails or is too slow, the next one of the chain is tried. When they all fail, a person check notifies you ("LLM unavailable", with the photo) and **does not set the alarm off**, and a camera check during an alarm is skipped for that round. So an unreliable local server weakens the alarm.
- **Test before you rely on it.** Run **Vigie tools › Tests › All cameras › Ask the AI** and an alarm rehearsal, then read the answers in **Vigie tools › Monitoring › LLM calls**. A model that misses people or sees burglars in every shadow is worse than `check: trust`.
- Chains can mix nothing: all models of the section go to the same `url`. To fall back from a local model to a cloud one, use a router that does it (OpenRouter, LiteLLM).

## Google Drive (off-site copies)

From the start of a countdown until the alarm ends, every capture image goes to a Drive folder named after the incident (`incident_<date>_<time>`). So do the last 30 minutes before it (`drive.backfill`), as 5-minute archives. Cameras recorded by [Frigate](/ha/vigie/frigate/) on the same machine send their video too, both ways, in files of about 10 s. An `incident.html` report in the folder opens in a browser once the folder is downloaded. Nothing is uploaded outside an incident.

**If the internet or Drive goes down meanwhile,** Vigie keeps what it couldn't send and looks for Drive again every 10 to 30 s. Once it answers, the new pictures go first, live, and the missed ones follow as `late_<time>.tar.gz` archives. You're notified at both ends. A Home Assistant restart in between forgets what was waiting: those pictures are then only on its disk.

Vigie uses an OAuth client of your own with the narrowest scope, `drive.file`. With it, Vigie only sees the files and folders it created. So **Vigie's root folder must be created through the API** (step 5): a folder made in Drive's web page is invisible to it.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project, then enable the **Google Drive API** (APIs & Services › Library).
2. **OAuth consent screen:** user type External, add yourself as a user, then **publish the app** (In production). In "Testing" mode, Google revokes the refresh token after 7 days and the uploads stop. An unverified app in production works for its owner; you'll see a warning when you consent.
3. **Credentials › Create credentials › OAuth client ID:** type Web application, authorised redirect URI `http://localhost`. Note the client ID and secret.
4. **Get a refresh token.** Open this URL in a browser, with your client ID:
   ```
   https://accounts.google.com/o/oauth2/v2/auth?client_id=CLIENT_ID&redirect_uri=http://localhost&response_type=code&scope=https://www.googleapis.com/auth/drive.file&access_type=offline&prompt=consent
   ```
   Allow it. The browser then fails to load `http://localhost/?code=...`: copy the `code` from the address bar and exchange it:
   ```bash
   curl -s https://oauth2.googleapis.com/token -d client_id=CLIENT_ID -d client_secret=CLIENT_SECRET -d redirect_uri=http://localhost -d grant_type=authorization_code -d code=CODE
   ```
   Save the answer's `refresh_token` in `/config/drive-credentials.json`:
   ```json
   {"client_id": "CLIENT_ID", "client_secret": "CLIENT_SECRET", "refresh_token": "REFRESH_TOKEN",
    "token_uri": "https://oauth2.googleapis.com/token"}
   ```
   Keep this file out of any backup you share or commit: it gives access to the folder.
5. **Create the alarm folder** with the same credentials. Use the `access_token` from step 4's answer, which is valid for an hour:
   ```bash
   curl -s https://www.googleapis.com/drive/v3/files -H "Authorization: Bearer ACCESS_TOKEN" -H "Content-Type: application/json" -d '{"name": "Vigie", "mimeType": "application/vnd.google-apps.folder"}'
   ```
   The answer's `id` is the folder id.
6. In the configuration:
   ```yaml
   drive:
     credentials: /config/drive-credentials.json
     folder: FOLDER_ID
     backfill: 1800     # s before the countdown sent with the incident (0: none)
     cleanup: false     # true: incident folders go to Drive's bin after retention.keep (45 days)
   ```
7. Save, press **Apply now**, then run **Vigie tools › Tests › All cameras › Drive upload**: a small file appears in the folder's `tests` sub-folder. Vigie runs this test every day at 12:00 and notifies you if the token stops working.

## WhatsApp (alert groups and visitor chats)

Vigie talks on WhatsApp through [WAHA](https://waha.devlike.pro/), a self-hosted WhatsApp HTTP API linked to a WhatsApp account of its own, like WhatsApp Web.

- **Alert groups** (`alert_chats`): family, friends, neighbours. They are told when the alarm has been going off for 30 s while you're away (`start_after`), then get every summary with its pictures. **Anyone in the group can answer "stop" to disarm** once they've been told. Nothing is posted at night, for a countdown, or while the sirens are muted ("Sounds" off).
- **Visitor chats** (`visitor_chats`): a cleaner, guests. "visit" (or "visit 2h") starts a visit (only while armed), "end" ends it, "status" and "help" answer.
- **Test chat** (`test_chat`): your own chat with Vigie's number. Every command works there, and it gets what the alert groups would have got while they are held (sounds off, a rehearsal).

Being in a chat is the permission. Keep each group's "only admins can add members" setting on. You're notified of every command, with the sender's name and the last digits of their number.

**WAHA uses the WhatsApp Web protocol, which is unofficial.** The account could be banned; the risk is low at this volume. Use a dedicated number, for example a landline or a cheap prepaid SIM registered in the WhatsApp Business app. The phone holding that account must open the app at least every ~14 days, or the linked devices (WAHA) are logged out. Vigie checks WAHA's session daily and notifies you on your phone if it is down.

1. **Keys.** Generate four random strings (`openssl rand -hex 24`) and put them in `secrets.yaml`:
   ```yaml
   waha_api_key: "..."
   waha_dashboard_password: "..."
   waha_hmac_key: "..."
   vigie_whatsapp_webhook_id: "..."   # the secret part of Vigie's webhook URL
   ```
2. **Run WAHA** where Home Assistant can reach it, with the GOWS engine. It has to post each message to Vigie's webhook, signed with the HMAC key. With Docker:
   ```bash
   docker run -d --name waha --restart unless-stopped -p 3000:3000 -v waha-sessions:/app/.sessions -e WHATSAPP_DEFAULT_ENGINE=GOWS -e WAHA_API_KEY=API_KEY -e WAHA_DASHBOARD_USERNAME=admin -e WAHA_DASHBOARD_PASSWORD=DASHBOARD_PASSWORD -e WHATSAPP_HOOK_URL=http://HA_HOST:8123/api/webhook/WEBHOOK_ID -e WHATSAPP_HOOK_EVENTS=message -e WHATSAPP_HOOK_HMAC_KEY=HMAC_KEY devlikeapro/waha:gows
   ```
   On Home Assistant OS, run it as a local add-on with the same settings. Vigie's webhook only accepts requests from the local network, so WAHA must reach HA directly, never through a public URL. Don't expose port 3000 to the internet.
3. **Pair the account.** Open WAHA's dashboard (`http://WAHA_HOST:3000/dashboard`, user admin), start the `default` session and scan its QR code from the WhatsApp app of Vigie's number (Linked devices).
4. **Chats.** Create the groups from Vigie's phone, with you and Vigie's number in each. List their ids (`…@g.us`) in the dashboard, or with:
   ```bash
   curl -s -H "X-Api-Key: API_KEY" http://WAHA_HOST:3000/api/default/groups
   ```
   Your own chat id is your number in international format without `+`, then `@c.us` (`33612345678@c.us`).
5. In the configuration:
   ```yaml
   whatsapp:
     url: http://WAHA_HOST:3000
     api_key: !secret waha_api_key
     webhook_id: !secret vigie_whatsapp_webhook_id
     hmac_key: !secret waha_hmac_key
     alert_chats: [!secret whatsapp_alert_chat]
     visitor_chats: [!secret whatsapp_visitor_chat]   # optional
     test_chat: !secret whatsapp_my_chat               # optional, recommended
     home: "the Martins'"    # "The alarm at the Martins' has been going off…"
   ```
6. Save and press **Apply now**. Send "help" from your phone to Vigie's number: it answers in the test chat. If not, the journal says why (unknown chat, bad signature). **Vigie tools › Tests › Will I be told? › WhatsApp** checks the connection and sends a test message to your test chat; under **Advanced**, another tests the visitor chats, and "Replay to my chat" sends what the alert groups would have got from a past alarm to your test chat.

Command words follow `language` (English: disarm/stop, status, help, visit, end).

## Google Assistant

With a `google_assistant:` section, Vigie creates `alarm_control_panel.vigie_google`, a mirror of the alarm (`alarm_control_panel.vigie`) meant to be exposed to Google instead of the alarm itself:

- "Disarm the alarm", with the PIN, **starts a visit**: it never disarms the alarm, doors and people are recorded and never set it off; it ends 20 min after the last movement.
- "Arm the alarm" ends the visit (the house arms again after the exit delay).

1. Set up HA's [Google Assistant integration](https://www.home-assistant.io/integrations/google_assistant/) with a `secure_devices_pin`, and expose `alarm_control_panel.vigie_google` (not `alarm_control_panel.vigie`).
2. Put the PIN in `secrets.yaml`, in quotes (without them, YAML reads it as a number, and another one when it starts with 0), use it for `secure_devices_pin`, and name it in the configuration:
   ```yaml
   google_assistant:
     pin_secret: google_alarm_pin   # the secrets.yaml key
   ```
   Optional: add `{name: Google, google: true}` to `alarm.codes` so the journal names "Google" as who started the visit. That code works only through Google, never at the keypad.
3. Restart Home Assistant: its own check of the PIN is only read then. To change the PIN later, edit it in `secrets.yaml`, then restart. It must be 4 to 8 digits and not a keypad code: otherwise the Google entity refuses every command, and the log says why.

## The visitor card (optional)

`visitors: {card: true}` makes the HA event `vigie_nfc_visitor` start a visit. A phone left in the entrance can fire it when an NFC card is tapped, with an iOS Shortcuts or Android automation running the Home Assistant app's "Fire event". **Anyone who can fire that event silences the house**: any HA user, and anyone who can use that phone. You are notified each time.
