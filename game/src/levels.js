// CRUMBLEWORKS — the six contracts and Free Play. One job: what each
// challenge looks like and how it is won. setup() builds the scenery
// (static segments + pre-placed props); checkGoal() scores progress.
import { GROUND_Y, WORLD_W } from './config.js';

function groundWithGap(engine, gapX1, gapX2) {
  engine.addStatic(0, GROUND_Y, gapX1, GROUND_Y);
  engine.addStatic(gapX2, GROUND_Y, WORLD_W, GROUND_Y);
}

export const CONTRACTS = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    tagline: 'Span the 420px ravine — hold 3 crates for 5 seconds',
    budget: 600,
    par: 75,
    hint: 'Triangles hold. Anchor beams to both cliffs and truss underneath.',
    setup(world) {
      const e = world.physics;
      groundWithGap(e, 430, 850);
      // The cliffs get a striped warning edge.
      world.scenery.push({ kind: 'cliff', x1: 430, y1: GROUND_Y });
      world.scenery.push({ kind: 'cliff', x1: 850, y1: GROUND_Y });
      // Three crates drop over the gap once play starts.
      world.crates = [
        world.spawnBox(560, 420, 34, 'crate', 'box', true),
        world.spawnBox(640, 380, 34, 'crate', 'box', true),
        world.spawnBox(720, 420, 34, 'crate', 'box', true),
      ];
      for (const c of world.crates) {
        c.prop = true;
        c.spec.prop = true;
        for (const p of c.particles) {
          p.x = p.ox = p.x; // crates start frozen until play
          p.pinned = true;
        }
      }
      world.goal = { holdTime: 0, need: 5 };
    },
    checkGoal(world) {
      const crates = world.crates || [];
      const alive = crates.filter((c) => c.particles.every((p) => p.y < GROUND_Y + 40));
      const resting = alive.filter((c) =>
        c.particles.every((p) => world.physics.particleSpeed(p) < 120),
      );
      const allResting = alive.length === 3 && resting.length === 3;
      if (allResting) world.goal.holdTime += 1 / 60;
      else world.goal.holdTime = Math.max(0, world.goal.holdTime - 1 / 120);
      const progress = Math.min(1, world.goal.holdTime / world.goal.need);
      return {
        done: progress >= 1,
        progress,
        label: `Crates held: ${resting.length}/3 — ${world.goal.holdTime.toFixed(1)}s / ${world.goal.need}s`,
      };
    },
  },
  {
    id: 'tower',
    name: 'Sky Tower',
    tagline: 'Build 380px tall and hold it for 10 seconds',
    budget: 700,
    par: 90,
    hint: 'Wide base, light top. Steel at the bottom, wood at the top.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      e.addStatic(120, GROUND_Y, 120, 560); // a starting plinth
      e.addStatic(120, 560, 300, 560);
      world.scenery.push({ kind: 'plinth', x1: 120, y1: 560, x2: 300, y2: 560 });
      world.goal = { holdTime: 0, need: 10, topY: GROUND_Y };
    },
    checkGoal(world) {
      const parts = world.parts.filter((p) => p.kind !== 'anchor');
      let top = GROUND_Y;
      for (const part of parts) {
        for (const pt of part.particles) top = Math.min(top, pt.y);
      }
      const height = GROUND_Y - top;
      const tall = height >= 380;
      if (tall) world.goal.holdTime += 1 / 60;
      else world.goal.holdTime = Math.max(0, world.goal.holdTime - 1 / 120);
      const progress = Math.max(height / 380, 0) * 0.6 + Math.min(1, world.goal.holdTime / world.goal.need) * 0.4;
      return {
        done: world.goal.holdTime >= world.goal.need,
        progress: Math.min(1, progress),
        label: `Height: ${Math.max(0, Math.round(height))}px / 380px — held ${world.goal.holdTime.toFixed(1)}s / 10s`,
      };
    },
  },
  {
    id: 'catapult',
    name: 'Catapult Shot',
    tagline: 'Launch a ball into the golden ring',
    budget: 450,
    par: 60,
    hint: 'A long arm, a spring at the back, one heavy ball. Let it fly.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      e.addStatic(0, 300, 90, 300); // a ledge on the left wall
      world.scenery.push({ kind: 'ring', x: 1060, y: 300, r: 48 });
      world.ring = { x: 1060, y: 300, r: 48 };
      world.goal = { scored: false };
      // The shot ball, frozen on its launch pad until play starts.
      const ball = world.spawnBall(150, 470, 16, 'iron', 'ball', true);
      ball.prop = true;
      ball.spec.prop = true;
      for (const p of ball.particles) p.pinned = true;
      world.shotBall = ball;
    },
    checkGoal(world) {
      const ball = world.shotBall;
      if (!ball) return { done: false, progress: 0, label: 'No ball on the pad' };
      const p = ball.particles[0];
      const d = Math.hypot(p.x - world.ring.x, p.y - world.ring.y);
      const best = world.goal.best ?? 9999;
      world.goal.best = Math.min(best, d);
      const progress = Math.max(0, 1 - d / 900);
      return {
        done: d < world.ring.r,
        progress: d < world.ring.r ? 1 : progress,
        label: d < world.ring.r ? 'RING! The ball is in!' : `Ball ${Math.round(d)}px from the ring`,
      };
    },
  },
  {
    id: 'demolition',
    name: 'Demolition Day',
    tagline: 'Flatten the old tower with at most 3 barrels',
    budget: 200,
    par: 60,
    hint: 'Barrels at the base, not the top. One good boom beats three small ones.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      // A rickety old tower of boxes and beams, pre-built and shaky.
      world.demolitionTower = [];
      for (let row = 0; row < 5; row++) {
        const y = GROUND_Y - 20 - row * 44;
        const box = world.spawnBox(980, y, 40, 'old', 'box', true);
        world.demolitionTower.push(box);
        if (row % 2 === 0) {
          const beam = world.spawnBeam(940, y - 18, 1020, y - 18, 'wood', 'beam-wood', true);
          world.demolitionTower.push(beam);
        }
      }
      world.goal = { start: [] };
      for (const part of world.demolitionTower) {
        for (const p of part.particles) {
          world.goal.start.push({ p, x: p.x, y: p.y });
        }
      }
    },
    checkGoal(world) {
      // A piece counts as "down" once it has been knocked well away from
      // where it started, or is lying on the ground.
      const start = world.goal.start || [];
      let down = 0;
      for (const s of start) {
        const moved = Math.hypot(s.p.x - s.x, s.p.y - s.y);
        if (moved > 70 || s.p.y > GROUND_Y - 46) down++;
      }
      const progress = start.length ? down / start.length : 0;
      return {
        done: progress >= 0.7,
        progress,
        label: `Tower down ${Math.round(progress * 100)}% — ${down}/${start.length} pieces knocked down`,
      };
    },
  },
  {
    id: 'rube',
    name: 'Rube Goldberg',
    tagline: 'Guide the rolling ball to the flag',
    budget: 500,
    par: 75,
    hint: 'Ramps beat walls. Let gravity do the work, you just steer it.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      e.addStatic(60, 240, 260, 240); // high shelf the ball starts on
      e.addStatic(900, 480, 1100, 480); // a low shelf near the flag
      world.scenery.push({ kind: 'flag', x: 1140, y: GROUND_Y });
      world.flag = { x: 1140, y: GROUND_Y - 60, r: 55 };
      const ball = world.spawnBall(160, 200, 15, 'iron', 'ball', true);
      ball.prop = true;
      ball.spec.prop = true;
      for (const p of ball.particles) p.pinned = true;
      world.shotBall = ball;
      world.goal = {};
    },
    checkGoal(world) {
      const ball = world.shotBall;
      if (!ball) return { done: false, progress: 0, label: 'No ball on the shelf' };
      const p = ball.particles[0];
      const d = Math.hypot(p.x - world.flag.x, p.y - world.flag.y);
      const progress = Math.max(0, 1 - d / 1000);
      return {
        done: d < world.flag.r,
        progress: d < world.flag.r ? 1 : progress,
        label: d < world.flag.r ? 'FLAG! The ball made it!' : `Ball ${Math.round(d)}px from the flag`,
      };
    },
  },
  {
    id: 'cart',
    name: 'Cart Run',
    tagline: 'Build a wheeled cart that reaches the far flag',
    budget: 550,
    par: 75,
    hint: 'Two wheels, one motor, a light frame. Keep it low and long.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      // A gentle ramp to climb over on the way to the flag — a 1-in-3
      // slope wheels can roll up; a steep wall would only wedge them.
      e.addStatic(660, GROUND_Y, 780, 600);
      e.addStatic(780, 600, 840, 600);
      e.addStatic(840, 600, 900, GROUND_Y);
      world.scenery.push({ kind: 'flag', x: 1140, y: GROUND_Y });
      world.flag = { x: 1140, y: GROUND_Y - 60, r: 60 };
      world.goal = {};
    },
    checkGoal(world) {
      let best = 0;
      for (const part of world.parts) {
        for (const p of part.particles) best = Math.max(best, p.x);
      }
      const progress = Math.max(0, Math.min(1, best / world.flag.x));
      return {
        done: best >= world.flag.x - 20,
        progress,
        label: `Furthest wheel: ${Math.round(best)}px / ${world.flag.x}px to the flag`,
      };
    },
  },
  {
    id: 'free',
    name: 'Free Play',
    tagline: 'No budget, no timer — just build and break things',
    budget: 99999,
    par: 0,
    hint: 'Every part is free. Stack it high, then blow it up.',
    setup(world) {
      const e = world.physics;
      e.addStatic(0, GROUND_Y, WORLD_W, GROUND_Y);
      e.addStatic(0, 300, 90, 300);
      world.goal = {};
    },
    checkGoal() {
      return { done: false, progress: 0, label: 'Free Play — no goal, pure sandbox' };
    },
  },
];
