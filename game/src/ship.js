// STARFALL PROSPECTOR — ship.js
// The survey ship: thrust physics, keyboard + mouse input, autopilot,
// scanning, mining, docking and collisions. One clear job: everything the
// ship does, and nothing about how it is drawn or scored.

import { vec2, rgb, keyIsDown, keyWasPressed, mouseWasPressed, mousePos } from '../vendor/littlejs.esm.min.js';
import { SHIP, SCANNER, DRILL, ECONOMY, WIN_CONDITION } from './config.js';
import { nearestBody, systemsCharted } from './world.js';
import { playSound } from './audio.js';

export function makeShip(world) {
  return {
    pos: vec2(world.systems[0].pos.x + 14, world.systems[0].pos.y + 4),
    vel: vec2(0, 0),
    angle: -Math.PI / 2, // facing up-right toward the map
    thrusting: false,
    braking: false,
    navTarget: null,     // { pos, label } waypoint from a mouse click
    autopilot: false,
    docked: false,
    thrustSoundTimer: 0,
  };
}

export function shipForward(ship) {
  // LittleJS 2D angles run clockwise with y up: angle 0 points up.
  return vec2(Math.sin(ship.angle), Math.cos(ship.angle));
}

function angleTo(from, to) {
  return Math.atan2(to.x - from.x, to.y - from.y);
}

