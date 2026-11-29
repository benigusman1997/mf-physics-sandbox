// CRUMBLEWORKS — particles and screen feedback. One job: dust, sparks,
// debris and flashes that make force visible, plus the shake value.
export function createParticles(random) {
  const fx = {
    list: [], // {kind, x, y, vx, vy, life, maxLife, size, color}
    shake: 0,

    burst(x, y, kind, count, color) {
      for (let i = 0; i < count; i++) {
        const angle = random.next() * Math.PI * 2;
        const speed = random.range(40, kind === 'spark' ? 420 : 160);
        fx.list.push({
          kind,
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'dust' ? 60 : 0),
          life: 0,
          maxLife: random.range(0.35, kind === 'dust' ? 1.1 : 0.7),
          size: random.range(2, kind === 'debris' ? 9 : 5),
          color: color || (kind === 'spark' ? '#ffd166' : kind === 'dust' ? '#cbb28a' : '#8d8578'),
        });
      }
      if (fx.list.length > 420) fx.list.splice(0, fx.list.length - 420);
    },

    dust(x, y, count) {
      fx.burst(x, y, 'dust', count, '#cbb28a');
    },

    sparks(x, y, count) {
      fx.burst(x, y, 'spark', count, '#ffd166');
    },

    explosion(x, y) {
      fx.burst(x, y, 'spark', 46, '#ff9a3c');
      fx.burst(x, y, 'dust', 30, '#8a7a68');
      fx.burst(x, y, 'debris', 22, '#5f584d');
      fx.shake = 16;
    },

    update(dt) {
      for (const p of fx.list) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.kind === 'dust' ? -30 : 320) * dt;
        p.vx *= 0.99;
      }
      fx.list = fx.list.filter((p) => p.life < p.maxLife);
      fx.shake = Math.max(0, fx.shake - dt * 26);
    },

    draw(ctx) {
      for (const p of fx.list) {
        const t = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, Math.min(1, t));
        ctx.fillStyle = p.color;
        if (p.kind === 'spark') {
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.4);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
  return fx;
}
