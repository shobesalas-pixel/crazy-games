/**
 * Full-screen celebratory confetti burst (zero dependencies, canvas).
 */

const COLORS = ['#f59e0b', '#fde047', '#10b981', '#06b6d4', '#ef4444', '#a855f7', '#ffffff'];

export function launchConfetti(durationMs = 2600) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1200;';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  const pieces = Array.from({ length: 110 }, () => ({
    x: canvas.width * (0.2 + Math.random() * 0.6),
    y: -20 - Math.random() * 140,
    vx: (Math.random() - 0.5) * 8,
    vy: 3 + Math.random() * 5.5,
    size: 6 + Math.random() * 6,
    rot: Math.random() * 360,
    vrot: (Math.random() - 0.5) * 14,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }));

  const start = performance.now();
  const frame = (now) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const alpha = Math.max(0, 1 - elapsed / durationMs);
    ctx.globalAlpha = alpha;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (elapsed < durationMs) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
