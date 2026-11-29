// CRUMBLEWORKS — mouse and keyboard input. One job: turn pointer and key
// events into world actions (select, drag-place, delete, undo, play/pause).
import { PARTS, PART_BY_ID } from './config.js';

export function attachInput(canvas, world, hooks) {
  const state = { dragging: false, startX: 0, startY: 0, curX: 0, curY: 0 };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function dragKind() {
    const def = PART_BY_ID[world.selectedPart];
    return def ? def.kind : 'beam';
  }

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    if (world.mode === 'title' || world.mode === 'win') return;
    const { x, y } = toWorld(event);
    if (event.button === 2) {
      const part = world.partAt(x, y);
      if (part) world.removePart(part);
      return;
    }
    // Clicking a powder barrel while playing sets it off.
    if (world.mode === 'play') {
      const part = world.partAt(x, y);
      if (part && part.kind === 'barrel') {
        world.detonate(part);
        if (hooks.onEvent) hooks.onEvent({ type: 'boom', x, y });
      }
      return;
    }
    const kind = dragKind();
    if (kind === 'beam' || kind === 'spring' || kind === 'rope') {
      state.dragging = true;
      state.startX = x;
      state.startY = y;
      state.curX = x;
      state.curY = y;
      world.ghost = { kind, x1: x, y1: y, x2: x, y2: y };
    } else {
      const def = PART_BY_ID[world.selectedPart];
      if (!def) return;
      if (def.kind === 'beam') return;
      const spec = { partId: def.id, kind: def.kind, x, y };
      if (def.kind === 'box' || def.kind === 'ball') spec.size = def.kind === 'box' ? 34 : 16;
      if (def.kind === 'box') spec.material = 'stone';
      if (def.kind === 'ball') spec.material = 'iron';
      const placed = world.spawnFromSpec(spec);
      if (!placed && hooks.onDenied) hooks.onDenied('Not enough budget!');
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.dragging) return;
    const { x, y } = toWorld(event);
    state.curX = x;
    state.curY = y;
    world.ghost = { kind: dragKind(), x1: state.startX, y1: state.startY, x2: x, y2: y };
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!state.dragging) return;
    state.dragging = false;
    const { x, y } = toWorld(event);
    const ghost = world.ghost;
    world.ghost = null;
    if (!ghost) return;
    const len = Math.hypot(x - ghost.x1, y - ghost.y1);
    if (len < 18) return;
    const def = PART_BY_ID[world.selectedPart];
    if (!def) return;
    let placed = null;
    if (ghost.kind === 'beam') {
      placed = world.spawnBeam(ghost.x1, ghost.y1, x, y, def.material, def.id);
    } else if (ghost.kind === 'spring') {
      placed = world.spawnSpring(ghost.x1, ghost.y1, x, y, def.id);
    } else if (ghost.kind === 'rope') {
      placed = world.spawnRope(ghost.x1, ghost.y1, x, y, def.id);
    }
    if (!placed && hooks.onDenied) hooks.onDenied('Not enough budget — or too long!');
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey && key === 'z') {
      event.preventDefault();
      world.undo();
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      if (world.mode === 'build' || world.mode === 'paused') world.startPlay();
      else if (world.mode === 'play') world.togglePause();
      return;
    }
    if (key === 'r') world.reset();
    if (key === 'g') {
      world.physics.gravitySign *= -1;
      world.message = world.physics.gravitySign < 0 ? 'GRAVITY FLIPPED!' : 'Gravity normal.';
      world.messageAt = world.time;
    }
    if (key === 'w') {
      world.windGust = 1;
      world.message = 'WIND GUST!';
      world.messageAt = world.time;
    }
    if (key === 'delete' || key === 'backspace') {
      // Delete the most recently placed part.
      const last = world.parts[world.parts.length - 1];
      if (last) world.removePart(last);
    }
    const part = PARTS.find((p) => p.key.toLowerCase() === key);
    if (part) {
      world.selectedPart = part.id;
      if (hooks.onSelect) hooks.onSelect(part);
    }
  });

  return state;
}
