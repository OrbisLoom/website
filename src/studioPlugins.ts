import * as T from 'three';
import type { SceneContext, SceneFrameState, ScenePlugin } from '@orbisloom/vertecs';

/**
 * Generates an analytical photographic cyclorama PMREM environment texture (zero external HDRI).
 * Gives `MeshPhysicalMaterial` crisp Apple/Leica-style overhead softbox reflections & rim highlights.
 */
export function buildStudioEnvironment(renderer: T.WebGLRenderer, isLight: boolean): T.Texture {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new T.Scene();
  envScene.background = new T.Color(isLight ? 0xeef1f6 : 0x05070c);

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    look: [number, number, number],
    colorHex: number,
    intensity: number,
  ) => {
    const geo = new T.PlaneGeometry(w, h);
    const col = new T.Color(colorHex).multiplyScalar(intensity);
    const mat = new T.MeshBasicMaterial({ color: col, side: T.DoubleSide });
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(look[0], look[1], look[2]);
    envScene.add(mesh);
  };

  if (isLight) {
    // Museum gallery daylight softboxes + high-contrast dark architectural negative fill
    addPanel(14, 5, [0, 8, 2], [0, 0, 0], 0xffffff, 2.8);
    addPanel(7, 10, [-9, 2, 5], [0, 0, 0], 0xf0f7ff, 2.2);
    addPanel(6, 9, [9, 3, -3], [0, 0, 0], 0xe6eeff, 1.9);
    addPanel(10, 4, [0, -7, 4], [0, 0, 0], 0xdce3ee, 1.0);
    // Dark specular negative-fill strips so glass & brushed metal show crisp architectural contrast
    addPanel(4, 9, [7, 0, 7], [0, 0, 0], 0x0b0e14, 1.0);
    addPanel(3, 8, [-7, -2, -6], [0, 0, 0], 0x111827, 1.0);
  } else {
    // High-contrast obsidian product-studio softboxes (sharp liquid-titanium specular bands)
    addPanel(14, 2.2, [0, 8, 3], [0, 0, 0], 0xffffff, 4.6);
    addPanel(3.5, 11, [-9, 2.5, 4], [0, 0, 0], 0xdbeafe, 3.2);
    addPanel(2.4, 9, [9, -1, 3], [0, 0, 0], 0x93c5fd, 2.2);
    addPanel(8, 2.5, [0, 4, -9], [0, 0, 0], 0xc7d2fe, 2.4);
    addPanel(12, 3, [0, -8, 2], [0, 0, 0], 0x1e293b, 0.9);
  }

  const rt = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      (obj.material as T.Material).dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

/**
 * Procedural fine brushed-metal bump/roughness map for realistic satin titanium & machined obsidian.
 */
function makeBrushedGrainTexture(): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const v = 112 + ((Math.sin(y * 1.7) * 14 + Math.cos(y * 7.3) * 10 + ((y * 37) % 19)) | 0);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 512, 1);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * CAD-style precision-machined bevelled flat-section ring (`LatheGeometry` with 45° chamfers).
 * Unlike round `TorusGeometry`, chamfered faces catch razor-sharp studio specular reflections!
 */
