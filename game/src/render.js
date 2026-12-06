// STARFALL PROSPECTOR — render.js
// Everything the world looks like: nebula, starfield, systems, planets,
// the station, asteroids, the ship and the nav line. One clear job:
// draw the map; game state and HUD live elsewhere.

import {
  vec2, rgb, hsl, drawCircle, drawCircleGradient, drawEllipse, drawLine,
  drawPoly, drawRect, drawRegularPoly, drawText, time, cameraPos, worldToScreen,
  mainCanvasSize, WHITE, BLACK,
} from '../vendor/littlejs.esm.min.js';
import { WORLD_SIZE } from './config.js';
import { drawParticles } from './juice.js';

const SHIP_POINTS = [vec2(0, 1.35), vec2(-0.85, -0.9), vec2(-0.35, -0.55), vec2(0.35, -0.55), vec2(0.85, -0.9)];

// LittleJS Color.setHex takes a '#rrggbb' string; the config stores 0xRRGGBB.
export function hexColor(n) { return '#' + n.toString(16).padStart(6, '0'); }

// The minimap's screen rectangle (see hud.js drawMinimap): world labels
// that would land under it are skipped instead of drawn unreadably.
function underMinimap(worldPos) {
  const sp = worldToScreen(worldPos);
  const W = mainCanvasSize.x;
  return sp.x > W - 226 && sp.x < W - 2 && sp.y > 48 && sp.y < 200;
}

// drawText that stays silent when the label would sit under the minimap.
function drawLabel(text, worldPos, size, color, lineWidth, lineColor) {
  if (underMinimap(worldPos)) return;
  drawText(text, worldPos, size, color, lineWidth, lineColor);
}

export function drawWorld(G) {
  const world = G.world;
  // On menu screens (title, upgrade, pause, game over, win) the world is
  // a backdrop: planets and stars stay, text labels go, so no world label
  // ever fights the menu text.
  G.showLabels = G.state === 'playing';

  // Nebula: huge soft colour washes behind everything.
  for (const neb of world.nebulas) {
    const c = rgb(1, 1, 1, 1).setHex(hexColor(neb.color));
    drawCircleGradient(neb.pos, neb.radius * 2, c.copy().setAlpha(neb.alpha), rgb(0, 0, 0, 0));
  }

  // Parallax starfield: two wrapping layers, so the sky stays dense
  // wherever the camera flies (the world stars alone are too sparse).
  drawParallaxStars(G, 0.35, 60, 40, 130, 0.5);
  drawParallaxStars(G, 0.6, 50, 34, 110, 0.8);
  // Starfield with a gentle twinkle.
  for (const star of world.stars) {
    const a = star.bright * (0.75 + 0.25 * Math.sin(time * 1.5 + star.twinkle));
    drawCircle(star.pos, star.size, rgb(1, 1, 1, a));
  }

  // Faint map border.
  drawLine(vec2(-WORLD_SIZE.x, -WORLD_SIZE.y), vec2(WORLD_SIZE.x, -WORLD_SIZE.y), 0.15, rgb(0.35, 0.55, 0.85, 0.25));
  drawLine(vec2(-WORLD_SIZE.x, WORLD_SIZE.y), vec2(WORLD_SIZE.x, WORLD_SIZE.y), 0.15, rgb(0.35, 0.55, 0.85, 0.25));
  drawLine(vec2(-WORLD_SIZE.x, -WORLD_SIZE.y), vec2(-WORLD_SIZE.x, WORLD_SIZE.y), 0.15, rgb(0.35, 0.55, 0.85, 0.25));
  drawLine(vec2(WORLD_SIZE.x, -WORLD_SIZE.y), vec2(WORLD_SIZE.x, WORLD_SIZE.y), 0.15, rgb(0.35, 0.55, 0.85, 0.25));

  // Systems: star glow, orbit rings, bodies, labels.
  for (const system of world.systems) {
    drawSystem(G, system);
  }

  drawStation(G);
  drawAsteroids(G);
  drawNavLine(G);
  drawShip(G);
  drawParticles(G.juice);
}

// A layer of stars that wraps around the camera in a tile of (tw x th)
// world units. A star's drawn position is its base plus the camera's
// motion at (1 - parallax), wrapped into a tile centred on the camera,
// so the sky drifts slower than the world and never runs out of stars.
// The tile is wider than the viewport, so the wrap jump happens off
// screen and the pattern stays seamless.
function drawParallaxStars(G, parallax, tw, th, count, alpha) {
  const rng = G.world.parallaxRng;
  const wrap = (v, size) => (((v + size / 2) % size) + size) % size - size / 2;
  for (let i = 0; i < count; i++) {
    const bx = rng[i * 3] * tw, by = rng[i * 3 + 1] * th;
    const dx = cameraPos.x + wrap(bx - parallax * cameraPos.x, tw);
    const dy = cameraPos.y + wrap(by - parallax * cameraPos.y, th);
    const size = rng[i * 3 + 2] * 0.09 + 0.03;
    drawCircle(vec2(dx, dy), size, rgb(1, 1, 1, alpha * (0.6 + 0.4 * rng[i * 3 + 2])));
  }
}

