// CRUMBLEWORKS — the physics engine. One job: move verlet particles,
// satisfy distance constraints, collide with the world, and report breaks.
// It knows nothing about contracts, scores or drawing.
import { GRAVITY, SOLVER_ITERATIONS, STEP } from './config.js';

// A point mass. invMass 0 means pinned / infinitely heavy.
export function makeParticle(x, y, radius, invMass) {
  return { x, y, ox: x, oy: y, r: radius, invMass, pinned: invMass === 0 };
}

// A distance constraint between two particles. type 'beam' is stiff,
// 'spring' is soft and bouncy, 'rope' only resists stretching, never
// pushing. breakStrain: fractional stretch that snaps the constraint.
export function makeConstraint(a, b, type, breakStrain, material) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, type, material,
    rest: Math.hypot(dx, dy),
    stiffness: type === 'spring' ? 0.12 : type === 'rope' ? 0.9 : 1,
    breakStrain: breakStrain ?? (material === 'steel' ? 0.55 : material === 'wood' ? 0.32 : 0.9),
    broken: false,
  };
}

export function createPhysics() {
  const engine = {
    particles: [],
    constraints: [],
    statics: [], // {x1,y1,x2,y2} immovable segments: ground, platforms, walls
    gravity: GRAVITY,
    gravitySign: 1,
    wind: 0, // horizontal acceleration, px/s^2
    brokenThisStep: [],

    addParticle(p) {
      engine.particles.push(p);
      return p;
    },
    addConstraint(c) {
      engine.constraints.push(c);
      return c;
    },
    addStatic(x1, y1, x2, y2) {
      const s = { x1, y1, x2, y2 };
      engine.statics.push(s);
      return s;
    },
    removeParticles(list) {
      for (const p of list) {
        const i = engine.particles.indexOf(p);
        if (i >= 0) engine.particles.splice(i, 1);
      }
      engine.constraints = engine.constraints.filter(
        (c) => !list.includes(c.a) && !list.includes(c.b),
      );
    },
    removeConstraints(list) {
      for (const c of list) {
        const i = engine.constraints.indexOf(c);
        if (i >= 0) engine.constraints.splice(i, 1);
      }
    },

    // One fixed step. onBreak(c) is called for every constraint that snaps.
    step(onBreak) {
      engine.brokenThisStep.length = 0;
      const dt2 = STEP * STEP;
      const g = engine.gravity * engine.gravitySign;
      for (const p of engine.particles) {
        if (p.pinned) continue;
        let vx = (p.x - p.ox) * 0.999;
        let vy = (p.y - p.oy) * 0.999;
        // Cap speed: a particle never moves more than 8 px in one step,
        // so it can never tunnel through a beam or the ground, and a
        // solver fight can never launch a part across the screen.
        const speed = Math.hypot(vx, vy);
        if (speed > 8) {
          vx *= 8 / speed;
          vy *= 8 / speed;
        }
        const nx = p.x + vx + engine.wind * dt2;
        const ny = p.y + vy + g * dt2;
        p.ox = p.x;
        p.oy = p.y;
        p.x = nx;
        p.y = ny;
        // Sleep damping: a nearly still particle sheds its micro-jitter
        // instead of rocking forever, so structures and crates settle.
        // Gentle, so it never fights a motor wheel's drive.
        const sp = Math.hypot(p.x - p.ox, p.y - p.oy);
        if (sp > 0.001 && sp < 0.4) {
          p.ox = p.x - (p.x - p.ox) * 0.85;
          p.oy = p.y - (p.y - p.oy) * 0.85;
        }
      }
      for (let iter = 0; iter < SOLVER_ITERATIONS; iter++) {
        for (const c of engine.constraints) {
          if (c.broken) continue;
          const dx = c.b.x - c.a.x;
          const dy = c.b.y - c.a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const strain = (dist - c.rest) / c.rest;
          if (c.type === 'rope' && strain <= 0) continue;
          if (c.type === 'spring') {
            // A spring pulls toward rest length but never goes rigid.
            const diff = (dist - c.rest) / dist;
            const k = c.stiffness * 0.5;
            const w = c.a.invMass + c.b.invMass || 1;
            const offX = dx * diff * k;
            const offY = dy * diff * k;
            c.a.x += (offX * c.a.invMass) / w;
            c.a.y += (offY * c.a.invMass) / w;
            c.b.x -= (offX * c.b.invMass) / w;
            c.b.y -= (offY * c.b.invMass) / w;
            continue;
          }
          const diff = (dist - c.rest) / dist;
          const w = c.a.invMass + c.b.invMass;
          if (w === 0) continue;
          const offX = dx * diff * c.stiffness;
          const offY = dy * diff * c.stiffness;
          c.a.x += (offX * c.a.invMass) / w;
          c.a.y += (offY * c.a.invMass) / w;
          c.b.x -= (offX * c.b.invMass) / w;
          c.b.y -= (offY * c.b.invMass) / w;
          if (Math.abs(strain) > c.breakStrain) {
            c.broken = true;
            engine.brokenThisStep.push(c);
          }
        }
        engine.collide();
      }
      for (const c of engine.brokenThisStep) {
        const i = engine.constraints.indexOf(c);
        if (i >= 0) engine.constraints.splice(i, 1);
        if (onBreak) onBreak(c);
      }
      return engine.brokenThisStep.length;
    },

    collide() {
      // Particle vs static segments and particle vs particle.
      for (const p of engine.particles) {
        if (p.pinned) continue;
        for (const s of engine.statics) {
          const dx = s.x2 - s.x1;
          const dy = s.y2 - s.y1;
          const len2 = dx * dx + dy * dy || 1;
          let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = s.x1 + dx * t;
          const cy = s.y1 + dy * t;
          let px = p.x - cx;
          let py = p.y - cy;
          let d = Math.hypot(px, py);
          // A half-pixel skin: a particle resting exactly at its radius
          // still gets pushed out, so it can never settle in a pocket
          // just below a surface.
          if (d < p.r + 0.5) {
            let pushX;
            let pushY;
            if (d < 1) {
              // Degenerate: the particle sits almost on the segment, so
              // the radial direction is noise — push along the segment's
              // normal, away from the segment's middle.
              const len = Math.sqrt(len2);
              let nx = -dy / len;
              let ny = dx / len;
              const mx = (s.x1 + s.x2) / 2;
              const my = (s.y1 + s.y2) / 2;
              if ((p.x - mx) * nx + (p.y - my) * ny < 0) {
                nx = -nx;
                ny = -ny;
              }
              pushX = nx * (p.r - d);
              pushY = ny * (p.r - d);
            } else {
              const push = (p.r - d) / d;
              pushX = px * push;
              pushY = py * push;
            }
            p.x += pushX;
            p.y += pushY;
            // A little friction along the surface.
            p.ox += pushX * 0.08;
            p.oy += pushY * 0.08;
          }
        }
        // A hidden catch floor far below the screen: anything that falls
        // through a gap stops here instead of falling forever.
        if (p.y + p.r > 1400) {
          p.y = 1400 - p.r;
          p.oy = p.y;
        }
        // Particle vs beam/spring/rope segments: a beam is a solid bar, not
        // just its two end dots, so a crate resting on it must not slip
        // between the joints. A particle skips a segment it belongs to.
        for (const c of engine.constraints) {
          if (c.broken || c.a === p || c.b === p) continue;
          const halfW = 6;
          const reach = p.r + halfW;
          const minX = Math.min(c.a.x, c.b.x) - reach;
          const maxX = Math.max(c.a.x, c.b.x) + reach;
          if (p.x < minX || p.x > maxX) continue;
          const minY = Math.min(c.a.y, c.b.y) - reach;
          const maxY = Math.max(c.a.y, c.b.y) + reach;
          if (p.y < minY || p.y > maxY) continue;
          const dx = c.b.x - c.a.x;
          const dy = c.b.y - c.a.y;
          const len2 = dx * dx + dy * dy || 1;
          let t = ((p.x - c.a.x) * dx + (p.y - c.a.y) * dy) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = c.a.x + dx * t;
          const cy = c.a.y + dy * t;
          let px = p.x - cx;
          let py = p.y - cy;
          const d = Math.hypot(px, py);
          if (d < reach) {
            let pushX;
            let pushY;
            if (d < 1) {
              // Degenerate: push along the segment normal, away from its
              // middle, instead of along a noise direction.
              const len = Math.sqrt(len2);
              let nx = -dy / len;
              let ny = dx / len;
              const mx = (c.a.x + c.b.x) / 2;
              const my = (c.a.y + c.b.y) / 2;
              if ((p.x - mx) * nx + (p.y - my) * ny < 0) {
                nx = -nx;
                ny = -ny;
              }
              pushX = nx * (reach - d);
              pushY = ny * (reach - d);
            } else {
              const push = (reach - d) / d;
              pushX = px * push;
              pushY = py * push;
            }
            p.x += pushX;
            p.y += pushY;
            p.ox += pushX * 0.06;
            p.oy += pushY * 0.06;
          }
        }
      }
      const ps = engine.particles;
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          const a = ps[i];
          const b = ps[j];
          const w = a.invMass + b.invMass;
          if (w === 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push * (a.invMass / w) * 2 * 0.5;
          a.y -= dy * push * (a.invMass / w) * 2 * 0.5;
          b.x += dx * push * (b.invMass / w) * 2 * 0.5;
          b.y += dy * push * (b.invMass / w) * 2 * 0.5;
        }
      }
    },

    // Radial explosion: shove everything away from (x, y).
    explode(x, y, radius, power) {
      for (const p of engine.particles) {
        if (p.pinned) continue;
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > radius) continue;
        const fall = 1 - d / radius;
        const kick = (power * fall) / d;
        p.ox -= dx * kick * 0.35;
        p.oy -= dy * kick * 0.35;
      }
      // Explosions also snap nearby beams.
      for (const c of engine.constraints) {
        const mx = (c.a.x + c.b.x) / 2;
        const my = (c.a.y + c.b.y) / 2;
        if (Math.hypot(mx - x, my - y) < radius * 0.6) c.broken = true;
      }
    },

    particleSpeed(p) {
      return Math.hypot(p.x - p.ox, p.y - p.oy) * 60;
    },
  };
  return engine;
}
