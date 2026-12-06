// STARFALL PROSPECTOR — world.js
// The star map: systems, planets, derelicts, asteroids and the starfield.
// One clear job: build the whole explorable map from the fixed seed and
// answer "what is near the ship" for scanning, mining and docking.

import { vec2 } from '../vendor/littlejs.esm.min.js';
import { WORLD_SEED, WORLD_SIZE, SYSTEMS, BODY_TYPES, SHIP } from './config.js';
import { SeededRandom, makeNoise2D } from './random.js';

// Planet names are original inventions for this game.
const PLANET_NAMES = [
  'Tern', 'Brine', 'Cinder', 'Ashfall', 'Lush', 'Moss', 'Glace', 'Rime',
  'Dredge', 'Hollow', 'Vesper', 'Kite', 'Solace', 'Pale', 'Ember', 'Nadir',
];
const BODY_KINDS = ['rocky', 'ocean', 'lava', 'jungle', 'ice', 'derelict', 'anomaly'];

export function buildWorld() {
  const rng = new SeededRandom(WORLD_SEED);
  const noise = makeNoise2D(WORLD_SEED + 7);
  const world = {
    rng,
    noise,
    systems: [],
    bodies: [],       // every scannable body, with a system index
    asteroids: [],    // drifting hazards
    stars: [],        // background starfield points
    parallaxRng: [],  // fixed random table for the wrapping star layers
    nebulas: [],      // big soft colour blobs
    station: null,    // Port Meridian, in Harbor
    time: 0,
  };

  // Fixed random table for the parallax star layers (3 numbers per star).
  for (let i = 0; i < 130 * 3; i++) world.parallaxRng.push(rng.next());
  // Background stars across the whole map.
  for (let i = 0; i < 420; i++) {
    world.stars.push({
      pos: vec2(rng.float(WORLD_SIZE.x, -WORLD_SIZE.x), rng.float(WORLD_SIZE.y, -WORLD_SIZE.y)),
      size: rng.float(0.14, 0.03),
      bright: rng.float(1, 0.25),
      twinkle: rng.float(Math.PI * 2),
    });
  }
  // Nebula blobs: fixed spots chosen by noise so the map reads as places.
  const nebulaColors = [0x2a1a5e, 0x0e3a5e, 0x5e1a3a, 0x143d2e, 0x3a2a0e];
  for (let i = 0; i < 9; i++) {
    world.nebulas.push({
      pos: vec2(rng.float(240, -240), rng.float(150, -150)),
      radius: rng.float(46, 24),
      color: nebulaColors[i % nebulaColors.length],
      alpha: rng.float(0.16, 0.07),
    });
  }

  // Systems and their bodies.
  const names = [...PLANET_NAMES];
  SYSTEMS.forEach((sys, si) => {
    const system = { ...sys, pos: vec2(sys.pos[0], sys.pos[1]), bodies: [], charted: false };
    const bodyCount = si === 0 ? 2 : rng.int(4, 2); // home has 2, others 2-3
    for (let b = 0; b < bodyCount; b++) {
      let kind = rng.pick(BODY_KINDS);
      if (si === 0 && b === 0) kind = 'rocky';
      if (si === 0 && b === 1) kind = 'ocean';
      if (si === 5 && b === bodyCount - 1) kind = 'derelict'; // the Lost Colony
      const type = BODY_TYPES[kind];
      const body = {
        name: kind === 'derelict' && si === 5 ? 'SS WAYFARER' : names.splice(rng.int(names.length), 1)[0].toUpperCase(),
        kind,
        type,
        system: si,
        orbitRadius: rng.float(16, 7),
        orbitAngle: rng.float(Math.PI * 2),
        orbitSpeed: rng.float(0.05, 0.012) * (rng.bool() ? 1 : -1),
        radius: kind === 'derelict' ? 1.6 : rng.float(3.4, 2.0),
        remaining: Math.round(rng.float(90, 45) * type.value),
        maxRemaining: 0,
        scanned: false,
        depleted: false,
        ringed: kind !== 'derelict' && rng.bool(0.3),
        pos: vec2(0, 0),
      };
      body.maxRemaining = body.remaining;
      system.bodies.push(body);
      world.bodies.push(body);
    }
    world.systems.push(system);
  });

  // Port Meridian station, orbiting Harbor's star.
  world.station = {
    name: 'PORT MERIDIAN',
    system: 0,
    orbitRadius: 10,
    orbitAngle: 0.6,
    orbitSpeed: 0.03,
    radius: 2.2,
    pos: vec2(0, 0),
  };

  // Asteroid fields: clusters between systems, placed by noise.
  for (let i = 0; i < 30; i++) {
    let x, y, tries = 0;
    do {
      x = rng.float(250, -250);
      y = rng.float(160, -160);
      tries++;
    } while (tries < 12 && world.noise(x * 0.02 + 5, y * 0.02 + 5) < 0.55);
    world.asteroids.push({
      pos: vec2(x, y),
      vel: vec2(rng.float(0.7, -0.7), rng.float(0.7, -0.7)),
      radius: rng.float(1.6, 0.6),
      sides: rng.int(9, 6),
      angle: rng.angle(),
      spin: rng.float(0.6, -0.6),
      shade: rng.float(0.55, 0.3),
    });
  }

  updateWorldPositions(world, 0);
  return world;
}

// Recompute every orbiting body's position for a given world time.
export function updateWorldPositions(world, t) {
  world.time = t;
  for (const system of world.systems) {
    for (const body of system.bodies) {
      const a = body.orbitAngle + body.orbitSpeed * t;
      body.pos.set(
        system.pos.x + Math.cos(a) * body.orbitRadius,
        system.pos.y + Math.sin(a) * body.orbitRadius,
      );
    }
  }
  const st = world.station;
  const a = st.orbitAngle + st.orbitSpeed * t;
  st.pos.set(
    world.systems[0].pos.x + Math.cos(a) * st.orbitRadius,
    world.systems[0].pos.y + Math.sin(a) * st.orbitRadius,
  );
}

export function updateAsteroids(world, dt) {
  for (const rock of world.asteroids) {
    rock.pos.x += rock.vel.x * dt;
    rock.pos.y += rock.vel.y * dt;
    rock.angle += rock.spin * dt;
    // Wrap around the map edges so the fields never run dry.
    if (rock.pos.x > WORLD_SIZE.x) rock.pos.x = -WORLD_SIZE.x;
    if (rock.pos.x < -WORLD_SIZE.x) rock.pos.x = WORLD_SIZE.x;
    if (rock.pos.y > WORLD_SIZE.y) rock.pos.y = -WORLD_SIZE.y;
    if (rock.pos.y < -WORLD_SIZE.y) rock.pos.y = WORLD_SIZE.y;
  }
}

// Nearest body to a point, optionally only unscanned ones.
export function nearestBody(world, pos, maxDist, onlyUnscanned = false) {
  let best = null, bestD = maxDist;
  for (const body of world.bodies) {
    if (onlyUnscanned && body.scanned) continue;
    const d = body.pos.distance(pos);
    if (d < bestD) { best = body; bestD = d; }
  }
  return best ? { body: best, dist: bestD } : null;
}

export function systemsCharted(world) {
  return world.systems.filter((s) => s.bodies.every((b) => b.scanned)).length;
}

export function shipCargoCapacity(upgrades) {
  return SHIP.cargoBase + upgrades.cargo * SHIP.cargoBonus;
}