function drawSystem(G, system) {
  const starColor = rgb(1, 1, 1, 1).setHex(hexColor(system.color));
  // Star glow + core.
  drawCircleGradient(system.pos, 7, starColor.copy().setAlpha(0.35), rgb(0, 0, 0, 0));
  drawCircle(system.pos, 2.2, starColor);
  drawCircle(system.pos, 1.4, WHITE);
  // System name above the star.
  if (G.showLabels) {
    drawLabel(system.name, system.pos.copy().add(vec2(0, 3.4)), 0.95, rgb(0.88, 0.93, 1, 0.95), 0.1, BLACK);
    if (system.charted) {
      drawLabel('CHARTED ✓', system.pos.copy().add(vec2(0, 2.2)), 0.6, rgb(0.62, 0.91, 0.79, 0.9), 0.08, BLACK);
    }
  }

  for (const body of system.bodies) {
    // Orbit ring.
    drawCircle(system.pos, body.orbitRadius * 2, rgb(0, 0, 0, 0), 0.06, rgb(0.55, 0.7, 0.95, 0.22));
    drawBody(G, body);
  }
}

function drawBody(G, body) {
  const base = rgb(1, 1, 1, 1).setHex(hexColor(body.type.color));
  const dim = base.copy().scale(0.45);
  const pos = body.pos;

  if (body.kind === 'derelict') {
    // The Lost Colony: a broken hull — two crossed bars and a blinking beacon.
    drawRect(pos, vec2(3.4, 0.7), dim, body.orbitAngle * 0.2);
    drawRect(pos, vec2(0.8, 2.6), base, body.orbitAngle * 0.2);
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    drawCircle(pos.copy().add(vec2(1.2, 0.6)), 0.5, rgb(1, 0.3, 0.3, 0.4 + 0.6 * blink));
  } else if (body.kind === 'anomaly') {
    // A swirling anomaly: concentric pulsing rings.
    const pulse = 1 + 0.15 * Math.sin(time * 2);
    drawCircleGradient(pos, body.radius * 2.4 * pulse, rgb(1, 0.48, 0.85, 0.5), rgb(0, 0, 0, 0));
    drawCircle(pos, body.radius, rgb(0.4, 0.1, 0.35, 0.95), 0.1, rgb(1, 0.48, 0.85, 0.8));
  } else {
    // Planet: lit disc, darker night side, polar cap for ice worlds.
    drawCircle(pos, body.radius * 2, base);
    // Night side: a smaller, darker disc tucked inside the planet.
    drawCircle(pos.copy().add(vec2(body.radius * 0.3, -body.radius * 0.2)), body.radius * 1.4, dim);
    if (body.kind === 'ice' || body.kind === 'ocean') {
      // Polar cap: a flat white ellipse at the top, never a full disc.
      drawEllipse(pos.copy().add(vec2(0, body.radius * 0.58)), vec2(body.radius * 1.3, body.radius * 0.5), rgb(1, 1, 1, 0.85));
    }
    if (body.kind === 'lava') {
      drawCircle(pos.copy().add(vec2(-body.radius * 0.3, body.radius * 0.25)), body.radius * 0.45, rgb(1, 0.85, 0.3, 0.9));
    }
    if (body.ringed) {
      drawEllipse(pos, vec2(body.radius * 3.1, body.radius * 0.9), rgb(0, 0, 0, 0), 0.35, rgb(0.9, 0.85, 0.7, 0.55));
    }
  }

  // Depleted bodies look greyed out; unscanned ones wear a "?" marker.
  if (body.depleted) {
    drawCircle(pos, body.radius * 2, rgb(0.25, 0.25, 0.28, 0.55));
  } else if (G.showLabels && !body.scanned) {
    drawLabel('?', pos.copy().add(vec2(0, body.radius + 1.1)), 1.0, rgb(1, 0.85, 0.4, 0.95), 0.14, BLACK);
  } else if (G.showLabels && body.scanned) {
    // Scanned: show the resource tag under the body.
    drawLabel(body.type.ore.toUpperCase(), pos.copy().add(vec2(0, -body.radius - 1.3)), 0.55, rgb(0.62, 0.91, 0.79, 0.9), 0.07, BLACK);
  }

  // Body name.
  if (G.showLabels) {
    drawLabel(body.name, pos.copy().add(vec2(0, body.radius + 1.9)), 0.75, rgb(0.88, 0.93, 1, 0.92), 0.09, BLACK);
  }

  // Mining progress ring on a body being mined.
  if (body.scanned && !body.depleted && body.remaining < body.maxRemaining) {
    const frac = body.remaining / body.maxRemaining;
    drawCircle(pos, (body.radius + 0.9) * 2, rgb(0, 0, 0, 0), 0.22, rgb(1, 0.72, 0.3, 0.8 * frac + 0.2));
  }
}

