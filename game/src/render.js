// CRUMBLEWORKS — rendering. One job: paint the world on the canvas and
// keep the DOM HUD (toolbar, top bar, objectives, legend) in sync.
import { GROUND_Y, PALETTE, PARTS, WORLD_H, WORLD_W } from './config.js';

// --- canvas painting -------------------------------------------------------

// The sky backdrop (gradient, low sun, drifting clouds) always paints
// the whole canvas untransformed, so a zoomed camera never leaves a
// bare edge at the frame.
function drawSkyBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Low sun and a few drifting clouds.
  const sunX = 1050;
  const sunY = 150 + Math.sin(time * 0.05) * 4;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
  sunGrad.addColorStop(0, 'rgba(255, 217, 160, 0.95)');
  sunGrad.addColorStop(0.35, 'rgba(255, 170, 90, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = 'rgba(255, 240, 210, 0.16)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 6) % 1500) - 120;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 8, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Parallax hills, far then near. Part of the world, so they zoom with
// the camera.
function drawHills(ctx, time) {
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= WORLD_W; x += 80) {
    ctx.lineTo(x, 560 - Math.sin(x * 0.006 + 1.2) * 46 - 20);
  }
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.lineTo(0, WORLD_H);
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  for (let x = 0; x <= WORLD_W; x += 64) {
    ctx.lineTo(x, 600 - Math.sin(x * 0.009 + 4.0) * 30 - 12);
  }
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.lineTo(0, WORLD_H);
  ctx.fill();
}

function drawGround(ctx, world) {
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
  dirt.addColorStop(0, PALETTE.groundDirt);
  dirt.addColorStop(1, PALETTE.groundDeep);
  for (const s of world.physics.statics) {
    if (s.y1 !== GROUND_Y || s.y2 !== GROUND_Y) continue; // only ground spans
    ctx.fillStyle = dirt;
    ctx.fillRect(s.x1, GROUND_Y, s.x2 - s.x1, WORLD_H - GROUND_Y);
    // Grass lip on top, with speckles.
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(s.x1, GROUND_Y, s.x2 - s.x1, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = s.x1 + 8; x < s.x2 - 8; x += 26) {
      ctx.fillRect(x, GROUND_Y + 22 + ((x * 7) % 30), 5, 4);
    }
  }
  // Cliff warning stripes at the bridge gap.
  for (const m of world.scenery) {
    if (m.kind !== 'cliff') continue;
    ctx.save();
    ctx.translate(m.x1, m.y1);
    ctx.fillStyle = '#e8c33c';
    ctx.fillRect(-14, 0, 28, 8);
    ctx.fillStyle = '#1c1426';
    for (let i = -14; i < 14; i += 8) ctx.fillRect(i, 0, 4, 8);
    ctx.restore();
  }
}

function drawStatics(ctx, world) {
  for (const s of world.physics.statics) {
    if (s.y1 === GROUND_Y && s.y2 === GROUND_Y) continue;
    ctx.strokeStyle = PALETTE.stoneDark;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.stone;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  for (const m of world.scenery) {
    if (m.kind === 'ring') {
      ctx.strokeStyle = '#e8c33c';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(232, 195, 60, 0.15)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8c33c';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET', m.x, m.y - m.r - 10);
    }
    if (m.kind === 'flag') {
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + 60);
      ctx.lineTo(m.x, m.y - 20);
      ctx.stroke();
      ctx.fillStyle = '#2ecc71';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - 20);
      ctx.lineTo(m.x + 44, m.y - 8);
      ctx.lineTo(m.x, m.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FLAG', m.x + 4, m.y + 78);
    }
    if (m.kind === 'plinth') {
      ctx.fillStyle = PALETTE.stoneDark;
      ctx.fillRect(m.x1, m.y1, m.x2 - m.x1, GROUND_Y - m.y1);
      ctx.fillStyle = PALETTE.stone;
      ctx.fillRect(m.x1, m.y1, m.x2 - m.x1, 8);
    }
  }
}

