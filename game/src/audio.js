// STARFALL PROSPECTOR — audio.js
// Synthesised sound effects via LittleJS ZzFX. One clear job: every beep,
// ping and thud the game makes, generated in code — no audio files, no
// network, nothing to load.
//
// ZzFX parameter order is (volume, randomness, frequency, attack, sustain,
// release, shape, shapeCurve, slide, ...). Attack must never be negative:
// a negative attack makes the sample length negative, the generated
// buffer empty, and createBuffer throws — which kills the whole module.

import { Sound } from '../vendor/littlejs.esm.min.js';

const PRESETS = {
  click:    [0.18, 0,    700, 0, 0.05, 0.05, 0, 1, 0],
  scan:     [0.30, 0,    900, 0, 0.20, 0.15, 0, 1, 0.8],
  discover: [0.35, 0,    523, 0, 0.30, 0.30, 0, 1, 0.4],
  mine:     [0.22, 0.35, 320, 0, 0.05, 0.05, 0, 1, -0.3],
  thrust:   [0.06, 0.25, 130, 0, 0.12, 0.08, 0, 1, -0.5],
  buy:      [0.30, 0,    660, 0, 0.08, 0.10, 0, 1, 0.3],
  sell:     [0.30, 0,    880, 0, 0.10, 0.12, 0, 1, 0.5],
  crash:    [0.50, 0.20, 90,  0, 0.25, 0.30, 0, 1, -0.6],
  dock:     [0.28, 0,    440, 0, 0.15, 0.15, 0, 1, 0.25],
  win:      [0.40, 0,    523, 0, 0.50, 0.40, 0, 1, 0.5],
  lose:     [0.40, 0,    220, 0, 0.50, 0.50, 0, 1, -0.5],
  deny:     [0.25, 0,    160, 0, 0.08, 0.10, 0, 1, -0.3],
};

const sounds = {};
for (const [name, params] of Object.entries(PRESETS)) {
  sounds[name] = new Sound(params);
}

let muted = false;

export function playSound(name) {
  if (muted || !sounds[name]) return;
  sounds[name].play();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }
