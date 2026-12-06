// STARFALL PROSPECTOR — hud.js
// The interface: top resource bar, discovery log, minimap, context hints
// and the title / pause / upgrade / game-over / win screens. One clear
// job: everything drawn in screen space. All text is drawn with
// drawTextScreen; all panels with drawRect in screen space.

import {
  vec2, rgb, drawRect, drawCircle, drawLine, drawTextScreen, mainCanvasSize,
} from '../vendor/littlejs.esm.min.js';
import { SHIP, ECONOMY, UPGRADES } from './config.js';
import { systemsCharted, shipCargoCapacity } from './world.js';
import { isMuted } from './audio.js';

const PANEL = rgb(0.02, 0.05, 0.11, 0.92);
const EDGE = rgb(0.43, 0.71, 1, 0.45);
const TEXT = rgb(0.87, 0.92, 1, 1);
const DIM = rgb(0.56, 0.66, 0.78, 1);
const GOLD = rgb(1, 0.82, 0.48, 1);
const GREEN = rgb(0.37, 0.83, 0.37, 1);
const BLUE = rgb(0.3, 0.65, 1, 1);
const ORANGE = rgb(1, 0.72, 0.3, 1);
const RED = rgb(1, 0.35, 0.3, 1);
const LOGGREEN = rgb(0.62, 0.91, 0.79, 1);

function panel(x, y, w, h) {
  drawRect(vec2(x + w / 2, y + h / 2), vec2(w, h), PANEL, 0, true, true);
  // Thin edge: four hairlines.
  drawRect(vec2(x + w / 2, y), vec2(w, 1.5), EDGE, 0, true, true);
  drawRect(vec2(x + w / 2, y + h), vec2(w, 1.5), EDGE, 0, true, true);
  drawRect(vec2(x, y + h / 2), vec2(1.5, h), EDGE, 0, true, true);
  drawRect(vec2(x + w, y + h / 2), vec2(1.5, h), EDGE, 0, true, true);
}

