# Flightradar Radar Card

[![Release](https://img.shields.io/github/v/release/Ehrenholm/flightradar-radar-card)](https://github.com/Ehrenholm/flightradar-radar-card/releases/latest)
[![Validate](https://github.com/Ehrenholm/flightradar-radar-card/actions/workflows/validate.yaml/badge.svg)](https://github.com/Ehrenholm/flightradar-radar-card/actions/workflows/validate.yaml)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-support%20me-ff5f5f?logo=ko-fi&logoColor=white)](https://ko-fi.com/ehrenholm)

A round, retro radar-scope Lovelace card for Home Assistant that displays live
flights from the [AlexandrErohin/home-assistant-flightradar24](https://github.com/AlexandrErohin/home-assistant-flightradar24)
integration — phosphor sweep, blip decay, dark map underlay, and an ATC-style
contacts board. Optionally it also shows ships (AIS), public transport
(Sweden, via Trafiklab), lightning strikes, your own people and vehicles, and
wind, sun and moon on the bezel ring.

![Flightradar Radar Card](assets/screenshot.png)

## Table of contents

- [Features](#features)
- [Preparation](#preparation)
- [Installation](#installation)
- [Add the card](#add-the-card)
- [Ships (AIS, optional)](#ships-ais-optional)
- [Public transport (Trafiklab, optional)](#public-transport-trafiklab-optional)
- [Lightning, friends, weather (optional)](#lightning-friends-weather-optional)
- [Options](#options)
- [Examples](#examples)
- [FAQ](#faq)
- [Support](#support)
- [Contribute](#contribute)
- [Credits](#credits)

## Features

- Round CRT-style scope: rotating sweep beam, phosphor blip decay (pings fire
  exactly when the beam passes), scanlines, vignette, bezel with compass and
  labelled range rings
- Dark Leaflet basemap (Esri dark-gray tiles, no API key), tinted to match the theme
- Live aircraft blips with heading, callsign, and fading trails (line or
  phosphor-dot style); smooth dead-reckoned motion between sensor updates
- Contacts board: altitude/speed/range plus airline, model, registration and
  route (ships: type, length, destination; friends: home/away and last seen);
  click a row or a blip to select — shows an ATC data tag on the scope and the
  photo in the panel. Beside the scope it grows to the scope's height before
  it scrolls, and toggle buttons switch each kind of traffic (aircraft, ships,
  buses, metro, trains…) on and off on the card
- Helicopters drawn as circle glyphs (detected from aircraft type)
- Optional ships from AIS (e.g. Live Track Ships): hull glyphs turned to
  their heading, anchored/moored ships drawn as an anchor and dimmed or hidden
- Optional public transport (buses, metro, trains, trams, ferries) from
  [Trafiklab Live Vehicles](https://github.com/Ehrenholm/ha-trafiklab-vehicles):
  a glyph per mode, line and destination on the board
- Optional lightning strikes (Blitzortung) that flash in and fade, your own
  people and vehicles as always-lit "friendly" blips, and wind, sun and moon
  (with its phase) on the bezel ring
- Privacy-blocked aircraft identified by type (no "BLOCKED" labels) with
  stable anonymous tracks
- Emergency squawks (7700/7600/7500) paint red, pulse, and sort first
- Lost contacts coast on dead reckoning (dimmed) for `linger_time` before
  removal, so momentary signal dropouts don't blink blips away
- Themes: `green`, `amber`, `blue`; optionally each kind of traffic in a
  slightly different colour (`type_colors`), or exact colours per type (`colors`)
- Optional sound alerts — synthesized sonar pings (no audio files) for new
  contacts, proximity, and emergencies, with a tap-to-arm speaker toggle on
  the scope
- Sizes itself to the dashboard column **and** the screen height (wall-tablet
  friendly, works in old Android WebViews); proximity alert, startup
  animation, and more — all configurable
- Visual config editor for every option, grouped in sections (aircraft and
  area, ships, public transport, lightning, contacts, alerts, look…);
  the running version is shown small below the scope, and `debug: true` opens
  a diagnostics panel

## Preparation

For aircraft, the card reads the `flights` attribute of a sensor created by the
[FlightRadar24 integration](https://github.com/AlexandrErohin/home-assistant-flightradar24)
(install it from the Marketplace first). Note down two things from that integration's
configuration:

- the **radius** — set the card's `radius_km` to the same value (it is not
  exposed on the sensor, so the card can't read it automatically)
- the **min/max altitude** filters — these decide which aircraft ever reach
  the card (helicopters fly low: keep min altitude at 0 to see them)

Ships, lightning, friendly blips and the bezel's wind, sun and moon are
optional extras on top (each set up below), and also work without aircraft.

## Installation

### Marketplace (recommended)

Home Assistant 2026.11 and newer have the Marketplace (formerly HACS) built
in under **Settings → Marketplace**.

<!-- ha-marketplace:exclude-start -->
[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Ehrenholm&repository=flightradar-radar-card&category=plugin)

Click the button above, or add the card by hand. Until it is listed in the
Marketplace catalog, add it as a custom repository:

1. Settings → Marketplace → ⋮ (top right) → **Custom repositories**
   (on Home Assistant older than 2026.11: HACS → ⋮ → **Custom repositories**)
2. Repository: `https://github.com/Ehrenholm/flightradar-radar-card`,
   type: **Dashboard** → Add
3. Search for **Flightradar Radar Card** and install it
<!-- ha-marketplace:exclude-end -->

The Marketplace registers the dashboard resource automatically — just reload
your browser when prompted. Updates then appear like any other card, with
correct cache-busting (no manual version juggling).

### Manual

1. Download `flightradar-radar-card.js` from the
   [latest release](https://github.com/Ehrenholm/flightradar-radar-card/releases/latest)
   and copy it to your Home Assistant `config/www/` folder.
2. Settings → Dashboards → ⋮ → Resources → Add resource:
   - URL: `/local/flightradar-radar-card.js?v=1` — bump the `?v=` number on
     every update to defeat caches (the running version is shown small below
     the scope, bottom right)
   - Type: **JavaScript module**
3. On tablets running the companion app, use Settings → Companion app →
   Troubleshooting → *Reset frontend cache* after updating if the version
   below the scope looks stale.

## Add the card

It appears in the card picker as "Flightradar Radar Card" with a full visual
editor, or via YAML:

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 10          # match the radius configured in the FR24 integration
```

## Ships (AIS, optional)

The scope can also show ships and boats, read from an AIS integration's
`geo_location` entities. It is built for
[Live Track Ships](https://github.com/StrausbergAutomationWorks/LiveTrackShips)
(free, no key: worldwide via Open Waters AIS, Finland/Baltic via Digitraffic,
Norway via BarentsWatch, or your own receiver), and also reads the field
names used by aisstream-based integrations.

1. Install Live Track Ships from the Marketplace and add an area around the
   water you want to watch (a radius at least as large as the card's
   `radius_km`).
2. Add `ais_source` to the card:

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 20
ais_source: live_track_ships
stationary_ships: dim     # show | dim | hide
```

Leave out `entity` for a ships-only scope. Ships are drawn as hull glyphs
turned to their heading. Anchored or moored ships are drawn as an anchor: no
trail, no proximity alert, no new-contact ping, listed last, and dimmed or
hidden per `stationary_ships`. A ship counts as stationary when it is slower
than `stationary_speed`, or when it reports itself anchored, moored or aground
while doing under 2 kn. Buoys, aids to navigation and base stations are left
out; a distress beacon paints red like an emergency squawk.

**Keep it out of your database.** Home Assistant's recorder writes a row every
time a ship moves (Live Track Ships measured ~27,000 rows in 30 hours for 43
ships). The card only needs live state, so excluding them costs it nothing —
see [the FAQ](#does-this-fill-my-home-assistant-database).

## Public transport (Trafiklab, optional)

The scope can show buses, metro, trains, trams and ferries in Sweden, read
from the [Trafiklab Live Vehicles](https://github.com/Ehrenholm/ha-trafiklab-vehicles)
integration (free Trafiklab API keys; SL, UL, Skånetrafiken and the other
GTFS Regional operators).

1. Install Trafiklab Live Vehicles from the Marketplace and add an area. It
   creates a sensor `sensor.<area>_vehicles_in_area` and one `geo_location`
   entity per vehicle.
2. Add `transit_source` to the card, the same way as `ais_source` and
   `lightning_source`:

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 20
transit_source: trafiklab_vehicles
```

Leave out `entity` for a public-transport scope. Like ships and lightning,
vehicles are drawn inside the card's own `radius_km` around its centre (HA
home, or `latitude` / `longitude`), so set `radius_km` to suit, e.g. 3 km
for the buses near home, and `speed_unit: kmh`:

```yaml
type: custom:flightradar-radar-card
transit_source: trafiklab_vehicles
radius_km: 3
speed_unit: kmh
```

The integration's own area only decides which vehicles it fetches: make it at
least as large as the scope.

Each vehicle is drawn as a glyph for its mode (bus, metro, train, tram,
ferry), turned to its bearing, labelled with its line. The board shows line,
mode, speed and range, and with `show_details` the destination, occupancy and
train number where the operator publishes them. A vehicle whose line isn't
known yet shows the end of its vehicle id (`#4720`). Vehicles have no trails
(a busy street would turn into scribbles); `transit_trails: true` turns them
on. Buses come and go all day, so they never ping and never trigger the
proximity alert. Vehicles update
together once per scan interval (90 s by default); between updates the card
glides them along for at most about one interval, since they stop often. The
readout shows `TRANSIT` with the number of vehicles, or a red `OFFLINE` /
`ERROR` when an area sensor of the integration reports a problem (hover it
for the error). The card finds those sensors by itself.

Configs from v1.5.0 still work: `transit_entity: sensor.<area>_vehicles_in_area`,
or that sensor as `entity`, both mean `transit_source: trafiklab_vehicles`
(the scope now uses the card's own centre and `radius_km` for them too).

## Lightning, friends, weather (optional)

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
lightning_source: blitzortung
friendly_entities:
  - person.me
  - device_tracker.car
weather_entity: weather.home
show_sun: true
show_moon: true
```

- **Lightning** — install [Blitzortung](https://github.com/mrk-its/homeassistant-blitzortung)
  from the Marketplace. Strikes inside the scope flash in when they land, then
  fade over `lightning_max_age` minutes; the readout shows `⚡ count · nearest`.
  With `sound_alerts` set to `proximity` or `all`, a strike closer than
  `alert_distance_km` rumbles. Set Blitzortung up with **Coordinates** at
  the same spot as the card's centre (your home by default), not a location
  entity — the card's centre does not move. In its options, a radius near
  the card's `radius_km` keeps its strike cap (100 by default) for strikes
  the scope can actually show.
- **Friendly blips** — `person.*` or `device_tracker.*` entities with GPS
  (e.g. the Companion app, a car integration) are drawn as rings in their own
  colour: always lit, never alarming, listed first, with home/away/zone, speed
  and the person's picture when selected. Trackers without coordinates
  (router-based) are skipped.
- **Weather** — any `weather.*` entity (Met.no and SMHI are built in): wind
  and temperature in the readout (in the entity's own units), and an arrow
  with the wind speed in m/s on the bezel ring, where the wind comes from,
  pointing the way it blows.
- **Sun** — `show_sun: true` puts the sun on the bezel ring at its direction
  (from `sun.sun`): yellow while it is up, orange in twilight (up to 6° below
  the horizon), and a dim grey outline at night. The
  bezel ring widens slightly when wind, sun or moon is shown; hover or tap
  an icon for details (direction, height above the horizon, moon phase).
- **Moon** — `show_moon: true` puts the moon on the bezel ring at its
  direction, drawn in its current phase (crescent, half, gibbous, full), dimmed
  while below the horizon. The card computes position and phase itself from
  the date and the scope's centre — no integration needed.

Any of these works without `entity`, for a scope without aircraft.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | — (required unless `ais_source`, `transit_source`, `lightning_source` or `friendly_entities` is set) | FR24 "current in area" sensor |
| `radius_km` | `40` | Scope range; match your FR24 integration radius (not readable from the sensor) |
| `latitude` / `longitude` | HA home | Scope center |
| `site_label` | HA location name | Top-left readout text |
| `contacts_position` | `right` | `right` \| `left` \| `bottom` \| `none` |
| `show_filters` | `true` | Toggle buttons in the contacts panel to hide or show each kind of traffic (shown when there are two or more); remembered per browser |
| `theme` | `green` | `green` \| `amber` \| `blue` |
| `type_colors` | `false` | Each kind of traffic in a slightly different colour, blended with the theme: ships, bus, tram, metro, train, ferry (aircraft keep the theme colour; friends and lightning have their own). The colour also marks the name in the contacts list and its toggle button |
| `colors` | — | Exact colours per type, YAML only, e.g. `colors: { bus: '#ffd050', air: white }`. Keys: `air`, `sea`, `bus`, `tram`, `metro`, `train`, `ferry`, `other`, `own` (friends), `lightning`. Any CSS colour or `[r, g, b]`; works with or without `type_colors` |
| `map_brightness` | `0.55` | 0–1.5, higher = more visible basemap |
| `sweep_period` | `4` | Seconds per sweep revolution (blip decay follows) |
| `trail_length` | `7` | Past positions kept per aircraft (≈ scan interval × N of history) |
| `trail_style` | `line` | `line` \| `dots` (phosphor afterglow dots) |
| `smooth_motion` | `true` | Dead-reckon blips between sensor updates |
| `linger_time` | `45` | Seconds a dropped contact coasts (dimmed) before removal |
| `max_diameter` | `0` | Pixel cap on scope size (0 = fill the column) |
| `fit_height` | `true` | Also cap the scope to the screen height |
| `height_offset` | `150` | Pixels reserved for the HA header when fitting height (≈40 in kiosk mode) |
| `show_details` | `true` | Airline/model/registration/route rows in contacts |
| `show_photo` | `true` | Aircraft photo for the selected contact |
| `show_ring_labels` | `true` | Kilometre labels on the range rings |
| `startup_animation` | `true` | Scope warm-up fade on load |
| `alert_distance_km` | `0` | Pulse blips closer than this (0 = off) |
| `sound_alerts` | `none` | `none` \| `new_contact` \| `proximity` \| `all` — synthesized pings; the speaker toggle on the scope is hidden when `none` |
| `stale_after` | `120` | Seconds without a sensor update, **while aircraft are present**, before the readout shows a red STALE warning (0 = off). An empty sky never counts as stale — the FR24 integration stops writing state when nothing changes |
| `speed_unit` | `kts` | `kts` \| `kmh` |
| `altitude_unit` | `ft` | `ft` \| `m` |
| `tile_url` | Esri dark-gray | Basemap tile template. Defaults to Esri's dark-gray canvas (no API key). Override to use another provider — e.g. a CARTO template carrying your own `?api_key=…` |
| `tile_attribution` | `Tiles © Esri` | Credit for a custom `tile_url`, shown small below the scope (bottom left). Text and `http(s)` links; other markup is dropped |
| `tile_subdomains` | `abc` | Subdomains for a `tile_url` containing `{s}` |
| `ais_source` | — | Show ships: the `source` of the AIS integration's `geo_location` entities, e.g. `live_track_ships`. See [Ships](#ships-ais-optional) |
| `stationary_ships` | `dim` | `show` \| `dim` \| `hide` — anchored/moored ships |
| `stationary_speed` | `0.5` | Knots below which a ship counts as stationary (GPS jitter keeps moored ships at a few tenths of a knot, so not 0) |
| `transit_source` | — | Show public transport: the `source` of the Trafiklab Live Vehicles integration's `geo_location` entities, `trafiklab_vehicles`. See [Public transport](#public-transport-trafiklab-optional) |
| `transit_trails` | `false` | Trails behind public-transport vehicles |
| `lightning_source` | — | Show lightning: the `source` of the strikes' `geo_location` entities, e.g. `blitzortung` |
| `lightning_max_age` | `30` | Minutes a strike stays on the scope, fading |
| `friendly_entities` | — | List of `person.*` / `device_tracker.*` entities drawn as friendly blips |
| `weather_entity` | — | `weather.*` entity for wind/temperature and the bezel wind arrow |
| `show_sun` | `false` | Sun direction on the bezel ring |
| `show_moon` | `false` | Moon direction and phase on the bezel ring (computed in the card) |
| `show_version` | `true` | Card version in small text below the scope (bottom right) |
| `debug` | `false` | Diagnostics panel above the scope: what the card reads from each source and draws, every `geo_location` source in HA, centre and sizes |

## Examples

Minimal:

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 10
```

Wall display (landscape panel view, kiosk mode, helicopter watching):

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 10
contacts_position: left
map_brightness: 0.85
trail_style: dots
trail_length: 60          # ≈10 min of history at a 10 s scan interval
alert_distance_km: 3
height_offset: 40         # no HA header in kiosk mode
```

Amber CRT look:

```yaml
type: custom:flightradar-radar-card
entity: sensor.flightradar24_current_in_area
radius_km: 40
theme: amber
sweep_period: 6
```

## FAQ

**A flight I can see on flightradar24.com doesn't show up.**
The card can only draw what the integration delivers. Check Developer tools →
States → your sensor's `flights` attribute. If the aircraft isn't there, it
was filtered by the integration's radius or min/max altitude options — or it
is one of the aircraft blocked from FR24's public data feed. Remember the
FR24 website shows a much larger area than your configured radius.

**A helicopter/aircraft shows without a callsign.**
Privacy-blocked aircraft carry no identity in the FR24 feed. The card labels
them by type (e.g. `H145`) like the FR24 site does, and keeps a stable
anonymous track for them.

**The card looks outdated after an update.**
Compare the version below the scope (bottom right) with the release you
installed. With manual installs, bump the `?v=` number on the resource URL;
on the companion app also use *Reset frontend cache*. Marketplace (HACS)
installs handle this automatically.

**The scope is cut off at the bottom on my wall tablet.**
`fit_height` (on by default) caps the scope to the screen height minus
`height_offset`. If there's still clipping or a large gap, tune
`height_offset` — and set `debug: true` to see the measured sizes on screen.

**Something doesn't show up and I can't tell why.**
Set `debug: true`. The diagnostics panel above the scope lists, per source,
what the card is set to read, how many entities it finds in Home Assistant
and how many it draws — plus every `geo_location` source present, so the
right `ais_source` / `lightning_source` value is easy to spot. Turn it off
again when done.

**How long is the trail?**
`trail_length` × the integration's scan interval. One position is recorded
per sensor update, starting when the aircraft enters your tracked area; older
parts fade. A position jump the reported speed can't explain starts a fresh
trail.

**Blips jump between positions.**
That's the sensor's update rhythm. Leave `smooth_motion: true` (default) to
glide blips along their track between updates.

**The scope shows no aircraft for hours / DATA shows STALE.**
The readout's `DATA` segment shows how old the sensor data is. If it turns
red (`STALE …`), the integration has stopped updating — the card is fine but
its feed is frozen. Reload the FlightRadar24 integration (Settings → Devices
& Services → ⋮ → Reload) and check the HA logs for `flightradar24` errors.

**No ships show up.**
With `ais_source` set, the contacts header reads `Contact · Alt/Crs` (or
`Vessel · Crs` without `entity`) — if it still says `Flight · Alt`, the option
isn't in the card's config, or the browser runs an older version of the card.
Next, check Developer tools → States for `geo_location.vessel_*` entities: no
entities means no Live Track Ships area is set up, or the free AIS sources
have no receiver near you. Only ships inside the card's `radius_km` are drawn,
and with `stationary_ships: hide` every moored boat is left out. `debug: true`
shows the entity count the card finds for your `ais_source`.

**No buses or trains show up.**
`debug: true` shows a `TRANSIT` line: how many vehicle entities the card finds
for your `transit_source`, how many are on the scope, and the integration's
area sensors with their state and errors. No vehicles at all means the
integration has none yet: check its sensor and the HA log. Only vehicles
inside the card's `radius_km` are drawn, and a type switched off with a
toggle button in the contacts panel stays hidden until you switch it on.

**Sound alerts don't play.**
Browsers block audio until you've interacted with the page. Set
`sound_alerts` in the config, then tap the speaker icon on the scope once to
arm it (the setting is remembered, but each page load needs one tap anywhere
on the card). On dedicated wall tablets, Fully Kiosk Browser has an
"Autoplay audio" setting that removes the tap requirement entirely.

### Does this fill my Home Assistant database?

The card itself writes nothing. But the recorder stores every change of the
sensors it reads: the FR24 sensor with its whole `flights` list on each update,
and a row for every ship movement. The card only needs live state, so you can
exclude both in `configuration.yaml` (merge into an existing `recorder:` block,
then restart):

```yaml
recorder:
  exclude:
    entity_globs:
      - geo_location.vessel_*   # ships from Live Track Ships
      - geo_location.lightning_strike_*  # Blitzortung strikes
      - geo_location.trafiklab_vehicles_*  # Trafiklab vehicles
      - sensor.flightradar24_*  # FR24 sensors, incl. the flights list
    event_types:
      - live_track_ships_entry
      - live_track_ships_exit
      - flightradar24_entry
      - flightradar24_exit
```

Automations triggered by these entities and events keep working — the recorder
only decides what is stored. You lose their history graphs; to keep the
aircraft-count history, list `sensor.flightradar24_current_in_area` instead of
the `flightradar24_*` pattern. To remove what is already stored, run once in
Developer tools → Actions:

```yaml
action: recorder.purge_entities
data:
  entity_globs:
    - geo_location.vessel_*
    - geo_location.lightning_strike_*
    - geo_location.trafiklab_vehicles_*
    - sensor.flightradar24_*
  keep_days: 0
```

## Support

If you enjoy the card, you can support development on
[Ko-fi](https://ko-fi.com/ehrenholm) ☕

## Contribute

Issues and pull requests are welcome — especially additional helicopter type
codes for the glyph detection, theme ideas, and FAQ additions.

The readable source is in `src/`. `npm ci` and then `npm run build` bundle it
with Leaflet into `dist/flightradar-radar-card.js`, the single file attached to
each release.

## Credits

- [AlexandrErohin/home-assistant-flightradar24](https://github.com/AlexandrErohin/home-assistant-flightradar24)
  — the integration providing the flight data
- [Live Track Ships](https://github.com/StrausbergAutomationWorks/LiveTrackShips)
  — AIS ship data (optional)
- [Trafiklab Live Vehicles](https://github.com/Ehrenholm/ha-trafiklab-vehicles)
  — public-transport vehicles (optional), with data from [Trafiklab](https://www.trafiklab.se/)
- [Blitzortung](https://github.com/mrk-its/homeassistant-blitzortung) and the
  [Blitzortung.org](https://www.blitzortung.org/) network — lightning data
  (optional)
- [SunCalc](https://github.com/mourner/suncalc) by Vladimir Agafonkin (BSD-2)
  — the moon position and phase formulas
- [Leaflet](https://leafletjs.com/) (BSD-2) — map rendering, bundled with the card
- [Esri](https://www.esri.com/) dark-gray canvas basemap tiles (default; no API
  key) · [OpenStreetMap](https://www.openstreetmap.org/) contributors — map data
- [JetBrains Mono](https://www.jetbrains.com/lp/mono/) — the scope typeface
- [fratsloos/fr24_card](https://github.com/fratsloos/fr24_card) — a great
  table-style FR24 card that inspired parts of this README
