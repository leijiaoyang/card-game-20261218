// main.js — boot Emberfall Covenant. Parses ?shot= / ?seed= for screenshot
// staging and seeded runs, then hands the page to ui.js.

import { createApp } from './ui.js';

const params = new URLSearchParams(location.search);
const app = createApp(document.getElementById('app'));

const shot = params.get('shot');
if (shot) {
  app.setupShot(shot);
} else if (params.get('seed')) {
  app.seedInput = params.get('seed');
  app.render();
}

// Exposed for automated playtests; harmless in normal play.
window.__emberfall = app;
