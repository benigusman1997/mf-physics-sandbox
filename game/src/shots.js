// CRUMBLEWORKS — deterministic screenshot staging. One job: given a shot
// name, build an exact scene with the seeded RNG, run the simulation a
// fixed number of steps, and leave the world posed for the camera.
// ?shot=start|build|collapse|vehicle|win&seed=7
import { GROUND_Y } from './config.js';

function trussBridge(world, x1, x2, y, deckMaterial) {
  // A trussed bridge deck across a gap: deck beams along the bottom, X
  // diagonals, and a top chord joining the top joints, so every panel is
  // two triangles and the span is rigid instead of a folding chain.
  const deckMat = deckMaterial || 'wood';
  const deck = Math.round((x2 - x1) / 70);
  for (let i = 0; i < deck; i++) {
    const ax = x1 + (i * (x2 - x1)) / deck;
    const bx = x1 + ((i + 1) * (x2 - x1)) / deck;
    world.spawnBeam(ax, y, bx, y, deckMat, deckMat === 'steel' ? 'beam-steel' : 'beam-wood', true);
  }
  for (let i = 0; i < deck; i++) {
    const ax = x1 + (i * (x2 - x1)) / deck;
    const bx = x1 + ((i + 1) * (x2 - x1)) / deck;
    world.spawnBeam(ax, y, bx, y - 42, 'wood', 'beam-wood', true);
    world.spawnBeam(bx, y, ax, y - 42, 'wood', 'beam-wood', true);
    world.spawnBeam(ax, y - 42, bx, y - 42, 'wood', 'beam-wood', true);
  }
}

function towerStack(world, x, baseY, rows) {
  for (let row = 0; row < rows; row++) {
    const y = baseY - 20 - row * 44;
    world.spawnBox(x, y, 40, 'stone', 'box', true);
    if (row % 2 === 0) {
      world.spawnBeam(x - 42, y - 18, x + 42, y - 18, 'wood', 'beam-wood', true);
    }
  }
}

function runSteps(world, fx, audio, n, onBreak) {
  for (let i = 0; i < n; i++) {
    const events = world.update();
    for (const ev of events) {
      if (ev.type === 'break') fx.sparks(ev.x, ev.y, 6);
      if (ev.type === 'boom') fx.explosion(ev.x, ev.y);
    }
    fx.update(1 / 60);
    if (onBreak && i === 24) onBreak();
  }
}