function bar(x, y, w, h, frac, color) {
  drawRect(vec2(x + w / 2, y + h / 2), vec2(w, h), rgb(0.1, 0.13, 0.2, 0.9), 0, true, true);
  drawRect(vec2(x + (w * frac) / 2, y + h / 2), vec2(Math.max(0, w * frac), h), color, 0, true, true);
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function fmtNum(n) {
  return Math.floor(n).toLocaleString('en-US');
}

// ---- in-game HUD (playing / paused) ----
export function drawHUD(G) {
  const W = mainCanvasSize.x, H = mainCanvasSize.y;
  const charted = systemsCharted(G.world);
  const capacity = shipCargoCapacity(G.upgrades);

  // Top bar: resources.
  panel(0, 0, W, 46);
  drawTextScreen('STARFALL PROSPECTOR', vec2(16, 29), 17, GOLD, 0, rgb(0, 0, 0, 1), 'left');
  const fuelColor = G.fuel < 20 ? RED : GREEN;
  const hullColor = G.hull < 30 ? RED : BLUE;
  drawTextScreen(`FUEL ${Math.ceil(G.fuel)}`, vec2(226, 30), 18, fuelColor, 0, rgb(0, 0, 0, 1), 'left');
  bar(300, 20, 95, 10, G.fuel / SHIP.fuelTank, fuelColor);
  drawTextScreen(`HULL ${Math.ceil(G.hull)}`, vec2(410, 30), 18, hullColor, 0, rgb(0, 0, 0, 1), 'left');
  bar(500, 20, 95, 10, G.hull / SHIP.hullMax, hullColor);
  drawTextScreen(`ORE ${Math.floor(G.ore)}/${capacity}`, vec2(610, 30), 18, ORANGE, 0, rgb(0, 0, 0, 1), 'left');
  bar(710, 20, 80, 10, G.ore / capacity, ORANGE);
  drawTextScreen(`CREDITS ${fmtNum(G.credits)}`, vec2(806, 30), 18, GOLD, 0, rgb(0, 0, 0, 1), 'left');
  drawTextScreen(`SYSTEMS ${charted}/6   TIME ${fmtTime(G.missionTime)}`, vec2(W - 16, 30), 18, TEXT, 0, rgb(0, 0, 0, 1), 'right');

  // Discovery log, bottom-left. The log is the game's memory: what was found.
  const logLines = G.log.slice(-6);
  const logH = 26 + logLines.length * 20;
  panel(12, H - 12 - logH, 460, logH);
  drawTextScreen('— DISCOVERY LOG —', vec2(24, H - 12 - logH + 18), 14, DIM, 0, rgb(0, 0, 0, 1), 'left');
  logLines.forEach((entry, i) => {
    const color = entry.kind === 'warn' ? RED : entry.kind === 'gold' ? GOLD : entry.kind === 'scan' ? LOGGREEN : DIM;
    drawTextScreen(entry.text, vec2(24, H - 12 - logH + 40 + i * 20), 15, color, 0, rgb(0, 0, 0, 1), 'left');
  });

  // Context hint, bottom-centre — only while actually flying.
  const hint = G.state === 'playing' ? contextHint(G) : null;
  if (hint) {
    // Bottom-right, not bottom-centre: the star map's centre belongs to
    // the world (the home star sits there on the cover), not to the hint.
    const w = 26 + hint.length * 9.6;
    panel(W - 12 - w, H - 44, w, 30);
    drawTextScreen(hint, vec2(W - 12 - w / 2, H - 22), 16, TEXT, 0, rgb(0, 0, 0, 1), 'center');
  }

  drawMinimap(G);
}

function contextHint(G) {
  const ship = G.ship;
  if (ship.docked) return null;
  const st = G.world.station;
  if (st.pos.distance(ship.pos) < st.radius + 5) return 'E — DOCK AT PORT MERIDIAN';
  for (const body of G.world.bodies) {
    const d = body.pos.distance(ship.pos) - body.radius;
    if (!body.scanned && d < 14) return `E — SCAN ${body.name}`;
    if (body.scanned && !body.depleted && d < 4.5) return 'HOLD SPACE — MINE ' + body.type.ore.toUpperCase();
  }
  if (ship.navTarget) return ship.autopilot ? 'AUTOPILOT ENGAGED — T to cancel' : 'T — AUTOPILOT TO WAYPOINT';
  if (G.fuel < 20) return 'LOW FUEL — return to Port Meridian';
  return 'WASD thrust • E scan • SPACE mine • CLICK set waypoint';
}

function drawMinimap(G) {
  const W = mainCanvasSize.x;
  const x = W - 216, y = 58, w = 204, h = 132;
  panel(x, y, w, h);
  drawTextScreen('STAR MAP', vec2(x + 10, y + 16), 13, DIM, 0, rgb(0, 0, 0, 1), 'left');
  const toMap = (p) => vec2(x + 12 + ((p.x + 140) / 280) * (w - 24), y + 24 + ((p.y + 90) / 180) * (h - 36));
  for (const system of G.world.systems) {
    const mp = toMap(system.pos);
    drawCircle(mp, system.charted ? 7 : 5, system.charted ? GREEN : GOLD, 0, rgb(0, 0, 0, 0), true, true);
  }
  for (const body of G.world.bodies) {
    if (!body.scanned) continue;
    drawCircle(toMap(body.pos), 2, LOGGREEN, 0, rgb(0, 0, 0, 0), true, true);
  }
  // Ship marker.
  const sp = toMap(G.ship.pos);
  drawCircle(sp, 4, rgb(1, 1, 1, 1), 0, rgb(0, 0, 0, 0), true, true);
  if (G.ship.navTarget) {
    const tp = toMap(G.ship.navTarget.pos);
    drawLine(sp, tp, 1, rgb(0.45, 0.85, 1, 0.8), vec2(0, 0), 0, true, true);
    drawCircle(tp, 4, rgb(0, 0, 0, 0), 0, rgb(0.45, 0.85, 1, 1), true, true);
  }
  drawTextScreen(isMuted() ? 'M — SOUND OFF' : 'M — SOUND ON', vec2(x + 10, y + h - 8), 12, DIM, 0, rgb(0, 0, 0, 1), 'left');
}

// ---- full-screen states ----
function dimScreen() {
  const W = mainCanvasSize.x, H = mainCanvasSize.y;
  drawRect(vec2(W / 2, H / 2), vec2(W, H), rgb(0.02, 0.04, 0.09, 0.86), 0, true, true);
}

function titleBlock(title, subtitle, y) {
  const W = mainCanvasSize.x;
  drawTextScreen(title, vec2(W / 2, y), 54, GOLD, 2, rgb(0, 0, 0, 1), 'center');
  drawTextScreen(subtitle, vec2(W / 2, y + 44), 20, TEXT, 0, rgb(0, 0, 0, 1), 'center');
}

export function drawTitle(G) {
  const W = mainCanvasSize.x, H = mainCanvasSize.y;
  dimScreen();
  titleBlock('STARFALL PROSPECTOR', 'A survey ship, six star systems, one lost colony.', 150);
  const lines = [
    'WASD / ARROWS — thrust & steer      SPACE — mine ore',
    'E — scan a planet / dock at Port Meridian      CLICK — set a waypoint',
    'T — autopilot to waypoint      P — pause      R — restart      M — sound',
    '',
    'Scan every body to chart all 6 systems.',
    'Mine ore, sell it at Port Meridian, buy upgrades,',
    'and find the lost colony ship SS WAYFARER in Veil\'s End.',
    'Run out of fuel or hull and the survey ends.',
  ];
  lines.forEach((line, i) => {
    drawTextScreen(line, vec2(W / 2, 268 + i * 28), 18, i < 3 ? TEXT : DIM, 0, rgb(0, 0, 0, 1), 'center');
  });
  const blink = 0.55 + 0.45 * Math.sin(G.titleTime * 3);
  drawTextScreen('CLICK OR PRESS ENTER TO LAUNCH', vec2(W / 2, H - 96), 24, rgb(1, 0.82, 0.48, blink), 1, rgb(0, 0, 0, 1), 'center');
  drawTextScreen('Original game • art, names and sounds made for this bounty', vec2(W / 2, H - 58), 14, DIM, 0, rgb(0, 0, 0, 1), 'center');
}

export function drawPaused(G) {
  dimScreen();
  const W = mainCanvasSize.x;
  titleBlock('PAUSED', 'The survey waits. The stars do not.', 240);
  drawTextScreen('P — resume      R — restart      M — sound', vec2(W / 2, 340), 18, TEXT, 0, rgb(0, 0, 0, 1), 'center');
}

export function drawUpgrade(G) {
  const W = mainCanvasSize.x, H = mainCanvasSize.y;
  dimScreen();
  titleBlock('PORT MERIDIAN — UPGRADE BAY', 'Ore sold. Fuel up, bolt on, fly further.', 110);
  drawTextScreen(`CREDITS ${fmtNum(G.credits)}      FUEL ${Math.ceil(G.fuel)}/100      ORE ${Math.floor(G.ore)}`, vec2(W / 2, 190), 20, GOLD, 0, rgb(0, 0, 0, 1), 'center');

  const y0 = 240;
  UPGRADES.forEach((def, i) => {
    const level = G.upgrades[def.key];
    const y = y0 + i * 62;
    panel(W / 2 - 320, y, 640, 52);
    const maxed = level >= 2;
    const cost = maxed ? null : def.costs[level];
    drawTextScreen(`${i + 1} — ${def.name} Mk ${level + 1}${maxed ? ' (MAX)' : ''}`, vec2(W / 2 - 300, y + 32), 19, TEXT, 0, rgb(0, 0, 0, 1), 'left');
    drawTextScreen(def.desc, vec2(W / 2 + 40, y + 32), 16, DIM, 0, rgb(0, 0, 0, 1), 'left');
    drawTextScreen(maxed ? '—' : `${cost}cr`, vec2(W / 2 + 300, y + 32), 19, maxed ? DIM : (G.credits >= cost ? GOLD : RED), 0, rgb(0, 0, 0, 1), 'right');
  });
  const fuelCost = Math.ceil(100 - G.fuel) * ECONOMY.fuelPrice;
  drawTextScreen(`F — REFUEL TO FULL (${fuelCost}cr)      ENTER / ESC — UNDOCK AND FLY`, vec2(W / 2, y0 + 4 * 62 + 20), 18, TEXT, 0, rgb(0, 0, 0, 1), 'center');
  drawTextScreen('Upgrades persist for the whole survey. Spend wisely — Veil\'s End is far.', vec2(W / 2, y0 + 4 * 62 + 56), 15, DIM, 0, rgb(0, 0, 0, 1), 'center');
}

export function drawGameOver(G) {
  dimScreen();
  const W = mainCanvasSize.x;
  titleBlock('SURVEY ENDED', G.gameoverReason || 'The ship is gone.', 220);
  drawTextScreen(`Systems charted ${systemsCharted(G.world)}/6   •   Bodies scanned ${G.scannedTotal}   •   Ore mined ${Math.floor(G.minedTotal)}`, vec2(W / 2, 320), 18, TEXT, 0, rgb(0, 0, 0, 1), 'center');
  drawTextScreen('R — FLY AGAIN', vec2(W / 2, 400), 24, GOLD, 1, rgb(0, 0, 0, 1), 'center');
}

export function drawWin(G) {
  const W = mainCanvasSize.x;
  dimScreen();
  titleBlock('MISSION COMPLETE', G.winByCredits
    ? '10,000 credits banked — the survey is funded for a decade.'
    : 'All six systems charted. The Lost Colony is found.', 200);
  drawTextScreen(`TIME ${fmtTime(G.missionTime)}   •   BODIES SCANNED ${G.scannedTotal}   •   ORE MINED ${Math.floor(G.minedTotal)}   •   CREDITS ${fmtNum(G.credits)}`, vec2(W / 2, 300), 18, TEXT, 0, rgb(0, 0, 0, 1), 'center');
  drawTextScreen('The Starling sails home. The map is yours.', vec2(W / 2, 350), 18, GOLD, 0, rgb(0, 0, 0, 1), 'center');
  drawTextScreen('R — SURVEY AGAIN', vec2(W / 2, 420), 24, GOLD, 1, rgb(0, 0, 0, 1), 'center');
}

// White flash overlay (hit / discovery), drawn last in screen space.
export function drawFlash(alpha) {
  if (alpha <= 0.01) return;
  const W = mainCanvasSize.x, H = mainCanvasSize.y;
  drawRect(vec2(W / 2, H / 2), vec2(W, H), rgb(1, 1, 1, alpha * 0.5), 0, true, true);
}