function angleDelta(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Read keyboard + mouse and move the ship. Returns a list of action events
// for main.js to act on: 'scan', 'dock', 'togglePause', 'restart', 'mute'.
export function updateShip(G, dt) {
  const ship = G.ship;
  const events = [];
  ship.thrusting = false;
  ship.braking = false;

  if (keyWasPressed('KeyP')) events.push('togglePause');
  if (keyWasPressed('KeyR')) events.push('restart');
  if (keyWasPressed('KeyM')) events.push('mute');
  if (keyWasPressed('KeyE')) events.push('interact');
  if (keyWasPressed('KeyT')) {
    ship.autopilot = !ship.autopilot && !!ship.navTarget;
    events.push(ship.autopilot ? 'autopilotOn' : 'autopilotOff');
  }

  // Mouse: click anywhere on the map to set a nav waypoint.
  if (mouseWasPressed(0) && G.state === 'playing') {
    const clicked = nearestBody(G.world, mousePos, 6);
    if (clicked) {
      ship.navTarget = { pos: clicked.body.pos.copy(), label: clicked.body.name, body: clicked.body };
    } else {
      ship.navTarget = { pos: mousePos.copy(), label: 'WAYPOINT', body: null };
    }
    ship.autopilot = false;
    playSound('click');
  }

  // Steering: A/D or arrow keys rotate; W / Up thrusts; S / Down brakes.
  const left = keyIsDown('KeyA') || keyIsDown('ArrowLeft');
  const right = keyIsDown('KeyD') || keyIsDown('ArrowRight');
  const thrustKey = keyIsDown('KeyW') || keyIsDown('ArrowUp');
  const brakeKey = keyIsDown('KeyS') || keyIsDown('ArrowDown');

  if (left) ship.angle -= SHIP.rotateSpeed * dt;
  if (right) ship.angle += SHIP.rotateSpeed * dt;

  // Autopilot: turn toward the waypoint, thrust when aligned, brake near it.
  if (ship.autopilot && ship.navTarget) {
    const toTarget = ship.navTarget.pos.copy().subtract(ship.pos);
    const dist = toTarget.length();
    const want = angleTo(ship.pos, ship.navTarget.pos);
    const turn = angleDelta(want, ship.angle);
    ship.angle += Math.max(-SHIP.rotateSpeed * dt, Math.min(SHIP.rotateSpeed * dt, turn));
    if (dist < 2.5) {
      ship.autopilot = false;
      ship.navTarget = null;
      events.push('arrived');
    } else if (Math.abs(turn) < 0.35) {
      applyThrust(G, dt, dist < 8 ? 0.4 : 1);
    } else if (dist < 6) {
      applyBrake(G, dt);
    }
  } else if (thrustKey) {
    applyThrust(G, dt, 1);
  }
  if (brakeKey) applyBrake(G, dt);

  // Drag and integrate.
  const dragFactor = Math.exp(-SHIP.drag * dt);
  ship.vel.x *= dragFactor;
  ship.vel.y *= dragFactor;
  const maxSpeed = SHIP.maxSpeed[G.upgrades.engine];
  if (ship.vel.length() > maxSpeed) ship.vel.normalize(maxSpeed);
  ship.pos.x += ship.vel.x * dt;
  ship.pos.y += ship.vel.y * dt;

  // Soft world bounds: the map ends, the ship bounces gently back in.
  const B = { x: 138, y: 88 };
  if (ship.pos.x > B.x) { ship.pos.x = B.x; ship.vel.x = -Math.abs(ship.vel.x) * 0.4; }
  if (ship.pos.x < -B.x) { ship.pos.x = -B.x; ship.vel.x = Math.abs(ship.vel.x) * 0.4; }
  if (ship.pos.y > B.y) { ship.pos.y = B.y; ship.vel.y = -Math.abs(ship.vel.y) * 0.4; }
  if (ship.pos.y < -B.y) { ship.pos.y = -B.y; ship.vel.y = Math.abs(ship.vel.y) * 0.4; }

  // Mining: hold Space near a scanned, un-depleted body.
  if (keyIsDown('Space')) tryMine(G, dt);

  // Collisions with bodies and asteroids.
  collideBodies(G);
  collideAsteroids(G);

  // Thrust sound: a soft puff while burning.
  if (ship.thrusting) {
    ship.thrustSoundTimer -= dt;
    if (ship.thrustSoundTimer <= 0) {
      playSound('thrust');
      ship.thrustSoundTimer = 0.16;
    }
  }
  return events;
}

function applyThrust(G, dt, power) {
  const ship = G.ship;
  if (G.fuel <= 0) return; // stranded: no thrust without fuel
  const fwd = shipForward(ship);
  ship.vel.x += fwd.x * SHIP.thrustAccel * power * dt;
  ship.vel.y += fwd.y * SHIP.thrustAccel * power * dt;
  G.fuel = Math.max(0, G.fuel - SHIP.fuelBurn * power * dt * (1 - 0.12 * G.upgrades.engine));
  ship.thrusting = true;
  G.juice.thrustPuff(
    ship.pos.copy().add(fwd.copy().scale(-1.1)),
    ship.angle,
    rgb(1, 0.62, 0.25),
  );
}

function applyBrake(G, dt) {
  const ship = G.ship;
  const speed = ship.vel.length();
  if (speed < 0.1) return;
  const decel = Math.min(speed, SHIP.brakeAccel * dt);
  ship.vel.normalize(speed - decel);
  ship.braking = true;
}

function tryMine(G, dt) {
  const ship = G.ship;
  // Find the closest scanned body inside mining reach.
  let best = null, bestD = Infinity;
  for (const body of G.world.bodies) {
    if (!body.scanned || body.depleted) continue;
    const d = body.pos.distance(ship.pos) - body.radius;
    if (d < DRILL.range && d < bestD) { best = body; bestD = d; }
  }
  if (!best) return;
  const capacity = G.cargoCapacity;
  if (G.ore >= capacity) {
    if (!G.cargoFullWarned) {
      G.cargoFullWarned = true;
      G.addLog('CARGO FULL — sell at Port Meridian', 'warn');
      playSound('deny');
    }
    return;
  }
  G.cargoFullWarned = false;
  const rate = DRILL.rate[G.upgrades.drill];
  const mined = Math.min(rate * dt, best.remaining, capacity - G.ore);
  if (mined <= 0) return;
  best.remaining -= mined;
  G.ore += mined;
  G.minedTotal += mined;
  // Sparkle at the mining point, on the body's near edge.
  const dir = best.pos.copy().subtract(ship.pos).normalize();
  const at = ship.pos.copy().add(dir.scale(bestD + best.radius * 0.5));
  G.juice.burst(at, rgb(1, 0.72, 0.3), 2, 3, 0.14, 0.5);
  if (Math.random() < dt * 8) playSound('mine');
  if (best.remaining <= 0) {
    best.depleted = true;
    G.addLog(`${best.name} depleted — ${best.type.ore} exhausted`, 'dim');
    G.juice.floatText(best.pos, 'DEPLETED', rgb(0.6, 0.66, 0.78));
  }
}

// Scan the nearest unscanned body in range. Returns the body or null.
export function tryScan(G) {
  const range = SCANNER.range[G.upgrades.scanner];
  const near = nearestBody(G.world, G.ship.pos, range, true);
  if (!near) return null;
  const body = near.body;
  body.scanned = true;
  G.credits += SCANNER.surveyPayout;
  G.scannedTotal++;
  G.addLog(`Scanned ${body.name} — rich in ${body.type.ore} (+${SCANNER.surveyPayout}cr survey)`, 'scan');
  G.juice.burst(body.pos, rgb(0.45, 0.85, 1), 22, 8, 0.2, 0.9);
  G.juice.floatText(body.pos, `+${SCANNER.surveyPayout} CR`, rgb(1, 0.82, 0.48));
  G.juice.addTrauma(0.12);
  playSound('scan');
  if (body.name === WIN_CONDITION.colonyName) {
    G.addLog(`LOST COLONY FOUND — ${WIN_CONDITION.colonyName} located!`, 'gold');
    playSound('discover');
    G.juice.flashWhite(0.5);
    G.juice.hitstop(0.09);
  } else {
    playSound('discover');
  }
  // System charted?
  const sys = G.world.systems[body.system];
  if (sys.bodies.every((b) => b.scanned)) {
    sys.charted = true;
    G.credits += SCANNER.chartBonus;
    G.addLog(`System charted: ${sys.name} (+${SCANNER.chartBonus}cr)`, 'gold');
    G.juice.flashWhite(0.3);
  }
  checkWin(G);
  return body;
}

export function tryDock(G) {
  const st = G.world.station;
  if (st.pos.distance(G.ship.pos) < st.radius + 5) {
    // Sell the hold and open the upgrade bay.
    const earned = Math.floor(G.ore) * ECONOMY.orePrice;
    if (G.ore > 0) {
      G.credits += earned;
      G.addLog(`Sold ${Math.floor(G.ore)} ore at Port Meridian (+${earned}cr)`, 'gold');
      playSound('sell');
    }
    G.ore = 0;
    G.ship.docked = true;
    G.ship.vel.set(0, 0);
    G.ship.autopilot = false;
    G.state = 'upgrade';
    playSound('dock');
    checkWin(G); // selling can push credits over the 10,000 win line
    return true;
  }
  return false;
}

export function buyUpgrade(G, key) {
  const def = G.upgradeDefs.find((u) => u.key === key);
  if (!def) return false;
  const level = G.upgrades[key];
  if (level >= 2) return false;
  const cost = def.costs[level];
  if (G.credits < cost) { playSound('deny'); return false; }
  G.credits -= cost;
  G.upgrades[key] = level + 1;
  G.addLog(`${def.name} upgraded to Mk ${level + 2} (-${cost}cr)`, 'gold');
  playSound('buy');
  return true;
}

export function refuel(G) {
  const need = SHIP.fuelTank - G.fuel;
  if (need <= 0.5) return false;
  const cost = Math.ceil(need) * ECONOMY.fuelPrice;
  if (G.credits < cost) { playSound('deny'); return false; }
  G.credits -= cost;
  G.fuel = SHIP.fuelTank;
  G.addLog(`Refuelled to full (-${cost}cr)`, 'dim');
  playSound('buy');
  return true;
}

function collideBodies(G) {
  const ship = G.ship;
  for (const body of G.world.bodies) {
    const d = body.pos.distance(ship.pos);
    const min = body.radius + SHIP.radius;
    if (d < min && d > 0.001) {
      const push = body.pos.copy().subtract(ship.pos).normalize().scale(min - d);
      ship.pos.subtract(push);
      const speed = ship.vel.length();
      if (speed > 4) {
        damageHull(G, Math.round(speed * 1.2));
        ship.vel.reflect(push.copy().normalize(), 0.4);
        G.juice.burst(ship.pos, rgb(1, 0.4, 0.3), 18, 7, 0.22, 0.8);
      } else {
        ship.vel.scale(0.5);
      }
    }
  }
}

function collideAsteroids(G) {
  const ship = G.ship;
  for (const rock of G.world.asteroids) {
    const d = rock.pos.distance(ship.pos);
    const min = rock.radius + SHIP.radius;
    if (d < min && d > 0.001) {
      const push = rock.pos.copy().subtract(ship.pos).normalize().scale(min - d);
      ship.pos.subtract(push);
      const speed = ship.vel.length();
      if (speed > 3) {
        damageHull(G, Math.round(speed));
        ship.vel.reflect(push.copy().normalize(), 0.5);
        G.juice.burst(ship.pos, rgb(1, 0.5, 0.35), 16, 7, 0.2, 0.7);
        rock.vel.x += push.x * 0.4;
        rock.vel.y += push.y * 0.4;
      } else {
        ship.vel.scale(0.6);
      }
    }
  }
}

export function damageHull(G, amount) {
  if (G.state !== 'playing' || G.invulnTimer > 0) return;
  G.hull = Math.max(0, G.hull - amount);
  G.invulnTimer = 0.6;
  G.juice.addTrauma(0.45);
  G.juice.hitstop(0.06);
  G.juice.flashWhite(0.35);
  playSound('crash');
  G.addLog(`Hull hit! -${amount} integrity`, 'warn');
  if (G.hull <= 0) {
    G.state = 'gameover';
    G.gameoverReason = 'Hull destroyed by impacts';
    playSound('lose');
  }
}

export function checkWin(G) {
  const charted = systemsCharted(G.world);
  const colony = G.world.bodies.find((b) => b.name === WIN_CONDITION.colonyName);
  if (charted >= WIN_CONDITION.systemsToChart && colony && colony.scanned) {
    G.state = 'win';
    playSound('win');
    G.juice.flashWhite(0.6);
  } else if (G.credits >= ECONOMY.winCredits) {
    G.state = 'win';
    G.winByCredits = true;
    playSound('win');
  }
}

// Rebuild a fresh run (restart after game over / win / R key).
export function resetRun(G) {
  const world = G.world;
  G.ship = makeShip(world);
  G.fuel = SHIP.fuelTank;
  G.hull = SHIP.hullMax;
  G.ore = 0;
  G.credits = 120;
  G.upgrades = { engine: 0, scanner: 0, cargo: 0, drill: 0 };
  G.minedTotal = 0;
  G.scannedTotal = 0;
  G.missionTime = 0;
  G.invulnTimer = 0;
  G.cargoFullWarned = false;
  G.winByCredits = false;
  G.gameoverReason = '';
  G.log = [];
  for (const body of world.bodies) {
    body.scanned = false;
    body.depleted = false;
    body.remaining = body.maxRemaining;
  }
  for (const sys of world.systems) sys.charted = false;
  G.juice.particles.length = 0;
  G.juice.floaters.length = 0;
  G.addLog('Survey ship Starling launched from Port Meridian', 'dim');
  G.addLog('Objective: chart all 6 systems, find the Lost Colony', 'gold');
}
