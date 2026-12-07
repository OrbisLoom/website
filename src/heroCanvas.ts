import type { ArtStyle } from './copy';

/**
 * Zero-dependency 2D Canvas studio artwork for DOM Fallback, supporting all 3 gallery art directions:
 * - `obsidian`: Brushed matte obsidian core + hairline titanium gyro rings + degree ticks
 * - `silk`: Flowing multi-phase luminous silk threads weaving around a dark mirror core
 * - `porcelain`: Translucent frosted optical glass sphere + graphite bevel rings + soft floor shadow
 */
export function mountOrbitalHero(canvas: HTMLCanvasElement, getStyle: () => ArtStyle): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let rafId = 0;
  let disposed = false;
  let width = 480;
  let height = 480;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let targetTiltX = 0;
  let targetTiltY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(220, rect.width || 460);
    height = Math.max(220, rect.height || 460);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function drawObsidian(t: number, cx: number, cy: number, r: number): void {
    // Subtle dark studio rim glow
    const halo = ctx!.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.9);
    halo.addColorStop(0, 'rgba(148, 163, 184, 0.12)');
    halo.addColorStop(0.55, 'rgba(30, 41, 59, 0.08)');
    halo.addColorStop(1, 'rgba(5, 6, 9, 0)');
    ctx!.fillStyle = halo;
    ctx!.fillRect(0, 0, width, height);

    // Back half of outer titanium gimbal ring (-35°)
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(-0.61 + tiltY * 0.08);
    ctx!.strokeStyle = 'rgba(203, 213, 225, 0.22)';
    ctx!.lineWidth = 4;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 1.72, r * 0.56, 0, Math.PI, Math.PI * 2);
    ctx!.stroke();
    ctx!.restore();

    // Machined obsidian core sphere with realistic softbox reflection
    const sphereGrad = ctx!.createRadialGradient(
      cx - r * 0.32 + tiltY * 12,
      cy - r * 0.36 + tiltX * 10,
      r * 0.05,
      cx,
      cy,
      r,
    );
    sphereGrad.addColorStop(0, '#333b48');
    sphereGrad.addColorStop(0.28, '#141820');
    sphereGrad.addColorStop(0.78, '#080a0f');
    sphereGrad.addColorStop(1, '#1e293b');
    ctx!.fillStyle = sphereGrad;
    ctx!.beginPath();
    ctx!.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx!.fill();

    // Precision equatorial luminous slit
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(-0.61);
    ctx!.strokeStyle = 'rgba(186, 230, 253, 0.72)';
    ctx!.lineWidth = 1.6;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 0.92, r * 0.24, 0, 0, Math.PI);
    ctx!.stroke();
    ctx!.restore();

    // Specular rim arc
    ctx!.strokeStyle = 'rgba(241, 245, 249, 0.35)';
    ctx!.lineWidth = 1.2;
    ctx!.beginPath();
    ctx!.arc(cx, cy, r * 0.92, -Math.PI * 0.85, -Math.PI * 0.2);
    ctx!.stroke();

    // Counter-rotating gunmetal middle ring
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(0.45 + Math.sin(t * 0.3) * 0.08);
    ctx!.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx!.lineWidth = 2.2;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 1.38, r * 0.42, 0, 0, Math.PI * 2);
    ctx!.stroke();
    ctx!.restore();

    // Front half of outer brushed-titanium azimuth ring + degree ticks + Vernier carriage
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(-0.61 + tiltY * 0.08);
    const ringGrad = ctx!.createLinearGradient(-r * 1.7, 0, r * 1.7, 0);
    ringGrad.addColorStop(0, 'rgba(148, 163, 184, 0.55)');
    ringGrad.addColorStop(0.5, 'rgba(248, 250, 252, 0.92)');
    ringGrad.addColorStop(1, 'rgba(148, 163, 184, 0.45)');
    ctx!.strokeStyle = ringGrad;
    ctx!.lineWidth = 4.5;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 1.72, r * 0.56, 0, 0, Math.PI);
    ctx!.stroke();

    // Sliding Vernier jewel bead
    const ang = t * 0.55;
    const vx = Math.cos(ang) * r * 1.72;
    const vy = Math.sin(ang) * r * 0.56;
    ctx!.fillStyle = '#F8FAFC';
    ctx!.shadowColor = '#BAE6FD';
    ctx!.shadowBlur = 12;
    ctx!.beginPath();
    ctx!.arc(vx, vy, 4.2, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.restore();
  }

  function drawSilk(t: number, cx: number, cy: number, r: number): void {
    const bg = ctx!.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.9);
    bg.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    bg.addColorStop(0.5, 'rgba(99, 102, 241, 0.08)');
    bg.addColorStop(1, 'rgba(4, 5, 10, 0)');
    ctx!.fillStyle = bg;
    ctx!.fillRect(0, 0, width, height);

    // Mirror singularity core
    const core = ctx!.createRadialGradient(cx - r * 0.25, cy - r * 0.28, r * 0.05, cx, cy, r * 0.78);
    core.addColorStop(0, '#1e293b');
    core.addColorStop(0.5, '#070912');
    core.addColorStop(1, '#030408');
    ctx!.fillStyle = core;
    ctx!.beginPath();
    ctx!.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
    ctx!.fill();

    // 32 flowing gossamer silk orbital strands
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 32; s++) {
      const sn = s / 32;
      const rot = -0.61 + (sn - 0.5) * 1.35 + Math.sin(t * 0.25 + s) * 0.06 + tiltY * 0.15;
      const rx = r * (1.15 + (s % 7) * 0.11);
      const ry = r * (0.34 + (s % 5) * 0.14);
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.6 + s * 0.7);
      ctx!.save();
      ctx!.rotate(rot);
      ctx!.strokeStyle =
        s % 3 === 0
          ? `rgba(226, 232, 240, ${(0.08 + pulse * 0.24).toFixed(3)})`
          : s % 3 === 1
            ? `rgba(125, 211, 252, ${(0.07 + pulse * 0.22).toFixed(3)})`
            : `rgba(129, 140, 248, ${(0.06 + pulse * 0.2).toFixed(3)})`;
      ctx!.lineWidth = 0.9 + pulse * 0.6;
      ctx!.beginPath();
      ctx!.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.restore();
    }
    ctx!.restore();
  }

  function drawPorcelain(t: number, cx: number, cy: number, r: number): void {
    // Soft floor contact shadow
    const sh = ctx!.createRadialGradient(cx, cy + r * 1.48, r * 0.1, cx, cy + r * 1.48, r * 1.25);
    sh.addColorStop(0, 'rgba(15, 23, 42, 0.15)');
    sh.addColorStop(0.6, 'rgba(15, 23, 42, 0.05)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx!.fillStyle = sh;
    ctx!.beginPath();
    ctx!.ellipse(cx, cy + r * 1.48, r * 1.25, r * 0.28, 0, 0, Math.PI * 2);
    ctx!.fill();

    // Back graphite azimuth blade
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(-0.61 + tiltY * 0.08);
    ctx!.strokeStyle = 'rgba(24, 27, 34, 0.35)';
    ctx!.lineWidth = 4;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 1.68, r * 0.54, 0, Math.PI, Math.PI * 2);
    ctx!.stroke();
    ctx!.restore();

    // Optical crystal orb with cool internal refraction
    const orb = ctx!.createRadialGradient(
      cx - r * 0.32 + tiltY * 10,
      cy - r * 0.35 + tiltX * 10,
      r * 0.06,
      cx,
      cy,
      r,
    );
    orb.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    orb.addColorStop(0.45, 'rgba(226, 236, 248, 0.72)');
    orb.addColorStop(0.84, 'rgba(186, 204, 228, 0.55)');
    orb.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
    ctx!.fillStyle = orb;
    ctx!.beginPath();
    ctx!.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
    ctx!.fill();

    // Internal sculpted matte-graphite core visible inside glass
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(t * 0.25);
    ctx!.strokeStyle = 'rgba(24, 27, 34, 0.55)';
    ctx!.lineWidth = 7;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 0.48, r * 0.28, 0.4, 0, Math.PI * 2);
    ctx!.stroke();
    ctx!.strokeStyle = 'rgba(24, 27, 34, 0.35)';
    ctx!.lineWidth = 5;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 0.48, r * 0.28, -0.8, 0, Math.PI * 2);
    ctx!.stroke();
    ctx!.restore();

    // Crisp crystal rim highlight
    ctx!.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx!.lineWidth = 1.2;
    ctx!.beginPath();
    ctx!.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
    ctx!.stroke();

    // Front matte-graphite precision azimuth blade
    ctx!.save();
    ctx!.translate(cx, cy);
    ctx!.rotate(-0.61 + tiltY * 0.08);
    ctx!.strokeStyle = '#181B22';
    ctx!.lineWidth = 4.6;
    ctx!.beginPath();
    ctx!.ellipse(0, 0, r * 1.68, r * 0.54, 0, 0, Math.PI);
    ctx!.stroke();

    const ang = t * 0.45;
    ctx!.fillStyle = '#FFFFFF';
    ctx!.strokeStyle = '#181B22';
    ctx!.lineWidth = 1.2;
    ctx!.beginPath();
    ctx!.arc(Math.cos(ang) * r * 1.68, Math.sin(ang) * r * 0.54, 4.8, 0, Math.PI * 2);
    ctx!.fill();
    ctx!.stroke();
    ctx!.restore();
  }

  function drawFrame(nowMs: number): void {
    if (disposed || !ctx) return;
    const t = reducedMotion ? 0 : nowMs * 0.001;
    tiltX += (targetTiltX - tiltX) * 0.06;
    tiltY += (targetTiltY - tiltY) * 0.06;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.48;
    const r = Math.min(width, height) * 0.27;
    const style = getStyle();

    if (style === 'obsidian') drawObsidian(t, cx, cy, r);
    else if (style === 'silk') drawSilk(t, cx, cy, r);
    else drawPorcelain(t, cx, cy, r);

    if (!reducedMotion) rafId = requestAnimationFrame(drawFrame);
  }

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetTiltY = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    targetTiltX = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  const onPointerLeave = () => {
    targetTiltX = 0;
    targetTiltY = 0;
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  rafId = requestAnimationFrame(drawFrame);

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
  };
}
