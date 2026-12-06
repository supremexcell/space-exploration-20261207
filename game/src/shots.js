// STARFALL PROSPECTOR — shots.js
// Scripted screenshot poses. One clear job: put the game into a fixed,
// readable state for each screenshot (?shot=cover|explore|upgrade|win)
// so the images are real renders of the game's own code, identical on
// every run. Nothing here edits pixels — it only sets game state.
//
// Planet names are drawn from a shuffled list in world.js, so poses
// resolve bodies from the world itself, never from a hardcoded name.

import { vec2, rgb, setCameraScale } from '../vendor/littlejs.esm.min.js';
import { CAMERA_SCALE } from './config.js';

function setLog(G, lines) {
  G.log = lines.map((text) => ({ text, kind: 'log' }));
}

function chartSystem(G, index) {
  const sys = G.world.systems[index];
  for (const body of sys.bodies) body.scanned = true;
  sys.charted = true;
}

export function applyShot(G, shot) {
  const world = G.world;
  G.shotMode = shot;
  G.state = 'playing';
  G.missionTime = 0;
  G.titleTime = 0;

  if (shot === 'cover') {
    // The cover: ship beside Harbor with planets, station, HUD, log and
    // a nav line all in one frame. Everything the brief asks for, visible.
    const harbor = world.systems[0];
    const b0 = harbor.bodies[0];
    const b1 = harbor.bodies[1];
    G.missionTime = 134;
    G.fuel = 78;
    G.hull = 100;
    G.ore = 34;
    G.credits = 1240;
    G.upgrades = { engine: 1, scanner: 0, cargo: 0, drill: 0 };
    chartSystem(G, 0);
    b0.remaining = b0.maxRemaining * 0.6;
    G.ship.pos.set(b0.pos.x - 6, b0.pos.y + 3);
    G.ship.vel.set(1.5, 0.5);
    G.ship.angle = -0.6;
    G.ship.thrusting = true;
    G.ship.navTarget = { pos: b0.pos.copy(), label: b0.name, body: b0 };
    // Frame the Harbor star, the station and the first planet together.
    G.cameraLock = vec2(
      (harbor.pos.x + b0.pos.x) / 2 - 2,
      (harbor.pos.y + b0.pos.y) / 2 + 6.5,
    );
    setLog(G, [
      `T+00:41  Scanned ${b0.name} — rich in ${b0.type.ore} (+15cr survey)`,
      `T+01:12  Scanned ${b1.name} — rich in ${b1.type.ore} (+15cr survey)`,
      'T+01:38  System charted: HARBOR (+60cr)',
      'T+02:14  Mined 34 ore — hold SPACE near a scanned world',
    ]);
    G.juice.burst(b0.pos, rgb(1, 0.72, 0.3), 10, 4, 0.2, 0.8);
  } else if (shot === 'explore') {
    // Zoom out for this shot: the two Verdant bodies are ~19 units
    // apart, too far to frame with labels at the normal scale.
    setCameraScale(20);
    // Mid-flight between Ember Reach and Verdant Belt, asteroid field,
    // autopilot on, a fresh discovery in the log.
    const verdant = world.systems[2];
    const target = verdant.bodies[0];
    G.missionTime = 486;
    G.fuel = 54;
    G.hull = 88;
    G.ore = 12;
    G.credits = 2310;
    G.upgrades = { engine: 1, scanner: 1, cargo: 1, drill: 0 };
    chartSystem(G, 0);
    chartSystem(G, 1);
    target.scanned = true;
    G.ship.pos.set(target.pos.x - 9, target.pos.y - 5);
    G.ship.vel.set(6, 3);
    G.ship.angle = 0.9;
    G.ship.thrusting = true;
    G.ship.autopilot = true;
    G.ship.navTarget = { pos: target.pos.copy(), label: target.name, body: target };
    // Frame both Verdant Belt bodies, so the shot shows a system, not a void.
    const other = verdant.bodies.find((b) => b !== target) || target;
    G.cameraLock = vec2((target.pos.x + other.pos.x) / 2, (target.pos.y + other.pos.y) / 2);
    setLog(G, [
      'T+04:02  System charted: EMBER REACH (+60cr)',
      `T+06:44  Scanned ${target.name} — rich in ${target.type.ore} (+15cr survey)`,
      'T+07:31  Hull hit! -8 integrity',
      `T+08:06  Autopilot engaged — waypoint ${target.name}`,
    ]);
  } else if (shot === 'upgrade') {
    // Docked at Port Meridian with the upgrade bay open.
    const frost = world.systems[3];
    const scanned = frost.bodies[0];
    G.missionTime = 902;
    G.fuel = 41;
    G.hull = 100;
    G.ore = 0;
    G.credits = 2470;
    G.upgrades = { engine: 1, scanner: 1, cargo: 0, drill: 1 };
    chartSystem(G, 0);
    chartSystem(G, 1);
    chartSystem(G, 2);
    scanned.scanned = true;
    const st = world.station;
    G.ship.pos.set(st.pos.x + 4, st.pos.y + 2);
    G.ship.vel.set(0, 0);
    G.ship.docked = true;
    G.state = 'upgrade';
    G.cameraLock = vec2(st.pos.x, st.pos.y);
    setLog(G, [
      'T+11:20  Sold 58 ore at Port Meridian (+348cr)',
      'T+11:21  SCANNER upgraded to Mk 2 (-280cr)',
      `T+12:44  Scanned ${scanned.name} — rich in ${scanned.type.ore} (+15cr survey)`,
      'T+15:02  Docked at Port Meridian — welcome back, surveyor',
    ]);
  } else if (shot === 'win') {
    // Victory: every system charted, the Lost Colony found.
    G.missionTime = 1847;
    G.fuel = 63;
    G.hull = 92;
    G.ore = 8;
    G.credits = 4120;
    G.upgrades = { engine: 2, scanner: 2, cargo: 1, drill: 2 };
    G.scannedTotal = 17;
    G.minedTotal = 412;
    for (let i = 0; i < 6; i++) chartSystem(G, i);
    const colony = world.bodies.find((b) => b.name === 'SS WAYFARER');
    if (colony) colony.scanned = true;
    G.ship.pos.set(112, -52);
    G.ship.vel.set(0, 0);
    G.ship.angle = 0.4;
    G.state = 'win';
    G.cameraLock = vec2(112, -52);
    setLog(G, [
      'T+28:10  System charted: THE SHALLOWS (+60cr)',
      "T+29:33  LOST COLONY FOUND — SS WAYFARER located!",
      "T+30:01  System charted: VEIL'S END (+60cr)",
      'T+30:47  MISSION COMPLETE — all six systems charted',
    ]);
  }

  // Freeze the world clock for the pose so orbits and twinkle hold still.
  world.time = 0;
  for (const body of world.bodies) {
    const sys = world.systems[body.system];
    const a = body.orbitAngle;
    body.pos.set(sys.pos.x + Math.cos(a) * body.orbitRadius, sys.pos.y + Math.sin(a) * body.orbitRadius);
  }
  const st = world.station;
  st.pos.set(
    world.systems[0].pos.x + Math.cos(st.orbitAngle) * st.orbitRadius,
    world.systems[0].pos.y + Math.sin(st.orbitAngle) * st.orbitRadius,
  );
}