function drawBeam(ctx, a, b, material, broken) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const width = material === 'steel' ? 9 : 12;
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -width / 2, 0, width / 2);
  if (material === 'wood') {
    grad.addColorStop(0, '#c98d54');
    grad.addColorStop(0.5, PALETTE.wood);
    grad.addColorStop(1, PALETTE.woodDark);
  } else if (material === 'steel') {
    grad.addColorStop(0, '#c3cfdb');
    grad.addColorStop(0.5, PALETTE.steel);
    grad.addColorStop(1, PALETTE.steelDark);
  } else {
    grad.addColorStop(0, '#a89f8d');
    grad.addColorStop(0.5, PALETTE.stone);
    grad.addColorStop(1, PALETTE.stoneDark);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-len / 2, -width / 2, len, width);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-len / 2, -width / 2, len, width);
  // Grain / rivets along the beam.
  if (material === 'wood') {
    ctx.strokeStyle = 'rgba(90, 50, 20, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 4, -2);
    ctx.lineTo(len / 2 - 4, -2);
    ctx.moveTo(-len / 2 + 4, 2);
    ctx.lineTo(len / 2 - 4, 2);
    ctx.stroke();
  } else if (material === 'steel') {
    ctx.fillStyle = '#3c4654';
    for (let x = -len / 2 + 10; x < len / 2 - 6; x += 22) {
      ctx.beginPath();
      ctx.arc(x, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Joint bolts at both ends.
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(-len / 2 + 2, 0, 3.4, 0, Math.PI * 2);
  ctx.arc(len / 2 - 2, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpring(ctx, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = PALETTE.spring;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const coils = 7;
  for (let i = 0; i <= coils * 2; i++) {
    const t = i / (coils * 2);
    const off = i % 2 === 0 ? 0 : 9;
    const x = a.x + dx * t + nx * off;
    const y = a.y + dy * t + ny * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawRope(ctx, pts) {
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

function drawBox(ctx, part) {
  const [p0, p1, p2, p3] = part.particles;
  const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
  const cy = (p0.y + p1.y + p2.y + p3.y) / 4;
  const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  const size = part.size || 34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  if (part.material === 'old') {
    grad.addColorStop(0, '#a5875e');
    grad.addColorStop(1, '#6b543a');
  } else if (part.material === 'crate') {
    grad.addColorStop(0, '#d9a05b');
    grad.addColorStop(1, '#9c6b2f');
  } else {
    grad.addColorStop(0, '#a89f8d');
    grad.addColorStop(1, PALETTE.stoneDark);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  // Cross planks / speckles.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-size / 2, -size / 2);
  ctx.lineTo(size / 2, size / 2);
  ctx.moveTo(size / 2, -size / 2);
  ctx.lineTo(-size / 2, size / 2);
  ctx.stroke();
  ctx.restore();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const grad = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r + 2);
  grad.addColorStop(0, '#7d8aa0');
  grad.addColorStop(0.6, PALETTE.iron);
  grad.addColorStop(1, '#161c26');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r - 2, -2.4, -1.2);
  ctx.stroke();
}

function drawWheel(ctx, part, motor) {
  const p = part.particles[0];
  ctx.fillStyle = PALETTE.rubber;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = motor ? '#e8c33c' : '#c8ccd4';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
  ctx.fill();
  if (motor) {
    ctx.fillStyle = '#1c1426';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('M', p.x, p.y - p.r - 6);
  }
}

function drawBarrel(ctx, part) {
  const p = part.particles[0];
  const grad = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, p.r + 2);
  grad.addColorStop(0, '#e74c3c');
  grad.addColorStop(1, '#7b1d12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', p.x, p.y + 5);
}

function drawBalloon(ctx, part) {
  const p = part.particles[0];
  ctx.fillStyle = PALETTE.balloon;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 14, 15, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x - 5, p.y - 20, 4, 7, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a3b2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + 5);
  ctx.lineTo(p.x, p.y + 12);
  ctx.stroke();
  ctx.fillStyle = '#3c4654';
  ctx.beginPath();
  ctx.arc(p.x, p.y + 12, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAnchor(ctx, part) {
  const p = part.particles[0];
  ctx.fillStyle = '#e8c33c';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1426';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c1426';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A', p.x, p.y + 3.5);
}

function drawPart(ctx, part) {
  if (part.kind === 'beam') {
    drawBeam(ctx, part.particles[0], part.particles[1], part.material);
  } else if (part.kind === 'spring') {
    drawSpring(ctx, part.particles[0], part.particles[1]);
  } else if (part.kind === 'rope') {
    drawRope(ctx, part.particles);
  } else if (part.kind === 'box') {
    drawBox(ctx, part);
  } else if (part.kind === 'ball') {
    drawBall(ctx, part);
  } else if (part.kind === 'wheel') {
    drawWheel(ctx, part, false);
  } else if (part.kind === 'motor') {
    drawWheel(ctx, part, true);
  } else if (part.kind === 'barrel') {
    drawBarrel(ctx, part);
  } else if (part.kind === 'balloon') {
    drawBalloon(ctx, part);
  } else if (part.kind === 'anchor') {
    drawAnchor(ctx, part);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(world, fx, shotLabel) {
    drawSkyBackground(ctx, world.time);
    // A staged shot may set world.camera = {x, y, z}: zoom the world
    // layer on that focus point (the screen centre stays on it). The sky
    // backdrop, flash, banner and caption stay untransformed, and with no
    // camera the frame is exactly as before.
    const cam = world.camera;
    ctx.save();
    if (cam) {
      ctx.translate(WORLD_W / 2, WORLD_H / 2);
      ctx.scale(cam.z, cam.z);
      ctx.translate(-cam.x, -cam.y);
    }
    const shake = Math.max(world.shake, fx.shake);
    if (shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawHills(ctx, world.time);
    drawGround(ctx, world);
    drawStatics(ctx, world);
    // Ghost preview while dragging a beam/spring/rope.
    if (world.ghost) {
      const g = world.ghost;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(Math.hypot(g.x2 - g.x1, g.y2 - g.y1))}px`, g.x2 + 8, g.y2 - 8);
    }
    for (const part of world.parts) drawPart(ctx, part);
    fx.draw(ctx);
    ctx.restore();
    // Explosion flash.
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(255, 220, 140, ${world.flash * 0.55})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    // Slow-mo + message banner.
    const recent = world.time - world.messageAt < 2.2;
    if (recent && world.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (2.2 - (world.time - world.messageAt)) * 2);
      ctx.fillStyle = 'rgba(28, 20, 38, 0.85)';
      const w = ctx.measureText(world.message).width + 44;
      ctx.fillRect((WORLD_W - 460) / 2, 150, 460, 44);
      ctx.strokeStyle = '#e8c33c';
      ctx.lineWidth = 2;
      ctx.strokeRect((WORLD_W - 460) / 2, 150, 460, 44);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, WORLD_W / 2, 180);
      ctx.restore();
    }
    if (shotLabel) {
      // Caption bar just under the top bar, clear of every HUD panel.
      ctx.fillStyle = 'rgba(28, 20, 38, 0.72)';
      ctx.fillRect(196, 76, 816, 28);
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(shotLabel, 604, 95);
    }
  }

  return { draw, ctx };
}

// --- DOM HUD ---------------------------------------------------------------

export function buildToolbar(world, onSelect) {
  const bar = document.getElementById('toolbar');
  if (!bar) return;
  bar.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'tb-title';
  title.textContent = 'BUILD PARTS';
  bar.appendChild(title);
  for (const part of PARTS) {
    const btn = document.createElement('button');
    btn.className = 'tb-btn';
    btn.dataset.part = part.id;
    btn.innerHTML = `<span class="tb-key">${part.key}</span><span class="tb-name">${part.name}</span><span class="tb-cost">$${part.cost}</span><span class="tb-desc">${part.desc}</span>`;
    btn.addEventListener('click', () => {
      world.selectedPart = part.id;
      onSelect(part);
    });
    bar.appendChild(btn);
  }
  const note = document.createElement('div');
  note.className = 'tb-note';
  note.textContent = 'Drag beams · Click to drop · Right-click deletes';
  bar.appendChild(note);
}

export function buildContractBar(world, onPick) {
  const bar = document.getElementById('contracts');
  if (!bar) return;
  bar.innerHTML = '';
  world.contracts.forEach((c, i) => {
    const btn = document.createElement('button');
    btn.className = 'ct-btn' + (i === world.contractIndex ? ' active' : '');
    btn.textContent = `${i + 1}. ${c.name}`;
    btn.addEventListener('click', () => onPick(i));
    bar.appendChild(btn);
  });
}

export function updateHUD(world) {
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set('hud-contract', `${world.contract.name} — ${world.contract.tagline}`);
  set('hud-score', `SCORE ${world.score.toLocaleString()}`);
  set('hud-best', `BEST ${world.best.toLocaleString()}`);
  set('hud-time', `TIME ${world.playTime.toFixed(1)}s`);
  set('hud-budget', `BUDGET $${world.budget - world.spent} left`);
  set('hud-parts', `PARTS ${world.parts.length}/${90}`);
  set('hud-mode', world.mode.toUpperCase());
  const goal = world.goalState || { progress: 0, label: '' };
  set('hud-goal', goal.label || world.contract.hint);
  set('hud-hint', world.contract.hint);
  const bar = document.getElementById('hud-progress');
  if (bar) bar.style.width = `${Math.round(goal.progress * 100)}%`;
  const stab = document.getElementById('hud-stability');
  if (stab) stab.style.width = `${Math.round(world.stability * 100)}%`;
  const budgetBar = document.getElementById('hud-budgetbar');
  if (budgetBar) budgetBar.style.width = `${Math.round((1 - world.spent / Math.max(1, world.budget)) * 100)}%`;
  document.querySelectorAll('.tb-btn').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.part === world.selectedPart);
  });
  document.querySelectorAll('.ct-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === world.contractIndex);
  });
  const playBtn = document.getElementById('btn-play');
  if (playBtn) playBtn.textContent = world.mode === 'play' ? '❚❚ PAUSE' : '▶ PLAY / TEST';
  const overlay = document.getElementById('title-overlay');
  if (overlay) overlay.style.display = world.mode === 'title' ? 'flex' : 'none';
  const result = document.getElementById('result-overlay');
  if (result) {
    result.style.display = world.mode === 'win' ? 'flex' : 'none';
    if (world.mode === 'win' && world.result) {
      const stars = '★'.repeat(world.result.stars) + '☆'.repeat(3 - world.result.stars);
      set('result-stars', stars);
      set('result-score', `SCORE ${world.result.score.toLocaleString()}`);
      set('result-detail', `Finished in ${world.result.time.toFixed(1)}s · Spent $${world.result.spent} of $${world.result.budget}`);
    }
  }
}
