# Deceng Kompas

Offline maps, trails and rescue instruments for Merapi, Merbabu and Rinjani: **[deceng-kompas.vercel.app](https://deceng-kompas.vercel.app)**. Everything is stored on the phone before you leave, and works in flight mode. Sister app of [Deceng PDF](https://deceng-pdf.vercel.app), [Deceng Media](https://deceng-media.vercel.app) and [Deceng Link & QR](https://deceng-link-qr.vercel.app).

> **All routes on Merapi are closed**, since 22 May 2018. The volcano is at Level III (Siaga). Its pack is for practice with the simulator and for the hazard distances. Checked on 31 December 2026.

## Status

| Phase | What | State |
|---|---|---|
| 1 | Instrument design, night vision, offline storage, three mountain packs, trail simulator | Ready |
| 2 | Pan and zoom map with tile packs, GPX upload, elevation scrubber, breadcrumbs and backtrack | Next |
| 3 | Magnetic compass, DMS, UTM and Plus Codes, 3,150 Hz whistle, light beacon, SMS | Planned |
| 4 | Hazard zones and shelters, first aid, medical card | Planned |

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
- **The map is drawn, not downloaded as pictures.** A pack is one grid of heights. The phone makes the shading and the contours from it, so three mountains take less than half a megabyte.
- **Simulated positions never mix with real ones.** The map marks them, and the SOS page refuses to show them.
- **Heights come from the map.** Phones measure height badly, so the ground under the position is used wherever a pack covers it.

## The numbers

| | |
|---|---|
| Distance | Haversine on a sphere of 6,371,008.8 m |
| Off the trail | Distance to the nearest stretch, measured on a flat plane around the position. Alarm above 40 m, or above the accuracy of the GPS if that is worse |
| Time left | Tobler's hiking function, `6 · e^(−3.5·|slope + 0.05|)` km/h, stretch by stretch, without breaks |
| Climb | Heights averaged over 100 m, because steps of the grid would otherwise count as climbs |

## Sources, and how they were checked

- **Trails:** OpenStreetMap ([ODbL](https://www.openstreetmap.org/copyright)), way 262444906 and relations 17254447 and 17259217, partly through [Waymarked Trails](https://hiking.waymarkedtrails.org). The GPS points that a trekking company publishes for the posts of Rinjani lie 1 to 14 m from this trail.
- **Heights:** [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS, zoom 12. The summits come out within 2% of their official heights.
- **Access and hazard distances:** the national parks and BPPTKG, through the news reports linked in the app, each with the day it was read. A phone without a signal can't know what changed since, so the app shows the age of every note.
- The circles around Merapi are the distances that BPPTKG names. They are **not** the official hazard zones (KRB), which follow the valleys.

`npm run packs` builds the packs from [`scripts/source`](scripts/source).

## Run it

```bash
npm install
npm run dev
npm run typecheck && npm run lint && npm test && npm run build
```

No environment variables are needed. The service worker runs only in a production build: `npm run build && npm start`.

**On a phone:** open the site, wait for "Offline ready", then install it. Android: "Install app" on the packs page. iPhone: Share, then Add to Home Screen. Try it in flight mode before you count on it.

## Made by

[Andi Bachdar Dachlan Daimina](https://andi-bachdar-dd.vercel.app) ([LinkedIn](https://www.linkedin.com/in/andi-bachdar-dd-62084a380)). This app helps a map, a guide and good judgement. It does not replace them.
