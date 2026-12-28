/**
 * flightradar-radar-card v1.7.2
 *
 * A round "radar scope" Lovelace card for the AlexandrErohin/home-assistant-flightradar24
 * integration. Renders the entity's `flights` attribute as sweep-lit blips on a dark map,
 * optionally with ships (AIS), public transport (Trafiklab), lightning, friendly
 * blips, wind, sun and moon.
 *
 * Usage (after adding this file as a dashboard resource, type: module):
 *
 *   type: custom:flightradar-radar-card
 *   entity: sensor.flightradar24_current_in_area
 *   radius_km: 40            # optional; set to match the radius configured in the FR24
 *                            # integration (it is not exposed on the sensor, so it can't
 *                            # be read automatically)
 *   latitude: 59.3293        # optional, defaults to hass.config.latitude
 *   longitude: 18.0686       # optional, defaults to hass.config.longitude
 *   site_label: HOME         # optional, text in the top-left readout
 *   contacts_position: right # optional: right | left | bottom | none
 *   map_brightness: 0.55     # optional: 0–1.5, higher = more visible basemap
 *   sweep_period: 4          # optional, seconds per sweep revolution
 *   trail_length: 7          # optional, number of past positions in the trail
 *   max_diameter: 0          # optional, px cap on the scope size (0 = fill the column)
 *   fit_height: true         # optional, also cap the scope so it fits the screen height
 *   height_offset: 150       # optional, px reserved for HA header/readout when fitting
 *                            # height (lower it to ~40 in kiosk mode)
 *   show_details: true       # optional, extra rows per contact (airline, model, reg, route)
 *   theme: green             # optional: green | amber | blue
 *   type_colors: false       # optional, each kind of traffic (ships, bus, tram, metro,
 *                            # train, ferry) in a slightly different colour
 *   colors:                  # optional, exact colours per type (any CSS colour):
 *     bus: '#ffd050'         # air, sea, bus, tram, metro, train, ferry, other,
 *                            # own (friends), lightning
 *   smooth_motion: true      # optional, dead-reckon blips between integration updates
 *   trail_style: line        # optional: line | dots (phosphor-style afterglow dots)
 *   show_ring_labels: true   # optional, km labels on the range rings
 *   startup_animation: true  # optional, scope warm-up fade on load
 *   show_photo: true         # optional, aircraft photo in the panel for selected contact
 *   alert_distance_km: 0     # optional, pulse blips closer than this (0 = off)
 *   linger_time: 45          # optional, seconds a dropped contact coasts on the scope
 *                            # (dimmed, dead-reckoned) before it is removed
 *   sound_alerts: none       # optional: none | new_contact | proximity | all —
 *                            # synthesized pings; shows a tap-to-arm speaker toggle
 *                            # on the scope (hidden when none)
 *   stale_after: 120         # optional, show a red STALE warning in the readout when
 *                            # the sensor stops updating for this many seconds while
 *                            # aircraft are present (0 = off; an empty sky is never STALE)
 *   speed_unit: kts          # optional: kts | kmh
 *   altitude_unit: ft        # optional: ft | m
 *   tile_url: '...'          # optional, override the basemap tile template. Defaults to
 *                            # Esri's dark-gray canvas (no API key). Use e.g. a CARTO
 *                            # template with your own ?api_key=... if you prefer those.
 *   tile_attribution: '...'  # optional, attribution text shown for a custom tile_url
 *   show_version: true       # optional, small card version text below the scope
 *   show_filters: true       # optional, toggle buttons in the contacts panel to hide or
 *                            # show each kind of traffic (when there are two or more)
 *   debug: false             # optional, diagnostics panel: what the card reads from
 *                            # each source, what it shows, centre, sizes
 *   ais_source: live_track_ships  # optional, also show ships: the `source` of the AIS
 *                            # integration's geo_location entities (LiveTrackShips:
 *                            # live_track_ships). With ais_source set, `entity` may be
 *                            # left out for a ships-only scope
 *   stationary_ships: dim    # optional: show | dim | hide — anchored/moored ships
 *   stationary_speed: 0.5    # optional, knots below which a ship counts as stationary
 *   transit_source: trafiklab_vehicles  # optional, also show public transport: the
 *                            # `source` of the Trafiklab Live Vehicles integration's
 *                            # geo_location entities. With it set, `entity` may be left
 *                            # out for a public-transport scope
 *   transit_trails: false    # optional, trails behind public-transport vehicles
 *   lightning_source: blitzortung  # optional, lightning strikes from the Blitzortung
 *                            # integration's geo_location entities
 *   lightning_max_age: 30    # optional, minutes a strike stays on the scope (fading)
 *   friendly_entities:       # optional, your own people/vehicles (person.* or
 *     - person.me            # device_tracker.* with GPS) as always-lit "friendly" blips
 *   weather_entity: weather.home  # optional, wind/temperature in the readout and a
 *                            # wind-direction arrow on the bezel
 *   show_sun: false          # optional, sun direction on the bezel ring (sun.sun)
 *   show_moon: false         # optional, moon direction and phase on the bezel ring
 *                            # (computed in the card, no integration needed)
 *
 * Emergency squawks (7700/7600/7500) always paint red, pulse, and sort first.
 * Helicopters are drawn as circle blips (detected from aircraft code/model).
 * Click a blip or a contact row to select it: shows an ATC-style data tag.
 * Older names still read: `transit_entity: sensor.<area>_vehicles_in_area`, or that
 * sensor as `entity`, both mean `transit_source: trafiklab_vehicles`.
 */

// Leaflet is bundled into the released file (see build.mjs) and kept in LEAF,
// never in window.L. Home Assistant's own map cards use the global L (with the
// markercluster plugin attached), so sharing it breaks whichever map loads
// second: HA's map throws "markerClusterGroup is not a function" and this card
// fails in Bounds. Import the ESM build by path: the package's default entry
// assigns window.L, this one does not.
import * as LEAF from 'leaflet/dist/leaflet-src.esm.js';
import LEAFLET_CSS from 'leaflet/dist/leaflet.css';
// JetBrains Mono, bundled as data URLs so no font is fetched from a third party
import FONT_LATIN from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2';
import FONT_LATIN_EXT from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-ext-wght-normal.woff2';

const FONT_STYLE_ID = 'flightradar-radar-card-font';
const FONT_CSS = [
  // unicode ranges as published with the font files
  [FONT_LATIN, 'U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-309, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF'],
  [FONT_LATIN_EXT, 'U+D, U+20, U+A0, U+100-130, U+134-151, U+154-17F, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1CD-1CE, U+1E6-1E7, U+1EA-1EB, U+1F4-1F5, U+1FC-1FF, U+218-21B, U+232-233, U+237, U+259, U+2B9-2BA, U+2BC, U+2C7, U+2C9, U+2DD, U+2F3, U+2F7, U+300-301, U+303-304, U+308-309, U+323, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20AB, U+20AE, U+20BD, U+20BF, U+2113'],
].map(([src, range]) => `@font-face{
  font-family:'JetBrains Mono'; font-style:normal; font-weight:100 800; font-display:swap;
  src:url(${src}) format('woff2'); unicode-range:${range};
}`).join('\n');

// Dark basemap. CARTO's keyless basemaps.cartocdn.com tiles are deprecated and
// now come back stamped with an "API key required" watermark, so the default is
// Esri's dark-gray canvas, which serves without a key. The heavy #map CSS filter
// recolours whatever tiles arrive to the theme tint, so the source only needs to
// be dark-ish. Override via the tile_url / tile_attribution config options (e.g.
// a CARTO template carrying your own api_key). Note Esri uses {z}/{y}/{x} order
// and publishes to zoom 16 (Leaflet upscales past that at very small radii).
const DEFAULT_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const DEFAULT_TILE_ATTRIBUTION = 'Tiles &copy; Esri';
const DEFAULT_TILE_MAX_NATIVE_ZOOM = 16;

const CARD_VERSION = '1.7.2';

const DEFAULT_SWEEP_PERIOD_S = 4;
const DEFAULT_MAP_BRIGHTNESS = 0.55;
const DEFAULT_RADIUS_KM = 40;
const KM_PER_DEG_LAT = 111.32;
const DEFAULT_TRAIL_LENGTH = 7;
const DEFAULT_HEIGHT_OFFSET = 150;
const CONTACTS_POSITIONS = ['right', 'left', 'bottom', 'none'];
const TRAIL_STYLES = ['line', 'dots'];
const SOUND_MODES = ['none', 'new_contact', 'proximity', 'all'];
const SPEED_UNITS = ['kts', 'kmh'];
const ALTITUDE_UNITS = ['ft', 'm'];
const STATIONARY_MODES = ['show', 'dim', 'hide'];
const DEFAULT_STATIONARY_SPEED_KTS = 0.5;
const DEFAULT_LIGHTNING_MAX_AGE_MIN = 30;
const SOUND_STORAGE_KEY = 'flightradar-radar-card-sound-armed';

const SPEAKER_ON_SVG = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3z"/>'
  + '<path d="M16 8a5 5 0 0 1 0 8" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
const SPEAKER_OFF_SVG = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3z"/>'
  + '<line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2"/>'
  + '<line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2"/></svg>';
const EMERGENCY_SQUAWKS = ['7700', '7600', '7500'];

const THEMES = {
  green: { accentRgb: '77,255,158', selectedRgb: '255,181,69', text: '#bdf5d6', muted: '#5c8f76', soft: '#7fe9ab', mapHue: '65deg', friendRgb: '110,200,255', strikeRgb: '255,240,150' },
  amber: { accentRgb: '255,181,69', selectedRgb: '77,255,158', text: '#f5e6c8', muted: '#8f7c5c', soft: '#e9cb7f', mapHue: '350deg', friendRgb: '110,200,255', strikeRgb: '255,250,215' },
  blue: { accentRgb: '77,181,255', selectedRgb: '255,181,69', text: '#c8ddf5', muted: '#5c7a8f', soft: '#7fc0e9', mapHue: '185deg', friendRgb: '150,255,205', strikeRgb: '255,240,150' },
};

// type_colors: each kind of traffic in its own hue, mixed 30 % toward the
// theme's accent so they stay "slightly" different and fit every theme.
// Aircraft keep the accent; friends and lightning have their own theme
// colours already. The colors option sets any of them exactly.
const TYPE_PALETTE = {
  sea: [80, 200, 255],
  bus: [255, 210, 80],
  tram: [255, 150, 70],
  metro: [190, 130, 255],
  train: [255, 120, 170],
  ferry: [0, 165, 205],
  other: [190, 200, 200],
};
const COLOR_KEYS = ['air', 'sea', 'bus', 'tram', 'metro', 'train', 'ferry', 'other', 'own', 'lightning'];

// a colors entry: any CSS colour string, or [r, g, b] as HA's colour picker gives
function cssColor(v) {
  if (Array.isArray(v) && v.length >= 3 && v.every((n) => Number.isFinite(Number(n)))) {
    return `rgb(${v.slice(0, 3).map((n) => Math.round(Number(n))).join(',')})`;
  }
  if (typeof v !== 'string' || !v.trim()) return '';
  const c = v.trim();
  return typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('color', c) ? '' : c;
}

// The FR24 integration reports missing values as the literal string 'N/A',
// and privacy-blocked identities as 'BLOCKED' (case varies: 'Blocked' has
// been seen in the wild) — treat all of them as empty.
function field(v) {
  if (v == null || v === '') return '';
  const s = String(v);
  return /^(n\/a|blocked)$/i.test(s) ? '' : s;
}

const HELI_CODE_RE = /^(EC\d|H1\d\d|B06|B407|B412|B429|B505|R22|R44|R66|S61|S64|S76|S92|UH1|A109|A119|A129|A139|A149|A169|A189|AS3\d|AS5\d|MI\d|KA\d)/;
const HELI_MODEL_RE = /helicopter|eurocopter|sikorsky|robinson r|bell \d|agusta|kamov|airbus h\d|leonardo aw/i;
function isHelicopter(f) {
  return HELI_CODE_RE.test(String(f.aircraft_code || '').toUpperCase())
    || HELI_MODEL_RE.test(String(f.aircraft_model || ''));
}

// ---- AIS (ships) ----
// Ships come from an AIS integration's geo_location entities, picked by their
// `source` attribute. Integrations name the same AIS fields differently
// (LiveTrackShips: speed_kmh / course_deg / heading_deg; aisstream-based ones:
// sog_knots / cog_degrees / true_heading), so every field tries the known names.

// AIS objects that are not vessels: fishing-gear buoys, aids to navigation and
// shore base stations never move and would only clutter the scope
const AIS_SKIP_KINDS = new Set(['net_buoy', 'aton', 'base_station']);
// ITU-R M.1371 navigational status: 1 at anchor, 5 moored, 6 aground
const AIS_STATIONARY_NAV_TEXT = { 1: 'at anchor', 5: 'moored', 6: 'aground' };
const AIS_STATIONARY_NAV_RE = /anchor|moored|aground/i;

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function firstNum(...vals) {
  for (const v of vals) {
    const n = num(v);
    if (n != null) return n;
  }
  return null;
}

function photoUrl(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object') return v.url || v.src || v.thumbnail || v.thumb || '';
  return '';
}

function parseShip(stateObj) {
  const a = stateObj.attributes || {};
  const lat = num(a.latitude);
  const lon = num(a.longitude);
  if (lat == null || lon == null) return null;
  const kind = String(a.object_kind || 'vessel');
  if (AIS_SKIP_KINDS.has(kind)) return null;
  const mmsi = field(a.mmsi) || field(a.identity)
    || stateObj.entity_id.replace(/^geo_location\.(vessel_)?/, '');

  let kts = firstNum(a.sog_knots, a.speed_knots, a.speed_kts, a.sog);
  if (kts == null) {
    const kmh = num(a.speed_kmh);
    if (kmh != null) kts = kmh / 1.852;
  }
  if (kts == null || kts >= 102.2) kts = 0; // 102.3 kn = AIS "not available"
  let course = firstNum(a.course_deg, a.cog_degrees, a.cog, a.course);
  if (course != null && course >= 360) course = null; // 360 = not available
  let heading = firstNum(a.heading_deg, a.true_heading, a.heading);
  if (heading != null && heading >= 360) heading = null; // 511 = not available

  const nav = a.nav_status;
  const navCode = num(nav);
  const navStationary = navCode != null
    ? navCode in AIS_STATIONARY_NAV_TEXT
    : AIS_STATIONARY_NAV_RE.test(String(nav || ''));
  // some integrations send the numeric AIS ship type next to a readable label
  const type = field(a.ship_type_label) || (num(a.ship_type) == null ? field(a.ship_type) : '');

  return {
    id: `ais-${mmsi}`,
    mmsi,
    lat,
    lon,
    kts,
    // motion follows course over ground; the glyph points along the bow
    course: course ?? heading ?? 0,
    heading: heading ?? course ?? 0,
    // no course and no heading: direction unknown — no arrow, no drift
    courseKnown: course != null || heading != null,
    name: field(a.name) || field(a.friendly_name) || `MMSI ${mmsi}`,
    type,
    dest: field(a.destination),
    length: num(a.length_m),
    navStationary,
    // only an anchored/moored/aground status names a still ship; a slow ship
    // reporting "under way" is just labelled stationary
    navText: !navStationary ? '' : (navCode != null ? AIS_STATIONARY_NAV_TEXT[navCode] : field(nav)),
    photo: photoUrl(a.marker_photo) || photoUrl(a.photo),
    distress: kind === 'distress_beacon',
  };
}

// same state objects in the same order = nothing changed (HA keeps unchanged
// state objects identical by reference across hass updates)
function sameRefs(prev, list) {
  return !!prev && prev.length === list.length && list.every((s, i) => s === prev[i]);
}

// ---- Public transport (Trafiklab Live Vehicles) ----
// One geo_location entity per vehicle, picked by source (+ the area sensor's
// operator). The area sensor (sensor.<area>_vehicles_in_area) carries the
// operator, the centre zone and the radius. Contract:
// github.com/Ehrenholm/ha-trafiklab-vehicles/blob/main/docs/card-developers.md
const TRANSIT_SOURCE = 'trafiklab_vehicles';
const TRANSIT_AREA_RE = /^sensor\..+_vehicles_in_area$/;
const TRANSIT_MODE_TEXT = {
  bus: 'BUS', metro: 'METRO', train: 'TRAIN', tram: 'TRAM', ferry: 'FERRY', other: 'OTHER', unknown: '',
};
const OCCUPANCY_TEXT = {
  empty: 'empty',
  many_seats_available: 'many seats',
  few_seats_available: 'few seats',
  standing_room_only: 'standing room',
  crushed_standing_room_only: 'crowded',
  full: 'full',
  not_accepting_passengers: 'not boarding',
  not_boardable: 'not boardable',
};

// filter-toggle order for public transport
const TRANSIT_FILTER_ORDER = ['bus', 'tram', 'metro', 'train', 'ferry', 'other'];

// an area sensor of the integration, whatever its entity id was renamed to
// (an unavailable sensor has no attributes: only its usual id gives it away)
function isTransitAreaState(st) {
  const a = (st && st.attributes) || {};
  return a.operator != null && a.radius_km != null && !Array.isArray(a.flights);
}

