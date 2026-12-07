/**
 * Lightweight, zero-dependency 3D Orbital Loom canvas echoing the OrbisLoom S-3 mark:
 * - Rotating geodesic wireframe globe (world entities & spatial mesh)
 * - Tilted -35° glowing orbital thread rings (woven ECS DAG streams)
 * - Live glowing packet nodes streaming along orbits + subtle pointer parallax
 */

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface OrbitPacket {
  orbitIdx: number;
  angle: number;
  speed: number;
  size: number;
  hue: 'cyan' | 'indigo' | 'white';
}

export function mountOrbitalHero(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let rafId = 0;
  let disposed = false;
  let width = 480;
  let height = 480;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Pointer parallax state (smoothly damped)
  let targetTiltX = 0;
  let targetTiltY = 0;
  let tiltX = 0;
  let tiltY = 0;

  // Build geodesic latitude & longitude vertices
  const latRings = 7;
  const lonRings = 12;
  const spherePts: Vec3[] = [];
  for (let i = 1; i < latRings; i++) {
    const phi = (i / latRings) * Math.PI - Math.PI / 2;
    const r = Math.cos(phi);
    const y = Math.sin(phi);
    const segs = 28;
    for (let j = 0; j < segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      spherePts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r });
    }
  }

  // Three woven orbital rings (main -35° brand ring + two subtle harmonic weaves)
  const orbits = [
    { radius: 1.46, tiltX: 0.42, tiltZ: -0.61, width: 2.3, alpha: 0.92 },
    { radius: 1.62, tiltX: -0.52, tiltZ: 0.44, width: 1.2, alpha: 0.36 },
    { radius: 1.24, tiltX: 0.88, tiltZ: -0.25, width: 1.0, alpha: 0.28 },
  ];

  const packets: OrbitPacket[] = [
    { orbitIdx: 0, angle: 0.2, speed: 0.72, size: 4.4, hue: 'cyan' },
    { orbitIdx: 0, angle: 2.3, speed: 0.72, size: 3.6, hue: 'white' },
    { orbitIdx: 0, angle: 4.5, speed: 0.72, size: 4.0, hue: 'indigo' },
    { orbitIdx: 1, angle: 1.1, speed: -0.48, size: 3.1, hue: 'cyan' },
    { orbitIdx: 1, angle: 4.2, speed: -0.48, size: 2.8, hue: 'indigo' },
    { orbitIdx: 2, angle: 0.7, speed: 0.56, size: 2.6, hue: 'white' },
  ];

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(240, rect.width || 460);
    height = Math.max(240, rect.height || 460);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function rotatePoint(p: Vec3, ax: number, ay: number, az: number): Vec3 {
    // Rotate Y
    const cy = Math.cos(ay);
    const sy = Math.sin(ay);
    const x1 = p.x * cy - p.z * sy;
    const z1 = p.x * sy + p.z * cy;
    // Rotate X
    const cx = Math.cos(ax);
    const sx = Math.sin(ax);
    const y2 = p.y * cx - z1 * sx;
    const z2 = p.y * sx + z1 * cx;
    // Rotate Z
    const cz = Math.cos(az);
    const sz = Math.sin(az);
    return {
      x: x1 * cz - y2 * sz,
      y: x1 * sz + y2 * cz,
      z: z2,
    };
  }

  function project(p: Vec3, scale: number, cx: number, cy: number): { x: number; y: number; depth: number } {
    const fov = 4.2;
    const k = fov / (fov - p.z);
    return {
      x: cx + p.x * scale * k,
      y: cy + p.y * scale * k,
      depth: k,
    };
  }

  function drawFrame(nowMs: number): void {
    if (disposed || !ctx) return;
    const t = reducedMotion ? 0 : nowMs * 0.001;
    const isLight = document.documentElement.dataset.theme === 'light';

    tiltX += (targetTiltX - tiltX) * 0.06;
    tiltY += (targetTiltY - tiltY) * 0.06;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const scale = Math.min(width, height) * 0.275;

    // Soft central radial glow
    const glow = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, scale * 1.85);
    if (isLight) {
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
      glow.addColorStop(0.5, 'rgba(99, 102, 241, 0.09)');
      glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
    } else {
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      glow.addColorStop(0.45, 'rgba(99, 102, 241, 0.12)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const baseRotY = t * 0.24 + tiltY * 0.45;
    const baseRotX = 0.26 + tiltX * 0.35;

    // 1. Back half of orbits (z < 0)
    const drawOrbitHalf = (front: boolean) => {
      for (let oi = 0; oi < orbits.length; oi++) {
        const orb = orbits[oi];
        const segs = 96;
        ctx.lineWidth = orb.width;
        ctx.lineCap = 'round';
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          const p0 = rotatePoint(
            rotatePoint({ x: Math.cos(a0) * orb.radius, y: 0, z: Math.sin(a0) * orb.radius }, orb.tiltX, 0, orb.tiltZ),
            tiltX * 0.3,
            tiltY * 0.3,
            0,
          );
          const p1 = rotatePoint(
            rotatePoint({ x: Math.cos(a1) * orb.radius, y: 0, z: Math.sin(a1) * orb.radius }, orb.tiltX, 0, orb.tiltZ),
            tiltX * 0.3,
            tiltY * 0.3,
            0,
          );
          const avgZ = (p0.z + p1.z) * 0.5;
          if (front ? avgZ < 0 : avgZ >= 0) continue;

          const s0 = project(p0, scale, cx, cy);
          const s1 = project(p1, scale, cx, cy);
          const mix = (Math.cos(a0 - 0.6) + 1) * 0.5;
          const r = Math.round(56 + (99 - 56) * mix);
          const g = Math.round(189 + (102 - 189) * mix);
          const b = Math.round(248 + (241 - 248) * mix);
          const depthAlpha = front ? orb.alpha : orb.alpha * 0.34;
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${depthAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.stroke();
        }
      }
    };

    drawOrbitHalf(false);

    // 2. Geodesic sphere wireframe (longitude + latitude)
    const wireStroke = isLight ? 'rgba(51, 65, 85,' : 'rgba(148, 163, 184,';
    ctx.lineWidth = 1;

    // Latitudes
    for (let i = 1; i < latRings; i++) {
      const phi = (i / latRings) * Math.PI - Math.PI / 2;
      const rad = Math.cos(phi);
      const y = Math.sin(phi);
      const segs = 40;
      for (let j = 0; j < segs; j++) {
        const a0 = (j / segs) * Math.PI * 2;
        const a1 = ((j + 1) / segs) * Math.PI * 2;
        const p0 = rotatePoint({ x: Math.cos(a0) * rad, y, z: Math.sin(a0) * rad }, baseRotX, baseRotY, -0.18);
        const p1 = rotatePoint({ x: Math.cos(a1) * rad, y, z: Math.sin(a1) * rad }, baseRotX, baseRotY, -0.18);
        const avgZ = (p0.z + p1.z) * 0.5;
        const alpha = avgZ > 0 ? 0.14 + avgZ * 0.24 : 0.05;
        const s0 = project(p0, scale, cx, cy);
        const s1 = project(p1, scale, cx, cy);
        ctx.strokeStyle = `${wireStroke} ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.stroke();
      }
    }

    // Longitudes
    for (let i = 0; i < lonRings; i++) {
      const th = (i / lonRings) * Math.PI * 2;
      const segs = 32;
      for (let j = 0; j < segs; j++) {
        const phi0 = (j / segs) * Math.PI - Math.PI / 2;
        const phi1 = ((j + 1) / segs) * Math.PI - Math.PI / 2;
        const p0 = rotatePoint(
          { x: Math.cos(th) * Math.cos(phi0), y: Math.sin(phi0), z: Math.sin(th) * Math.cos(phi0) },
          baseRotX,
          baseRotY,
          -0.18,
        );
        const p1 = rotatePoint(
          { x: Math.cos(th) * Math.cos(phi1), y: Math.sin(phi1), z: Math.sin(th) * Math.cos(phi1) },
          baseRotX,
          baseRotY,
          -0.18,
        );
        const avgZ = (p0.z + p1.z) * 0.5;
        const alpha = avgZ > 0 ? 0.12 + avgZ * 0.22 : 0.045;
        const s0 = project(p0, scale, cx, cy);
        const s1 = project(p1, scale, cx, cy);
        ctx.strokeStyle = `${wireStroke} ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.stroke();
      }
    }

    // Core brand sphere rim (S-3 circular frame echo)
    const rimGrad = ctx.createLinearGradient(cx - scale, cy - scale, cx + scale, cy + scale);
    rimGrad.addColorStop(0, '#38BDF8');
    rimGrad.addColorStop(0.52, '#5496F7');
    rimGrad.addColorStop(1, '#6366F1');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 1.02, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing ECS vertex dots on front hemisphere
    for (let i = 0; i < spherePts.length; i += 4) {
      const p = rotatePoint(spherePts[i], baseRotX, baseRotY, -0.18);
      if (p.z <= 0.1) continue;
      const s = project(p, scale, cx, cy);
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 0.9);
      ctx.fillStyle =
        i % 8 === 0
          ? `rgba(56, 189, 248, ${(0.35 + pulse * 0.55).toFixed(2)})`
          : `rgba(99, 102, 241, ${(0.3 + pulse * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.7 + pulse * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Front half of orbits (weaving cleanly over the sphere)
    drawOrbitHalf(true);

    // 4. Streaming data packets along orbital tracks
    for (const pkt of packets) {
      const orb = orbits[pkt.orbitIdx];
      const ang = pkt.angle + t * pkt.speed;
      const p = rotatePoint(
        rotatePoint({ x: Math.cos(ang) * orb.radius, y: 0, z: Math.sin(ang) * orb.radius }, orb.tiltX, 0, orb.tiltZ),
        tiltX * 0.3,
        tiltY * 0.3,
        0,
      );
      const s = project(p, scale, cx, cy);
      const frontFactor = p.z >= 0 ? 1 : 0.4;
      const color =
        pkt.hue === 'cyan'
          ? `rgba(56, 189, 248, ${frontFactor})`
          : pkt.hue === 'indigo'
            ? `rgba(129, 140, 248, ${frontFactor})`
            : isLight
              ? `rgba(15, 23, 42, ${frontFactor * 0.85})`
              : `rgba(248, 250, 252, ${frontFactor})`;

      ctx.save();
      ctx.shadowColor = pkt.hue === 'indigo' ? '#6366F1' : '#38BDF8';
      ctx.shadowBlur = p.z >= 0 ? 14 : 4;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, pkt.size * (0.75 + s.depth * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!reducedMotion) {
      rafId = requestAnimationFrame(drawFrame);
    }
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

  const observer = new MutationObserver(() => {
    if (reducedMotion) drawFrame(0);
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  rafId = requestAnimationFrame(drawFrame);

  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    observer.disconnect();
  };
}