function makeBevelledRingGeometry(
  innerR: number,
  outerR: number,
  height: number,
  bevel: number,
  segments = 160,
): T.BufferGeometry {
  const hh = height * 0.5;
  const b = Math.min(bevel, (outerR - innerR) * 0.35, hh * 0.45);
  const pts: T.Vector2[] = [
    new T.Vector2(innerR + b, -hh),
    new T.Vector2(outerR - b, -hh),
    new T.Vector2(outerR, -hh + b),
    new T.Vector2(outerR, hh - b),
    new T.Vector2(outerR - b, hh),
    new T.Vector2(innerR + b, hh),
    new T.Vector2(innerR, hh - b),
    new T.Vector2(innerR, -hh + b),
    new T.Vector2(innerR + b, -hh),
  ];
  const geo = new T.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Fullscreen subtle studio cyclorama vignette backdrop (depth-disabled Pass 0).
 */
function buildCycloramaBackdrop(opts: { bg: string; glowA: string; glowB: string; strength: number }): T.ShaderMaterial {
  return new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uBg: { value: new T.Color(opts.bg) },
      uGlowA: { value: new T.Color(opts.glowA) },
      uGlowB: { value: new T.Color(opts.glowB) },
      uStrength: { value: opts.strength },
      uPulse: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBg;
      uniform vec3 uGlowA;
      uniform vec3 uGlowB;
      uniform float uStrength;
      uniform float uPulse;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 pA = (vUv - vec2(0.5 + sin(uTime * 0.22) * 0.02, 0.56)) * vec2(1.05, 1.35);
        vec2 pB = (vUv - vec2(0.54, 0.46)) * vec2(1.2, 1.45);
        float dA = exp(-dot(pA, pA) * 4.4);
        float dB = exp(-dot(pB, pB) * 5.2);
        vec3 col = uBg;
        col = mix(col, uGlowA, dA * (uStrength + uPulse * 0.06));
        col = mix(col, uGlowB, dB * (uStrength * 0.55 + uPulse * 0.04));
        // Subtle gallery vignette at corners
        float dist = length((vUv - 0.5) * vec2(1.25, 1.0));
        col *= 1.0 - smoothstep(0.45, 1.15, dist) * 0.12;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 01 · OBSIDIAN ASTROLABE — Swiss Tourbillon & Machined Brushed Titanium
// ══════════════════════════════════════════════════════════════════════════════
export class ObsidianAstrolabePlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.obsidian';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private coreGroup: T.Group | null = null;
  private outerGimbal: T.Group | null = null;
  private midGimbal: T.Group | null = null;
  private innerGimbal: T.Group | null = null;
  private carriage: T.Group | null = null;
  private shockwave: T.Mesh | null = null;
  private shockwaveMat: T.MeshBasicMaterial | null = null;
  private coreGlowMat: T.MeshBasicMaterial | null = null;
  private bgScene: T.Scene | null = null;
  private bgCam: T.OrthographicCamera | null = null;
  private bgMat: T.ShaderMaterial | null = null;
  private envTex: T.Texture | null = null;
  private grainTex: T.CanvasTexture | null = null;
  private geos: T.BufferGeometry[] = [];
  private mats: T.Material[] = [];
  private lights: T.Light[] = [];

  private carriageAngle = 0;

  constructor(
    private readonly getPulse: () => number,
    private readonly getWave: () => number,
    private readonly getEnv: (isLight: boolean) => T.Texture,
  ) {}

  mount(ctx: SceneContext): void {
    this.envTex = this.getEnv(false);
    ctx.scene.environment = this.envTex;
    this.grainTex = makeBrushedGrainTexture();

    this.bgScene = new T.Scene();
    this.bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bgGeo = new T.PlaneGeometry(2, 2);
    this.geos.push(bgGeo);
    this.bgMat = buildCycloramaBackdrop({
      bg: '#050609',
      glowA: '#131D2E',
      glowB: '#0E1729',
      strength: 0.72,
    });
    this.bgScene.add(new T.Mesh(bgGeo, this.bgMat));

    // Studio 3-point lighting for razor-sharp chamfer speculars
    const key = new T.DirectionalLight(0xf8fafc, 3.2);
    key.position.set(4.5, 6.5, 5.5);
    const rim = new T.DirectionalLight(0x93c5fd, 1.8);
    rim.position.set(-5.5, -2.0, -4.5);
    const fill = new T.PointLight(0xe2e8f0, 8, 16);
    fill.position.set(0, -4.5, 4.0);
    ctx.scene.add(key, rim, fill);
    this.lights.push(key, rim, fill);

    const root = new T.Group();
    this.root = root;

    // Materials: Brushed Obsidian, Precision Machined Titanium, Mirror Chrome, Recessed Energy Seam
    const obsidianMat = new T.MeshPhysicalMaterial({
      color: 0x0b0e14,
      metalness: 0.88,
      roughness: 0.24,
      roughnessMap: this.grainTex,
      bumpMap: this.grainTex,
      bumpScale: 0.008,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5,
    });
    const titaniumMat = new T.MeshPhysicalMaterial({
      color: 0x9aa4b2,
      metalness: 0.96,
      roughness: 0.2,
      roughnessMap: this.grainTex,
      clearcoat: 0.4,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.7,
    });
    const gunmetalMat = new T.MeshPhysicalMaterial({
      color: 0x262c36,
      metalness: 0.92,
      roughness: 0.26,
      roughnessMap: this.grainTex,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.4,
    });
    const chromeMat = new T.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 1.0,
      roughness: 0.06,
      envMapIntensity: 2.0,
    });
    this.coreGlowMat = new T.MeshBasicMaterial({ color: 0xbae6fd });
    this.mats.push(obsidianMat, titaniumMat, gunmetalMat, chromeMat, this.coreGlowMat);

    // 1. Machined Segmented Obsidian Core (two recessed hemispheres + luminous equatorial energy slit + 12 meridian ribs)
    const coreGroup = new T.Group();
    coreGroup.rotation.z = (-35 * Math.PI) / 180;
    this.coreGroup = coreGroup;
    root.add(coreGroup);

    // Inner recessed core sphere
    const innerCoreGeo = new T.SphereGeometry(0.86, 64, 64);
    this.geos.push(innerCoreGeo);
    coreGroup.add(new T.Mesh(innerCoreGeo, gunmetalMat));

    // Luminous precision equatorial slit peeking from inside the obsidian shell
    const slitGeo = new T.TorusGeometry(0.95, 0.011, 16, 128);
    slitGeo.rotateX(Math.PI / 2);
    this.geos.push(slitGeo);
    coreGroup.add(new T.Mesh(slitGeo, this.coreGlowMat));

    // Sculpted upper & lower obsidian domes (separated by crisp machined equatorial channel)
    const upperDomeGeo = new T.SphereGeometry(1.03, 96, 48, 0, Math.PI * 2, 0.08, Math.PI * 0.45);
    const lowerDomeGeo = new T.SphereGeometry(1.03, 96, 48, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.43);
    this.geos.push(upperDomeGeo, lowerDomeGeo);
    coreGroup.add(new T.Mesh(upperDomeGeo, obsidianMat));
    coreGroup.add(new T.Mesh(lowerDomeGeo, obsidianMat));

    // Machined polar titanium caps
    const capGeo = makeBevelledRingGeometry(0.18, 0.38, 0.06, 0.018, 64);
    this.geos.push(capGeo);
    const topCap = new T.Mesh(capGeo, titaniumMat);
    topCap.position.y = 0.99;
    const botCap = new T.Mesh(capGeo, titaniumMat);
    botCap.position.y = -0.99;
    coreGroup.add(topCap, botCap);

    // 12 recessed brushed-titanium meridian precision ribs
    const ribGeo = makeBevelledRingGeometry(1.028, 1.052, 0.014, 0.005, 96);
    this.geos.push(ribGeo);
    for (let i = 0; i < 6; i++) {
      const rib = new T.Mesh(ribGeo, i % 2 === 0 ? titaniumMat : gunmetalMat);
      rib.rotation.z = Math.PI / 2;
      rib.rotation.y = (i / 6) * Math.PI;
      coreGroup.add(rib);
    }

    // Precision machined latitude stepped rings flanking the equatorial slit
    const latGeo = makeBevelledRingGeometry(0.99, 1.065, 0.022, 0.007, 128);
    this.geos.push(latGeo);
    const latTop = new T.Mesh(latGeo, titaniumMat);
    latTop.position.y = 0.14;
    const latBot = new T.Mesh(latGeo, titaniumMat);
    latBot.position.y = -0.14;
    coreGroup.add(latTop, latBot);

    // 2. Outer -35° Chamfered Titanium Azimuth Ring + 72 Instanced Degree Vernier Ticks + Pivot Pins
    const outerGimbal = new T.Group();
    outerGimbal.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    this.outerGimbal = outerGimbal;
    root.add(outerGimbal);

    const outerRingGeo = makeBevelledRingGeometry(1.92, 2.08, 0.055, 0.014, 180);
    const outerTrackGeo = makeBevelledRingGeometry(2.14, 2.17, 0.016, 0.005, 180);
    this.geos.push(outerRingGeo, outerTrackGeo);
    outerGimbal.add(new T.Mesh(outerRingGeo, titaniumMat));
    outerGimbal.add(new T.Mesh(outerTrackGeo, chromeMat));

    // 72 precision micro-engraved Vernier index ticks around the outer azimuth face
    const tickGeo = new T.BoxGeometry(0.065, 0.014, 0.012);
    this.geos.push(tickGeo);
    const ticks = new T.InstancedMesh(tickGeo, chromeMat, 72);
    const dummy = new T.Object3D();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 6 === 0;
      const r = 2.0;
      dummy.position.set(Math.cos(a) * r, 0.032, Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(major ? 1.5 : 0.75, 1, major ? 1.3 : 0.8);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    outerGimbal.add(ticks);

    // Precision Vernier Orbital Carriage riding the outer ring (S-3 Quantum Tick)
    const carriage = new T.Group();
    this.carriage = carriage;
    outerGimbal.add(carriage);
    const bridgeGeo = new T.BoxGeometry(0.24, 0.088, 0.14);
    const jewelGeo = new T.SphereGeometry(0.032, 20, 20);
    this.geos.push(bridgeGeo, jewelGeo);
    const bridge = new T.Mesh(bridgeGeo, chromeMat);
    bridge.position.set(2.0, 0.0, 0);
    const jewel = new T.Mesh(jewelGeo, this.coreGlowMat);
    jewel.position.set(2.12, 0.0, 0);
    carriage.add(bridge, jewel);

    // 4 machined gimbal pivot pins connecting outer ring
    const pinGeo = new T.CylinderGeometry(0.022, 0.022, 0.22, 20);
    pinGeo.rotateZ(Math.PI / 2);
    this.geos.push(pinGeo);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pin = new T.Mesh(pinGeo, chromeMat);
      pin.position.set(Math.cos(a) * 1.84, 0, Math.sin(a) * 1.84);
      pin.rotation.y = -a;
      outerGimbal.add(pin);
    }

    // 3. Middle Counter-Rotating Gunmetal Gyro Ring
    const midGimbal = new T.Group();
    midGimbal.rotation.set(-Math.PI * 0.28, 0.35, 0.42);
    this.midGimbal = midGimbal;
    root.add(midGimbal);
    const midRingGeo = makeBevelledRingGeometry(1.56, 1.66, 0.042, 0.012, 160);
    this.geos.push(midRingGeo);
    midGimbal.add(new T.Mesh(midRingGeo, gunmetalMat));

    // 4. Inner Razor-Thin Chrome Harmonic Meridian Ring
    const innerGimbal = new T.Group();
    innerGimbal.rotation.set(Math.PI * 0.48, -0.3, -0.18);
    this.innerGimbal = innerGimbal;
    root.add(innerGimbal);
    const innerRingGeo = makeBevelledRingGeometry(1.32, 1.355, 0.024, 0.007, 144);
    this.geos.push(innerRingGeo);
    innerGimbal.add(new T.Mesh(innerRingGeo, chromeMat));

    // Click shockwave ripple ring
    const waveGeo = new T.TorusGeometry(1.25, 0.008, 12, 144);
    this.geos.push(waveGeo);
    this.shockwaveMat = new T.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.mats.push(this.shockwaveMat);
    this.shockwave = new T.Mesh(waveGeo, this.shockwaveMat);
    this.shockwave.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(this.shockwave);

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.obsidian',
        render: () => {
          const prev = ctx.renderer.autoClear;
          ctx.renderer.autoClear = false;
          ctx.renderer.clear(true, true, true);
          if (this.bgScene && this.bgCam) ctx.renderer.render(this.bgScene, this.bgCam);
          ctx.renderer.clearDepth();
          ctx.renderer.render(ctx.scene, ctx.camera);
          ctx.renderer.autoClear = prev;
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const t = frame.timeSec;
    const pulse = this.getPulse();
    const wave = this.getWave();
    if (this.bgMat) {
      this.bgMat.uniforms.uPulse.value = pulse;
      this.bgMat.uniforms.uTime.value = t;
    }
    if (this.coreGroup) {
      this.coreGroup.rotation.y = t * 0.16;
    }
    if (this.carriage) {
      this.carriageAngle += frame.dtSec * (0.42 + pulse * 0.75);
      this.carriage.rotation.y = this.carriageAngle;
    }
    if (this.midGimbal) {
      this.midGimbal.rotation.y = -t * 0.22;
      this.midGimbal.rotation.x = -Math.PI * 0.28 + Math.sin(t * 0.3) * 0.08;
    }
    if (this.innerGimbal) {
      this.innerGimbal.rotation.z = -0.18 + t * 0.28;
    }
    if (this.shockwave && this.shockwaveMat) {
      if (wave > 0.001) {
        const sc = 1 + (1 - wave) * 2.1;
        this.shockwave.scale.set(sc, sc, sc);
        this.shockwaveMat.opacity = wave * 0.65;
        this.shockwave.visible = true;
      } else {
        this.shockwave.visible = false;
      }
    }
  }

  dispose(ctx: SceneContext): void {
    if (this.root) ctx.scene.remove(this.root);
    for (const l of this.lights) ctx.scene.remove(l);
    this.lights.length = 0;
    if (ctx.scene.environment === this.envTex) ctx.scene.environment = null;
    this.envTex = null;
    this.grainTex?.dispose();
    this.bgMat?.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root = null;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// 02 · LUMINOUS SILK LOOM — Parametric GPU Woven Filaments + Mirror Singularity
// ══════════════════════════════════════════════════════════════════════════════
export class SilkLoomPlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.silk';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private silkMat: T.ShaderMaterial | null = null;
  private bgMat: T.ShaderMaterial | null = null;
  private bgScene: T.Scene | null = null;
  private bgCam: T.OrthographicCamera | null = null;
  private coreMesh: T.Mesh | null = null;
  private envTex: T.Texture | null = null;
  private geos: T.BufferGeometry[] = [];
  private mats: T.Material[] = [];
  private lights: T.Light[] = [];

  constructor(
    private readonly getPulse: () => number,
    private readonly getPointer: () => { x: number; y: number },
    private readonly getEnv: (isLight: boolean) => T.Texture,
  ) {}

  mount(ctx: SceneContext): void {
    this.envTex = this.getEnv(false);
    ctx.scene.environment = this.envTex;

    this.bgScene = new T.Scene();
    this.bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bgGeo = new T.PlaneGeometry(2, 2);
    this.geos.push(bgGeo);
    this.bgMat = buildCycloramaBackdrop({
      bg: '#04050A',
      glowA: '#0E1C36',
      glowB: '#1B163A',
      strength: 0.7,
    });
    this.bgScene.add(new T.Mesh(bgGeo, this.bgMat));

    const key = new T.DirectionalLight(0xe0f2fe, 2.4);
    key.position.set(4, 6, 5);
    ctx.scene.add(key);
    this.lights.push(key);

    const root = new T.Group();
    this.root = root;

    // Glossy mirror-obsidian singularity core subtly reflecting the woven light field
    const coreGeo = new T.SphereGeometry(0.92, 80, 80);
    const coreMat = new T.MeshPhysicalMaterial({
      color: 0x05070e,
      metalness: 0.9,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    });
    this.geos.push(coreGeo);
    this.mats.push(coreMat);
    this.coreMesh = new T.Mesh(coreGeo, coreMat);
    root.add(this.coreMesh);

    // Build 96 continuous multi-phase woven silk threads (110 segments each = 10,560 line segments in 1 draw call!)
    const threadCount = 96;
    const segs = 110;
    const totalVerts = threadCount * segs * 2;
    const positions = new Float32Array(totalVerts * 3);
    const params = new Float32Array(totalVerts * 4); // (u along thread, threadId normalized, layer, phase)

    let vi = 0;
    for (let s = 0; s < threadCount; s++) {
      const sn = s / threadCount;
      const layer = s % 3;
      const baseRadius = layer === 0 ? 1.52 + (sn * 0.48) : layer === 1 ? 1.85 + (sn * 0.55) : 1.24 + (sn * 0.34);
      const tiltA = (s * 0.6180339887 * Math.PI * 2) % (Math.PI * 2);
      const tiltB = (layer === 0 ? -0.61 : layer === 1 ? 0.45 : -0.25) + (sn - 0.5) * 0.58;
      const freq = layer === 0 ? 3.0 : layer === 1 ? 2.0 : 4.0;
      const amp = layer === 0 ? 0.24 : layer === 1 ? 0.32 : 0.16;

      const euler = new T.Euler(tiltB, tiltA * 0.35, -0.61 + (sn - 0.5) * 0.32);
      const v0 = new T.Vector3();
      const v1 = new T.Vector3();

      for (let i = 0; i < segs; i++) {
        const u0 = i / segs;
        const u1 = (i + 1) / segs;
        const a0 = u0 * Math.PI * 2;
        const a1 = u1 * Math.PI * 2;

        const r0 = baseRadius + Math.sin(a0 * freq + s * 0.5) * amp;
        const y0 = Math.cos(a0 * (freq - 1) + s * 0.7) * amp * 1.15;
        v0.set(Math.cos(a0) * r0, y0, Math.sin(a0) * r0).applyEuler(euler);

        const r1 = baseRadius + Math.sin(a1 * freq + s * 0.5) * amp;
        const y1 = Math.cos(a1 * (freq - 1) + s * 0.7) * amp * 1.15;
        v1.set(Math.cos(a1) * r1, y1, Math.sin(a1) * r1).applyEuler(euler);

        positions[vi * 3] = v0.x;
        positions[vi * 3 + 1] = v0.y;
        positions[vi * 3 + 2] = v0.z;
        params[vi * 4] = u0;
        params[vi * 4 + 1] = sn;
        params[vi * 4 + 2] = layer;
        params[vi * 4 + 3] = s * 0.37;
        vi++;

        positions[vi * 3] = v1.x;
        positions[vi * 3 + 1] = v1.y;
        positions[vi * 3 + 2] = v1.z;
        params[vi * 4] = u1;
        params[vi * 4 + 1] = sn;
        params[vi * 4 + 2] = layer;
        params[vi * 4 + 3] = s * 0.37;
        vi++;
      }
    }

    const silkGeo = new T.BufferGeometry();
    silkGeo.setAttribute('position', new T.BufferAttribute(positions, 3));
    silkGeo.setAttribute('aParam', new T.BufferAttribute(params, 4));
    this.geos.push(silkGeo);

    this.silkMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uPointer: { value: new T.Vector2(0, 0) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aParam;
        uniform float uTime;
        uniform float uPulse;
        uniform vec2 uPointer;
        varying vec4 vParam;
        varying float vDepth;
        void main() {
          vParam = aParam;
          vec3 p = position;
          float wave = sin(aParam.x * 12.566 - uTime * (1.2 + aParam.z * 0.3) + aParam.w) * (0.065 + uPulse * 0.14);
          float twist = cos(aParam.x * 6.283 + uTime * 0.55 + aParam.y * 6.283) * 0.05;
          p += normalize(p) * (wave + uPulse * 0.12);
          p.y += twist;
          p.x += uPointer.x * 0.22 * sin(aParam.x * 6.283 + aParam.w);
          p.y -= uPointer.y * 0.18 * cos(aParam.x * 6.283 + aParam.w);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vDepth = clamp((-mv.z - 6.0) / 8.0, 0.0, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPulse;
        varying vec4 vParam;
        varying float vDepth;
        void main() {
          // Traveling luminous silk shuttle highlight along each woven strand
          float head = fract(vParam.x - uTime * (0.12 + vParam.z * 0.04) + vParam.y * 1.7);
          float shuttle = pow(smoothstep(0.0, 0.16, head) * (1.0 - smoothstep(0.16, 0.45, head)), 1.6);
          vec3 silver = vec3(0.92, 0.96, 1.0);
          vec3 ice = vec3(0.45, 0.80, 0.99);
          vec3 indigo = vec3(0.51, 0.55, 0.97);
          vec3 baseCol = mix(ice, indigo, vParam.y);
          vec3 col = mix(baseCol, silver, shuttle * 0.75 + uPulse * 0.35);
          float baseAlpha = 0.07 + 0.38 * shuttle + uPulse * 0.18;
          float alpha = baseAlpha * (1.0 - vDepth * 0.55);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.mats.push(this.silkMat);
    root.add(new T.LineSegments(silkGeo, this.silkMat));

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.silk',
        render: () => {
          const prev = ctx.renderer.autoClear;
          ctx.renderer.autoClear = false;
          ctx.renderer.clear(true, true, true);
          if (this.bgScene && this.bgCam) ctx.renderer.render(this.bgScene, this.bgCam);
          ctx.renderer.clearDepth();
          ctx.renderer.render(ctx.scene, ctx.camera);
          ctx.renderer.autoClear = prev;
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const t = frame.timeSec;
    const pulse = this.getPulse();
    const ptr = this.getPointer();
    if (this.bgMat) {
      this.bgMat.uniforms.uTime.value = t;
      this.bgMat.uniforms.uPulse.value = pulse;
    }
    if (this.silkMat) {
      this.silkMat.uniforms.uTime.value = t;
      this.silkMat.uniforms.uPulse.value = pulse;
      this.silkMat.uniforms.uPointer.value.set(ptr.x, ptr.y);
    }
    if (this.root) {
      this.root.rotation.y = t * 0.09;
    }
  }

  dispose(ctx: SceneContext): void {
    if (this.root) ctx.scene.remove(this.root);
    for (const l of this.lights) ctx.scene.remove(l);
    this.lights.length = 0;
    if (ctx.scene.environment === this.envTex) ctx.scene.environment = null;
    this.envTex = null;
    this.bgMat?.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root = null;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// 03 · PORCELAIN GALLERY — Optical Crystal Refraction + Matte Graphite Blades
// ══════════════════════════════════════════════════════════════════════════════
export class PorcelainGlassPlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.porcelain';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private innerHelix: T.Group | null = null;
  private bladeGroup: T.Group | null = null;
  private outerBlade: T.Group | null = null;
  private bgMat: T.ShaderMaterial | null = null;
  private bgScene: T.Scene | null = null;
  private bgCam: T.OrthographicCamera | null = null;
  private envTex: T.Texture | null = null;
  private grainTex: T.CanvasTexture | null = null;
  private shadowTex: T.CanvasTexture | null = null;
  private geos: T.BufferGeometry[] = [];
  private mats: T.Material[] = [];
  private lights: T.Light[] = [];

  private helixAngle = 0;

  constructor(
    private readonly getPulse: () => number,
    private readonly getEnv: (isLight: boolean) => T.Texture,
  ) {}

  mount(ctx: SceneContext): void {
    this.envTex = this.getEnv(true);
    ctx.scene.environment = this.envTex;
    this.grainTex = makeBrushedGrainTexture();

    this.bgScene = new T.Scene();
    this.bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bgGeo = new T.PlaneGeometry(2, 2);
    this.geos.push(bgGeo);
    this.bgMat = buildCycloramaBackdrop({
      bg: '#F4F5F7',
      glowA: '#FFFFFF',
      glowB: '#E7EEF8',
      strength: 0.85,
    });
    this.bgScene.add(new T.Mesh(bgGeo, this.bgMat));

    const key = new T.DirectionalLight(0xffffff, 2.8);
    key.position.set(5, 8, 6);
    const rim = new T.DirectionalLight(0xcbd5e1, 1.4);
    rim.position.set(-6, 3, -5);
    ctx.scene.add(key, rim);
    this.lights.push(key, rim);

    const root = new T.Group();
    this.root = root;

    // Materials: Optical Crystal Shell, Matte Graphite Blade, Brushed Aluminum, Ceramic Pearl
    const crystalMat = new T.MeshPhysicalMaterial({
      color: 0xf8fbff,
      metalness: 0.0,
      roughness: 0.07,
      transmission: 0.92,
      ior: 1.48,
      thickness: 1.8,
      attenuationColor: new T.Color(0xdbeafe),
      attenuationDistance: 3.4,
      iridescence: 0.45,
      iridescenceIOR: 1.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
    });
    const graphiteMat = new T.MeshPhysicalMaterial({
      color: 0x181b22,
      metalness: 0.82,
      roughness: 0.28,
      roughnessMap: this.grainTex,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.2,
    });
    const aluminumMat = new T.MeshPhysicalMaterial({
      color: 0xd8dee9,
      metalness: 0.92,
      roughness: 0.22,
      roughnessMap: this.grainTex,
      envMapIntensity: 1.35,
    });
    const ceramicMat = new T.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.08,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    this.mats.push(crystalMat, graphiteMat, aluminumMat, ceramicMat);

    // 1. Sculpted Twisted Torus-Knot Core inside the optical crystal (visibly refracting!)
    const innerHelix = new T.Group();
    this.innerHelix = innerHelix;
    root.add(innerHelix);
    const knotGeo = new T.TorusKnotGeometry(0.56, 0.11, 220, 32, 2, 3);
    this.geos.push(knotGeo);
    innerHelix.add(new T.Mesh(knotGeo, graphiteMat));

    const coreRingGeo = makeBevelledRingGeometry(0.76, 0.83, 0.04, 0.012, 128);
    this.geos.push(coreRingGeo);
    const cRing = new T.Mesh(coreRingGeo, aluminumMat);
    cRing.rotation.x = Math.PI * 0.35;
    innerHelix.add(cRing);

    // 2. Outer Optical Crystal Sphere refracting the twisted graphite sculpture inside
    const glassGeo = new T.SphereGeometry(1.16, 96, 96);
    this.geos.push(glassGeo);
    root.add(new T.Mesh(glassGeo, crystalMat));

    // 3. Precision Chamfered Matte-Graphite -35° Azimuth Blade + 60 Silver Index Ticks
    const outerBlade = new T.Group();
    outerBlade.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    this.outerBlade = outerBlade;
    root.add(outerBlade);

    const bladeGeo = makeBevelledRingGeometry(1.88, 2.02, 0.046, 0.012, 180);
    const rimGeo = makeBevelledRingGeometry(2.08, 2.11, 0.014, 0.004, 180);
    this.geos.push(bladeGeo, rimGeo);
    outerBlade.add(new T.Mesh(bladeGeo, graphiteMat));
    outerBlade.add(new T.Mesh(rimGeo, aluminumMat));

    // 60 micro-engraved aluminum degree ticks on the graphite blade
    const tickGeo = new T.BoxGeometry(0.055, 0.012, 0.01);
    this.geos.push(tickGeo);
    const ticks = new T.InstancedMesh(tickGeo, aluminumMat, 60);
    const dummy = new T.Object3D();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      dummy.position.set(Math.cos(a) * 1.95, 0.026, Math.sin(a) * 1.95);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(major ? 1.45 : 0.72, 1, major ? 1.2 : 0.8);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    outerBlade.add(ticks);

    // Matte-white ceramic Quantum Tick bead sliding along the graphite ring
    const beadGeo = new T.SphereGeometry(0.068, 28, 28);
    this.geos.push(beadGeo);
    const bead = new T.Mesh(beadGeo, ceramicMat);
    bead.position.set(1.95, 0.02, 0);
    outerBlade.add(bead);

    // 4. Secondary Brushed-Aluminum Counter-Blade
    const bladeGroup = new T.Group();
    bladeGroup.rotation.set(-Math.PI * 0.28, 0.3, 0.44);
    this.bladeGroup = bladeGroup;
    root.add(bladeGroup);
    const secBladeGeo = makeBevelledRingGeometry(1.52, 1.59, 0.032, 0.009, 160);
    this.geos.push(secBladeGeo);
    bladeGroup.add(new T.Mesh(secBladeGeo, aluminumMat));

    // 5. Soft Architectural Gallery Floor Contact Shadow
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 256;
    const sctx = sc.getContext('2d')!;
    const sg = sctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    sg.addColorStop(0, 'rgba(15, 23, 42, 0.16)');
    sg.addColorStop(0.5, 'rgba(15, 23, 42, 0.06)');
    sg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 256, 256);
    this.shadowTex = new T.CanvasTexture(sc);
    const shGeo = new T.PlaneGeometry(3.8, 3.8);
    shGeo.rotateX(-Math.PI / 2);
    const shMat = new T.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false });
    this.geos.push(shGeo);
    this.mats.push(shMat);
    const shadow = new T.Mesh(shGeo, shMat);
    shadow.position.y = -2.05;
    root.add(shadow);

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.porcelain',
        render: () => {
          const prev = ctx.renderer.autoClear;
          ctx.renderer.autoClear = false;
          ctx.renderer.clear(true, true, true);
          if (this.bgScene && this.bgCam) ctx.renderer.render(this.bgScene, this.bgCam);
          ctx.renderer.clearDepth();
          ctx.renderer.render(ctx.scene, ctx.camera);
          ctx.renderer.autoClear = prev;
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const t = frame.timeSec;
    const pulse = this.getPulse();
    if (this.bgMat) {
      this.bgMat.uniforms.uTime.value = t;
      this.bgMat.uniforms.uPulse.value = pulse;
    }
    if (this.innerHelix) {
      this.helixAngle += frame.dtSec * (0.24 + pulse * 0.55);
      this.innerHelix.rotation.y = this.helixAngle;
      this.innerHelix.rotation.x = Math.sin(t * 0.35) * 0.18;
    }
    if (this.outerBlade) {
      this.outerBlade.rotation.y = t * 0.14;
    }
    if (this.bladeGroup) {
      this.bladeGroup.rotation.y = -t * 0.19;
    }
  }

  dispose(ctx: SceneContext): void {
    if (this.root) ctx.scene.remove(this.root);
    for (const l of this.lights) ctx.scene.remove(l);
    this.lights.length = 0;
    if (ctx.scene.environment === this.envTex) ctx.scene.environment = null;
    this.envTex = null;
    this.grainTex?.dispose();
    this.shadowTex?.dispose();
    this.bgMat?.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.root = null;
  }
}