function parseVehicle(stateObj) {
  const a = stateObj.attributes || {};
  const lat = num(a.latitude);
  const lon = num(a.longitude);
  if (lat == null || lon == null) return null;
  const vid = field(a.vehicle_id) || stateObj.entity_id.replace(/^geo_location\.trafiklab_vehicles_/, '');
  const op = field(a.operator);
  const kmh = num(a.speed_kmh);
  const bearing = num(a.bearing);
  const mode = Object.prototype.hasOwnProperty.call(TRANSIT_MODE_TEXT, a.mode) ? a.mode : 'unknown';
  return {
    id: `tl-${op}-${vid}`,
    lat,
    lon,
    // the card works in knots internally; null = not reported
    kts: kmh == null ? null : kmh / 1.852,
    bearing: bearing == null ? null : ((bearing % 360) + 360) % 360,
    mode,
    // line is null until the integration's static data has loaded
    line: field(a.line) || (vid.length > 6 ? `#${vid.slice(-4)}` : vid),
    dest: field(a.destination),
    trainNo: field(a.train_number),
    occupancy: OCCUPANCY_TEXT[a.occupancy] || '',
    reportedAt: Date.parse(a.timestamp || '') || null,
  };
}

// weather entities report wind in the user's unit system; the rim shows m/s
const WIND_TO_MS = {
  'm/s': 1, 'km/h': 1 / 3.6, kmh: 1 / 3.6, mph: 0.44704, kn: 0.514444, kt: 0.514444, kts: 0.514444,
  'ft/s': 0.3048, 'mm/s': 0.001, 'in/s': 0.0254,
};

const COMPASS_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// weather entities give wind_bearing in degrees, or (some providers) as a
// compass point
function parseBearing(v) {
  const n = num(v);
  if (n != null) return ((n % 360) + 360) % 360;
  const i = COMPASS_16.indexOf(String(v || '').toUpperCase());
  return i >= 0 ? i * 22.5 : null;
}

function compassPoint(deg) {
  return COMPASS_16[Math.round(deg / 22.5) % 16];
}

// Wind and sun live on the bezel ring (the instrument housing), not on the
// map: the ring widens by RIM_PAD_PX when either is enabled to fit them.
const RIM_PAD_PX = 8;
// drawn for the top of the rim, pointing inward (the way the wind blows)
const WIND_SVG = '<svg viewBox="0 0 16 16"><path d="M8 1 V9" stroke-width="1.8" stroke-linecap="round"/>'
  + '<path d="M3.5 8 L12.5 8 L8 15 Z"/></svg>';
// disc with rays — distinct from a (future) moon crescent
const SUN_SVG = '<svg viewBox="-8 -8 16 16"><circle r="3.3"/>'
  + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
    const c = Math.cos(a * Math.PI / 180);
    const n = Math.sin(a * Math.PI / 180);
    return `<line x1="${(5 * c).toFixed(2)}" y1="${(5 * n).toFixed(2)}" x2="${(7.3 * c).toFixed(2)}" y2="${(7.3 * n).toFixed(2)}"/>`;
  }).join('') + '</svg>';

// ---- Moon position and phase ----
// Computed in the card from the date and the scope's centre, so no
// integration is needed (HA's Moon integration has no position, and only 8
// named phases). Low-precision lunar theory as used by SunCalc (V. Agafonkin,
// BSD-2), after Meeus: good to about a degree, plenty for an icon on the rim.

