// CRUMBLEWORKS — the game state. One job: own every part the player
// places, the budget, the score, the win/lose flow, and drive the physics
// engine one fixed step at a time.
import { GROUND_Y, PART_BY_ID, STEP, WORLD_H, WORLD_W } from './config.js';
import { createPhysics, makeConstraint, makeParticle } from './physics.js';
import { CONTRACTS } from './levels.js';
import { createRandom } from './random.js';

let partSeq = 0;

export function createWorld(seed) {
  const random = createRandom(seed ?? 7);
  const physics = createPhysics();

  const world = {
    physics,
    random,
    seed,
    mode: 'title', // title | build | play | paused | win | lose
    contractIndex: 0,
    contract: CONTRACTS[0],
    parts: [], // {id, kind, material, particles[], constraints[], cost, label}
    scenery: [], // decorative markers: {kind, ...}
    crates: [],
    shotBall: null,
    ring: null,
    flag: null,
    demolitionTower: [],
    goal: {},
    budget: CONTRACTS[0].budget,
    spent: 0,
    score: 0,
    best: 0,
    time: 0,
    playTime: 0,
    stability: 1, // fraction of constraints still intact
    totalConstraints: 0,
    brokenCount: 0,
    slowMo: 0, // seconds of slow motion left
    shake: 0,
    flash: 0,
    windGust: 0,
    undoStack: [],
    events: [], // {type, x, y, at} — breaks, booms, wins, for sound + particles
    ghost: null, // {kind, x1,y1,x2,y2} drag preview
    selectedPart: 'beam-wood',
    message: '',
    messageAt: 0,
    goalState: { done: false, progress: 0, label: '' },
    stars: 0,
    result: null,

    loadContract(index) {
      world.contractIndex = index;
      world.contract = CONTRACTS[index];
      world.physics = createPhysics();
      world.parts = [];
      world.scenery = [];
      world.crates = [];
      world.shotBall = null;
      world.ring = null;
      world.flag = null;
      world.demolitionTower = [];
      world.undoStack = [];
      world.spent = 0;
      world.score = 0;
      world.time = 0;
      world.playTime = 0;
      world.stability = 1;
      world.totalConstraints = 0;
      world.brokenCount = 0;
      world.slowMo = 0;
      world.shake = 0;
      world.flash = 0;
      world.mode = 'build';
      world.result = null;
      world.stars = 0;
      world.budget = world.contract.budget;
      world.contract.setup(world);
      world.snapshot();
      try {
        world.best = Number.parseInt(window.localStorage.getItem(`crumbleworks-best-${world.contract.id}`) ?? '0', 10) || 0;
      } catch {
        world.best = 0;
      }
    },

    snapshot() {
      world.undoStack.push(JSON.stringify(world.parts.map((p) => p.spec)));
      if (world.undoStack.length > 40) world.undoStack.shift();
    },

    undo() {
      if (world.undoStack.length < 2) return false;
      world.undoStack.pop();
      const specs = JSON.parse(world.undoStack[world.undoStack.length - 1]);
      world.rebuildFromSpecs(specs);
      return true;
    },

    rebuildFromSpecs(specs) {
      // Remove every player part, keep contract props (crates, shot ball,
      // demolition tower) which are rebuilt by loadContract instead.
      for (const part of [...world.parts]) world.removePart(part, true);
      world.spent = 0;
      for (const spec of specs) {
        const part = world.spawnFromSpec(spec, true);
        // Contract props stay frozen while the player is still building.
        if (part && spec.prop && world.mode === 'build') {
          for (const p of part.particles) p.pinned = true;
        }
      }
    },

    charge(cost) {
      if (world.spent + cost > world.budget) return false;
      world.spent += cost;
      return true;
    },

    refund(cost) {
      world.spent = Math.max(0, world.spent - cost);
    },

    // Find a nearby particle to weld a new beam/spring/rope end onto, so
    // structures the player builds are actually connected, not just
    // overlapping. Returns null when nothing is close enough.
    weldParticle(x, y) {
      for (const part of world.parts) {
        for (const p of part.particles) {
          if (Math.hypot(p.x - x, p.y - y) < 14) return p;
        }
      }
      return null;
    },

    weldOrNew(x, y, radius, invMass) {
      const existing = world.weldParticle(x, y);
      if (existing) return existing;
      const p = makeParticle(x, y, radius, invMass);
      world.physics.addParticle(p);
      return p;
    },

    registerPart(part) {
      part.id = `part-${++partSeq}`;
      world.parts.push(part);
      world.totalConstraints += part.constraints.length;
      return part;
    },

    removePart(part, silent) {
      const i = world.parts.indexOf(part);
      if (i < 0) return;
      world.parts.splice(i, 1);
      world.physics.removeConstraints(part.constraints);
      // A welded joint particle is shared: keep it while any other part
      // still uses it, and only drop it once it is truly orphaned.
      const stillUsed = new Set();
      for (const other of world.parts) {
        for (const p of other.particles) stillUsed.add(p);
      }
      const orphans = part.particles.filter((p) => !stillUsed.has(p));
      world.physics.removeParticles(orphans);
      if (!silent) {
        world.refund(part.cost);
        world.snapshot();
      }
    },

    spawnFromSpec(spec, free) {
      const def = PART_BY_ID[spec.partId];
      if (!def) return null;
      // Charge once here; the factories below run with free=true so the
      // player is never charged twice for one part.
      if (!free && !world.charge(def.cost)) return null;
      let part = null;
      if (spec.kind === 'beam') part = world.spawnBeam(spec.x1, spec.y1, spec.x2, spec.y2, spec.material, spec.partId, true);
      else if (spec.kind === 'spring') part = world.spawnSpring(spec.x1, spec.y1, spec.x2, spec.y2, spec.partId, true);
      else if (spec.kind === 'rope') part = world.spawnRope(spec.x1, spec.y1, spec.x2, spec.y2, spec.partId, true);
      else if (spec.kind === 'box') part = world.spawnBox(spec.x, spec.y, spec.size, spec.material, spec.partId, true);
      else if (spec.kind === 'ball') part = world.spawnBall(spec.x, spec.y, spec.size, spec.material, spec.partId, true);
      else if (spec.kind === 'wheel') part = world.spawnWheel(spec.x, spec.y, spec.partId, true);
      else if (spec.kind === 'motor') part = world.spawnMotor(spec.x, spec.y, spec.partId, true);
      else if (spec.kind === 'barrel') part = world.spawnBarrel(spec.x, spec.y, spec.partId, true);
      else if (spec.kind === 'balloon') part = world.spawnBalloon(spec.x, spec.y, spec.partId, true);
      else if (spec.kind === 'anchor') part = world.spawnAnchor(spec.x, spec.y, spec.partId, true);
      if (!part) {
        if (!free) world.refund(def.cost);
        return null;
      }
      if (spec.prop) {
        part.prop = true;
        part.spec.prop = true;
      }
      if (!free) world.snapshot();
      return part;
    },

    // -- part factories: each returns {kind, material, particles, constraints, cost, spec} --
    spawnBeam(x1, y1, x2, y2, material, partId, free) {
      const def = PART_BY_ID[partId ?? (material === 'steel' ? 'beam-steel' : 'beam-wood')];
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 18 || len > 420) return null;
      if (!free && !world.charge(def.cost)) return null;
      const a = world.weldOrNew(x1, y1, 5, 1);
      let b = world.weldOrNew(x2, y2, 5, 1);
      if (b === a) {
        // Both ends snapped to the same joint: give the far end its own.
        b = makeParticle(x2, y2, 5, 1);
        world.physics.addParticle(b);
      }
      const c = makeConstraint(a, b, 'beam', undefined, material);
      world.physics.addConstraint(c);
      const part = { kind: 'beam', material, particles: [a, b], constraints: [c], cost: def.cost, spec: { partId: def.id, kind: 'beam', material, x1, y1, x2, y2 } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnSpring(x1, y1, x2, y2, partId, free) {
      const def = PART_BY_ID[partId ?? 'spring'];
      if (!free && !world.charge(def.cost)) return null;
      const a = world.weldOrNew(x1, y1, 5, 1);
      let b = world.weldOrNew(x2, y2, 5, 1);
      if (b === a) {
        b = makeParticle(x2, y2, 5, 1);
        world.physics.addParticle(b);
      }
      const c = makeConstraint(a, b, 'spring', 0.95, 'spring');
      world.physics.addConstraint(c);
      const part = { kind: 'spring', material: 'spring', particles: [a, b], constraints: [c], cost: def.cost, spec: { partId: def.id, kind: 'spring', x1, y1, x2, y2 } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnRope(x1, y1, x2, y2, partId, free) {
      const def = PART_BY_ID[partId ?? 'rope'];
      if (!free && !world.charge(def.cost)) return null;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const links = Math.max(2, Math.min(12, Math.round(len / 26)));
      const pts = [];
      for (let i = 0; i <= links; i++) {
        const t = i / links;
        const p = world.weldOrNew(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, 1);
        pts.push(p);
      }
      const cons = [];
      for (let i = 0; i < links; i++) {
        if (pts[i] === pts[i + 1]) continue; // both ends welded to one joint
        const c = makeConstraint(pts[i], pts[i + 1], 'rope', 0.95, 'rope');
        world.physics.addConstraint(c);
        cons.push(c);
      }
      const part = { kind: 'rope', material: 'rope', particles: pts, constraints: cons, cost: def.cost, spec: { partId: def.id, kind: 'rope', x1, y1, x2, y2 } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnBox(x, y, size, material, partId, free) {
      const def = PART_BY_ID[partId ?? 'box'];
      if (!free && !world.charge(def.cost)) return null;
      const s = (size || 34) / 2;
      const corners = [
        makeParticle(x - s, y - s, 5, 1),
        makeParticle(x + s, y - s, 5, 1),
        makeParticle(x + s, y + s, 5, 1),
        makeParticle(x - s, y + s, 5, 1),
      ];
      for (const p of corners) world.physics.addParticle(p);
      const cons = [];
      const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
      for (const [i, j] of pairs) {
        const c = makeConstraint(corners[i], corners[j], 'beam', material === 'old' ? 0.18 : 0.9, material);
        world.physics.addConstraint(c);
        cons.push(c);
      }
      const part = { kind: 'box', material: material || 'stone', particles: corners, constraints: cons, cost: def.cost, size: size || 34, spec: { partId: def.id, kind: 'box', x, y, size: size || 34, material: material || 'stone' } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnBall(x, y, radius, material, partId, free) {
      const def = PART_BY_ID[partId ?? 'ball'];
      if (!free && !world.charge(def.cost)) return null;
      const p = makeParticle(x, y, radius || 16, 0.5);
      world.physics.addParticle(p);
      const part = { kind: 'ball', material: material || 'iron', particles: [p], constraints: [], cost: def.cost, size: radius || 16, spec: { partId: def.id, kind: 'ball', x, y, size: radius || 16, material: material || 'iron' } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnWheel(x, y, partId, free) {
      const def = PART_BY_ID[partId ?? 'wheel'];
      if (!free && !world.charge(def.cost)) return null;
      const p = makeParticle(x, y, 17, 0.6);
      world.physics.addParticle(p);
      const part = { kind: 'wheel', material: 'rubber', particles: [p], constraints: [], cost: def.cost, spec: { partId: def.id, kind: 'wheel', x, y } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnMotor(x, y, partId, free) {
      const part = world.spawnWheel(x, y, 'motor', free);
      if (!part) return null;
      part.kind = 'motor';
      part.material = 'motor';
      part.spec.kind = 'motor';
      part.spec.partId = 'motor';
      return part;
    },

    spawnBarrel(x, y, partId, free) {
      const def = PART_BY_ID[partId ?? 'barrel'];
      if (!free && !world.charge(def.cost)) return null;
      const p = makeParticle(x, y, 15, 0.8);
      world.physics.addParticle(p);
      const part = { kind: 'barrel', material: 'powder', particles: [p], constraints: [], cost: def.cost, spec: { partId: def.id, kind: 'barrel', x, y } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnBalloon(x, y, partId, free) {
      const def = PART_BY_ID[partId ?? 'balloon'];
      if (!free && !world.charge(def.cost)) return null;
      const p = makeParticle(x, y, 12, 0.4);
      p.lift = true;
      world.physics.addParticle(p);
      const part = { kind: 'balloon', material: 'balloon', particles: [p], constraints: [], cost: def.cost, spec: { partId: def.id, kind: 'balloon', x, y } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    spawnAnchor(x, y, partId, free) {
      const def = PART_BY_ID[partId ?? 'anchor'];
      if (!free && !world.charge(def.cost)) return null;
      const p = makeParticle(x, y, 6, 0);
      world.physics.addParticle(p);
      const part = { kind: 'anchor', material: 'anchor', particles: [p], constraints: [], cost: def.cost, spec: { partId: def.id, kind: 'anchor', x, y } };
      world.registerPart(part);
      if (!free) world.snapshot();
      return part;
    },

    partAt(x, y) {
      let bestPart = null;
      let bestD = 30;
      for (const part of world.parts) {
        for (const p of part.particles) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestD) {
            bestD = d;
            bestPart = part;
          }
        }
      }
      return bestPart;
    },

    detonate(barrel) {
      const p = barrel.particles[0];
      world.physics.explode(p.x, p.y, 220, 900);
      world.events.push({ type: 'boom', x: p.x, y: p.y, at: world.time });
      world.shake = 14;
      world.flash = 0.7;
      world.removePart(barrel);
    },

    unfreezeProps() {
      // Crates and shot balls start pinned so the player can build around
      // them; play unpins them.
      for (const list of [world.crates, world.shotBall ? [world.shotBall] : []]) {
        for (const part of list) {
          if (!part) continue;
          for (const p of part.particles) p.pinned = false;
        }
      }
    },

    startPlay() {
      if (world.mode !== 'build' && world.mode !== 'paused') return;
      world.unfreezeProps();
      world.mode = 'play';
      world.message = 'GO! Build holds — or breaks.';
      world.messageAt = world.time;
    },

    togglePause() {
      if (world.mode === 'play') world.mode = 'paused';
      else if (world.mode === 'paused') world.mode = 'play';
    },

    reset() {
      world.loadContract(world.contractIndex);
    },

    // One fixed step while playing. Returns events for sound/particles.
    update() {
      world.time += STEP;
      if (world.mode !== 'play') return [];
      world.playTime += STEP;
      // Balloons pull up; motors drive right when touching the ground.
      // Both are capped: drive/lift set a top speed, they never accelerate
      // without limit the way a raw velocity kick would.
      for (const part of world.parts) {
        for (const p of part.particles) {
          if (p.lift) {
            const vy = p.y - p.oy;
            if (vy > -1.2) p.oy -= 0.15;
          }
          // The drive stays on while the wheel is on any surface — flat
          // ground, a ramp, or the plateau — not just at ground level,
          // or a climbing wheel loses its motor the moment it rises.
          // Gentle, so the cart accelerates instead of doing a wheelie
          // and flipping over its own front wheel.
          if (part.kind === 'motor' && p.y > GROUND_Y - p.r - 60) {
            const vx = p.x - p.ox;
            if (vx < 2.0) p.ox -= Math.min(0.2, 2.0 - vx);
          }
        }
      }
      if (world.windGust > 0) {
        world.physics.wind = 260 * world.windGust;
        world.windGust = Math.max(0, world.windGust - STEP * 0.5);
      } else {
        world.physics.wind = 0;
      }
      if (world.slowMo > 0) world.slowMo -= STEP;
      const broken = world.physics.step((c) => {
        world.brokenCount++;
        world.events.push({ type: 'break', x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, at: world.time });
      });
      if (broken >= 3 && world.slowMo <= 0) {
        world.slowMo = 1.1; // a big collapse plays in slow motion
        world.message = 'SLOW-MO COLLAPSE!';
        world.messageAt = world.time;
      }
      world.shake = Math.max(0, world.shake - STEP * 30);
      world.flash = Math.max(0, world.flash - STEP * 1.4);
      if (world.totalConstraints > 0) {
        world.stability = Math.max(0, 1 - world.brokenCount / world.totalConstraints);
      }
      // Score ticks up while the goal progresses.
      const goal = world.contract.checkGoal(world);
      world.goalState = goal;
      world.score += Math.round(goal.progress * 2);
      if (goal.done && world.mode === 'play') world.win();
      // A build that fell apart entirely is a loss only for demolition-style
      // contracts; otherwise the player can keep fixing it.
      if (world.playTime > 20 && world.parts.length > 4 && world.stability < 0.15 && world.contract.id !== 'demolition') {
        world.message = 'It fell apart — press R and build it stronger.';
        world.messageAt = world.time;
      }
      return world.events.splice(0);
    },

    win() {
      if (world.mode === 'win') return; // never score the same win twice
      world.mode = 'win';
      const timeBonus = Math.max(0, (world.contract.par - world.playTime) * 10);
      const budgetBonus = Math.max(0, world.budget - world.spent) * 2;
      const total = 1000 + Math.round(timeBonus) + budgetBonus;
      world.score += total;
      world.stars = world.playTime <= world.contract.par * 0.6 ? 3 : world.playTime <= world.contract.par ? 2 : 1;
      if (world.spent > world.budget * 0.9) world.stars = Math.min(world.stars, 2);
      world.result = {
        score: world.score,
        time: world.playTime,
        stars: world.stars,
        spent: world.spent,
        budget: world.budget,
      };
      try {
        if (world.score > world.best) {
          world.best = world.score;
          window.localStorage.setItem(`crumbleworks-best-${world.contract.id}`, String(world.best));
        }
      } catch {
        // Storage off: best score lasts this visit only.
      }
      world.events.push({ type: 'win', x: WORLD_W / 2, y: 300, at: world.time });
    },
  };

  world.loadContract(0);
  world.mode = 'title'; // the game opens on its title card, not mid-build
  return world;
}