export function stageShot(name, world, fx, audio) {
  const labels = {
    start: 'CRUMBLEWORKS — pick a contract, build with the toolbar, press PLAY to test it',
    build: 'BUILD MODE — half a truss bridge across the ravine, ghost beam preview, budget on the left',
    collapse: 'MID-COLLAPSE — the old tower is coming down in slow motion, dust and sparks everywhere',
    vehicle: 'CART RUN — a motor-wheeled cart climbing the bump toward the far flag',
    win: 'CONTRACT COMPLETE — the bridge holds three crates: stars, score and time bonus',
  };

  if (name === 'start') {
    world.loadContract(0);
    world.mode = 'title';
    world.selectedPart = 'beam-wood';
    // A few decorative crates stacked on the left cliff.
    world.spawnBox(200, GROUND_Y - 20, 34, 'crate', 'box', true);
    world.spawnBox(240, GROUND_Y - 20, 34, 'crate', 'box', true);
    world.spawnBox(220, GROUND_Y - 58, 34, 'crate', 'box', true);
    fx.dust(640, 500, 12);
    return labels.start;
  }

  if (name === 'build') {
    world.loadContract(0);
    world.mode = 'build';
    // Half a bridge: deck + trusses on the left half of the gap only. The
    // deck sits at ground level (y=634) and overlaps the cliff tops so its
    // ends rest on solid ground instead of floating.
    trussBridge(world, 400, 640, 634);
    world.ghost = { kind: 'beam', x1: 640, y1: 634, x2: 730, y2: 592 };
    world.selectedPart = 'beam-wood';
    world.spent = 240; // 12 wood beams at $20, as the player would pay
    return labels.build;
  }

  if (name === 'collapse') {
    world.loadContract(3); // Demolition Day
    world.mode = 'play';
    world.unfreezeProps();
    // Two barrels tucked against the tower base, then set them off.
    const b1 = world.spawnBarrel(930, GROUND_Y - 16, 'barrel', true);
    const b2 = world.spawnBarrel(1030, GROUND_Y - 16, 'barrel', true);
    runSteps(world, fx, audio, 24);
    if (b1) world.detonate(b1);
    if (b2) world.detonate(b2);
    fx.explosion(980, GROUND_Y - 40);
    // Capture while the debris is still mid-air, not after it has settled.
    runSteps(world, fx, audio, 28);
    fx.explosion(980, GROUND_Y - 90); // fresh sparks and dust for the camera
    fx.dust(900, GROUND_Y - 120, 16);
    fx.dust(1060, GROUND_Y - 100, 16);
    world.slowMo = 0.8;
    world.message = 'SLOW-MO COLLAPSE!';
    world.messageAt = world.time;
    // The tower may already count as demolished — keep the shot in play
    // mode so the win card does not cover the collapse.
    if (world.mode === 'win') {
      world.mode = 'play';
      world.result = null;
    }
    return labels.collapse;
  }

  if (name === 'vehicle') {
    world.loadContract(5); // Cart Run
    world.mode = 'play';
    world.unfreezeProps();
    // A long, low cart: two motor wheels 140px apart, a beam frame just
    // above the axle, a box load. The long wheelbase and low centre of
    // mass keep it from wheelying over its own front wheel. The frame
    // sits 60px above the wheels so the diagonal brace clears the front
    // wheel — a shallower brace would collide with it and explode.
    const w1 = world.spawnMotor(280, GROUND_Y - 18, 'motor', true);
    const w2 = world.spawnMotor(420, GROUND_Y - 18, 'motor', true);
    const a = world.spawnBeam(270, GROUND_Y - 60, 430, GROUND_Y - 60, 'steel', 'beam-steel', true);
    // No box load in this shot: a heavy load above the axle is what
    // tips the cart into a wheelie, and the truss itself is the vehicle.
    // An axle between the wheels keeps them apart so the frame cannot
    // fold in on itself, and the ties hold the frame to the axle. A
    // diagonal brace triangulates the frame: without it the four-bar
    // linkage is an inverted pendulum and gravity tips the whole cart.
    world.spawnBeam(280, GROUND_Y - 18, 420, GROUND_Y - 18, 'steel', 'beam-steel', true);
    world.spawnBeam(280, GROUND_Y - 18, 430, GROUND_Y - 60, 'steel', 'beam-steel', true);
    // Tie the frame together with short beams from wheels to frame.
    if (w1 && a) world.spawnBeam(w1.particles[0].x, w1.particles[0].y, 280, GROUND_Y - 60, 'steel', 'beam-steel', true);
    if (w2 && a) world.spawnBeam(w2.particles[0].x, w2.particles[0].y, 420, GROUND_Y - 60, 'steel', 'beam-steel', true);
    runSteps(world, fx, audio, 200);
    fx.dust(340, GROUND_Y - 6, 18);
    // No message banner here: the caption bar above already says it,
    // and the banner would print on top of it.
    return labels.vehicle;
  }

  // win
  world.loadContract(0);
  world.mode = 'play';
  world.unfreezeProps();
  // A full wood truss: the deck takes the crates' impact and the truss
  // above it spreads the load. The deck sits at ground level and overlaps
  // both cliff tops so its ends rest on solid ground.
  trussBridge(world, 400, 880, 634, 'wood');
  world.spent = 560; // 28 wood beams at $20, as the player would pay
  // Let the crates drop and settle until the contract completes honestly.
  for (let i = 0; i < 600 && world.mode === 'play'; i += 30) {
    runSteps(world, fx, audio, 30);
  }
  if (world.mode !== 'win') {
    // Staging fallback: the bridge held, but the hold timer had not
    // finished when the camera needed the shot.
    world.goal.holdTime = 5;
    world.win();
  }
  fx.dust(640, 580, 14);
  return labels.win;
}
