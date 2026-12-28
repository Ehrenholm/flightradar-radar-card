// Bundles src/, Leaflet (script and stylesheet) and the JetBrains Mono font into
// the single file that is attached to each release: dist/flightradar-radar-card.js
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const license = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').trim();

await build({
  entryPoints: ['src/flightradar-radar-card.js'],
  outfile: 'dist/flightradar-radar-card.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  loader: { '.css': 'text', '.woff2': 'dataurl' },
  // keeps the /*! ... */ SunCalc license from the source
  legalComments: 'inline',
  banner: {
    js: `/*!
Flightradar Radar Card - https://github.com/Ehrenholm/flightradar-radar-card
Built file: the readable source is in src/ in the repository.

${license('LICENSE')}

This file includes Leaflet - https://leafletjs.com

${license('node_modules/leaflet/LICENSE')}

This file includes the JetBrains Mono font - https://www.jetbrains.com/lp/mono/

${license('node_modules/@fontsource-variable/jetbrains-mono/LICENSE')}
*/`,
  },
  logLevel: 'info',
});