function drawStation(G) {
  const st = G.world.station;
  // Docking ring + hub.
  drawCircle(st.pos, (st.radius + 1.6) * 2, rgb(0, 0, 0, 0), 0.18, rgb(0.45, 0.85, 1, 0.7));
  drawRegularPoly(st.pos, vec2(3.2, 3.2), 6, rgb(0.55, 0.65, 0.8, 1), 0.12, rgb(0.9, 0.95, 1, 0.9), time * 0.15);
  drawCircle(st.pos, 1.6, rgb(0.85, 0.9, 1, 1));
  drawCircle(st.pos, 0.7, rgb(1, 0.82, 0.48, 1));
  if (G.showLabels) {
    drawLabel('PORT MERIDIAN', st.pos.copy().add(vec2(0, st.radius + 2.4)), 0.75, rgb(0.88, 0.93, 1, 0.95), 0.09, BLACK);
  }
}

function drawAsteroids(G) {
  for (const rock of G.world.asteroids) {
    drawRegularPoly(rock.pos, vec2(rock.radius * 2, rock.radius * 2), rock.sides, hsl(0.08, 0.08, rock.shade, 1), 0.1, rgb(0.1, 0.1, 0.12, 0.9), rock.angle);
  }
}

function drawNavLine(G) {
  const ship = G.ship;
  if (!ship.navTarget) return;
  const target = ship.navTarget;
  // Dashed guide line, ship to waypoint.
  const steps = 14;
  for (let i = 0; i < steps; i += 2) {
    const a = ship.pos.copy().lerp(target.pos, i / steps);
    const b = ship.pos.copy().lerp(target.pos, (i + 1) / steps);
    drawLine(a, b, 0.12, rgb(0.45, 0.85, 1, 0.6));
  }
  // Waypoint marker.
  drawCircle(target.pos, 1.6, rgb(0, 0, 0, 0), 0.16, rgb(0.45, 0.85, 1, 0.9));
  const dist = Math.round(ship.pos.distance(target.pos));
  if (!G.showLabels) return;
  if (target.body) {
    // The body already shows its own name: only the distance, above it.
    drawLabel(`${dist}u`, target.pos.copy().add(vec2(0, target.body.radius + 3.1)), 0.65, rgb(0.65, 0.85, 1, 0.95), 0.08, BLACK);
  } else {
    drawLabel(target.label, target.pos.copy().add(vec2(0, 1.8)), 0.7, rgb(0.65, 0.85, 1, 0.95), 0.09, BLACK);
    drawLabel(`${dist}u`, target.pos.copy().add(vec2(0, -1.8)), 0.6, rgb(0.65, 0.85, 1, 0.8), 0.07, BLACK);
  }
}

function drawShip(G) {
  const ship = G.ship;
  const fwd = vec2(Math.sin(ship.angle), Math.cos(ship.angle));

  // Engine flame while thrusting: squash-and-stretch flicker.
  if (ship.thrusting) {
    const flicker = 0.9 + 0.35 * Math.sin(time * 42);
    const flameBase = ship.pos.copy().add(fwd.copy().scale(-1.05));
    drawPoly(
      [flameBase.copy().add(fwd.copy().scale(-1.5 * flicker)),
       flameBase.copy().add(vec2(Math.cos(ship.angle), -Math.sin(ship.angle)).scale(0.5)),
       flameBase.copy().add(vec2(-Math.cos(ship.angle), Math.sin(ship.angle)).scale(0.5))],
      rgb(1, 0.62, 0.25, 0.95),
    );
  }

  // Hull: a survey-ship silhouette you can pick out at a glance.
  const flash = G.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0;
  const hullColor = flash ? WHITE : rgb(0.95, 0.85, 0.6, 1);
  const trimColor = flash ? WHITE : rgb(0.25, 0.55, 0.95, 1);
  const pts = SHIP_POINTS.map((p) => {
    const c = Math.cos(ship.angle), s = Math.sin(ship.angle);
    return vec2(ship.pos.x + p.x * c + p.y * s, ship.pos.y + -p.x * s + p.y * c);
  });
  drawPoly(pts, hullColor, 0.08, trimColor);
  // Cockpit dot.
  drawCircle(ship.pos.copy().add(fwd.copy().scale(0.45)), 0.45, rgb(0.45, 0.85, 1, 1));

  // Docked tether.
  if (ship.docked) {
    drawLine(ship.pos, G.world.station.pos, 0.1, rgb(0.45, 0.85, 1, 0.6));
  }
}
