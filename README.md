# Deceng Kompas

Offline maps, trails and rescue instruments for Merapi, Merbabu and Rinjani: **[deceng-kompas.vercel.app](https://deceng-kompas.vercel.app)**. Everything is stored on the phone before you leave, and works in flight mode. Sister app of [Deceng PDF](https://deceng-pdf.vercel.app), [Deceng Media](https://deceng-media.vercel.app) and [Deceng Link & QR](https://deceng-link-qr.vercel.app).

> **All routes on Merapi are closed**, since 22 May 2018. The volcano is at Level III (Siaga). Its pack is for practice with the simulator and for the hazard distances. Checked on 31 December 2026.

## Status

| Phase | What | State |
|---|---|---|
| 1 | Instrument design, night vision, offline storage, three mountain packs, trail simulator | Ready |
| 2 | MapLibre map with slopes, detailed map for offline use, GPX files, elevation scrubber, breadcrumbs and backtrack | Ready |
| 3 | Magnetic compass, DMS, UTM and Plus Codes, 3,150 Hz whistle, light beacon, SMS | Ready |
| 4 | Hazard zones and shelters, first aid, medical card | Next |

## How it stays useful without a signal

```mermaid
flowchart LR
  subgraph before[Before you leave]
    SW[Service worker<br/>every page and file] --> CA[(Cache storage)]
    DL[Pack download] --> CK{SHA-256<br/>matches?} -- yes --> DB[(IndexedDB)]
    CK -- no --> RE[Refused, old copy stays]
  end
  subgraph there[On the mountain]
    DB --> GR[Height grid, 38 m] --> MAP[Relief and contours<br/>drawn on the phone]
    GPS[GPS] --> NAV{Nearest place<br/>on the trail}
    SIM[Simulated walker<br/>Tobler speed] --> NAV
    NAV -- up to 40 m --> LEFT[To go, climb, time left]
    NAV -- more than 40 m --> AL[Alarm, buzz,<br/>way back]
    GR --> EL[Height of the ground]
  end
  CA --> there
```

- **"Offline ready" is a check, not a hope.** It appears after the browser has confirmed every page as stored, and after the map was read back and compared with its checksum.
- **The relief is drawn, not downloaded as pictures.** A pack is one grid of heights. The phone makes the shading and the contours from it, so three mountains take less than half a megabyte. MapLibre reads it through a protocol of its own (`relief://`) that ends in memory and not in the network.
- **The detailed map is a separate download.** It adds paths, streams and names from OpenTopoMap, and is stored in IndexedDB (`topo://` looks there first).
- **Simulated positions never mix with real ones.** The map marks them, and the SOS page refuses to show them.
- **Heights come from the map.** Phones measure height badly, so the ground under the position is used wherever a pack covers it.

## Going back over your own steps

```mermaid
flowchart LR
  FIX[Position] --> Q{Within 60 m,<br/>and moved?} -- no --> SKIP[Nothing recorded]
  Q -- yes --> LEAP{Faster than<br/>12 m/s?} -- yes --> WAIT[Believed only when<br/>the next one agrees]
  LEAP -- no --> CR[(One crumb per 10 s or 25 m<br/>IndexedDB, at once)]
  WAIT --> CR
  CR --> LOOP[Loops taken out] --> REV[Steps in reverse] --> ARROW[Arrow, distance,<br/>warning at gaps]
```

- **Loops are taken out first.** Somebody who comes down from the summit and gets lost wants to go on down. The bare steps in reverse would lead up to the summit once more.
- **Gaps stay visible.** A browser stops GPS when the screen goes dark. Where nothing was recorded the app says that the line is a guess. A switch keeps the screen on, at the cost of battery.
- **Steps survive a closed app.** They start anew after 36 hours, or after an hour at a place more than 5 km away.

## Sensors and signals

```mermaid
flowchart LR
  MAG[Magnetometer] --> TILT[Heading, also while<br/>the phone is raised] --> CALM[Low-pass filter] --> TRUE[Declination, WMM2025<br/>and own correction] --> DIAL[Dial, target,<br/>way back]
  WALK[GPS course] -. no sensor .-> DIAL
  HAND[Slider] -. no sensor .-> DIAL
  CLOCK[One clock] --> TONE[Whistle, 3,150 Hz<br/>Web Audio] & LAMP[Camera lamp] & SCREEN[White or orange screen]
  POS[Position, or the last step] --> SMS[SMS text, two parts] --> APP[Message app of the phone]
```

- **True north.** A needle points to magnetic north. The app calculates the difference from the World Magnetic Model, about 0.8° east on Merapi, and corrects it. The dial therefore matches the map.
- **SOS is one sign:** three short, three long, three short, with a dot of 0.24 s. The light flashes at most about twice a second, below the three that can trigger a seizure. "Rest and listen" gives one SOS every 30 seconds.
- **The app never sends anything by itself.** It opens the message app with the text filled in, and the person presses send. Name, blood type and contacts stay on the phone.
- **The text avoids the degree sign.** One such letter would cut the length of an SMS from 160 to 70. With the simulator on, the text begins with "LATIHAN, BUKAN DARURAT" (practice, not an emergency).
- 115 is a number for calls. Basarnas names no public number for emergency texts that we could confirm, so the message goes to contacts who can call.

| Form | How it is calculated |
|---|---|
| DMS | `d = ⌊φ⌋`, `m = ⌊60·(φ − d)⌋`, `s = 3600·(φ − d) − 60·m`, rounded to 0.1″ (3 m) before it is split |
| UTM | Krüger series of the transverse Mercator projection on WGS 84, `k₀ = 0.9996`, false easting 500 km, false northing 10,000 km in the south |
| Plus Code | Base 20 in five pairs (14 m), and one more digit for about 3 m |

The converter also reads `LS`, `LU`, `BT` and `BB`, decimal commas, and `49S` in the sense of "zone 49, south".

## The numbers

| | |
|---|---|
| Distance | Haversine on a sphere of 6,371,008.8 m |
| Off the trail | Distance to the nearest stretch, measured on a flat plane around the position. Alarm above 40 m, or above the accuracy of the GPS if that is worse |
| Time left | Tobler's hiking function, `6 · e^(−3.5·|slope + 0.05|)` km/h, stretch by stretch, without breaks |
| Climb | Heights averaged over 100 m, because steps of the grid would otherwise count as climbs |
| Slope colours | Measured over 100 m: under 20%, 20 to 40%, over 40%. The steepest are also dashed on the map and fuller in the profile, for night vision and for eyes that see colours differently |
| Detailed map | Zoom 12 to 16, 400 m to each side of the trail, at most 200 pictures, two at a time |

## Sources, and how they were checked

- **Trails:** OpenStreetMap ([ODbL](https://www.openstreetmap.org/copyright)), way 262444906 and relations 17254447 and 17259217, partly through [Waymarked Trails](https://hiking.waymarkedtrails.org). The GPS points that a trekking company publishes for the posts of Rinjani lie 1 to 14 m from this trail.
- **Heights:** [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS, zoom 12. The summits come out within 2% of their official heights.
- **Detailed map:** map data © OpenStreetMap contributors, SRTM; map style © [OpenTopoMap](https://opentopomap.org) ([CC-BY-SA](https://creativecommons.org/licenses/by-sa/3.0/)). Volunteers run that server and ask apps not to download in bulk, so the app takes a strip along one trail and never a region. The tile servers of OpenStreetMap itself forbid offline downloads and are not used.
- **GPX files** are read on the phone and sent nowhere. Inside a pack their heights are replaced by those of the relief.
- **Magnetic model:** [World Magnetic Model 2025](https://doi.org/10.25921/aqfd-sd83) of NOAA NCEI and the British Geological Survey, valid until the end of 2029. The tests hold all twelve test values that NOAA publishes, and 56 positions converted with PROJ and with the Plus Code library of Google.
- **Access and hazard distances:** the national parks and BPPTKG, through the news reports linked in the app, each with the day it was read. A phone without a signal can't know what changed since, so the app shows the age of every note.
- The circles around Merapi are the distances that BPPTKG names. They are **not** the official hazard zones (KRB), which follow the valleys.

`npm run packs` builds the packs from [`scripts/source`](scripts/source).

## Run it

```bash
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```

No environment variables are needed. The build copies the worker of MapLibre to `public/maplibre`, so that it comes from this site and works offline. The service worker runs only in a production build: `npm run build && npm start`.

**On a phone:** open the site, wait for "Offline ready", then install it. Android: "Install app" on the packs page. iPhone: Share, then Add to Home Screen. Try it in flight mode before you count on it.

## Made by

[Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380)). This app helps a map, a guide and good judgement. It does not replace them.
