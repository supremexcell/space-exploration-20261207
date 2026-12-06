// STARFALL PROSPECTOR — main.js
// The five-function LittleJS loop and the game state machine. One clear
// job: wire every module together — init the world, run the states, draw
// the frame. All game rules live in ship.js / world.js; all drawing in
// render.js / hud.js; all feel in juice.js.
//
// Pause is the game's own state, not the engine's setPaused: the engine
// stops calling gameUpdate while paused, so the pause menu could never
// unpause itself. Here gameUpdate always runs and each state decides
// what advances.

import {
  engineInit, vec2, keyWasPressed, mouseWasPressed,
  setCanvasFixedSize, setCameraScale, setShowSplashScreen, setCanvasClearColor,
  cameraPos, timeDelta, rgb,
} from '../vendor/littlejs.esm.min.js';
import { CAMERA_SCALE, CANVAS_SIZE, SHIP, UPGRADES } from './config.js';
import { buildWorld, updateWorldPositions, updateAsteroids } from './world.js';
import { makeShip, updateShip, tryScan, tryDock, buyUpgrade, refuel, resetRun } from './ship.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawPaused, drawUpgrade, drawGameOver, drawWin, drawFlash } from './hud.js';
import { Juice } from './juice.js';
import { playSound, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

// ---- game state (one object, shared by every module) ----
const G = {
  state: 'title',       // title | playing | paused | upgrade | gameover | win
  world: null,
  ship: null,
  juice: new Juice(),
  fuel: SHIP.fuelTank,
  hull: SHIP.hullMax,
  ore: 0,
  credits: 120,
  upgrades: { engine: 0, scanner: 0, cargo: 0, drill: 0 },
  upgradeDefs: UPGRADES,
  minedTotal: 0,
  scannedTotal: 0,
  missionTime: 0,
  worldTime: 0,         // single clock for orbits, so states never jump it
  titleTime: 0,
  invulnTimer: 0,
  cargoFullWarned: false,
  winByCredits: false,
  gameoverReason: '',
  log: [],
  shotMode: null,       // ?shot=cover|explore|upgrade|win — posed, deterministic
  cameraLock: null,     // fixed camera while a shot pose is on
  frozen: false,        // hitstop freeze flag
  get cargoCapacity() {
    return SHIP.cargoBase + this.upgrades.cargo * SHIP.cargoBonus;
  },
  addLog(text, kind = 'log') {
    this.log.push({ text, kind });
    if (this.log.length > 40) this.log.shift();
  },
};

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');

function gameInit() {
  setCanvasFixedSize(vec2(CANVAS_SIZE.x, CANVAS_SIZE.y));
  setCameraScale(CAMERA_SCALE);
  setShowSplashScreen(false);
  setCanvasClearColor(rgb(0.02, 0.035, 0.08, 1));
  G.world = buildWorld();
  G.ship = makeShip(G.world);
  G.addLog('Survey ship Starling launched from Port Meridian', 'dim');
  G.addLog('Objective: chart all 6 systems, find the Lost Colony', 'gold');
  if (shotParam) applyShot(G, shotParam);
}

function gameUpdate() {
  const dt = timeDelta;

  // Shot poses are fully frozen: the state is set, the camera is locked,
  // nothing advances — the render is identical on every run.
  if (G.shotMode) {
    if (G.cameraLock) cameraPos.set(G.cameraLock.x, G.cameraLock.y);
    return;
  }

  // Title screen: drift the camera slowly over Harbor, wait for launch.
  if (G.state === 'title') {
    G.titleTime += dt;
    G.worldTime += dt;
    updateWorldPositions(G.world, G.worldTime);
    cameraPos.set(
      G.world.systems[0].pos.x + Math.sin(G.titleTime * 0.07) * 12,
      G.world.systems[0].pos.y + Math.cos(G.titleTime * 0.05) * 6,
    );
    if (keyWasPressed('Enter') || mouseWasPressed(0)) {
      G.state = 'playing';
      playSound('click');
    }
    return;
  }

  // Upgrade bay: number keys buy, F refuels, Enter/Esc undocks.
  if (G.state === 'upgrade') {
    if (keyWasPressed('Digit1')) buyUpgrade(G, 'engine');
    if (keyWasPressed('Digit2')) buyUpgrade(G, 'scanner');
    if (keyWasPressed('Digit3')) buyUpgrade(G, 'cargo');
    if (keyWasPressed('Digit4')) buyUpgrade(G, 'drill');
    if (keyWasPressed('KeyF')) refuel(G);
    if (keyWasPressed('Enter') || keyWasPressed('Escape')) {
      G.state = 'playing';
      G.ship.docked = false;
      playSound('click');
    }
    return;
  }

  // End screens: R restarts the survey.
  if (G.state === 'gameover' || G.state === 'win') {
    if (keyWasPressed('KeyR') || keyWasPressed('Enter')) {
      resetRun(G);
      G.state = 'playing';
      playSound('click');
    }
    return;
  }

  // Paused: P resumes, R restarts. The world holds still by state, not
  // by the engine, so this branch keeps running and can unpause.
  if (G.state === 'paused') {
    if (keyWasPressed('KeyP') || keyWasPressed('Escape')) {
      G.state = 'playing';
      playSound('click');
    }
    if (keyWasPressed('KeyR')) {
      resetRun(G);
      G.state = 'playing';
    }
    return;
  }

  // Playing.
  if (G.frozen) return; // hitstop: the world holds still this frame
  G.missionTime += dt;
  G.worldTime += dt;
  G.invulnTimer = Math.max(0, G.invulnTimer - dt);
  updateWorldPositions(G.world, G.worldTime);
  updateAsteroids(G.world, dt);

  const events = updateShip(G, dt);
  for (const event of events) {
    if (event === 'togglePause') {
      G.state = 'paused';
      playSound('click');
    } else if (event === 'restart') {
      resetRun(G);
    } else if (event === 'mute') {
      toggleMute();
    } else if (event === 'interact') {
      // Docking wins over scanning: at the station the player means dock,
      // and a planet can sit inside scan range of the dock.
      if (!tryDock(G)) tryScan(G);
    } else if (event === 'autopilotOn') {
      G.addLog('Autopilot engaged', 'dim');
    } else if (event === 'arrived') {
      G.addLog('Waypoint reached', 'dim');
      playSound('click');
    }
  }

  // Stranded: fuel empty and drifting to a stop ends the survey.
  if (G.fuel <= 0 && G.ship.vel.length() < 0.5 && G.state === 'playing') {
    G.state = 'gameover';
    G.gameoverReason = 'Out of fuel, adrift between the stars';
    playSound('lose');
  }

  // Camera follows the ship.
  cameraPos.set(G.ship.pos.x, G.ship.pos.y);
}

function gameUpdatePost() {
  // Juice runs even while the world is frozen: shake decays, hitstop ends.
  G.frozen = G.juice.update(timeDelta);
  G.juice.updateParticles(timeDelta);
}

function gameRender() {
  drawWorld(G);
}

function gameRenderPost() {
  if (G.state === 'title') {
    drawTitle(G);
  } else if (G.state === 'paused') {
    drawHUD(G);
    drawPaused(G);
  } else if (G.state === 'upgrade') {
    drawHUD(G);
    drawUpgrade(G);
  } else if (G.state === 'gameover') {
    drawHUD(G);
    drawGameOver(G);
  } else if (G.state === 'win') {
    drawHUD(G);
    drawWin(G);
  } else {
    drawHUD(G);
  }
  drawFlash(G.juice.flash);
}

engineInit(gameInit, gameUpdate, gameUpdatePost, gameRender, gameRenderPost);

// Read-only debug handle for play-testing (lets a test harness read the
// live state without touching it): window.__starfall.state, .ship, .fuel…
window.__starfall = G;