/*!
The moon position and phase code is derived from SunCalc
https://github.com/mourner/suncalc

Copyright (c) 2026, Volodymyr Agafonkin
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are
permitted provided that the following conditions are met:

   1. Redistributions of source code must retain the above copyright notice, this list of
      conditions and the following disclaimer.

   2. Redistributions in binary form must reproduce the above copyright notice, this list
      of conditions and the following disclaimer in the documentation and/or other materials
      provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY
EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE
COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR
TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/

const ASTRO_RAD = Math.PI / 180;
const ASTRO_E = ASTRO_RAD * 23.4397; // obliquity of the ecliptic

function astroDays(ms) { return ms / 86400000 - 0.5 + 2440588 - 2451545; }
function astroRa(l, b) { return Math.atan2(Math.sin(l) * Math.cos(ASTRO_E) - Math.tan(b) * Math.sin(ASTRO_E), Math.cos(l)); }
function astroDec(l, b) { return Math.asin(Math.sin(b) * Math.cos(ASTRO_E) + Math.cos(b) * Math.sin(ASTRO_E) * Math.sin(l)); }

function sunCoords(d) {
  const M = ASTRO_RAD * (357.5291 + 0.98560028 * d);
  const C = ASTRO_RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + ASTRO_RAD * 102.9372 + Math.PI;
  return { ra: astroRa(L, 0), dec: astroDec(L, 0) };
}

function moonCoords(d) {
  const L = ASTRO_RAD * (218.316 + 13.176396 * d); // mean longitude
  const M = ASTRO_RAD * (134.963 + 13.064993 * d); // mean anomaly
  const F = ASTRO_RAD * (93.272 + 13.229350 * d); // mean distance
  const l = L + ASTRO_RAD * 6.289 * Math.sin(M);
  const b = ASTRO_RAD * 5.128 * Math.sin(F);
  return { ra: astroRa(l, b), dec: astroDec(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

// position of a body (ra/dec) seen from lat/lon: compass azimuth and
// altitude in degrees
function astroHorizon(ms, lat, lon, c) {
  const d = astroDays(ms);
  const phi = ASTRO_RAD * lat;
  const H = ASTRO_RAD * (280.16 + 360.9856235 * d) + ASTRO_RAD * lon - c.ra;
  let h = Math.asin(Math.sin(phi) * Math.sin(c.dec) + Math.cos(phi) * Math.cos(c.dec) * Math.cos(H));
  const hr = Math.max(h, 0); // atmospheric refraction lifts it slightly near the horizon
  h += 0.0002967 / Math.tan(hr + 0.00312536 / (hr + 0.08901179));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(c.dec) * Math.cos(phi));
  return { azimuth: (az / ASTRO_RAD + 180 + 360) % 360, altitude: h / ASTRO_RAD };
}

function moonPosition(ms, lat, lon) {
  return astroHorizon(ms, lat, lon, moonCoords(astroDays(ms)));
}

// fraction lit (0..1) and phase (0 new, .25 first quarter, .5 full, .75 last)
function moonIllumination(ms) {
  const d = astroDays(ms);
  const s = sunCoords(d);
  const m = moonCoords(d);
  const sdist = 149598000;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra),
    Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
  return { fraction: (1 + Math.cos(inc)) / 2, phase: 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / Math.PI };
}

function moonPhaseName(phase) {
  if (phase < 0.03 || phase > 0.97) return 'new moon';
  if (phase < 0.22) return 'waxing crescent';
  if (phase < 0.28) return 'first quarter';
  if (phase < 0.47) return 'waxing gibbous';
  if (phase < 0.53) return 'full moon';
  if (phase < 0.72) return 'waning gibbous';
  if (phase < 0.78) return 'last quarter';
  return 'waning crescent';
}

// moon icon shaped by its phase: a faint full disc with the lit part on
// top. Waxing is lit on the right as seen from the northern hemisphere;
// waning, or the southern hemisphere, mirrors it.
function moonSvg(fraction, phase, southern) {
  const R = 5.5;
  const k = 1 - 2 * fraction; // terminator x-radius, signed
  const rx = Math.abs(k) * R;
  const lit = `M0 ${-R} A${R} ${R} 0 0 1 0 ${R} A${rx.toFixed(2)} ${R} 0 0 ${k > 0 ? 0 : 1} 0 ${-R} Z`;
  const mirror = (phase > 0.5) !== southern;
  return `<svg viewBox="-8 -8 16 16"><circle class="moon-dark" r="${R}"/>`
    + `<path class="moon-lit" d="${lit}"${mirror ? ' transform="scale(-1 1)"' : ''}/></svg>`;
}

const STRIKE_SVG = '<svg viewBox="0 0 12 12"><path d="M6 0 L7 5 L12 6 L7 7 L6 12 L5 7 L0 6 L5 5 Z"/></svg>';

const SHIP_SVG = '<svg viewBox="0 0 14 14">'
  + '<path class="hull" d="M7 .5 L10.5 4.5 L10.5 13.5 L3.5 13.5 L3.5 4.5 Z"/>'
  + '<g class="anchor"><circle cx="7" cy="2.6" r="1.6"/>'
  + '<path d="M7 4.2 V12.8 M4.5 6.5 H9.5 M2.2 9.5 Q7 15.5 11.8 9.5"/></g></svg>';

// public-transport glyphs, nose up (north) before rotation by bearing
const TRANSIT_SVG = {
  bus: '<path d="M7 .8 L10.6 3.6 V13.2 H3.4 V3.6 Z"/>',
  tram: '<path d="M7 .5 L9.3 2.8 V11.2 L7 13.5 L4.7 11.2 V2.8 Z"/>',
  train: '<path d="M7 .2 C9 .2 9.6 2 9.6 3.4 V13.8 H4.4 V3.4 C4.4 2 5 .2 7 .2 Z"/>',
  metro: '<circle cx="7" cy="8" r="4.6"/><path d="M7 .4 L9.2 3.4 H4.8 Z"/>',
  ferry: '<path d="M7 .5 L10.5 4.5 L10.5 13.5 L3.5 13.5 L3.5 4.5 Z"/>',
  other: '<path d="M7 1 L12 7 L7 13 L2 7 Z"/>',
};

// @font-face rules don't reliably apply from inside a shadow root, so the font
// rules go in the document head (once, shared across card instances).
function ensureFontLoaded() {
  if (document.getElementById(FONT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FONT_STYLE_ID;
  style.textContent = FONT_CSS;
  document.head.appendChild(style);
}

// The tile credit as text and links. Providers hand out credits as HTML, so the
// config value is parsed in an inert document (nothing in it runs or loads) and
// only its text is kept, plus links to http(s) addresses, rebuilt here.
function creditNodes(value) {
  const out = document.createDocumentFragment();
  const walk = (node, into) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        into.append(child.data);
      } else if (child.nodeType === Node.ELEMENT_NODE && !['SCRIPT', 'STYLE'].includes(child.nodeName)) {
        const href = child.nodeName === 'A' ? httpUrl(child.getAttribute('href')) : null;
        if (href) {
          const a = document.createElement('a');
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = child.textContent;
          into.append(a);
        } else {
          walk(child, into);
        }
      }
    }
  };
  if (value) walk(new DOMParser().parseFromString(String(value), 'text/html').body, out);
  return out;
}

function httpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch (err) {
    return null; // not an absolute address
  }
}

const CARD_CSS = `
  :host{
    --mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    --accent-rgb: ${THEMES.green.accentRgb};
    --selected-rgb: ${THEMES.green.selectedRgb};
    --green: rgb(var(--accent-rgb));
    --text: ${THEMES.green.text};
    --muted: ${THEMES.green.muted};
    --soft: ${THEMES.green.soft};
    --map-hue: ${THEMES.green.mapHue};
    --emergency: #ff5a5a;
    --void: #04070a;
    --sweep-period: ${DEFAULT_SWEEP_PERIOD_S * 1000}ms;
    display: block;
  }
  *{ box-sizing:border-box; }
  ha-card{
    background: radial-gradient(ellipse at center, #0a0f0d 0%, #04070a 65%);
    color:var(--text);
    font-family: var(--mono);
    padding: 24px 16px;
    overflow: hidden;
  }
  .console{
    display:flex; gap:24px; align-items:flex-start; justify-content:center;
    flex-wrap:wrap;
    container-type:inline-size;
  }
  .console.contacts-left .panel{ order:-1; }
  /* too narrow for the panel beside the radar: let it fall below instead of above */
  @container (max-width: 659px){
    .console.contacts-left .panel{ order:0; }
  }
  .console.contacts-bottom{ flex-direction:column; align-items:center; }
  .console.contacts-bottom .radar-col{ width:100%; }
  .console.contacts-none .panel{ display:none; }
  .radar-col{ display:flex; flex-direction:column; align-items:center; gap:10px; flex:1 1 320px; min-width:0; }
  .readout{
    display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 18px;
    width:min(var(--radar-max, 100%), 100%, var(--radar-fit, 9999px)); font-size:11px; letter-spacing:.08em;
    color:var(--soft); text-transform:uppercase;
  }
  .readout span b{ color: var(--green); font-weight:700; }
  .readout #dataAge.stale, .readout #transitReadout.stale{
    color: var(--emergency);
    animation: staleBlink 1.2s steps(2) infinite;
  }
  @keyframes staleBlink{ 50%{ opacity:.35; } }
  @media (prefers-reduced-motion: reduce){
    .readout #dataAge.stale, .readout #transitReadout.stale{ animation: none; }
  }

  .radar-wrap{
    position:relative;
    width:min(var(--radar-max, 100%), 100%, var(--radar-fit, 9999px)); aspect-ratio:1/1;
    padding:var(--rim-pad, 0px);
  }
  .radar-frame{
    position:relative;
    width:100%; aspect-ratio:1/1;
    border-radius:50%;
    background:#000;
    box-shadow:
      0 0 0 2px #0d1512,
      0 0 0 calc(12px + var(--rim-pad, 0px)) #101d18,
      0 0 0 calc(14px + var(--rim-pad, 0px)) #060a08,
      inset 0 0 50px rgba(0,0,0,.7),
      0 24px 60px rgba(0,0,0,.65);
    overflow:hidden;
  }
  #map{
    position:absolute; inset:0; width:100%; height:100%;
    filter: grayscale(.35) brightness(var(--map-brightness, ${DEFAULT_MAP_BRIGHTNESS})) sepia(.3) hue-rotate(var(--map-hue, 65deg)) saturate(2.6) contrast(1.1);
    background:#000;
  }
  /* the square map's own corners are cut off by the round scope, so tile
     credit and version sit in the wrap's free corners below the scope */
  .corner-note{
    position:absolute; bottom:0; max-width:40%;
    font-size:9px; line-height:1.2; letter-spacing:.04em;
    color:var(--muted); opacity:.75;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  }
  .corner-note[hidden]{ display:none; }
  .corner-note a{ color:var(--soft); }
  #attrNote{ left:0; }
  #versionNote{ right:0; }
  .debug{
    width:min(var(--radar-max, 100%), 100%, var(--radar-fit, 9999px));
    font-size:10px; line-height:1.45; letter-spacing:.02em;
    color:var(--soft); white-space:pre-wrap; word-break:break-word;
    border:1px dashed rgba(var(--accent-rgb),.35); border-radius:6px; padding:6px 8px;
  }
  .debug[hidden]{ display:none; }
  .debug b{ color:var(--green); font-weight:700; }

  .radar-tint{
    position:absolute; inset:0; border-radius:50%; pointer-events:none;
    background: radial-gradient(circle, rgba(var(--accent-rgb),.06), rgba(0,0,0,.4) 100%);
    mix-blend-mode: overlay;
  }
  .sweep{
    position:absolute; inset:0; border-radius:50%; pointer-events:none;
    /* glow tail sits BEHIND the leading edge (322-360deg) so blips light up
       exactly when the bright line passes them and fade afterwards.
       Rotation is driven from JS (the sweep-frame loop) so the visible beam
       and the blip "ping" share one clock — a CSS animation would start at an
       arbitrary phase relative to the JS timer. */
    background: conic-gradient(from 0deg, rgba(var(--accent-rgb),0) 0deg, rgba(var(--accent-rgb),0) 322deg, rgba(var(--accent-rgb),.6) 360deg);
    mix-blend-mode: screen;
    will-change: transform;
  }
  .sound-toggle{
    width:24px; height:24px; border-radius:50%;
    display:flex; align-items:center; justify-content:center;
    align-self:center; flex:0 0 auto;
    border:1px solid rgba(var(--accent-rgb),.35);
    background:rgba(0,0,0,.55); color:var(--muted); cursor:pointer;
    padding:0;
  }
  .sound-toggle svg{ width:13px; height:13px; fill:currentColor; }
  .sound-toggle:hover{ box-shadow:0 0 0 1px rgba(var(--accent-rgb),.5); }
  .sound-toggle.armed{ color:var(--green); border-color:rgba(var(--accent-rgb),.7); }
  .sound-toggle[hidden]{ display:none; }
  .bezel{ position:absolute; inset:0; pointer-events:none; }
  .bz-ring{ fill:none; stroke:rgba(var(--accent-rgb),.22); }
  .bz-tick{ stroke:rgba(var(--accent-rgb),.4); }
  .bz-txt{ fill:var(--soft); opacity:.55; }
  .bz-lbl{ fill:var(--muted); }
  .scanlines{
    position:absolute; inset:0; border-radius:50%; pointer-events:none;
    background: repeating-linear-gradient(to bottom, rgba(0,0,0,.16) 0px, rgba(0,0,0,.16) 1px, transparent 2px, transparent 3px);
    mix-blend-mode:multiply; opacity:.55;
  }
  .vignette{
    position:absolute; inset:0; border-radius:50%; pointer-events:none;
    background: radial-gradient(circle, transparent 52%, rgba(0,0,0,.6) 100%);
  }

  .blip-shape{
    width:0; height:0;
    border-left:5px solid transparent;
    border-right:5px solid transparent;
    border-bottom:12px solid var(--blip-color, var(--green));
    transform-origin: 50% 60%;
    transition: border-bottom-color .2s linear;
  }
  .blip-label{
    position:absolute; top:12px; left:8px; white-space:nowrap;
    font-size:9px; letter-spacing:.03em; color:var(--blip-color, var(--green));
    text-shadow: 0 0 4px rgba(0,0,0,.9);
  }
  .blip-shape.heli{
    width:9px; height:9px;
    border:2px solid var(--blip-color, var(--green));
    border-radius:50%;
    background:rgba(0,0,0,.35);
    transform-origin:50% 50%;
  }
  .blip-shape.ship{
    width:14px; height:14px; border:0;
    transform-origin:50% 50%;
  }
  .blip-shape.ship svg{ display:block; width:14px; height:14px; overflow:visible; }
  .blip-shape.ship .hull{ fill:var(--blip-color, var(--green)); }
  .blip-shape.ship .anchor{
    display:none; fill:none; stroke:var(--blip-color, var(--green));
    stroke-width:1.5; stroke-linecap:round;
  }
  .blip-shape.ship.moored .hull{ display:none; }
  .blip-shape.ship.moored .anchor{ display:inline; }
  .blip-shape.transit{
    width:14px; height:14px; border:0;
    transform-origin:50% 50%;
  }
  .blip-shape.transit svg{ display:block; width:14px; height:14px; overflow:visible; fill:var(--blip-color, var(--green)); }
  .blip-shape.friend{
    width:12px; height:12px; border:2px solid var(--blip-color, var(--green));
    border-radius:50%;
    background: radial-gradient(circle, var(--blip-color, var(--green)) 0 1.6px, rgba(0,0,0,.35) 2.2px);
    transform-origin:50% 50%;
  }
  .strike-icon{ pointer-events:none; }
  .strike{
    width:12px; height:12px; color:var(--strike-color, rgb(var(--strike-rgb)));
    filter: drop-shadow(0 0 3px var(--strike-color, rgb(var(--strike-rgb))));
  }
  .strike svg{ display:block; width:12px; height:12px; fill:currentColor; }
  @media (prefers-reduced-motion: no-preference){
    .strike.fresh{ animation: strikeFlash 1.6s ease-out; }
  }
  @keyframes strikeFlash{
    0%{ transform:scale(2.8); filter: drop-shadow(0 0 12px #fff) brightness(2.5); }
    100%{ transform:scale(1); }
  }
  .rim{ position:absolute; inset:0; pointer-events:none; }
  .rim-item{
    position:absolute; left:50%; top:50%; width:16px; height:16px;
    pointer-events:auto;
  }
  .rim-item[hidden]{ display:none; }
  .rim-item svg{ display:block; width:16px; height:16px; overflow:visible; }
  .rim-item.wind{ color:#e2efff; filter:drop-shadow(0 0 2px rgba(226,239,255,.55)); }
  .rim-item.wind svg{ fill:currentColor; stroke:currentColor; }
  .rim-item.sun{ color:#ffd23f; filter:drop-shadow(0 0 3px rgba(255,210,63,.7)); }
  .rim-item.sun svg{ fill:currentColor; stroke:currentColor; stroke-width:1.3; stroke-linecap:round; }
  /* civil twilight (0 to -6°): a low orange sun; below that a grey outline */
  .rim-item.sun.twilight{ color:#ff9a3c; filter:drop-shadow(0 0 2px rgba(255,154,60,.55)); }
  .rim-item.sun.below{ color:#a3abb3; filter:none; opacity:.6; }
  .rim-item.sun.below circle{ fill:none; }
  .rim-item.moon{ filter:drop-shadow(0 0 3px rgba(223,230,240,.6)); }
  .rim-item.moon .moon-dark{ fill:rgba(190,200,215,.12); stroke:rgba(223,230,240,.55); stroke-width:.6; }
  .rim-item.moon .moon-lit{ fill:#dfe6f0; }
  .rim-item.moon.below{ filter:none; opacity:.45; }
  /* the card's own tooltip for the rim icons: shows at once on hover and on
     tap (touch screens and the companion app have no hover tooltips) */
  .rim-item{ cursor:help; }
  .rim-tip{
    position:absolute; z-index:5; pointer-events:none;
    padding:3px 7px; border-radius:4px; white-space:nowrap;
    font-size:10px; letter-spacing:.03em; color:var(--text);
    background:rgba(0,0,0,.85); border:1px solid rgba(var(--accent-rgb),.45);
  }
  .rim-tip[hidden]{ display:none; }
  .rim-label{
    position:absolute; left:50%; top:50%; white-space:nowrap;
    font-size:9px; letter-spacing:.04em; color:#e2efff;
    text-shadow:0 0 3px rgba(0,0,0,.9);
  }
  .blip-tag{
    display:none; position:absolute; left:16px; top:-16px;
    padding:2px 6px; white-space:nowrap;
    font-size:8.5px; line-height:1.4; color:var(--blip-color, var(--green));
    background:rgba(0,0,0,.72);
    border:1px solid rgba(var(--selected-rgb),.5);
  }
  .blip-tag::before{
    content:''; position:absolute; left:-8px; top:50%;
    width:8px; height:1px; background:rgba(var(--selected-rgb),.5);
  }
  .blip-icon.selected .blip-tag{ display:block; }
  .blip-icon.selected .blip-label{ display:none; }
  .blip-icon.alert::after{
    content:''; position:absolute; inset:-7px; border-radius:50%;
    border:1px solid var(--blip-color, var(--green));
    animation: blipPulse 1.3s ease-out infinite;
    pointer-events:none;
  }
  @keyframes blipPulse{
    0%{ transform:scale(.35); opacity:1; }
    100%{ transform:scale(1.4); opacity:0; }
  }
  @media (prefers-reduced-motion: no-preference){
    ha-card.boot .bezel, ha-card.boot .rim{ animation: bootFade 1.6s ease-out both; }
    ha-card.boot #map{ animation: bootFade 2.4s ease-out both; }
    ha-card.boot .sweep{ animation: bootFade 2s ease-out both; }
    ha-card.boot .panel, ha-card.boot .readout{ animation: bootFade 1.2s ease-out both; }
  }
  @keyframes bootFade{ from{ opacity:0; } }

  .panel{
    width:300px; max-width:100%;
    background: linear-gradient(180deg, rgba(10,20,16,.92), rgba(6,12,10,.92));
    border:1px solid rgba(var(--accent-rgb),.25);
    border-radius:10px;
    padding:14px 14px 8px;
  }
  .panel h2{
    font-size:11px; letter-spacing:.16em; text-transform:uppercase;
    color:var(--green); margin:0 0 10px; font-weight:700;
  }
  .panel h2 small{ color:var(--muted); text-transform:none; letter-spacing:0; display:block; margin-top:2px; font-size:10px;}
  .contact-list{ list-style:none; margin:0; padding:0; max-height:420px; overflow:auto; }
  /* beside the scope, the panel may grow to the scope column's height and
     scroll inside it (--panel-max is measured in JS) */
  .panel{ display:flex; flex-direction:column; box-sizing:border-box; }
  .panel > *{ flex:none; }
  .panel.beside{ max-height:var(--panel-max, none); }
  .panel.beside .contact-list{ max-height:none; flex:1 1 auto; min-height:60px; }
  .filters{ display:flex; flex-wrap:wrap; gap:4px; margin:-2px 0 10px; }
  .filters[hidden]{ display:none; }
  .filter-chip{
    all:unset; cursor:pointer; font-family:var(--mono); font-size:9.5px; letter-spacing:.08em;
    padding:2px 7px; border-radius:9px; color:var(--green);
    border:1px solid rgba(var(--accent-rgb),.45); background:rgba(var(--accent-rgb),.12);
  }
  .filter-chip.off{
    color:var(--muted); border-color:rgba(var(--accent-rgb),.18); background:transparent;
    text-decoration:line-through;
  }
  .filter-chip:focus-visible{ box-shadow:0 0 0 1px rgba(var(--accent-rgb),.6); }
  .contact-row{
    all:unset;
    display:block; width:100%;
    padding:7px 6px; border-radius:6px; cursor:pointer;
    font-family:var(--mono); font-size:11px; color:var(--text);
  }
  .contact-main{
    display:grid; grid-template-columns: 1fr 46px 44px 46px; gap:4px;
  }
  .contact-sub{
    margin-top:2px; font-size:9.5px; color:var(--muted); letter-spacing:.02em;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  }
  .contact-row.selected .contact-sub{ color: rgba(var(--selected-rgb),.75); }
  .contact-row.emergency{ color: var(--emergency); }
  .contact-row.lost{ opacity:.45; }
  .contact-row.emergency .cs::after{ content:' ⚠'; }
  .contact-row.emergency .contact-sub{ color: rgba(255,90,90,.7); }
  .contact-photo{ margin-top:8px; }
  .contact-photo img{
    display:block; width:100%; max-height:180px; object-fit:cover;
    border-radius:6px;
    border:1px solid rgba(var(--accent-rgb),.25);
  }
  .contact-row:hover, .contact-row:focus-visible{
    background: rgba(var(--accent-rgb),.12);
    box-shadow: 0 0 0 1px rgba(var(--accent-rgb),.4) inset;
    outline:none;
  }
  .contact-row.selected{
    background: rgba(var(--selected-rgb),.14);
    color: rgb(var(--selected-rgb));
    box-shadow: 0 0 0 1px rgba(var(--selected-rgb),.4) inset;
  }
  .contact-row .cs{ font-weight:700; }
  .contact-head{
    display:grid; grid-template-columns: 1fr 46px 44px 46px; gap:4px;
    padding:0 6px 6px; font-size:9px; letter-spacing:.08em; color:var(--muted); text-transform:uppercase;
  }
  .warning{
    padding:12px; font-size:12px; color:var(--amber);
  }
`;

function toRad(d) { return d * Math.PI / 180; }

// ---- Visual config editor (rendered by HA's card editor dialog via ha-form) ----

// Grouped in collapsible sections (flatten: the options stay top-level in
// the card config). Every option is here except none.
const edSelect = (opts) => ({ select: { mode: 'dropdown', options: opts.map((v) => ({ value: v, label: v })) } });
const edBox = (min, max, step) => ({ number: { min, max, step, mode: 'box' } });
const edGroup = (name, schema, expanded = false) => ({ type: 'expandable', name, flatten: true, expanded, title: EDITOR_GROUPS[name], schema });
const EDITOR_GROUPS = {
  g_source: 'Aircraft and scope area',
  g_ships: 'Ships (AIS)',
  g_transit: 'Public transport (Trafiklab)',
  g_lightning: 'Lightning',
  g_extras: 'Friends, weather, sun and moon',
  g_contacts: 'Contacts panel',
  g_motion: 'Blips, motion and trails',
  g_alerts: 'Alerts',
  g_look: 'Look',
  g_size: 'Size',
  g_tiles: 'Map tiles',
  g_debug: 'Troubleshooting',
};
const EDITOR_SCHEMA = [
  edGroup('g_source', [
    { name: 'entity', selector: { entity: { domain: 'sensor' } } },
    { name: 'radius_km', selector: edBox(1, 500, 1) },
    { name: 'latitude', selector: { number: { min: -90, max: 90, step: 'any', mode: 'box' } } },
    { name: 'longitude', selector: { number: { min: -180, max: 180, step: 'any', mode: 'box' } } },
    { name: 'site_label', selector: { text: {} } },
  ], true),
  edGroup('g_ships', [
    { name: 'ais_source', selector: { text: {} } },
    { name: 'stationary_ships', selector: edSelect(STATIONARY_MODES) },
    { name: 'stationary_speed', selector: { number: { min: 0, max: 5, step: 0.1, mode: 'box' } } },
  ]),
  edGroup('g_transit', [
    { name: 'transit_source', selector: { text: {} } },
    { name: 'transit_trails', selector: { boolean: {} } },
  ]),
  edGroup('g_lightning', [
    { name: 'lightning_source', selector: { text: {} } },
    { name: 'lightning_max_age', selector: edBox(1, 1440, 1) },
  ]),
  edGroup('g_extras', [
    { name: 'friendly_entities', selector: { entity: { multiple: true, domain: ['person', 'device_tracker'] } } },
    { name: 'weather_entity', selector: { entity: { domain: 'weather' } } },
    { name: 'show_sun', selector: { boolean: {} } },
    { name: 'show_moon', selector: { boolean: {} } },
  ]),
  edGroup('g_contacts', [
    { name: 'contacts_position', selector: edSelect(CONTACTS_POSITIONS) },
    { name: 'show_filters', selector: { boolean: {} } },
    { name: 'show_details', selector: { boolean: {} } },
    { name: 'show_photo', selector: { boolean: {} } },
    { name: 'speed_unit', selector: edSelect(SPEED_UNITS) },
    { name: 'altitude_unit', selector: edSelect(ALTITUDE_UNITS) },
  ]),
  edGroup('g_motion', [
    { name: 'smooth_motion', selector: { boolean: {} } },
    { name: 'trail_style', selector: edSelect(TRAIL_STYLES) },
    { name: 'trail_length', selector: edBox(1, 500, 1) },
    { name: 'linger_time', selector: edBox(0, 300, 5) },
  ]),
  edGroup('g_alerts', [
    { name: 'alert_distance_km', selector: edBox(0, 200, 1) },
    { name: 'sound_alerts', selector: edSelect(SOUND_MODES) },
    { name: 'stale_after', selector: edBox(0, 3600, 10) },
  ]),
  edGroup('g_look', [
    { name: 'theme', selector: edSelect(Object.keys(THEMES)) },
    { name: 'type_colors', selector: { boolean: {} } },
    { name: 'map_brightness', selector: { number: { min: 0.1, max: 1.5, step: 0.05, mode: 'slider' } } },
    { name: 'sweep_period', selector: { number: { min: 1, max: 20, step: 0.5, mode: 'slider' } } },
    { name: 'show_ring_labels', selector: { boolean: {} } },
    { name: 'startup_animation', selector: { boolean: {} } },
    { name: 'show_version', selector: { boolean: {} } },
  ]),
  edGroup('g_size', [
    { name: 'max_diameter', selector: edBox(0, 2000, 10) },
    { name: 'fit_height', selector: { boolean: {} } },
    { name: 'height_offset', selector: edBox(0, 600, 10) },
  ]),
  edGroup('g_tiles', [
    { name: 'tile_url', selector: { text: {} } },
    { name: 'tile_attribution', selector: { text: {} } },
    { name: 'tile_subdomains', selector: { text: {} } },
  ]),
  edGroup('g_debug', [
    { name: 'debug', selector: { boolean: {} } },
  ]),
];

const EDITOR_LABELS = {
  entity: 'Aircraft: FR24 current-in-area sensor (empty = no aircraft)',
  transit_source: 'Public transport: source (trafiklab_vehicles, empty = off)',
  transit_trails: 'Trails behind public-transport vehicles',
  show_filters: 'Toggle buttons per traffic type in the panel',
  type_colors: 'A slightly different colour per traffic type',
  tile_url: 'Tile URL template (empty = Esri dark gray)',
  tile_attribution: 'Tile credit shown below the scope',
  tile_subdomains: 'Tile subdomains (for {s} in the URL)',
  radius_km: 'Radius (km), match your FR24 integration',
  contacts_position: 'Contacts panel position',
  theme: 'Color theme',
  show_details: 'Show aircraft details in contacts (model, route…)',
  show_photo: 'Show aircraft photo for selected contact',
  smooth_motion: 'Smooth blip motion between updates',
  trail_style: 'Trail style (line or phosphor dots)',
  show_ring_labels: 'Show km labels on range rings',
  startup_animation: 'Play startup animation',
  alert_distance_km: 'Proximity alert distance (km, 0 = off)',
  linger_time: 'Keep lost contacts for (seconds, 0 = remove instantly)',
  sound_alerts: 'Sound alerts (synthesized pings)',
  stale_after: 'Warn when data is older than (seconds, 0 = off)',
  speed_unit: 'Speed unit (kts or kmh)',
  altitude_unit: 'Altitude unit (ft or m)',
  ais_source: 'Ships: AIS source (e.g. live_track_ships, empty = no ships)',
  stationary_ships: 'Anchored/moored ships (show, dim or hide)',
  stationary_speed: 'Ship counts as stationary below (knots)',
  lightning_source: 'Lightning: source (e.g. blitzortung, empty = off)',
  lightning_max_age: 'Keep lightning strikes for (minutes)',
  friendly_entities: 'Friendly blips: people / vehicles to show',
  weather_entity: 'Weather entity (wind + temperature)',
  show_sun: 'Show sun direction on the bezel',
  show_moon: 'Show moon direction and phase on the bezel',
  show_version: 'Show card version (small, below the scope)',
  debug: 'Show diagnostics panel (troubleshooting)',
  map_brightness: 'Map brightness',
  sweep_period: 'Sweep period (seconds)',
  trail_length: 'Trail length (positions)',
  max_diameter: 'Max scope diameter (px, 0 = fill the column)',
  fit_height: 'Fit scope to screen height',
  height_offset: 'Height offset (px reserved for header etc.)',
  site_label: 'Site label (top-left readout)',
  latitude: 'Latitude (defaults to HA home)',
  longitude: 'Longitude (defaults to HA home)',
};

const EDITOR_DEFAULTS = {
  radius_km: DEFAULT_RADIUS_KM,
  contacts_position: 'right',
  map_brightness: DEFAULT_MAP_BRIGHTNESS,
  sweep_period: DEFAULT_SWEEP_PERIOD_S,
  trail_length: DEFAULT_TRAIL_LENGTH,
  max_diameter: 0,
  fit_height: true,
  height_offset: DEFAULT_HEIGHT_OFFSET,
  show_details: true,
  theme: 'green',
  trail_style: 'line',
  smooth_motion: true,
  show_ring_labels: true,
  startup_animation: true,
  show_photo: true,
  alert_distance_km: 0,
  linger_time: 45,
  sound_alerts: 'none',
  stale_after: 120,
  speed_unit: 'kts',
  altitude_unit: 'ft',
  stationary_ships: 'dim',
  stationary_speed: DEFAULT_STATIONARY_SPEED_KTS,
  lightning_max_age: DEFAULT_LIGHTNING_MAX_AGE_MIN,
  show_sun: false,
  show_moon: false,
  show_version: true,
  show_filters: true,
  transit_trails: false,
  type_colors: false,
};

class FlightradarRadarCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.computeLabel = (schema) => schema.title || EDITOR_LABELS[schema.name] || schema.name;
      this._form.addEventListener('value-changed', (ev) => {
        ev.stopPropagation();
        const value = ev.detail.value || {};
        const config = {};
        for (const [k, v] of Object.entries(value)) {
          if (v !== '' && v != null) config[k] = v;
        }
        this.dispatchEvent(new CustomEvent('config-changed', {
          detail: { config }, bubbles: true, composed: true,
        }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = EDITOR_SCHEMA;
    this._form.data = { ...EDITOR_DEFAULTS, ...this._config };
  }
}

customElements.define('flightradar-radar-card-editor', FlightradarRadarCardEditor);

class FlightradarRadarCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._map = null;
    this._boundary = null;
    this._aircraft = new Map(); // icao24 -> { data, x, y, trail, lastSweep, marker, poly }
    this._selectedId = null;
    this._pendingFlights = null;
    this._connected = false;
    this._rafId = null;
    this._clockTimer = null;
    this._resizeObserver = null;
    this._lastStateObj = null;
    this._lastDataTs = null;
    this._lastFlightCount = 0;
    this._lastSweepAngle = 0;
    this._sweepMs = DEFAULT_SWEEP_PERIOD_S * 1000;
    this._anonSeq = 1;
    this._audioCtx = null;
    this._initialSyncDone = false;
    try {
      this._soundArmed = localStorage.getItem(SOUND_STORAGE_KEY) === '1';
    } catch (e) {
      this._soundArmed = false;
    }
    this._sweepEl = null;
    this._reduceMotion = typeof matchMedia === 'function'
      && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._colors = {
      accent: `rgb(${THEMES.green.accentRgb})`,
      selected: `rgb(${THEMES.green.selectedRgb})`,
      emergency: '#ff5a5a',
      friend: `rgb(${THEMES.green.friendRgb})`,
    };
    this._strikes = new Map(); // geo_location entity id -> { time, dist, marker }
    this._hidden = new Set(); // traffic types switched off with the panel toggles
    this._seenModes = new Set(); // public-transport modes seen, for the toggles
  }

  // ---- Traffic-type toggles (panel buttons, remembered per browser) ----

  _hiddenKey() {
    const cfg = this._config;
    return `flightradar-radar-card:hidden:${[cfg.entity, cfg.ais_source, cfg.transit_source,
      cfg.lightning_source, cfg.friendly_entities.join(',')].join('|')}`;
  }

  _loadHidden() {
    try {
      const raw = localStorage.getItem(this._hiddenKey());
      this._hidden = new Set(raw ? JSON.parse(raw) : []);
    } catch (e) {
      this._hidden = new Set();
    }
  }

  _filterKey(ac) {
    if (ac.kind === 'transit') return ac.mode === 'unknown' ? 'other' : ac.mode;
    return ac.kind === 'friend' ? 'own' : ac.kind;
  }

  // the colour a contact is drawn in (before selection / emergency)
  _typeColor(ac) {
    if (ac.kind === 'friend') return this._colors.friend;
    return (this._typeColors && this._typeColors[this._filterKey(ac)]) || this._colors.accent;
  }

  _isHidden(ac) {
    return this._hidden.size > 0 && this._hidden.has(this._filterKey(ac));
  }

  _renderFilters() {
    const el = this.shadowRoot && this.shadowRoot.getElementById('filters');
    const cfg = this._config;
    if (!el || !cfg) return;
    const chips = [];
    if (cfg.entity) chips.push(['air', 'AIR']);
    if (cfg.ais_source) chips.push(['sea', 'SEA']);
    if (cfg.transit_source) {
      for (const m of TRANSIT_FILTER_ORDER) if (this._seenModes.has(m)) chips.push([m, TRANSIT_MODE_TEXT[m]]);
    }
    if (cfg.friendly_entities.length) chips.push(['own', 'OWN']);
    if (cfg.lightning_source) chips.push(['lightning', '⚡']);
    const show = cfg.show_filters && chips.length > 1;
    const sig = show ? chips.map(([k]) => `${k}${this._hidden.has(k) ? '-' : '+'}`).join(' ')
      + JSON.stringify(this._typeColors || {}) : '';
    el.hidden = !show;
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;
    el.textContent = '';
    for (const [key, label] of chips) {
      if (!show) break;
      const b = document.createElement('button');
      const off = this._hidden.has(key);
      b.className = `filter-chip${off ? ' off' : ''}`;
      const chipCol = key === 'own' ? (this._typeColors && this._typeColors.own)
        : key === 'lightning' ? (this._typeColors && this._typeColors.lightning) : this._typeColors && this._typeColors[key];
      if (chipCol && !off) { b.style.color = chipCol; b.style.borderColor = chipCol; }
      b.textContent = label;
      b.title = `${off ? 'Show' : 'Hide'} ${key === 'lightning' ? 'lightning' : label.toLowerCase()}`;
      b.setAttribute('aria-pressed', String(!off));
      b.addEventListener('click', () => this._toggleHidden(key));
      el.appendChild(b);
    }
  }

  _toggleHidden(key) {
    if (this._hidden.has(key)) this._hidden.delete(key); else this._hidden.add(key);
    try {
      localStorage.setItem(this._hiddenKey(), JSON.stringify([...this._hidden]));
    } catch (e) { /* private mode: the toggle lasts until reload */ }
    const sel = this._aircraft.get(this._selectedId);
    if (sel && this._isHidden(sel)) this._selectedId = null;
    for (const ac of this._aircraft.values()) if (ac.dots) this._refreshTrailDots(ac);
    this._updateStrikes();
    this._renderContacts(); // also redraws the toggles
  }

  // ---- Lovelace API ----

  static getConfigElement() {
    return document.createElement('flightradar-radar-card-editor');
  }

  static getStubConfig(hass) {
    const states = hass?.states || {};
    const entity = Object.keys(states).find((id) => id.startsWith('sensor.flightradar24'));
    if (!entity) {
      // no FR24 but Trafiklab: a public-transport scope with the area's radius
      const area = Object.keys(states).find((id) => id.startsWith('sensor.') && isTransitAreaState(states[id]));
      if (area) {
        return {
          ...EDITOR_DEFAULTS,
          transit_source: TRANSIT_SOURCE,
          radius_km: num(states[area].attributes.radius_km) || DEFAULT_RADIUS_KM,
          speed_unit: 'kmh',
        };
      }
    }
    return {
      entity: entity || 'sensor.flightradar24_current_in_area',
      ...EDITOR_DEFAULTS,
    };
  }

  setConfig(config) {
    const friends = config && config.friendly_entities;
    if (!config || (!config.entity && !config.transit_source && !config.transit_entity && !config.ais_source
      && !config.lightning_source && !(Array.isArray(friends) ? friends.length : friends))) {
      throw new Error('flightradar-radar-card: "entity" is required (e.g. sensor.flightradar24_current_in_area), or at least one of "ais_source", "transit_source", "lightning_source", "friendly_entities"');
    }
    this._rawConfig = config;
    let entity = config.entity ? String(config.entity) : '';
    let transitSource = config.transit_source ? String(config.transit_source).trim() : '';
    // older names (v1.5.0): transit_entity, or a Trafiklab area sensor as
    // entity (by its usual id here, by its attributes once hass is in)
    if (!transitSource && config.transit_entity) transitSource = TRANSIT_SOURCE;
    if (entity && (TRANSIT_AREA_RE.test(entity) || (this._transitAreaIds && this._transitAreaIds.has(entity)))) {
      transitSource = transitSource || TRANSIT_SOURCE;
      entity = '';
    }
    if (config.radius_km != null && !(Number(config.radius_km) > 0)) {
      throw new Error('flightradar-radar-card: "radius_km" must be a positive number');
    }
    if (config.contacts_position != null && !CONTACTS_POSITIONS.includes(config.contacts_position)) {
      throw new Error(`flightradar-radar-card: "contacts_position" must be one of ${CONTACTS_POSITIONS.join(', ')}`);
    }
    if (config.theme != null && !THEMES[config.theme]) {
      throw new Error(`flightradar-radar-card: "theme" must be one of ${Object.keys(THEMES).join(', ')}`);
    }
    if (config.trail_style != null && !TRAIL_STYLES.includes(config.trail_style)) {
      throw new Error(`flightradar-radar-card: "trail_style" must be one of ${TRAIL_STYLES.join(', ')}`);
    }
    if (config.sound_alerts != null && !SOUND_MODES.includes(config.sound_alerts)) {
      throw new Error(`flightradar-radar-card: "sound_alerts" must be one of ${SOUND_MODES.join(', ')}`);
    }
    if (config.speed_unit != null && !SPEED_UNITS.includes(config.speed_unit)) {
      throw new Error(`flightradar-radar-card: "speed_unit" must be one of ${SPEED_UNITS.join(', ')}`);
    }
    if (config.altitude_unit != null && !ALTITUDE_UNITS.includes(config.altitude_unit)) {
      throw new Error(`flightradar-radar-card: "altitude_unit" must be one of ${ALTITUDE_UNITS.join(', ')}`);
    }
    if (config.stationary_ships != null && !STATIONARY_MODES.includes(config.stationary_ships)) {
      throw new Error(`flightradar-radar-card: "stationary_ships" must be one of ${STATIONARY_MODES.join(', ')}`);
    }
    this._config = {
      ...config,
      entity,
      transit_source: transitSource,
      transit_trails: config.transit_trails === true,
      show_filters: config.show_filters !== false,
      radius_km: config.radius_km != null ? Number(config.radius_km) : DEFAULT_RADIUS_KM,
      contacts_position: config.contacts_position || 'right',
      map_brightness: config.map_brightness != null ? Number(config.map_brightness) : DEFAULT_MAP_BRIGHTNESS,
      sweep_period: Number(config.sweep_period) > 0 ? Number(config.sweep_period) : DEFAULT_SWEEP_PERIOD_S,
      trail_length: Number(config.trail_length) > 0 ? Math.round(Number(config.trail_length)) : DEFAULT_TRAIL_LENGTH,
      max_diameter: Number(config.max_diameter) > 0 ? Number(config.max_diameter) : 0,
      fit_height: config.fit_height !== false,
      height_offset: Number(config.height_offset) >= 0 ? Number(config.height_offset) : DEFAULT_HEIGHT_OFFSET,
      show_details: config.show_details !== false,
      theme: config.theme || 'green',
      trail_style: config.trail_style || 'line',
      smooth_motion: config.smooth_motion !== false,
      show_ring_labels: config.show_ring_labels !== false,
      startup_animation: config.startup_animation !== false,
      show_photo: config.show_photo !== false,
      alert_distance_km: Number(config.alert_distance_km) > 0 ? Number(config.alert_distance_km) : 0,
      linger_time: Number(config.linger_time) >= 0 ? Number(config.linger_time) : 45,
      sound_alerts: config.sound_alerts || 'none',
      stale_after: Number(config.stale_after) >= 0 ? Number(config.stale_after) : 120,
      speed_unit: config.speed_unit || 'kts',
      altitude_unit: config.altitude_unit || 'ft',
      tile_url: config.tile_url || DEFAULT_TILE_URL,
      tile_attribution: config.tile_attribution != null ? config.tile_attribution
        : (config.tile_url ? '' : DEFAULT_TILE_ATTRIBUTION),
      tile_subdomains: config.tile_subdomains || 'abc',
      debug: config.debug === true,
      show_version: config.show_version !== false,
      ais_source: config.ais_source ? String(config.ais_source).trim() : '',
      stationary_ships: config.stationary_ships || 'dim',
      stationary_speed: Number(config.stationary_speed) >= 0 ? Number(config.stationary_speed) : DEFAULT_STATIONARY_SPEED_KTS,
      lightning_source: config.lightning_source ? String(config.lightning_source).trim() : '',
      lightning_max_age: Number(config.lightning_max_age) > 0 ? Number(config.lightning_max_age) : DEFAULT_LIGHTNING_MAX_AGE_MIN,
      friendly_entities: (Array.isArray(friends) ? friends : (friends ? [friends] : [])).map(String),
      weather_entity: config.weather_entity ? String(config.weather_entity) : '',
      show_sun: config.show_sun === true,
      show_moon: config.show_moon === true,
      type_colors: config.type_colors === true,
      colors: config.colors && typeof config.colors === 'object' && !Array.isArray(config.colors) ? config.colors : {},
    };
    this._sweepMs = this._config.sweep_period * 1000;
    this._loadHidden();
    this._applyConfigStyles();
    // Config edits can change center/radius: rebuild the map on next opportunity.
    if (this._map) {
      this._destroyMap();
      this._tryInitMap();
    }
  }

  // Tile credit (bottom left) and card version (bottom right) in the free
  // corners of the square around the round scope.
  _renderNotes() {
    const root = this.shadowRoot;
    const cfg = this._config;
    const attr = root && root.getElementById('attrNote');
    const ver = root && root.getElementById('versionNote');
    if (!attr || !ver || !cfg) return;
    attr.replaceChildren(creditNodes(cfg.tile_attribution));
    attr.hidden = !cfg.tile_attribution;
    ver.textContent = `v${CARD_VERSION}`;
    ver.title = `Flightradar Radar Card v${CARD_VERSION}`;
    ver.hidden = !cfg.show_version;
  }

  _applyConfigStyles() {
    this._renderNotes();
    const cfg = this._config;
    const th = THEMES[cfg.theme] || THEMES.green;
    this._colors = {
      accent: `rgb(${th.accentRgb})`,
      selected: `rgb(${th.selectedRgb})`,
      emergency: '#ff5a5a',
      friend: `rgb(${th.friendRgb})`,
    };
    // per-type colours (type_colors and/or colors), keyed like the toggles
    this._typeColors = {};
    if (cfg.type_colors) {
      const acc = th.accentRgb.split(',').map(Number);
      for (const [k, rgb] of Object.entries(TYPE_PALETTE)) {
        this._typeColors[k] = `rgb(${rgb.map((v, i) => Math.round(v * 0.7 + acc[i] * 0.3)).join(',')})`;
      }
    }
    for (const k of COLOR_KEYS) {
      const c = cssColor(cfg.colors[k]);
      if (c) this._typeColors[k] = c;
    }
    if (this._typeColors.own) this._colors.friend = this._typeColors.own;
    this.style.setProperty('--accent-rgb', th.accentRgb);
    this.style.setProperty('--friend-rgb', th.friendRgb);
    this.style.setProperty('--strike-rgb', th.strikeRgb);
    if (this._typeColors.lightning) {
      this.style.setProperty('--strike-color', this._typeColors.lightning);
    } else {
      this.style.removeProperty('--strike-color');
    }
    this.style.setProperty('--selected-rgb', th.selectedRgb);
    this.style.setProperty('--text', th.text);
    this.style.setProperty('--muted', th.muted);
    this.style.setProperty('--soft', th.soft);
    this.style.setProperty('--map-hue', th.mapHue);
    this.style.setProperty('--sweep-period', `${this._sweepMs}ms`);
    this.style.setProperty('--map-brightness', String(cfg.map_brightness));
    if (this._rimEnabled()) {
      this.style.setProperty('--rim-pad', `${RIM_PAD_PX}px`);
    } else {
      this.style.removeProperty('--rim-pad');
    }
    if (cfg.max_diameter) {
      this.style.setProperty('--radar-max', `${cfg.max_diameter}px`);
    } else {
      this.style.removeProperty('--radar-max');
    }
    this._updateFitHeight();
    const consoleEl = this.shadowRoot && this.shadowRoot.querySelector('.console');
    if (consoleEl) {
      consoleEl.className = `console contacts-${cfg.contacts_position}`;
    }
    const headId = this.shadowRoot && this.shadowRoot.getElementById('headId');
    const headAlt = this.shadowRoot && this.shadowRoot.getElementById('headAlt');
    if (headId && headAlt) {
      // ships have no altitude: that column shows their course instead, and
      // friendly blips show where they are (home / away / zone)
      // (public transport shows its mode there)
      // [on, id header, column header alone, short form when combined]
      const active = [
        [!!cfg.entity, 'Flight', 'Alt', 'Alt'],
        [!!cfg.ais_source, 'Vessel', 'Crs', 'Crs'],
        [!!cfg.transit_source, 'Line', 'Type', 'Typ'],
        [cfg.friendly_entities.length > 0, 'Name', 'Where', ''],
      ].filter(([on]) => on);
      headId.textContent = active.length > 1 ? 'Contact' : (active[0] ? active[0][1] : 'Flight');
      // the column is narrow: two short forms at most, friends' "where" left
      // out once anything else shares it
      const shorts = active.map((k) => k[3]).filter(Boolean).slice(0, 2);
      headAlt.textContent = active.length === 1 ? active[0][2] : (shorts.join('/') || 'Where');
    }
    // bezel content depends on radius (ring labels) — rebuild it when config changes
    if (this.shadowRoot && this.shadowRoot.getElementById('bezel')) {
      this._buildBezel();
    }
    this._updateSoundToggle();
    this._updateTransitReadout();
    this._renderFilters();
    this._layoutPanel();
  }

  // ---- Sound alerts (Web Audio synthesized pings, no audio files) ----

  _ensureAudio() {
    if (!this._audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this._audioCtx = new Ctx();
    }
    return this._audioCtx;
  }

  _playTone(freqStart, freqEnd, dur, delay = 0, vol = 0.2, type = 'sine') {
    const ctx = this._audioCtx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _playPing(kind) {
    if (!this._soundArmed || !this._config) return;
    const mode = this._config.sound_alerts;
    if (mode === 'none') return;
    if (kind === 'contact' && mode !== 'new_contact' && mode !== 'all') return;
    if ((kind === 'proximity' || kind === 'thunder') && mode !== 'proximity' && mode !== 'all') return;
    // emergency plays in every non-'none' mode
    const ctx = this._ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (kind === 'contact') {
      this._playTone(1150, 580, 0.5);
    } else if (kind === 'proximity') {
      this._playTone(1400, 900, 0.18);
      this._playTone(1400, 900, 0.18, 0.24);
    } else if (kind === 'thunder') {
      // low rumble; laptop/tablet speakers roll off below ~150 Hz, so it
      // starts higher than real thunder
      this._playTone(260, 55, 1.2, 0, 0.3, 'triangle');
      this._playTone(150, 40, 1.5, 0.12, 0.18, 'sawtooth');
    } else if (kind === 'emergency') {
      this._playTone(950, 940, 0.16, 0, 0.22, 'triangle');
      this._playTone(640, 630, 0.16, 0.2, 0.22, 'triangle');
      this._playTone(950, 940, 0.16, 0.4, 0.22, 'triangle');
      this._playTone(640, 630, 0.16, 0.6, 0.22, 'triangle');
    }
  }

  _setSoundArmed(armed) {
    this._soundArmed = armed;
    try { localStorage.setItem(SOUND_STORAGE_KEY, armed ? '1' : '0'); } catch (e) { /* private mode */ }
    this._updateSoundToggle();
    if (armed) {
      const ctx = this._ensureAudio();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      // confirmation ping doubles as an "audio actually works" check
      this._playTone(900, 550, 0.3);
    }
  }

  _updateSoundToggle() {
    const btn = this.shadowRoot && this.shadowRoot.getElementById('soundToggle');
    if (!btn) return;
    const enabled = this._config && this._config.sound_alerts !== 'none';
    btn.hidden = !enabled;
    if (!enabled) return;
    btn.classList.toggle('armed', this._soundArmed);
    btn.innerHTML = this._soundArmed ? SPEAKER_ON_SVG : SPEAKER_OFF_SVG;
    btn.title = this._soundArmed ? 'Sound alerts on — click to mute' : 'Sound alerts muted — click to enable';
  }

  // Pixel-based height cap: 100dvh is unsupported in older Android WebViews
  // (HA companion app on wall tablets), so measure the viewport in JS instead.
  _updateFitHeight() {
    const cfg = this._config;
    if (!cfg || !cfg.fit_height) {
      this.style.removeProperty('--radar-fit');
      this._layoutPanel();
      return;
    }
    // the diagnostics panel sits above the scope: leave room for it
    const dbg = this.shadowRoot && this.shadowRoot.getElementById('debugReadout');
    const dbgH = dbg && !dbg.hidden ? dbg.offsetHeight + 8 : 0;
    const h = window.innerHeight - cfg.height_offset - dbgH;
    if (h > 100) this.style.setProperty('--radar-fit', `${h}px`);
    this._layoutPanel();
  }

  // Beside the scope, the contacts panel may be as tall as the scope column
  // (then its list scrolls); below it, the list keeps its own cap.
  _layoutPanel() {
    const root = this.shadowRoot;
    const cfg = this._config;
    const panel = root && root.querySelector('.panel');
    const col = root && root.querySelector('.radar-col');
    if (!panel || !col || !cfg) return;
    const beside = (cfg.contacts_position === 'right' || cfg.contacts_position === 'left')
      && col.offsetHeight > 0 && Math.abs(panel.offsetTop - col.offsetTop) < 4;
    panel.classList.toggle('beside', beside);
    if (beside) this.style.setProperty('--panel-max', `${col.offsetHeight}px`);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;

    const cfg = this._config;
    // older config with a renamed Trafiklab area sensor as entity: recognise
    // it by its attributes and read public transport instead
    if (cfg.entity && isTransitAreaState(hass.states[cfg.entity])) {
      (this._transitAreaIds || (this._transitAreaIds = new Set())).add(cfg.entity);
      this.setConfig(this._rawConfig);
      this.hass = hass; // once more, now as the transit source
      return;
    }
    this._tryInitMap();
    if (this._config.entity) this._ingestFlights(hass);
    this._ingestOverlays(hass);
  }

  // readout: vehicles on the scope, or OFFLINE / ERROR from the Trafiklab
  // area sensors (found by themselves, like the vehicles)
  _updateTransitReadout() {
    const root = this.shadowRoot;
    const wrap = root && root.getElementById('transitWrap');
    const out = root && root.getElementById('transitReadout');
    if (!wrap || !out) return;
    const cfg = this._config;
    wrap.hidden = !(cfg && cfg.transit_source);
    if (wrap.hidden) return;
    let n = 0;
    for (const ac of this._aircraft.values()) if (ac.kind === 'transit' && !ac.lostAt) n++;
    const areas = cfg.transit_source === TRANSIT_SOURCE ? (this._transitAreas || []) : [];
    const down = areas.length > 0 && areas.every((st) => st.state === 'unavailable' || st.state === 'unknown');
    const err = areas.find((st) => st.attributes && st.attributes.last_error);
    out.textContent = down ? 'OFFLINE' : err ? `${n} · ERROR` : String(n);
    out.classList.toggle('stale', down || !!err);
    wrap.title = err ? String(err.attributes.last_error) : down ? 'The Trafiklab area sensor is unavailable' : '';
  }

  // everything besides FR24: ships, lightning, transit, friendly blips, weather/sun
  _ingestOverlays(hass) {
    const cfg = this._config;
    if (cfg.ais_source || cfg.lightning_source || cfg.transit_source) this._ingestGeo(hass);
    if (cfg.friendly_entities.length) this._ingestFriends(hass);
    if (cfg.weather_entity || cfg.show_sun) this._updateEnv(hass);
  }

  _ingestFlights(hass) {
    const stateObj = hass.states[this._config.entity];
    if (!stateObj) {
      this._showWarning(`Entity not found: ${this._config.entity}`);
      return;
    }
    this._clearWarning();
    if (stateObj === this._lastStateObj) return; // unchanged entity, skip re-render
    this._lastStateObj = stateObj;
    // Freshness marker: FR24 v2.1.1 dropped its custom `last_updated` attribute
    // and now only writes state when the data actually changes (older versions
    // still ship the attribute, so we prefer it when present, then fall back to
    // HA's own state timestamp). Because the integration no longer writes on an
    // unchanged poll, this stamp freezes whenever nothing moves — see the STALE
    // guard in the readout ticker, which only warns while aircraft are present.
    this._lastDataTs = Date.parse(stateObj.attributes.last_updated || stateObj.last_updated || '') || null;

    const flights = Array.isArray(stateObj.attributes.flights) ? stateObj.attributes.flights : [];
    this._lastFlightCount = flights.length;
    if (this._map) {
      this._reconcileFlights(flights);
    } else {
      this._pendingFlights = flights; // applied once Leaflet + map are ready
    }
  }

  // Ships and lightning: geo_location entities picked by their `source`. hass
  // is replaced on any state change in HA, so this runs often — but it is one
  // prefix check over entity ids, and each reconcile is skipped unless one of
  // its matched state objects actually changed.
  _ingestGeo(hass) {
    if (!this._map) return; // _tryInitMap calls back here once the map exists
    const shipSrc = this._config.ais_source;
    const strikeSrc = this._config.lightning_source;
    const transitSrc = this._config.transit_source;
    // the Trafiklab area sensors only tell the readout whether the feed works
    const watchAreas = transitSrc === TRANSIT_SOURCE;
    const states = hass.states;
    const ships = [];
    const strikes = [];
    const vehicles = [];
    const areas = [];
    for (const id in states) {
      if (!id.startsWith('geo_location.')) {
        if (watchAreas && id.startsWith('sensor.')
          && (TRANSIT_AREA_RE.test(id) || isTransitAreaState(states[id]))) areas.push(states[id]);
        continue;
      }
      const s = states[id];
      const src = s.attributes && s.attributes.source;
      if (!src) continue;
      if (src === shipSrc) ships.push(s);
      else if (src === strikeSrc) strikes.push(s);
      else if (src === transitSrc) vehicles.push(s);
    }
    if (watchAreas && !sameRefs(this._transitAreas, areas)) {
      this._transitAreas = areas;
      this._updateTransitReadout();
    }
    if (transitSrc && !sameRefs(this._lastVehicleStates, vehicles)) {
      this._lastVehicleStates = vehicles;
      this._reconcileTransit(vehicles.map(parseVehicle).filter(Boolean));
    }
    if (shipSrc && !sameRefs(this._lastShipStates, ships)) {
      this._lastShipStates = ships;
      this._reconcileShips(ships.map(parseShip).filter(Boolean));
    }
    if (strikeSrc && !sameRefs(this._lastStrikeStates, strikes)) {
      this._lastStrikeStates = strikes;
      this._reconcileStrikes(strikes);
    }
  }

  _ingestFriends(hass) {
    if (!this._map) return;
    const list = this._config.friendly_entities.map((id) => hass.states[id]).filter(Boolean);
    if (sameRefs(this._lastFriendStates, list)) return;
    this._lastFriendStates = list;
    this._reconcileFriends(list);
  }

  // ---- Weather and sun on the bezel ----

  _updateEnv(hass) {
    const cfg = this._config;
    const root = this.shadowRoot;
    if (!cfg || !root || !hass) return;
    const w = cfg.weather_entity ? hass.states[cfg.weather_entity] : null;
    const sun = cfg.show_sun ? hass.states['sun.sun'] : null;
    if (w === this._lastWeather && sun === this._lastSun && !this._envDirty) return;
    this._lastWeather = w;
    this._lastSun = sun;
    this._envDirty = false;

    let bearing = null;
    let windLabel = '';
    let windTitle = '';
    const wrap = root.getElementById('wxWrap');
    const out = root.getElementById('wxReadout');
    if (w && wrap && out) {
      const a = w.attributes || {};
      const temp = num(a.temperature);
      const ws = num(a.wind_speed);
      bearing = parseBearing(a.wind_bearing);
      const parts = [];
      if (temp != null) parts.push(`${Math.round(temp)}${a.temperature_unit || '°'}`);
      if (ws != null) {
        // the readout keeps the entity's own unit; the rim shows m/s
        const given = `${ws < 10 ? Math.round(ws * 10) / 10 : Math.round(ws)}${a.wind_speed_unit ? ` ${a.wind_speed_unit}` : ''}`;
        const f = WIND_TO_MS[String(a.wind_speed_unit || '').trim()];
        const ms = f != null ? ws * f : null;
        windLabel = ms == null ? given : `${ms < 10 ? (Math.round(ms * 10) / 10).toFixed(1) : Math.round(ms)} m/s`;
        windTitle = ms == null || f === 1 ? windLabel : `${windLabel} (${given})`;
        parts.push(`${ws < 10 ? Math.round(ws * 10) / 10 : Math.round(ws)}${a.wind_speed_unit ? ` ${a.wind_speed_unit}` : ''}`
          + (bearing != null ? ` ${compassPoint(bearing)}` : ''));
      }
      out.textContent = parts.join(' ') || '—';
      wrap.hidden = false;
    } else if (wrap) {
      wrap.hidden = true;
    }
    // the arrow sits on the rim where the wind comes FROM, pointing inward
    this._rimWind = bearing == null ? null : {
      deg: bearing,
      label: windLabel,
      title: `Wind from ${compassPoint(bearing)} (${Math.round(bearing)}°)${windTitle ? `, ${windTitle}` : ''}`,
    };
    const az = sun ? num(sun.attributes.azimuth) : null;
    const elev = sun ? num(sun.attributes.elevation) : null;
    // sun.sun's state says above_horizon / below_horizon even when a
    // provider leaves out the elevation
    const up = elev != null ? elev >= 0 : (sun ? sun.state !== 'below_horizon' : true);
    this._rimSun = az == null ? null : {
      deg: az,
      below: !up && !(elev != null && elev > -6),
      twilight: !up && elev != null && elev > -6,
      title: `Sun ${compassPoint(az)} (${Math.round(az)}°)`
        + (elev != null ? `, ${Math.abs(Math.round(elev))}° ${up ? 'above' : 'below'} the horizon` : (up ? ', up' : ', down'))
        + (!up && elev != null && elev > -6 ? ' (twilight)' : ''),
    };
    this._layoutRim();
  }

  // Wind and sun sit at their bearing on the middle of the bezel ring; their
  // radius depends on the scope's pixel size, so this also runs on resize.
  _layoutRim() {
    const root = this.shadowRoot;
    const frame = root && root.getElementById('frame');
    if (!frame) return;
    const pad = this._rimEnabled() ? RIM_PAD_PX : 0;
    const r = frame.offsetWidth / 2 + 7 + pad / 2;
    const place = (el, item) => {
      if (!el) return;
      el.hidden = !item;
      if (!item) return;
      el.style.transform = `translate(-50%, -50%) rotate(${item.deg}deg) translateY(${-r}px)`;
      el.dataset.tip = item.title;
      el.setAttribute('aria-label', item.title);
      if (this._rimTipFor === el) this._showRimTip(el); // keep an open tip current
      el.classList.toggle('below', !!item.below);
      el.classList.toggle('twilight', !!item.twilight);
      // the moon's lit side must not turn with its position on the ring
      const svg = el.querySelector('svg');
      if (item.upright && svg) svg.style.transform = `rotate(${-item.deg}deg)`;
      const label = el.querySelector('.rim-label');
      if (label) {
        label.textContent = item.label || '';
        // beside the icon along the ring (clockwise), kept upright; the gap
        // grows with the label's extent along the ring at this angle
        const t = toRad(item.deg);
        const gap = 11 + Math.abs(Math.cos(t)) * label.offsetWidth / 2 + Math.abs(Math.sin(t)) * label.offsetHeight / 2;
        label.style.transform = `translate(-50%, -50%) translateX(${gap}px) rotate(${-item.deg}deg)`;
      }
    };
    place(root.getElementById('rimWind'), this._rimWind);
    place(root.getElementById('rimSun'), this._rimSun);
    place(root.getElementById('rimMoon'), this._rimMoon);
  }

  _showRimTip(item, hideAfterMs) {
    const root = this.shadowRoot;
    const tip = root.getElementById('rimTip');
    const wrap = root.querySelector('.radar-wrap');
    if (!tip || !wrap || !item.dataset.tip || item.hidden) return;
    tip.textContent = item.dataset.tip;
    tip.hidden = false;
    this._rimTipFor = item;
    const wr = wrap.getBoundingClientRect();
    const ir = item.getBoundingClientRect();
    const cx = ir.left + ir.width / 2 - wr.left;
    const cy = ir.top + ir.height / 2 - wr.top;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    // beside the icon, toward the middle of the scope, kept inside the card
    tip.style.left = `${Math.max(0, Math.min(wr.width - tw, cx - tw / 2))}px`;
    tip.style.top = `${cy < wr.height / 2 ? cy + 14 : cy - 14 - th}px`;
    if (hideAfterMs) {
      clearTimeout(this._rimTipTimer);
      this._rimTipTimer = setTimeout(() => this._hideRimTip(), hideAfterMs);
    }
  }

  _hideRimTip() {
    const tip = this.shadowRoot && this.shadowRoot.getElementById('rimTip');
    if (tip) tip.hidden = true;
    clearTimeout(this._rimTipTimer);
    this._rimTipTimer = null;
    this._rimTipFor = null;
  }

  _rimEnabled() {
    const cfg = this._config;
    return !!cfg && !!(cfg.weather_entity || cfg.show_sun || cfg.show_moon);
  }

  // the moon moves ~0.25°/min across the sky: recomputed once a minute from
  // the clock tick (and right away when the config changes)
  _updateMoon(force) {
    const cfg = this._config;
    const now = Date.now();
    if (!cfg || !cfg.show_moon) {
      if (this._rimMoon) { this._rimMoon = null; this._layoutRim(); }
      return;
    }
    if (!force && this._moonAt && now - this._moonAt < 60000) return;
    const center = this._center || this._resolveCenter();
    if (!center) return;
    this._moonAt = now;
    const pos = moonPosition(now, center.lat, center.lon);
    const il = moonIllumination(now);
    const el = this.shadowRoot && this.shadowRoot.getElementById('rimMoon');
    const pct = Math.round(il.fraction * 100);
    const key = `${pct}|${il.phase > 0.5}|${center.lat < 0}`;
    if (el && el._moonKey !== key) {
      el._moonKey = key;
      el.innerHTML = moonSvg(il.fraction, il.phase, center.lat < 0);
    }
    this._rimMoon = {
      deg: pos.azimuth,
      upright: true,
      below: pos.altitude < 0,
      title: `Moon ${compassPoint(pos.azimuth)} (${Math.round(pos.azimuth)}°), ${Math.round(pos.altitude)}° `
        + `${pos.altitude < 0 ? 'below the horizon' : 'up'} — ${moonPhaseName(il.phase)}, ${pct}% lit`,
    };
    this._layoutRim();
  }

  get hass() { return this._hass; }

  getCardSize() { return 8; }

  // ---- Lifecycle ----

  connectedCallback() {
    this._connected = true;
    ensureFontLoaded();
    // Build once, tracked by our own flag. Checking shadowRoot.firstChild is not
    // enough: card-mod appends a <card-mod> element to every card's shadow root
    // shortly after creation, and when the view connects the card later than
    // that (masonry on a hard reload) the scope was never built: issue #1.
    if (!this._domBuilt) this._buildDom();
    if (!this._onWindowResize) {
      this._onWindowResize = () => this._updateFitHeight();
      window.addEventListener('resize', this._onWindowResize);
    }
    this._updateFitHeight();
    if (!this._onPointerDown) {
      // browsers keep audio suspended until a user gesture: if sound was armed
      // on a previous visit, any tap on the card re-enables it
      this._onPointerDown = () => {
        if (this._soundArmed && this._config && this._config.sound_alerts !== 'none') {
          const ctx = this._ensureAudio();
          if (ctx && ctx.state === 'suspended') ctx.resume();
        }
      };
      this.shadowRoot.addEventListener('pointerdown', this._onPointerDown);
    }
    this._tryInitMap();

    if (!this._clockTimer) {
      this._clockTimer = setInterval(() => {
        const el = this.shadowRoot.getElementById('clock');
        if (el) el.textContent = new Date().toISOString().substring(11, 19) + ' UTC';
        // some Android WebViews deliver resize events unreliably — re-measure
        // on the clock tick so the height fit always converges
        this._updateFitHeight();
        this._updateStrikes();
        this._updateMoon();
        const ageEl = this.shadowRoot.getElementById('dataAge');
        if (ageEl) {
          const wrap = this.shadowRoot.getElementById('dataAgeWrap');
          // the age describes the FR24 sensor only
          const enabled = this._config && this._config.entity && this._config.stale_after > 0;
          wrap.hidden = !enabled;
          if (enabled && this._lastDataTs) {
            const age = Math.max(0, Math.round((Date.now() - this._lastDataTs) / 1000));
            // An empty sky produces no state writes on the FR24 integration, so a
            // growing age there is normal, not a frozen feed — only flag STALE
            // while aircraft are actually being reported.
            const stale = age > this._config.stale_after && this._lastFlightCount > 0;
            ageEl.textContent = stale ? `STALE ${this._fmtAge(age)}` : this._fmtAge(age);
            ageEl.classList.toggle('stale', stale);
          }
        }
        this._renderDebug();
      }, 1000);
    }
    if (this._rafId == null) {
      this._rafId = requestAnimationFrame((t) => this._sweepFrame(t));
    }
  }

  disconnectedCallback() {
    this._connected = false;
    if (this._rafId != null) { cancelAnimationFrame(this._rafId); this._rafId = null; }
    if (this._clockTimer) { clearInterval(this._clockTimer); this._clockTimer = null; }
    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }
    if (this._onPointerDown) {
      this.shadowRoot.removeEventListener('pointerdown', this._onPointerDown);
      this._onPointerDown = null;
    }
  }

  // ---- DOM skeleton ----

  _buildDom() {
    this._domBuilt = true;
    const root = this.shadowRoot;

    const style = document.createElement('style');
    style.textContent = CARD_CSS;
    root.appendChild(style);

    // Leaflet's own stylesheet must live inside the shadow root to reach the map panes.
    const leafletCss = document.createElement('style');
    leafletCss.textContent = LEAFLET_CSS;
    root.appendChild(leafletCss);

    const card = document.createElement('ha-card');
    card.innerHTML = `
      <div class="warning" id="warning" hidden></div>
      <div class="console">
        <div class="radar-col">
          <div class="readout">
            <span>SITE <b id="siteReadout">—</b></span>
            <span>RANGE <b id="rangeReadout">—</b></span>
            <span id="dataAgeWrap" hidden>DATA <b id="dataAge">—</b></span>
            <span id="strikeWrap" hidden>⚡ <b id="strikeReadout">—</b></span>
            <span id="wxWrap" hidden>WX <b id="wxReadout">—</b></span>
            <span id="transitWrap" hidden>TRANSIT <b id="transitReadout">—</b></span>
            <span id="clock">--:--:--</span>
            <button class="sound-toggle" id="soundToggle" hidden></button>
          </div>
          <div class="debug" id="debugReadout" hidden></div>
          <div class="radar-wrap">
            <div class="radar-frame" id="frame">
              <div id="map"></div>
              <div class="radar-tint"></div>
              <div class="sweep"></div>
              <svg class="bezel" id="bezel" viewBox="0 0 100 100"></svg>
              <div class="scanlines"></div>
              <div class="vignette"></div>
            </div>
            <div class="rim">
              <div class="rim-item wind" id="rimWind" hidden>${WIND_SVG}<span class="rim-label"></span></div>
              <div class="rim-item sun" id="rimSun" hidden>${SUN_SVG}</div>
              <div class="rim-item moon" id="rimMoon" hidden></div>
            </div>
            <div class="rim-tip" id="rimTip" hidden></div>
            <div class="corner-note" id="attrNote" hidden></div>
            <div class="corner-note" id="versionNote" hidden></div>
          </div>
        </div>
        <div class="panel">
          <h2>Contacts <small id="contactCount">0 tracked</small></h2>
          <div class="filters" id="filters" hidden></div>
          <div class="contact-head">
            <span id="headId">Flight</span><span id="headAlt">Alt</span><span>Spd</span><span>Rng</span>
          </div>
          <ul class="contact-list" id="contactList"></ul>
          <div class="contact-photo" id="contactPhoto" hidden><img alt="Contact photo"/></div>
        </div>
      </div>
    `;
    root.appendChild(card);

    const soundBtn = root.getElementById('soundToggle');
    for (const id of ['rimWind', 'rimSun', 'rimMoon']) {
      const it = root.getElementById(id);
      it.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this._showRimTip(it); });
      it.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this._hideRimTip(); });
      it.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this._rimTipFor === it && this._rimTipTimer) this._hideRimTip();
        else this._showRimTip(it, 5000);
      });
    }

    soundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._setSoundArmed(!this._soundArmed);
    });
    this._updateSoundToggle();

    if (!this._config || this._config.startup_animation) {
      card.classList.add('boot');
      setTimeout(() => card.classList.remove('boot'), 3000);
    }

    this._buildBezel();
    if (this._config) this._applyConfigStyles();
  }

  _buildBezel() {
    const bezel = this.shadowRoot.getElementById('bezel');
    const svgns = 'http://www.w3.org/2000/svg';
    const C = 50, R = 48;
    const svgEl = (tag, attrs) => {
      const el = document.createElementNS(svgns, tag);
      for (const k in attrs) el.setAttribute(k, attrs[k]);
      return el;
    };
    bezel.textContent = '';
    [0.25, 0.5, 0.75, 1].forEach((f) => {
      bezel.appendChild(svgEl('circle', {
        class: 'bz-ring', cx: C, cy: C, r: R * f, 'stroke-width': 0.3,
      }));
    });
    for (let deg = 0; deg < 360; deg += 10) {
      const major = deg % 30 === 0;
      const rad = (deg - 90) * Math.PI / 180;
      const rOuter = R;
      const rInner = R - (major ? 4 : 2);
      bezel.appendChild(svgEl('line', {
        class: 'bz-tick',
        x1: C + rOuter * Math.cos(rad), y1: C + rOuter * Math.sin(rad),
        x2: C + rInner * Math.cos(rad), y2: C + rInner * Math.sin(rad),
        'stroke-width': major ? 0.5 : 0.25,
      }));
    }
    [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([label, deg]) => {
      const rad = (deg - 90) * Math.PI / 180;
      const t = svgEl('text', {
        class: 'bz-txt',
        x: C + (R - 9) * Math.cos(rad), y: C + (R - 9) * Math.sin(rad),
        'font-size': 4, 'font-family': 'var(--mono)',
        'text-anchor': 'middle', 'dominant-baseline': 'middle',
      });
      t.textContent = label;
      bezel.appendChild(t);
    });
    // range labels on the inner rings, along the NNE spoke
    if (this._config && this._config.show_ring_labels) {
      const radiusKm = this._config.radius_km;
      const rad = (25 - 90) * Math.PI / 180;
      [0.25, 0.5, 0.75].forEach((f) => {
        const t = svgEl('text', {
          class: 'bz-lbl',
          x: C + (R * f + 1.8) * Math.cos(rad), y: C + (R * f + 1.8) * Math.sin(rad),
          'font-size': 2.4, 'font-family': 'var(--mono)',
          'text-anchor': 'middle', 'dominant-baseline': 'middle',
        });
        const km = radiusKm * f;
        t.textContent = `${km >= 10 ? Math.round(km) : km.toFixed(1)}km`;
        bezel.appendChild(t);
      });
    }
    // the bezel is rebuilt on config changes, which may switch wind/sun/moon
    this._envDirty = true;
    this._updateMoon(true);
    if (this._hass && this._config) this._updateEnv(this._hass);
  }

  _showWarning(msg) {
    const el = this.shadowRoot.getElementById('warning');
    if (el) { el.textContent = msg; el.hidden = false; }
  }

  _clearWarning() {
    const el = this.shadowRoot.getElementById('warning');
    if (el) el.hidden = true;
  }

  // ---- Map ----

  _resolveCenter() {
    const cfg = this._config || {};
    if (cfg.latitude != null && cfg.longitude != null) {
      return { lat: Number(cfg.latitude), lon: Number(cfg.longitude), src: 'card config' };
    }
    const haCfg = this._hass?.config;
    if (haCfg && haCfg.latitude != null && haCfg.longitude != null) {
      return { lat: haCfg.latitude, lon: haCfg.longitude, src: 'HA home location' };
    }
    return null;
  }

  _tryInitMap() {
    if (this._map || !this._connected || !this._config) return;
    const center = this._resolveCenter();
    if (!center) return; // waiting for hass

    if (!this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => {
        this._updateFitHeight();
        this._layoutRim();
        if (!this._map) { this._tryInitMap(); return; }
        this._map.invalidateSize();
        if (this._homeBounds) this._map.fitBounds(this._homeBounds, { animate: false });
      });
      this._resizeObserver.observe(this.shadowRoot.getElementById('frame'));
    }
    // Leaflet cannot fit bounds into a map without a size (card connected before
    // it is laid out, or in a hidden tab): the observer retries once it has one
    const mapEl = this.shadowRoot.getElementById('map');
    if (!mapEl.clientWidth || !mapEl.clientHeight) return;

    const L = LEAF;
    this._center = center;
    const radiusKm = this._config.radius_km;

    this.shadowRoot.getElementById('rangeReadout').textContent = `${radiusKm} KM`;
    this.shadowRoot.getElementById('siteReadout').textContent =
      (this._config.site_label || this._hass?.config?.location_name || 'HOME').toUpperCase();

    this._map = L.map(mapEl, {
      zoomControl: false, attributionControl: false, dragging: false,
      scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false,
      keyboard: false, touchZoom: false, tap: false,
      // fractional zoom so fitBounds makes the scope rim EXACTLY radius_km —
      // with integer zoom snapping the visible rim could be 1.5x the range,
      // making the bezel ring labels lie about distances
      zoomSnap: 0,
    });

    const tileUrl = this._config.tile_url;
    const usingDefaultTiles = tileUrl === DEFAULT_TILE_URL;
    const tileOpts = {
      maxZoom: 19,
      // Esri's dark-gray canvas only publishes to zoom 16; cap native requests
      // there so Leaflet upscales instead of fetching 404s at tiny radii. A
      // custom provider is assumed to cover the full range.
      maxNativeZoom: usingDefaultTiles ? DEFAULT_TILE_MAX_NATIVE_ZOOM : 19,
      // tile credit is drawn by _renderNotes below the scope instead: Leaflet
      // puts it in the map's corner, which the round scope cuts off
    };
    // Only pass subdomains when the template actually uses {s}; Esri's does not.
    if (tileUrl.includes('{s}')) tileOpts.subdomains = this._config.tile_subdomains;
    L.tileLayer(tileUrl, tileOpts).addTo(this._map);

    const homeLatLng = L.latLng(center.lat, center.lon);
    // Set the view before adding vector layers: Leaflet defers layer attachment
    // until the map has a view, so circle.getBounds() would throw here.
    this._homeBounds = homeLatLng.toBounds(radiusKm * 2000);
    this._map.fitBounds(this._homeBounds, { animate: false });

    const accent = this._colors.accent;
    this._boundary = L.circle(homeLatLng, {
      radius: radiusKm * 1000, color: accent, weight: 1, opacity: .35, fill: false, dashArray: '2 6',
    }).addTo(this._map);

    L.circleMarker(homeLatLng, {
      radius: 4, color: accent, weight: 1, fillColor: accent, fillOpacity: 1,
    }).addTo(this._map);

    if (this._pendingFlights) {
      const flights = this._pendingFlights;
      this._pendingFlights = null;
      this._reconcileFlights(flights);
    }
    if (this._hass) this._ingestOverlays(this._hass);
  }

  _destroyMap() {
    for (const ac of this._aircraft.values()) {
      ac.marker.remove();
      this._removeTrail(ac);
    }
    this._aircraft.clear();
    // the contacts are gone: make the next hass update redraw them even if
    // the entities themselves did not change
    this._lastStateObj = null;
    this._lastShipStates = null;
    this._initialShipSyncDone = false;
    for (const st of this._strikes.values()) st.marker.remove();
    this._strikes.clear();
    this._lastStrikeStates = null;
    this._initialStrikeSyncDone = false;
    this._lastFriendStates = null;
    this._lastVehicleStates = null;
    // with only lightning configured nothing else redraws the (now empty) board
    if (this._config) this._renderContacts();
    if (this._resizeObserver) { this._resizeObserver.disconnect(); this._resizeObserver = null; }
    if (this._map) { this._map.remove(); this._map = null; }
    this._boundary = null;
  }

  _kmOffsets(lat, lon) {
    const x = (lon - this._center.lon) * KM_PER_DEG_LAT * Math.cos(toRad(this._center.lat));
    const y = (lat - this._center.lat) * KM_PER_DEG_LAT;
    return { x, y };
  }

  _makeIcon(kind, mode) {
    const shape = kind === 'sea' ? `<div class="blip-shape ship">${SHIP_SVG}</div>`
      : kind === 'transit' ? `<div class="blip-shape transit"><svg viewBox="0 0 14 14">${TRANSIT_SVG[mode] || TRANSIT_SVG.other}</svg></div>`
      : kind === 'friend' ? '<div class="blip-shape friend"></div>'
      : '<div class="blip-shape"></div>';
    return LEAF.divIcon({
      className: 'blip-icon',
      html: `${shape}<div class="blip-label"></div>`
        + '<div class="blip-tag"><div class="t1"></div><div class="t2"></div></div>',
      iconSize: [14, 14], iconAnchor: [7, 7],
    });
  }

  _refreshTrailDots(ac) {
    if (ac.dots) ac.dots.forEach((d) => d.remove());
    if (this._isHidden(ac)) { ac.dots = []; return; }
    const n = ac.trail.length;
    // skip the last point — that's the aircraft's current position
    ac.dots = ac.trail.slice(0, -1).map(([la, lo], i) =>
      LEAF.circleMarker([la, lo], {
        radius: 1.6, stroke: false, fillColor: this._typeColor(ac),
        fillOpacity: 0.06 + 0.3 * ((i + 1) / n),
        interactive: false,
      }).addTo(this._map));
  }

  // Line trail: the reported positions, oldest faintest, plus a head segment
  // from the last report to where the blip is drawn now (it glides ahead of
  // the reports with smooth motion, and would otherwise look detached).
  _refreshTrailLine(ac) {
    if (!ac.segs) return;
    const pts = ac.trail.map(([la, lo]) => [la, lo]);
    pts.push([ac.dispLat, ac.dispLon]);
    const n = pts.length - 1;
    while (ac.segs.length > n) ac.segs.pop().remove();
    while (ac.segs.length < n) {
      ac.segs.push(LEAF.polyline([pts[0], pts[0]], {
        color: this._typeColor(ac),
        weight: 1.4, opacity: 0, interactive: false,
      }).addTo(this._map));
    }
    for (let i = 0; i < n; i++) ac.segs[i].setLatLngs([pts[i], pts[i + 1]]);
    ac._trailBase = null; // restyle on the next frame
  }

  _styleTrail(ac, base) {
    if (!ac.segs || ac._trailBase === base) return;
    ac._trailBase = base;
    const n = ac.segs.length;
    ac.segs.forEach((seg, i) => seg.setStyle({ opacity: base * (0.12 + 0.88 * ((i + 1) / n)) }));
  }

  _removeTrail(ac) {
    if (ac.segs) ac.segs.forEach((seg) => seg.remove());
    if (ac.dots) ac.dots.forEach((d) => d.remove());
    ac.segs = ac.segs ? [] : ac.segs;
    ac.dots = ac.dots ? [] : ac.dots;
  }

  // ---- Flight reconciliation (add / update / remove by aircraft_icao_24bit) ----

  _reconcileFlights(flights) {
    const seen = new Set();

    for (const f of flights) {
      const lat = Number(f.latitude);
      const lon = Number(f.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const reg = field(f.aircraft_registration);
      let id = field(f.aircraft_icao_24bit) || field(f.callsign) || reg || field(f.flight_number);
      // seen.has(id): two aircraft reporting the same identity in one update
      // must never merge into one track (their interleaved positions would
      // draw a zigzag trail) — give the second one an anonymous track instead
      if (!id || seen.has(id)) {
        // no usable identity: adopt the nearest existing anonymous track so the
        // blip and its trail persist across updates instead of respawning
        let best = null;
        let bestD = 10; // km
        for (const cand of this._aircraft.values()) {
          if (cand.kind !== 'air' || !cand.anon || seen.has(cand.id)) continue;
          const dx = (cand.lon - lon) * KM_PER_DEG_LAT * Math.cos(toRad(lat));
          const dy = (cand.lat - lat) * KM_PER_DEG_LAT;
          const d = Math.hypot(dx, dy);
          if (d < bestD) { best = cand; bestD = d; }
        }
        id = best ? best.id : `anon-${this._anonSeq++}`;
      }
      seen.add(id);

      let ac = this._aircraft.get(id);
      if (!ac) {
        ac = this._createContact(id, 'air', lat, lon);
        // no ping for the initial batch when the card loads
        if (this._initialSyncDone && !this._hidden.has('air')) this._playPing('contact');
      }

      const prevAlt = ac.alt;
      ac.heli = isHelicopter(f);
      // blocked/anonymous aircraft: label by type like the FR24 site does,
      // instead of showing the literal 'BLOCKED' placeholder
      ac.callsign = field(f.callsign) || field(f.flight_number) || reg || field(f.aircraft_code)
        || (ac.heli ? 'HELI' : 'NO-ID');
      ac.alt = Number(f.altitude) || 0;
      ac.speedKts = Number(f.ground_speed) || 0;
      ac.heading = Number(f.heading ?? f.track) || 0;
      ac.track = ac.heading;
      ac.model = field(f.aircraft_model) || field(f.aircraft_code);
      ac.reg = reg;
      ac.airline = field(f.airline_short);
      ac.origin = field(f.airport_origin_code_iata);
      ac.dest = field(f.airport_destination_code_iata);
      ac.squawk = field(f.squawk);
      const wasEmergency = ac.emergency;
      ac.emergency = EMERGENCY_SQUAWKS.includes(ac.squawk);
      if (ac.emergency && !wasEmergency && this._initialSyncDone) this._playPing('emergency');
      ac.photo = field(f.aircraft_photo_small) || field(f.aircraft_photo_medium);
      if (prevAlt != null) {
        const climb = ac.alt - prevAlt;
        ac.trend = Math.abs(climb) >= 100 ? (climb > 0 ? '▲' : '▼') : '';
      }
      this._placeContact(ac, lat, lon, true);
    }

    this._expireMissing('air', seen);
    this._renderContacts();
    this._initialSyncDone = true;
  }

  _reconcileShips(ships) {
    const cfg = this._config;
    const seen = new Set();
    for (const s of ships) {
      // the AIS area may be wider than the scope: keep the contacts board to
      // what is actually on the radar
      const { x, y } = this._kmOffsets(s.lat, s.lon);
      if (Math.hypot(x, y) > cfg.radius_km * 1.05) continue;
      // AIS nav status is often left stale by crews ("moored" while under
      // way), so trust it only when the ship is also nearly still; a GPS at
      // rest jitters at a few tenths of a knot, hence a threshold, not 0
      const stationary = !s.distress
        && (s.kts < cfg.stationary_speed || (s.navStationary && s.kts < 2));
      if (stationary && cfg.stationary_ships === 'hide') continue;
      seen.add(s.id);

      let ac = this._aircraft.get(s.id);
      if (!ac) {
        ac = this._createContact(s.id, 'sea', s.lat, s.lon);
        // a harbour full of moored boats should not ping on every load
        if (this._initialShipSyncDone && !stationary && !this._hidden.has('sea')) this._playPing('contact');
      }
      ac.callsign = s.name;
      ac.mmsi = s.mmsi;
      ac.speedKts = s.kts;
      ac.heading = s.heading;
      ac.track = s.course;
      ac.stationary = stationary;
      ac.fixed = !s.courseKnown;
      ac.navText = s.navText;
      ac.model = s.type;
      ac.length = s.length;
      ac.dest = s.dest;
      ac.photo = s.photo;
      const wasEmergency = ac.emergency;
      ac.emergency = s.distress;
      if (ac.emergency && !wasEmergency && this._initialShipSyncDone) this._playPing('emergency');
      // a moored ship's GPS wanders: no trail scribble while it is still
      this._placeContact(ac, s.lat, s.lon, !stationary);
    }

    this._expireMissing('sea', seen);
    this._renderContacts();
    this._initialShipSyncDone = true;
  }

  // Public transport. All vehicles of an area update together once per scan
  // interval (90 s by default); between updates a vehicle is dead-reckoned
  // for at most about one interval, since buses stop at every stop.
  _reconcileTransit(vehicles) {
    const cfg = this._config;
    const nowT = performance.now();
    // HA can deliver one batch in a few state updates: only gaps of several
    // seconds count as the scan interval
    if (this._transitBatchAt != null && nowT - this._transitBatchAt > 4000) {
      const gap = (nowT - this._transitBatchAt) / 1000;
      this._transitIntervalS = this._transitIntervalS ? this._transitIntervalS * 0.6 + gap * 0.4 : gap;
    }
    if (this._transitBatchAt == null || nowT - this._transitBatchAt > 4000) this._transitBatchAt = nowT;
    const cap = Math.min(90, Math.max(10, this._transitIntervalS || 60));
    const seen = new Set();
    for (const v of vehicles) {
      // vehicles are not tied to an area: keep to what is on the scope
      const { x, y } = this._kmOffsets(v.lat, v.lon);
      if (Math.hypot(x, y) > cfg.radius_km * 1.05) continue;
      seen.add(v.id);
      let ac = this._aircraft.get(v.id);
      if (ac && ac.mode !== v.mode) {
        ac.mode = v.mode;
        ac.marker.setIcon(this._makeIcon('transit', v.mode));
      }
      // no new-contact ping: buses come and go all day
      if (!ac) {
        ac = this._createContact(v.id, 'transit', v.lat, v.lon, v.mode);
        ac.mode = v.mode;
      }
      ac.callsign = v.line;
      ac.dest = v.dest;
      ac.trainNo = v.trainNo;
      ac.occupancy = v.occupancy;
      ac.reportedAt = v.reportedAt;
      ac.speedKnown = v.kts != null;
      ac.speedKts = v.kts || 0;
      ac.heading = v.bearing ?? 0;
      ac.track = v.bearing ?? 0;
      // unknown bearing: no direction, no drift
      ac.fixed = v.bearing == null;
      ac.drCapS = cap;
      this._seenModes.add(v.mode === 'unknown' ? 'other' : v.mode);
      // no trails unless asked for: a busy street would turn into scribbles
      this._placeContact(ac, v.lat, v.lon, cfg.transit_trails);
    }
    this._expireMissing('transit', seen);
    this._renderContacts();
    this._updateTransitReadout();
  }

  // Lightning strikes are not contacts: no list rows, no selection. They flash
  // in, then fade over lightning_max_age (see _updateStrikes on the clock tick).
  _reconcileStrikes(states) {
    const cfg = this._config;
    const now = Date.now();
    const maxAgeMs = cfg.lightning_max_age * 60000;
    const seen = new Set();
    let nearNew = false;
    for (const s of states) {
      const a = s.attributes || {};
      const lat = num(a.latitude);
      const lon = num(a.longitude);
      if (lat == null || lon == null) continue;
      const { x, y } = this._kmOffsets(lat, lon);
      const dist = Math.hypot(x, y);
      if (dist > cfg.radius_km * 1.05) continue;
      let st = this._strikes.get(s.entity_id);
      if (!st) {
        const time = Date.parse(a.publication_date) || now;
        if (now - time > maxAgeMs) continue;
        // only strikes that land while the card is open flash and rumble, not
        // the backlog present when it loads
        const fresh = this._initialStrikeSyncDone && now - time < 120000;
        const marker = LEAF.marker([lat, lon], {
          icon: LEAF.divIcon({
            className: 'strike-icon',
            html: `<div class="strike${fresh ? ' fresh' : ''}">${STRIKE_SVG}</div>`,
            iconSize: [12, 12], iconAnchor: [6, 6],
          }),
          interactive: false, keyboard: false,
        }).addTo(this._map);
        st = { time, dist, marker };
        this._strikes.set(s.entity_id, st);
        if (fresh && cfg.alert_distance_km > 0 && dist < cfg.alert_distance_km) nearNew = true;
      }
      seen.add(s.entity_id);
    }
    for (const [id, st] of this._strikes) {
      if (!seen.has(id)) {
        st.marker.remove();
        this._strikes.delete(id);
      }
    }
    if (nearNew && !this._hidden.has('lightning')) this._playPing('thunder');
    this._initialStrikeSyncDone = true;
    this._updateStrikes();
  }

  _updateStrikes() {
    const cfg = this._config;
    const wrap = this.shadowRoot && this.shadowRoot.getElementById('strikeWrap');
    if (!cfg || !cfg.lightning_source) {
      if (wrap) wrap.hidden = true;
      return;
    }
    const now = Date.now();
    const maxAgeMs = cfg.lightning_max_age * 60000;
    let count = 0;
    let nearest = Infinity;
    for (const [id, st] of this._strikes) {
      const age = now - st.time;
      if (age > maxAgeMs) {
        st.marker.remove();
        this._strikes.delete(id);
        continue;
      }
      count++;
      nearest = Math.min(nearest, st.dist);
      const el = st.marker.getElement();
      if (el) {
        el.style.opacity = String(0.2 + 0.8 * (1 - age / maxAgeMs));
        el.style.display = this._hidden.has('lightning') ? 'none' : '';
      }
    }
    if (wrap) {
      wrap.hidden = count === 0;
      const out = this.shadowRoot.getElementById('strikeReadout');
      if (out && count) out.textContent = `${count} · ${nearest.toFixed(0)} KM`;
    }
  }

  // Friendly blips: your own people and vehicles (person / device_tracker with
  // GPS). Always lit, never alarm, no dead reckoning — phones report at
  // irregular intervals, so extrapolating would drift.
  _reconcileFriends(states) {
    const cfg = this._config;
    const seen = new Set();
    for (const s of states) {
      const a = s.attributes || {};
      const lat = num(a.latitude);
      const lon = num(a.longitude);
      if (lat == null || lon == null) continue; // e.g. router-based trackers
      const { x, y } = this._kmOffsets(lat, lon);
      if (Math.hypot(x, y) > cfg.radius_km * 1.05) continue;
      const id = `own-${s.entity_id}`;
      seen.add(id);
      const ac = this._aircraft.get(id) || this._createContact(id, 'friend', lat, lon);
      ac.callsign = (field(a.friendly_name) || s.entity_id.split('.')[1]).toUpperCase();
      ac.fixed = true;
      const mps = num(a.speed); // companion app: m/s, -1 when unknown
      ac.speedKts = mps != null && mps > 0 ? mps * 1.943844 : 0;
      ac.heading = 0;
      ac.track = 0;
      ac.where = s.state === 'home' ? 'HOME' : s.state === 'not_home' ? 'AWAY' : String(s.state).toUpperCase();
      ac.accuracy = num(a.gps_accuracy);
      ac.seenAt = s.last_updated;
      ac.photo = field(a.entity_picture);
      this._placeContact(ac, lat, lon, true);
    }
    this._expireMissing('friend', seen);
    this._renderContacts();
  }

  _createContact(id, kind, lat, lon, mode) {
    const L = LEAF;
    const ac = {
      id,
      kind,
      anon: id.startsWith('anon-'),
      trail: [],
      lastSweep: 0,
      trend: '',
      dispLat: lat,
      dispLon: lon,
      marker: L.marker([lat, lon], { icon: this._makeIcon(kind, mode), interactive: true }).addTo(this._map),
    };
    if (this._config.trail_style === 'dots') {
      ac.dots = [];
    } else {
      // one short polyline per segment so the trail can fade with age, the
      // newest one ending on the blip itself
      ac.segs = [];
    }
    ac.marker.on('click', () => {
      this._selectedId = (this._selectedId === ac.id) ? null : ac.id;
      this._renderContacts();
    });
    this._aircraft.set(id, ac);
    return ac;
  }

  _placeContact(ac, lat, lon, addTrail) {
    ac.lat = lat;
    ac.lon = lon;
    // dead-reckoning base: the sweep-frame loop extrapolates from here
    ac.baseLat = lat;
    ac.baseLon = lon;
    ac.baseTime = performance.now();
    const { x, y } = this._kmOffsets(lat, lon);
    ac.x = x;
    ac.y = y;

    let last = ac.trail[ac.trail.length - 1];
    const nowT = performance.now();
    // a jump the reported speed cannot explain (a position glitch, or a track
    // picked up again after a long gap) starts a fresh trail instead of
    // drawing a long straight line across the scope
    if (last && ac.lastFixAt != null && ac.kind !== 'friend') {
      const dKm = Math.hypot(
        (lon - last[1]) * KM_PER_DEG_LAT * Math.cos(toRad(lat)),
        (lat - last[0]) * KM_PER_DEG_LAT,
      );
      const expectedKm = (ac.speedKts || 0) * 1.852 * ((nowT - ac.lastFixAt) / 3600000);
      if (dKm > 3 + 2.5 * expectedKm) {
        ac.trail = [];
        last = null;
      }
    }
    ac.lastFixAt = nowT;
    if (addTrail && (!last || last[0] !== lat || last[1] !== lon)) {
      ac.trail.push([lat, lon]);
      while (ac.trail.length > this._config.trail_length) ac.trail.shift();
    }

    if (!this._config.smooth_motion) {
      ac.dispLat = lat;
      ac.dispLon = lon;
      ac.marker.setLatLng([lat, lon]);
    }
    if (ac.segs) this._refreshTrailLine(ac);
    if (ac.dots) this._refreshTrailDots(ac);
    const el = ac.marker.getElement();
    if (el) {
      const shape = el.querySelector('.blip-shape');
      const label = el.querySelector('.blip-label');
      if (shape) {
        shape.classList.toggle('heli', !!ac.heli);
        shape.classList.toggle('moored', !!ac.stationary);
        shape.style.transform = (ac.heli || ac.stationary || ac.fixed) ? '' : `rotate(${ac.heading}deg)`;
      }
      if (label) label.textContent = ac.callsign;
    }
  }

  // contacts of one kind that dropped out of their feed start lingering; the
  // sweep-frame loop expires them after linger_time (0 = remove now)
  _expireMissing(kind, seen) {
    const nowTs = performance.now();
    for (const [id, ac] of this._aircraft) {
      if (ac.kind !== kind) continue;
      if (seen.has(id)) {
        ac.lostAt = null;
      } else if (!ac.lostAt) {
        ac.lostAt = nowTs;
      }
      if (ac.lostAt && this._config.linger_time === 0) {
        ac.marker.remove();
        this._removeTrail(ac);
        this._aircraft.delete(id);
        if (this._selectedId === id) this._selectedId = null;
      }
    }
  }

  // Diagnostics panel (debug: true): what the card is set to read, what it
  // finds in HA and what it draws — refreshed every second.
  _renderDebug() {
    const root = this.shadowRoot;
    const el = root && root.getElementById('debugReadout');
    const cfg = this._config;
    if (!el) return;
    el.hidden = !(cfg && cfg.debug);
    if (el.hidden) {
      if (el.dataset.shown === '1') { el.dataset.shown = ''; this._updateFitHeight(); }
      return;
    }
    const hass = this._hass;
    const states = (hass && hass.states) || {};
    const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const kinds = { air: 0, sea: 0, friend: 0, transit: 0 };
    let lost = 0;
    let stationary = 0;
    for (const ac of this._aircraft.values()) {
      kinds[ac.kind] = (kinds[ac.kind] || 0) + 1;
      if (ac.lostAt) lost++;
      if (ac.stationary) stationary++;
    }
    const wasHidden = el.dataset.shown !== '1';
    el.dataset.shown = '1';
    const lines = [];
    const line = (label, text) => lines.push(`<b>${label}</b> ${text}`);
    const center = this._center || this._resolveCenter();
    const centerSrc = center && center.src ? center.src : 'HA home location';
    line('CARD', `v${CARD_VERSION} · Leaflet ${LEAF.version} · theme ${esc(cfg.theme)} · sweep ${cfg.sweep_period}s`
      + ` · trail ${esc(cfg.trail_style)} ${cfg.trail_length} · smooth ${cfg.smooth_motion ? 'on' : 'off'}`
      + ` · sound ${esc(cfg.sound_alerts)}${cfg.alert_distance_km ? ` · alert ${cfg.alert_distance_km} km` : ''}`);
    line('CENTRE', center ? `${center.lat.toFixed(4)}, ${center.lon.toFixed(4)} (${centerSrc}) · range ${cfg.radius_km} km`
      : 'unknown — waiting for HA location');
    line('MAP', `${this._map ? 'ready' : 'not ready'} · tiles ${cfg.tile_url === DEFAULT_TILE_URL ? 'Esri dark gray' : 'custom'}`);
    if (cfg.entity) {
      const st = states[cfg.entity];
      const age = this._lastDataTs ? this._fmtAge(Math.max(0, Math.round((Date.now() - this._lastDataTs) / 1000))) : '—';
      line('FLIGHTS', st
        ? `${esc(cfg.entity)} → ${this._lastFlightCount || 0} reported · ${kinds.air} on scope · data ${String(age).toLowerCase()} old`
        : `${esc(cfg.entity)} → entity not found`);
    } else {
      line('FLIGHTS', 'off (no entity)');
    }
    // every geo_location source present, so the right ais_source /
    // transit_source / lightning_source value is easy to find
    const sources = {};
    for (const id in states) {
      if (!id.startsWith('geo_location.')) continue;
      const src = states[id].attributes && states[id].attributes.source;
      if (src) sources[src] = (sources[src] || 0) + 1;
    }
    const srcText = Object.keys(sources).length
      ? Object.entries(sources).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)} (${n})`).join(', ')
      : 'none';
    if (cfg.ais_source) {
      const n = sources[cfg.ais_source] || 0;
      line('SHIPS', `source ${esc(cfg.ais_source)} → ${n} entities · ${kinds.sea} on scope`
        + ` (${stationary} stationary, mode ${esc(cfg.stationary_ships)} below ${cfg.stationary_speed} kn)`
        + (n ? '' : ' — no geo_location with this source'));
    } else {
      line('SHIPS', 'off (no ais_source)');
    }
    if (cfg.lightning_source) {
      const n = sources[cfg.lightning_source] || 0;
      line('LIGHTNING', `source ${esc(cfg.lightning_source)} → ${n} entities · ${this._strikes.size} on scope`
        + ` (last ${cfg.lightning_max_age} min)` + (n ? '' : ' — no geo_location with this source'));
    } else {
      line('LIGHTNING', 'off (no lightning_source)');
    }
    if (cfg.transit_source) {
      const n = sources[cfg.transit_source] || 0;
      const areas = cfg.transit_source === TRANSIT_SOURCE ? (this._transitAreas || []) : [];
      const areaText = cfg.transit_source !== TRANSIT_SOURCE ? ''
        : !areas.length ? ' · no Trafiklab area sensor found'
        : ` · areas ${areas.map((st) => `${esc(st.entity_id)} ${st.state === 'unavailable' ? 'unavailable'
          : `${esc(st.state)} vehicles${st.attributes.radius_km ? ` in ${esc(st.attributes.radius_km)} km` : ''}`}`
          + (st.attributes.last_error ? ` (error: ${esc(st.attributes.last_error)})` : '')).join(', ')}`;
      line('TRANSIT', `source ${esc(cfg.transit_source)} → ${n} entities · ${kinds.transit} on scope`
        + ` · trails ${cfg.transit_trails ? 'on' : 'off'}`
        + (this._transitIntervalS ? ` · updates every ~${Math.round(this._transitIntervalS)}s` : '')
        + areaText + (n ? '' : ' — no geo_location with this source'));
    } else {
      line('TRANSIT', 'off (no transit_source)');
    }
    line('GEO SOURCES', srcText);
    if (cfg.friendly_entities.length) {
      const parts = cfg.friendly_entities.map((id) => {
        const st = states[id];
        if (!st) return `${esc(id)} not found`;
        const a = st.attributes || {};
        if (num(a.latitude) == null || num(a.longitude) == null) return `${esc(id)} no GPS`;
        return `${esc(id)} ${this._aircraft.has(`own-${id}`) ? 'on scope' : 'outside range'}`;
      });
      line('FRIENDS', parts.join(' · '));
    } else {
      line('FRIENDS', 'off');
    }
    const w = cfg.weather_entity ? states[cfg.weather_entity] : null;
    const sky = [
      cfg.weather_entity ? `weather ${esc(cfg.weather_entity)} ${w ? `ok (bearing ${esc(w.attributes.wind_bearing ?? '—')}, speed ${esc(w.attributes.wind_speed ?? '—')})` : 'not found'}` : 'weather off',
      cfg.show_sun ? `sun ${states['sun.sun'] ? 'ok' : 'sun.sun not found'}` : 'sun off',
      cfg.show_moon ? `moon ${this._rimMoon ? 'computed' : 'waiting'}` : 'moon off',
    ];
    line('SKY', sky.join(' · '));
    if (lost) line('LINGERING', `${lost} contacts dropped by their source, fading out`);
    const frame = root.getElementById('frame');
    line('SIZE', `window ${window.innerWidth}×${window.innerHeight} · fit ${this.style.getPropertyValue('--radar-fit') || 'none'}`
      + ` · scope ${frame ? frame.offsetWidth : 0}px`);
    const prevH = el.offsetHeight;
    el.innerHTML = lines.join('\n');
    if (wasHidden || el.offsetHeight !== prevH) this._updateFitHeight();
  }

  _fmtAge(sec) {
    if (sec < 60) return `${sec}S`;
    if (sec < 3600) return `${Math.floor(sec / 60)}M`;
    return `${Math.floor(sec / 3600)}H${Math.floor((sec % 3600) / 60)}M`;
  }

  // ---- Unit formatting (FR24 reports altitude in ft, ground speed in kts) ----

  _fmtAlt(ft) {
    if (this._config.altitude_unit === 'm') return `${Math.round(ft * 0.3048)}m`;
    return `${(ft / 1000).toFixed(1)}k`;
  }

  _fmtSpd(kts) {
    return String(Math.round(this._config.speed_unit === 'kmh' ? kts * 1.852 : kts));
  }

  _spdUnitLabel() {
    return this._config.speed_unit === 'kmh' ? 'km/h' : 'kt';
  }

  _fmtCourse(ac) {
    if (ac.stationary) return '⚓';
    if (ac.fixed) return '—';
    return `${String(Math.round(ac.track) % 360).padStart(3, '0')}°`;
  }

  _stationaryText(ac) {
    return (ac.navText || 'stationary').toUpperCase();
  }

  _tagText(ac) {
    if (ac.kind === 'transit') {
      const dest = ac.dest ? `→ ${ac.dest.length > 16 ? `${ac.dest.slice(0, 15)}…` : ac.dest} ` : '';
      return `${dest}${ac.speedKnown ? `${this._fmtSpd(ac.speedKts)}${this._spdUnitLabel()}` : ''}`.trim()
        || TRANSIT_MODE_TEXT[ac.mode] || '—';
    }
    if (ac.kind === 'friend') {
      return ac.speedKts ? `${ac.where} ${this._fmtSpd(ac.speedKts)}${this._spdUnitLabel()}` : ac.where;
    }
    if (ac.kind === 'sea') {
      return ac.stationary ? this._stationaryText(ac)
        : `${this._fmtSpd(ac.speedKts)}${this._spdUnitLabel()} ${this._fmtCourse(ac)}`;
    }
    return `${this._fmtAlt(ac.alt)}${ac.trend} ${this._fmtSpd(ac.speedKts)}${this._spdUnitLabel()}`;
  }

  // ---- Contact list ----

  _renderContacts() {
    const listEl = this.shadowRoot.getElementById('contactList');
    const countEl = this.shadowRoot.getElementById('contactCount');
    if (!listEl || !countEl) return;

    // emergencies first, then your own people, anchored/moored ships last,
    // nearest first within each group
    const sorted = [...this._aircraft.values()].sort(
      (a, b) => (b.emergency ? 1 : 0) - (a.emergency ? 1 : 0)
        || (b.kind === 'friend' ? 1 : 0) - (a.kind === 'friend' ? 1 : 0)
        || (a.stationary ? 1 : 0) - (b.stationary ? 1 : 0)
        || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)
    );
    listEl.textContent = '';
    this._renderFilters();
    for (const ac of sorted) {
      if (this._isHidden(ac)) continue;
      const dist = Math.hypot(ac.x, ac.y);
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'contact-row'
        + (ac.id === this._selectedId ? ' selected' : '')
        + (ac.emergency ? ' emergency' : '')
        + ((ac.lostAt || (ac.stationary && this._config.stationary_ships === 'dim')) ? ' lost' : '');
      const main = document.createElement('div');
      main.className = 'contact-main';
      const cells = [
        ['cs', ac.callsign],
        ['', ac.kind === 'sea' ? this._fmtCourse(ac)
          : ac.kind === 'friend' ? ac.where.slice(0, 7)
          : ac.kind === 'transit' ? (TRANSIT_MODE_TEXT[ac.mode] || '—')
          : `${this._fmtAlt(ac.alt)}${ac.trend || ''}`],
        ['', (ac.kind === 'friend' && !ac.speedKts) || (ac.kind === 'transit' && !ac.speedKnown)
          ? '—' : this._fmtSpd(ac.speedKts)],
        ['', `${dist.toFixed(0)}km`],
      ];
      const typeCol = Object.keys(this._typeColors || {}).length && ac.id !== this._selectedId && !ac.emergency
        ? this._typeColor(ac) : '';
      for (const [cls, text] of cells) {
        const span = document.createElement('span');
        if (cls) span.className = cls;
        if (cls === 'cs' && typeCol) span.style.color = typeCol;
        span.textContent = text;
        main.appendChild(span);
      }
      btn.appendChild(main);
      if (this._config.show_details) {
        let subLines;
        if (ac.kind === 'friend') {
          const seen = ac.seenAt ? new Date(ac.seenAt).toTimeString().substring(0, 5) : '';
          subLines = [
            [ac.where.length > 7 ? ac.where : '', seen ? `seen ${seen}` : '',
              ac.accuracy != null ? `±${Math.round(ac.accuracy)} m` : ''].filter(Boolean).join(' · '),
          ].filter(Boolean);
        } else if (ac.kind === 'transit') {
          const age = ac.reportedAt ? Math.max(0, Math.round((Date.now() - ac.reportedAt) / 1000)) : null;
          subLines = [
            [ac.dest ? `→ ${ac.dest}` : '', ac.occupancy].filter(Boolean).join(' · '),
            [ac.trainNo ? `train ${ac.trainNo}` : '', age != null ? `seen ${this._fmtAge(age).toLowerCase()} ago` : '']
              .filter(Boolean).join(' · '),
          ].filter(Boolean);
        } else if (ac.kind === 'sea') {
          subLines = [
            [ac.model, ac.length ? `${Math.round(ac.length)}m` : '', ac.stationary ? this._stationaryText(ac) : ''].filter(Boolean).join(' · '),
            [ac.dest ? `→ ${ac.dest}` : '', `MMSI ${ac.mmsi}`].filter(Boolean).join(' · '),
          ].filter(Boolean);
        } else {
          const route = (ac.origin || ac.dest) ? `${ac.origin || '???'} → ${ac.dest || '???'}` : '';
          subLines = [
            [ac.airline, ac.model].filter(Boolean).join(' · '),
            [ac.reg, route].filter(Boolean).join(' · '),
          ].filter(Boolean);
        }
        for (const text of subLines) {
          const sub = document.createElement('div');
          sub.className = 'contact-sub';
          sub.textContent = text;
          btn.appendChild(sub);
        }
      }
      btn.addEventListener('click', () => {
        this._selectedId = (this._selectedId === ac.id) ? null : ac.id;
        this._renderContacts();
      });
      li.appendChild(btn);
      listEl.appendChild(li);
    }
    const cfg = this._config;
    const kinds = [['air', !!cfg.entity], ['sea', !!cfg.ais_source], ['transit', !!cfg.transit_source],
      ['own', cfg.friendly_entities.length > 0]]
      .filter(([, on]) => on).map(([k]) => k);
    if (kinds.length > 1) {
      const n = { air: 0, sea: 0, transit: 0, own: 0 };
      for (const ac of this._aircraft.values()) n[ac.kind === 'friend' ? 'own' : ac.kind]++;
      countEl.textContent = kinds.map((k) => `${n[k]} ${k}`).join(' · ');
    } else {
      countEl.textContent = `${this._aircraft.size} tracked`;
    }

    // aircraft photo for the selected contact
    const photoEl = this.shadowRoot.getElementById('contactPhoto');
    if (photoEl) {
      const sel = this._aircraft.get(this._selectedId);
      if (this._config.show_photo && sel && sel.photo) {
        const img = photoEl.firstElementChild;
        if (img.getAttribute('src') !== sel.photo) img.src = sel.photo;
        photoEl.hidden = false;
      } else {
        photoEl.hidden = true;
      }
    }
  }

  // ---- Sweep-driven brightness decay (the "phosphor" effect) ----

  _sweepFrame(now) {
    this._rafId = this._connected ? requestAnimationFrame((t) => this._sweepFrame(t)) : null;

    // one clock for beam and pings; slow everything down under reduced motion
    const sweepMs = this._sweepMs * (this._reduceMotion ? 5 : 1);
    const angle = (now % sweepMs) / sweepMs * 360;
    const lastAngle = this._lastSweepAngle;

    const sweepEl = this._sweepEl
      || (this._sweepEl = this.shadowRoot && this.shadowRoot.querySelector('.sweep'));
    if (sweepEl) sweepEl.style.transform = `rotate(${angle}deg)`;

    if (!this._map || this._aircraft.size === 0) {
      this._lastSweepAngle = angle;
      return;
    }

    const cfg = this._config;
    const smooth = cfg && cfg.smooth_motion;
    const alertKm = cfg ? cfg.alert_distance_km : 0;
    const lingerMs = cfg ? cfg.linger_time * 1000 : 0;
    const expired = [];

    for (const ac of this._aircraft.values()) {
      // lost contacts (dropped from the sensor) coast on dead reckoning while
      // they linger, then expire
      if (ac.lostAt && now - ac.lostAt > lingerMs) {
        expired.push(ac);
        continue;
      }
      // switched off with a panel toggle: keep it hidden, trail too
      if (this._hidden.size && this._isHidden(ac)) {
        const hel = ac.marker.getElement();
        if (hel && hel.style.display !== 'none') hel.style.display = 'none';
        this._styleTrail(ac, 0);
        continue;
      }
      // dead reckoning: glide the blip along its track between integration updates
      if (smooth && ac.baseTime != null) {
        // stop extrapolating stale data (public transport: after about one
        // scan interval, as vehicles stop often)
        const dt = Math.min((now - ac.baseTime) / 1000, ac.drCapS || 90);
        const kts = (ac.stationary || ac.fixed) ? 0 : ac.speedKts;
        const dKm = (kts * 1.852 / 3600) * dt;
        const rad = toRad(ac.track ?? ac.heading);
        const predLat = ac.baseLat + (dKm * Math.cos(rad)) / KM_PER_DEG_LAT;
        const predLon = ac.baseLon + (dKm * Math.sin(rad)) / (KM_PER_DEG_LAT * Math.cos(toRad(this._center.lat)));
        // low-pass toward the prediction so fresh updates ease in instead of jumping
        ac.dispLat += (predLat - ac.dispLat) * 0.08;
        ac.dispLon += (predLon - ac.dispLon) * 0.08;
        ac.marker.setLatLng([ac.dispLat, ac.dispLon]);
        const o = this._kmOffsets(ac.dispLat, ac.dispLon);
        ac.x = o.x;
        ac.y = o.y;
      }

      const b = (Math.atan2(ac.x, ac.y) * 180 / Math.PI + 360) % 360;
      const crossed = lastAngle < angle
        ? (b >= lastAngle && b < angle)
        : (b >= lastAngle || b < angle); // wrapped past 360
      if (crossed) ac.lastSweep = now;

      const age = now - ac.lastSweep;
      const brightness = Math.max(0.35, 1 - age / sweepMs);
      const isSelected = ac.id === this._selectedId;
      // friendly blips answer like a transponder: always lit
      const fullBright = isSelected || ac.emergency || ac.kind === 'friend';
      const lostDim = (ac.lostAt ? 0.45 : 1)
        * (ac.stationary && cfg.stationary_ships === 'dim' ? 0.5 : 1);
      const el = ac.marker.getElement();
      if (el) {
        if (el.style.display === 'none') el.style.display = '';
        const color = ac.emergency ? this._colors.emergency
          : isSelected ? this._colors.selected
          : this._typeColor(ac);
        el.style.setProperty('--blip-color', color);
        el.classList.toggle('selected', isSelected);
        // moored boats next to home would otherwise pulse forever
        // nor buses that pass every few minutes
        const inAlertRange = alertKm > 0 && !ac.stationary && ac.kind !== 'friend' && ac.kind !== 'transit'
          && Math.hypot(ac.x, ac.y) < alertKm;
        el.classList.toggle('alert', !ac.lostAt && (ac.emergency || inAlertRange));
        if (inAlertRange && !ac.wasInAlert && !ac.lostAt && this._initialSyncDone) {
          this._playPing('proximity');
        }
        ac.wasInAlert = inAlertRange;
        const shape = el.querySelector('.blip-shape');
        const label = el.querySelector('.blip-label');
        const bright = (fullBright ? 1 : brightness) * lostDim;
        if (shape) {
          shape.style.opacity = bright;
          shape.style.filter = `drop-shadow(0 0 ${2 + bright * 4}px ${color})`;
        }
        if (label) label.style.opacity = (fullBright ? 1 : Math.max(0.5, brightness)) * lostDim;
        if (isSelected) {
          const tagText = this._tagText(ac);
          if (ac._tag !== tagText) {
            ac._tag = tagText;
            const t1 = el.querySelector('.blip-tag .t1');
            const t2 = el.querySelector('.blip-tag .t2');
            if (t1) t1.textContent = ac.callsign;
            if (t2) t2.textContent = tagText;
          }
        }
      }
      if (ac.segs && ac.segs.length) {
        this._styleTrail(ac, (isSelected ? 0.6 : 0.3) * lostDim);
        // keep the head segment on the gliding blip (a few times a second is
        // enough — the blip moves under a pixel per frame)
        if (smooth && ac.trail.length && (!ac._headAt || now - ac._headAt > 150)) {
          ac._headAt = now;
          const tail = ac.trail[ac.trail.length - 1];
          ac.segs[ac.segs.length - 1].setLatLngs([[tail[0], tail[1]], [ac.dispLat, ac.dispLon]]);
        }
      }
    }
    this._lastSweepAngle = angle;

    if (expired.length) {
      for (const ac of expired) {
        ac.marker.remove();
        this._removeTrail(ac);
        this._aircraft.delete(ac.id);
        if (this._selectedId === ac.id) this._selectedId = null;
      }
      this._renderContacts();
    }
  }
}

customElements.define('flightradar-radar-card', FlightradarRadarCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'flightradar-radar-card',
  name: 'Flightradar Radar Card',
  description: 'Round radar scope for live flights (FlightRadar24), and optionally ships (AIS), public transport (Trafiklab), lightning, your own people and vehicles, wind, sun and moon.',
  preview: false,
});

console.info(
  `%c FLIGHTRADAR-RADAR-CARD %c v${CARD_VERSION} `,
  'background:#04070a;color:#4dff9e;font-weight:700;',
  'background:#4dff9e;color:#04070a;font-weight:700;'
);
