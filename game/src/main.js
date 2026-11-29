// CRUMBLEWORKS — boot and the one loop. One job: wire the world, the
// renderer, the input and the DOM together; run fixed physics steps; and
// stage a deterministic screenshot when ?shot= is given.
// ?seed=N fixes the random pattern. ?shot=start|build|collapse|vehicle|win
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP, WORLD_H, WORLD_W } from './config.js';
import { CONTRACTS } from './levels.js';
import { createWorld } from './world.js';
import { attachInput } from './input.js';
import { buildContractBar, buildToolbar, createRenderer, updateHUD } from './render.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const world = createWorld(seed);
world.contracts = CONTRACTS;
const fx = createParticles(world.random);
const audio = createAudio();
const renderer = createRenderer(canvas);

function resize() {
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
}
resize();

buildToolbar(world, () => {
  audio.ensure();
  audio.click();
  updateHUD(world);
});
buildContractBar(world, (i) => {
  audio.ensure();
  audio.click();
  world.loadContract(i);
  updateHUD(world);
});

attachInput(canvas, world, {
  onDenied(msg) {
    world.message = msg;
    world.messageAt = world.time;
    audio.pop();
  },
  onSelect() {
    audio.ensure();
    audio.click();
    updateHUD(world);
  },
});

document.getElementById('btn-play').addEventListener('click', () => {
  audio.ensure();
  if (world.mode === 'title') {
    world.mode = 'build';
  } else if (world.mode === 'build' || world.mode === 'paused') {
    world.startPlay();
  } else if (world.mode === 'play') {
    world.togglePause();
  }
  updateHUD(world);
});
document.getElementById('btn-reset').addEventListener('click', () => {
  world.reset();
  updateHUD(world);
});
document.getElementById('btn-wind').addEventListener('click', () => {
  world.windGust = 1;
  world.message = 'WIND GUST!';
  world.messageAt = world.time;
});
document.getElementById('btn-gravity').addEventListener('click', () => {
  world.physics.gravitySign *= -1;
  world.message = world.physics.gravitySign < 0 ? 'GRAVITY FLIPPED!' : 'Gravity normal.';
  world.messageAt = world.time;
});
document.getElementById('btn-sound').addEventListener('click', (event) => {
  audio.muted = !audio.muted;
  event.target.textContent = audio.muted ? '🔇 SOUND OFF' : '🔊 SOUND ON';
});
document.getElementById('btn-title').addEventListener('click', () => {
  world.mode = 'build';
  updateHUD(world);
});
document.getElementById('btn-again').addEventListener('click', () => {
  world.reset();
  updateHUD(world);
});
document.getElementById('btn-next').addEventListener('click', () => {
  world.loadContract((world.contractIndex + 1) % CONTRACTS.length);
  updateHUD(world);
});

function playEvents(events) {
  for (const ev of events) {
    if (ev.type === 'break') {
      fx.sparks(ev.x, ev.y, 8);
      fx.dust(ev.x, ev.y, 5);
      audio.crack();
    } else if (ev.type === 'boom') {
      fx.explosion(ev.x, ev.y);
      audio.boom();
    } else if (ev.type === 'win') {
      audio.win();
    }
  }
}

function runShot(name) {
  let label = '';
  try {
    label = stageShot(name, world, fx, audio);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    window.__shotReady = true;
    return;
  }
  updateHUD(world);
  let painted = 0;
  function paint() {
    renderer.draw(world, fx, label);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  updateHUD(world);
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.update();
      playEvents(events);
      fx.update(STEP);
    }
    renderer.draw(world, fx, '');
    updateHUD(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
