// STARFALL PROSPECTOR — juice.js
// Hand-rolled game feel. One clear job: screen shake, hitstop, particles
// and floating text. Juice reads the event queue only — it never changes
// gameplay state. Flashing and shake are gated behind
// prefers-reduced-motion and stay at or below 3 Hz.

import { vec2, drawCircle, drawText, cameraShake, timeReal, rgb } from '../vendor/littlejs.esm.min.js';
import { SeededRandom } from './random.js';

const MAX_PARTICLES = 500;
const MAX_FLOATERS = 24;

export class Juice {
  constructor() {
    this.trauma = 0;          // 0..1, squared on use, decays 1.8/s
    this.hitstopTimer = 0;    // real seconds left frozen
    this.hitstopUntil = 0;    // timeReal value when the freeze ends
    this.flash = 0;           // white flash alpha 0..1
    this.particles = [];
    this.floaters = [];
    this.rng = new SeededRandom(424242);
    this.reducedMotion = false;
    try {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch { /* no window in some test harnesses */ }
  }

  addTrauma(amount) {
    if (this.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  hitstop(seconds) {
    if (this.reducedMotion) return;
    this.hitstopTimer = Math.max(this.hitstopTimer, seconds);
    this.hitstopUntil = timeReal + this.hitstopTimer;
  }

  flashWhite(alpha = 0.55) {
    if (this.reducedMotion) return;
    this.flash = Math.max(this.flash, alpha);
  }

  burst(pos, color, count = 14, speed = 6, size = 0.22, life = 0.7) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const a = this.rng.angle();
      const s = this.rng.float(speed, speed * 0.25);
      this.particles.push({
        pos: pos.copy(),
        vel: vec2(Math.cos(a) * s, Math.sin(a) * s),
        life: this.rng.float(life, life * 0.4),
        maxLife: life,
        size: this.rng.float(size, size * 0.5),
        color,
      });
    }
  }

  thrustPuff(pos, angle, color) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const back = angle + Math.PI;
    const jitter = this.rng.float(0.3, -0.3);
    this.particles.push({
      pos: pos.copy(),
      vel: vec2(Math.cos(back + jitter) * 4, Math.sin(back + jitter) * 4),
      life: 0.35,
      maxLife: 0.35,
      size: 0.16,
      color,
    });
  }

  floatText(pos, text, color) {
    if (this.floaters.length >= MAX_FLOATERS) this.floaters.shift();
    this.floaters.push({ pos: pos.copy(), text, life: 1.4, color });
  }

  // Called every frame from gameUpdatePost: shake decay, hitstop release,
  // flash decay. Returns true while the world should stay frozen.
  update(dt) {
    this.trauma = Math.max(0, this.trauma - 1.8 * dt);
    if (this.trauma > 0.001) cameraShake(this.trauma * this.trauma * 0.6);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.hitstopTimer > 0 && timeReal >= this.hitstopUntil) {
      this.hitstopTimer = 0;
      return false;
    }
    return this.hitstopTimer > 0;
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.vel.x *= 1 - 1.6 * dt;
      p.vel.y *= 1 - 1.6 * dt;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.pos.y += 1.6 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
  }
}

// Draw particles and floating score text in world space.
export function drawParticles(juice) {
  for (const p of juice.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    const c = p.color.copy();
    c.a = a;
    drawCircle(p.pos, p.size * (0.5 + a), c);
  }
  for (const f of juice.floaters) {
    const a = Math.min(1, f.life);
    const c = f.color.copy();
    c.a = a;
    drawText(f.text, f.pos, 0.85, c, 0.12, rgb(0, 0, 0, a));
  }
}
