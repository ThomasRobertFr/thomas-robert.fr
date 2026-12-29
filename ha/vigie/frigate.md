---
title: "Vigie with Frigate"
nav-title: "Vigie with Frigate"
permalink: "/ha/vigie/frigate/"
integration: "vigie"
source: "https://github.com/ThomasRobertFr/homeassistant_vigie/blob/main/custom_components/vigie_alarm/docs/frigate.md"
---

[Frigate](https://frigate.video) is a video recorder that runs at home. Vigie works without it. With it, the two split the work: Frigate records your cameras around the clock, and Vigie decides what matters, acts on it and keeps the evidence.

- [What Frigate adds](#what-frigate-adds)
- [How they fit together](#how-they-fit-together)
- [The standard setup](#the-standard-setup)
- [Recording and privacy](#recording-and-privacy)
- [When Frigate fails](#when-frigate-fails)
- [Frigate's detections](#frigates-detections)
- [Variations](#variations)
- [Troubleshooting](#troubleshooting)

## What Frigate adds

| Possibility | What you get | Turned on by |
|---|---|---|
| **Footage in the panel** | Any past moment on a camera's timeline: a still at once, then ▶ plays the video, every camera in sync if you like. [The panel](/ha/vigie/panel/#vigie-watching-the-house) | `frigate: true` |
| **Incident footage kept** | Each incident's video, kept as long as the incident. If [Drive](/ha/vigie/setup/#google-drive-off-site-copies) is set up, it goes there during the incident, with that of the 30 min before it | `frigate.copy` (on by default), `frigate.files` |
| **Recording stops in privacy** | A private camera isn't recorded | `frigate.pause_in_privacy` (on by default) |
| **Missing footage in camera health** | What Frigate failed to record, per camera and minute. [Monitoring](/ha/vigie/panel/#monitoring) | `frigate: true` |
| **Still images from Frigate** | Vigie captures Frigate's latest frame instead of asking the camera | `image:` set to Frigate's camera entity |
| **A backup when Frigate fails** | The camera's own snapshot, when Frigate is stopped, slow or frozen | [`fallback`](#when-frigate-fails) |
| **Live video in the panel** | The camera's live stream instead of Vigie's images | By default when `image` is Frigate's |
| **Detections that set off the alarm** | Frigate's person detection as a zone sensor | [`sensors`](#as-a-sensor-to-set-off-the-alarm) |
| **Detections on the timeline** | What Frigate saw, with its thumbnail and footage | `frigate.events` (off by default) |

<img src="/ha/vigie/assets/footage.png" width="360" alt="A camera's card in the Vigie panel on the demo house, showing a past moment: its time, ▶ and the playback speed, and the cursor on its timeline">

## How they fit together

```mermaid
flowchart LR
  C["Cameras"] -- "video stream" --> F["Frigate<br/>records, detects"]
  F -- "camera entities, sensors<br/>(its integration), footage" --> V["Vigie<br/>alarm, checks, evidence"]
  V -- "recording on / off (privacy)" --> F
  C -. "HD frames (optional)" .-> V
```

Vigie uses the entities of [Frigate's Home Assistant integration](https://github.com/blakeblackshear/frigate-hass-integration), and the panel plays the video through it. For the rest (stills of the footage, detections, missing footage, clips), Vigie asks Frigate itself, at [the address you give it](#3-configure-vigie). It never uses the integration's login. Frigate keeps its footage for as long as its own configuration says. Vigie never deletes Frigate's files.

## The standard setup

### 1. Install Frigate and its integration

1. **An MQTT broker**, such as the Mosquitto add-on. Frigate's integration needs it, and Frigate and Home Assistant must use the same one.
2. **Frigate.** On Home Assistant OS, add the repository `https://github.com/blakeblackshear/frigate-hass-addons` to the add-on store and install **Frigate**. Other installs: [Frigate's installation guide](https://docs.frigate.video/frigate/installation).
3. **Frigate's integration.** Install **Frigate** from HACS, restart Home Assistant, then add it in **Settings › Devices & services**. With the add-on, its URL is `http://ccab4aaf-frigate:5000`.

### 2. Configure Frigate

The add-on's **Open Web UI** button has a configuration editor. This records one camera around the clock and keeps the footage for a day, in the syntax of Frigate 0.18:

```yaml
mqtt:
  host: core-mosquitto
  user: frigate
  password: your_mqtt_password

go2rtc:                       # one connection to the camera, shared with everything else
  streams:
    living_room:
      - rtsp://user:password@192.168.1.10:554/your_camera_sub_stream

record:
  enabled: true
  continuous:
    days: 1                   # keep longer if you have the disk

cameras:
  living_room:
    ffmpeg:
      output_args:
        record: preset-record-generic-audio-aac
      inputs:
        - path: rtsp://127.0.0.1:8554/living_room
          input_args: preset-rtsp-restream
          roles: [detect, record]
    detect:
      enabled: false          # true for Frigate's detections
      width: 640              # your stream's own size: also the size of
      height: 360             # the still images Vigie captures
```

- **Record continuously.** With motion-only recording, the timeline has holes and camera health counts them as missing footage.
- **Start with the camera's sub-stream.** It is lighter on the camera, on Frigate and on disk.
- **Detection** can stay off: recording doesn't need it.

Frigate's own docs cover [camera streams](https://docs.frigate.video/configuration/restream), [recording](https://docs.frigate.video/configuration/record) and hardware acceleration.

### 3. Configure Vigie

In **Vigie tools › Settings**, give Frigate's address (**Pictures and storage › Frigate**), then set each zone whose camera Frigate records:

```yaml
frigate:
  url: http://ccab4aaf-frigate:5000        # the add-on's address

zones:
  living_room:
    camera:
      image: camera.living_room            # Frigate's camera entity
      hd: camera.living_room_hd            # optional: HD frames, from the camera's own integration
      host: 192.168.1.40                   # the camera's own address, not Frigate's: Vigie pings it
      frigate: true                        # its footage, from the Frigate camera behind `image`
```

- **`frigate.url`** is the one you gave Frigate's integration. Port 5000 has no login: Frigate keeps it for the machine and its containers. For a Frigate elsewhere, use port 8971 with a login: [Variations](#variations). A login of a reverse proxy in front of Frigate isn't supported.
- **`frigate: true`** finds the Frigate camera from the `image` entity. When `image` comes from elsewhere, name it: `frigate: {camera: living_room}`.
- **The live video** in the panel is Frigate's. `live: captures` shows Vigie's images instead.
- **`hd`** is optional. It gives sharper pictures for the checks and the evidence, at the price of one more connection to the camera. The still images, which come from Frigate, don't wait for it.
- **Before saving, read [Recording and privacy](#recording-and-privacy):** by default, Frigate doesn't record while the alarm is disarmed.

Every setting of `camera.frigate`: [Cameras](/ha/vigie/configuration/#cameras).

### 4. Check it

After **Save and apply**:

1. **Vigie tools › Overview** says if a zone's Frigate camera isn't found ([Troubleshooting](#troubleshooting)).
2. While disarmed, the camera is private: tap the privacy dot on its card (**Toggle privacy**) so that it watches, and wait a minute. It stays so until the alarm's state next changes.
3. In the **Vigie** panel, click a moment of the camera's timeline, then ▶. Recent footage can take a few minutes to show on the timeline.
4. In Home Assistant, the camera's recordings switch (`switch.living_room_recordings`) is on while the camera watches and off while it is private.

## Recording and privacy

Vigie's [camera privacy](/ha/vigie/how-it-works/#camera-privacy) applies to Frigate's recording too. House privacy is on by default, and a camera is then **private while the alarm is disarmed** (and at night in a zone set to `night: "off"`). Vigie turns the camera's Frigate recordings switch off for that time, so the footage covers only the time the camera watches. It also turns the switch back on if you switch it off while the camera watches.

For round-the-clock recording, pick one:

| You want | Set |
|---|---|
| Vigie to watch and Frigate to record this camera all the time (a street, a garden) | `privacy: {watch_during: [disarmed, home_and_night, away, vacation, visit]}` |
| Vigie private while disarmed, Frigate recording all the same | `frigate: {pause_in_privacy: false}` |
| Every camera watching and recording all the time | House privacy off (Vigie tools › Settings) |

Good to know:

- **Only the recording stops.** Frigate still receives the camera's stream, so its own live view and detection go on. A camera with a shutter, set in `privacy.switch`, films nothing while the shutter is closed.
- **The recordings switch must be enabled** in Home Assistant. Without it, Vigie can't pause the recording.
- **Footage already recorded** stays in Frigate until its retention deletes it.

## When Frigate fails

With `image:` on Frigate, its failures are Vigie's too. The dangerous one is silent: when a camera's stream stops, or Frigate itself is stuck, it keeps answering with an old picture. Vigie refuses one that stays the same for 5 s, and leaves its copies out of every check.

Give each camera another source:

```yaml
zones:
  living_room:
    camera:
      image: camera.living_room              # Frigate's
      fallback: camera.living_room_snapshot  # the camera's own still, from its integration
      hd: camera.living_room_hd
```

- **Vigie uses it at once** when Frigate's image fails, at an image every 5 s, and takes fewer HD frames: both reach the camera. The panel says "backup image".
- **While armed, your phone is told** when Frigate gives no live image of two cameras or more for 90 s, or when a camera gives none from any source.
- **Detections by Frigate stop** meanwhile, and nothing is recorded: keep the camera's own detection as a sensor too.
- `binary_sensor.vigie_problem` has the issue `frigate`: an automation can restart Frigate when it stays frozen.

## Frigate's detections

They need `detect: {enabled: true}` in Frigate, with the objects to track, and hardware that can keep up. Vigie can use them in two ways, together or apart.

### As a sensor, to set off the alarm

Add the camera's occupancy sensor to the zone, like any [presence sensor](/ha/vigie/configuration/#presence-sensors):

```yaml
zones:
  living_room:
    sensors:
      - {entity: binary_sensor.living_room_person_occupancy, kind: person, check: ai}
```

`check: ai` needs a [vision model](/ha/vigie/setup/#gemini-vision-model). The other values: [Presence sensors](/ha/vigie/configuration/#presence-sensors).

### On the timeline, to look back

With `frigate: {events: true}`, each of Frigate's review items shows on the camera's timeline with what Frigate saw, its thumbnail and ▶ to play the footage. Vigie looks for them every minute, once they have ended. **They never set off the alarm or send a notification:** for that, use the sensor above. It is a good way to compare Frigate's detection with your cameras' own before trusting it.

**With the sensor above too, a detection is one event:** the one its check made, with its verdict ("Pet", "Human"…), Vigie's pictures, then Frigate's, and "detected by Frigate" in its details. Frigate's part joins it within about a minute. "Frigate · person" alone is a detection without a verdict: Vigie wasn't watching the zone, or only took pictures. A detection by the camera itself stays an event of its own, so you can compare the two.

## Variations

| Case | How |
|---|---|
| Frigate only records; Vigie captures from the camera itself | Keep `image:` on the camera's integration, set `frigate: {camera: living_room}` |
| A doorbell that uploads its own clips and is also recorded | `recordings:` and `frigate:` on the same camera |
| Frigate on another machine | `frigate: {url: "https://192.168.1.20:8971", username: vigie, password: !secret frigate_password, verify_ssl: false}`, with a Frigate user made for Vigie (the role `viewer` is enough). `verify_ssl: false` is for the certificate that Frigate makes itself |
| Several Frigates | `frigate.url` is one of them; `frigate.instance` is its `mqtt.client_id`. The cameras of the others play in the panel and keep their incidents' files, but have no stills of the footage, no detections and no missing footage |
| Only some cameras in Frigate | `frigate:` only on those zones: the others work as usual |
| Frigate's recordings are elsewhere than `/media/frigate/recordings` | `frigate: {files: /media/nvr/recordings}`, the folder as Home Assistant sees it. On another machine: nothing to set, the video comes once the incident is over, as clips of 5 min |
| No copy of incident footage | `frigate: {copy: false}`. Frigate's retention then decides how long the video lasts |
| A longer or shorter copy | `frigate: {before: 2 min, max: 1 h}` |

**Disk:** Frigate's footage takes what its retention says. Vigie's copies take about 1.3 MB a minute per camera for a sub-stream ([Disk use](/ha/vigie/configuration/#disk-use)).

## Troubleshooting

| What you see | Do |
|---|---|
| Overview: "Frigate's integration isn't loaded" | Check that the integration is added in **Settings › Devices & services** and that Frigate is running |
| Overview: "Vigie doesn't know Frigate's address" | Set `frigate.url` ([Configure Vigie](#3-configure-vigie)) |
| Overview: "frigate.url isn't this camera's" | Set `frigate.instance` ([Variations](#variations)) |
| "Frigate hasn't answered" though it runs | Home Assistant's log says so when Frigate refuses the username or the password. Else check `frigate.url` |
| Overview: "the image entity isn't Frigate's" | Name the camera: `frigate: {camera: living_room}` |
| Overview: "there are several Frigates" | Point `image` at a camera entity of the Frigate that records this camera |
| No footage while disarmed | Expected with house privacy: [Recording and privacy](#recording-and-privacy) |
| Holes in the footage (amber marks) | Check `record.continuous`, then Frigate's logs: too many or too heavy streams for the machine drop segments |
| A camera's still images look old | Compare the clock the camera writes on its picture with the time shown. Set `image` back to the camera's integration if Frigate lags |
| No detections on the timeline | Detection must be on in Frigate and `frigate.events` set in Vigie |
| No live video | The panel shows why when you hover "no live video". Frigate's restream (port 8554) must be reachable from Home Assistant |
