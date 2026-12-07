import * as T from 'three';
import {
  createGame,
  defineComponent,
  defineSystem,
  S,
  Transform3D,
  createSceneHost,
  InstancedEffectPool,
  type SceneContext,
  type SceneFrameState,
  type ScenePlugin,
} from '@orbisloom/vertecs';

export type SurfaceStyleId = 'loom' | 'wireframe';

export interface VertecsTelemetry {
  readonly fps: number;
  readonly entities: number;
  readonly drawCalls: number;
  readonly surface: SurfaceStyleId;
  readonly swapCount: number;
  readonly backend: string;
}

export interface VertecsRuntimeHandle {
  swapSurface(): SurfaceStyleId;
  pulse(boost?: number): void;
  setTheme(theme: 'dark' | 'light'): void;
  dispose(): void;
}

const OrbitNode = defineComponent('OrbitNode', () => ({
  orbitIndex: 0,
  angle: 0,
  speed: 0.6,
  radius: 2.6,
  tiltX: 0.42,
  tiltZ: -0.61,
  scale: 0.06,
  phase: 0,
}));

function buildBrandShaderMaterial(isLight: boolean, opacity = 0.95): T.ShaderMaterial {
  const c0 = isLight ? new T.Color('#0284C7') : new T.Color('#38BDF8');
  const c1 = isLight ? new T.Color('#2563EB') : new T.Color('#5496F7');
  const c2 = isLight ? new T.Color('#4F46E5') : new T.Color('#6366F1');
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    uniforms: {
      uC0: { value: c0 },
      uC1: { value: c1 },
      uC2: { value: c2 },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      void main() {
        vLocalPos = position;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uC0;
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform float uTime;
      uniform float uPulse;
      uniform float uOpacity;
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      void main() {
        float t = clamp((vLocalPos.x * 0.28 + -vLocalPos.y * 0.22) + 0.5, 0.0, 1.0);
        vec3 col = t < 0.5
          ? mix(uC0, uC1, t * 2.0)
          : mix(uC1, uC2, (t - 0.5) * 2.0);
        float fresnel = pow(1.0 - abs(vNormalView.z), 1.8);
        col += vec3(0.18, 0.32, 0.46) * fresnel + vec3(0.25, 0.42, 0.65) * uPulse;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

function updateBrandShaderTheme(mat: T.ShaderMaterial, isLight: boolean): void {
  mat.uniforms.uC0.value.set(isLight ? '#0284C7' : '#38BDF8');
  mat.uniforms.uC1.value.set(isLight ? '#2563EB' : '#5496F7');
  mat.uniforms.uC2.value.set(isLight ? '#4F46E5' : '#6366F1');
}

/**
 * Primary S-3 OrbisLoom 3D sculpture ScenePlugin (`slot: 'renderer.surface'`):
 * - Planck discrete-sliced sphere aligned to -35° equatorial tilt
 * - High-contrast Quantum Tick arc in #F8FAFC (dark) / #0F172A (light)
 * - Woven -35° planetary orbital ribbon + harmonic filaments
 * - 96 ECS entities rendered in a single Draw Call via Vertecs `InstancedEffectPool`
 */
class OrbisLoomSurfacePlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.loom';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private spherePivot: T.Group | null = null;
  private pool: InstancedEffectPool | null = null;
  private brandMats: T.ShaderMaterial[] = [];
  private tickMat: T.MeshBasicMaterial | null = null;
  private filamentMats: T.LineBasicMaterial[] = [];
  private geos: T.BufferGeometry[] = [];
  private nodeMat: T.MeshBasicMaterial | null = null;
  private readonly scratchDummy = new T.Object3D();
  private readonly scratchMat = new T.Matrix4();
  private readonly scratchColor = new T.Color();
  private isLight: boolean;
  private getPulse: () => number;
  private getEntities: () => readonly { x: number; y: number; z: number; scale: number; orbitIndex: number }[];

  constructor(
    isLight: boolean,
    getPulse: () => number,
    getEntities: () => readonly { x: number; y: number; z: number; scale: number; orbitIndex: number }[],
  ) {
    this.isLight = isLight;
    this.getPulse = getPulse;
    this.getEntities = getEntities;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    for (const m of this.brandMats) updateBrandShaderTheme(m, isLight);
    if (this.tickMat) this.tickMat.color.set(isLight ? '#0F172A' : '#F8FAFC');
    if (this.filamentMats[0]) this.filamentMats[0].color.set(isLight ? '#2563EB' : '#38BDF8');
    if (this.filamentMats[1]) this.filamentMats[1].color.set(isLight ? '#4F46E5' : '#818CF8');
  }

  mount(ctx: SceneContext): void {
    const root = new T.Group();
    root.name = 'orbisloom-sculpture';
    this.root = root;

    // Planck discrete-sliced sphere (tilted at exact -35° brand angle)
    const spherePivot = new T.Group();
    spherePivot.rotation.z = (-35 * Math.PI) / 180;
    this.spherePivot = spherePivot;
    root.add(spherePivot);

    const sliceMat = buildBrandShaderMaterial(this.isLight, 0.92);
    this.brandMats.push(sliceMat);

    const sliceRadii = [
      { y: 1.02, r: 0.64, tube: 0.048 },
      { y: 0.66, r: 1.04, tube: 0.062 },
      { y: 0.24, r: 1.24, tube: 0.072 },
      { y: -0.22, r: 1.24, tube: 0.072 },
      { y: -0.66, r: 1.04, tube: 0.062 },
      { y: -1.02, r: 0.64, tube: 0.048 },
    ];
    for (const s of sliceRadii) {
      const geo = new T.TorusGeometry(s.r, s.tube, 14, 72);
      geo.rotateX(Math.PI / 2);
      this.geos.push(geo);
      const mesh = new T.Mesh(geo, sliceMat);
      mesh.position.y = s.y;
      spherePivot.add(mesh);
    }

    // Top-right high-contrast Quantum Tick arc (S-3 signature accent)
    const tickGeo = new T.TorusGeometry(1.16, 0.088, 16, 28, Math.PI * 0.42);
    tickGeo.rotateX(Math.PI / 2);
    this.geos.push(tickGeo);
    this.tickMat = new T.MeshBasicMaterial({ color: this.isLight ? '#0F172A' : '#F8FAFC' });
    const tickMesh = new T.Mesh(tickGeo, this.tickMat);
    tickMesh.position.y = 0.45;
    tickMesh.rotation.y = 0.4;
    spherePivot.add(tickMesh);

    // Subtle inner geodesic wireframe core
    const icoGeo = new T.IcosahedronGeometry(1.12, 2);
    const wireGeo = new T.WireframeGeometry(icoGeo);
    icoGeo.dispose();
    this.geos.push(wireGeo);
    const wireMat = new T.LineBasicMaterial({
      color: this.isLight ? '#2563EB' : '#38BDF8',
      transparent: true,
      opacity: this.isLight ? 0.18 : 0.16,
    });
    this.filamentMats.push(wireMat);
    spherePivot.add(new T.LineSegments(wireGeo, wireMat));

    // Main -35° planetary orbital ring (S-3 hero ribbon)
    const mainOrbitGeo = new T.TorusGeometry(2.38, 0.046, 16, 128);
    this.geos.push(mainOrbitGeo);
    const orbitMat = buildBrandShaderMaterial(this.isLight, 0.96);
    this.brandMats.push(orbitMat);
    const mainOrbit = new T.Mesh(mainOrbitGeo, orbitMat);
    mainOrbit.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(mainOrbit);

    // Secondary harmonic loom rings
    const secGeo = new T.TorusGeometry(2.84, 0.016, 10, 128);
    this.geos.push(secGeo);
    const secMat = buildBrandShaderMaterial(this.isLight, 0.42);
    this.brandMats.push(secMat);
    const secOrbit = new T.Mesh(secGeo, secMat);
    secOrbit.rotation.set(-Math.PI * 0.31, 0.25, 0.44);
    root.add(secOrbit);

    const tertGeo = new T.TorusGeometry(1.92, 0.012, 8, 96);
    this.geos.push(tertGeo);
    const tertMat = new T.LineBasicMaterial({
      color: this.isLight ? '#4F46E5' : '#818CF8',
      transparent: true,
      opacity: 0.35,
    });
    this.filamentMats.push(tertMat);
    const tertMesh = new T.Mesh(tertGeo, secMat);
    tertMesh.rotation.set(Math.PI * 0.45, -0.35, -0.22);
    root.add(tertMesh);

    // Single Draw-Call InstancedEffectPool for all 96 orbiting ECS entities
    const nodeGeo = new T.OctahedronGeometry(1, 1);
    this.geos.push(nodeGeo);
    this.nodeMat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.pool = new InstancedEffectPool(root, {
      name: 'orbisloom-ecs-nodes',
      geometry: nodeGeo,
      material: this.nodeMat,
      capacity: 128,
    });

    ctx.scene.add(root);

    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.render.loom',
        render: () => {
          ctx.renderer.render(ctx.scene, ctx.camera);
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    for (const m of this.brandMats) {
      m.uniforms.uTime.value = frame.timeSec;
      m.uniforms.uPulse.value = pulse;
    }
    if (this.spherePivot) {
      this.spherePivot.rotation.y = frame.timeSec * 0.22;
    }
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(128, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1 + pulse * 0.65);
        this.scratchDummy.position.set(n.x, n.y, n.z);
        this.scratchDummy.rotation.set(frame.timeSec + i, frame.timeSec * 0.7, 0);
        this.scratchDummy.scale.set(s, s, s);
        this.scratchDummy.updateMatrix();
        this.scratchMat.copy(this.scratchDummy.matrix);
        this.pool.setMatrixAt(i, this.scratchMat);

        if (n.orbitIndex === 0) {
          this.scratchColor.set(this.isLight ? '#0284C7' : '#38BDF8');
        } else if (n.orbitIndex === 1) {
          this.scratchColor.set(this.isLight ? '#4F46E5' : '#818CF8');
        } else {
          this.scratchColor.set(this.isLight ? '#0F172A' : '#F8FAFC');
        }
        this.pool.setColorAt(i, this.scratchColor);
      }
      this.pool.commit(count);
    }
  }

  dispose(ctx: SceneContext): void {
    if (this.pool) {
      this.pool.dispose();
      this.pool = null;
    }
    if (this.root) {
      ctx.scene.remove(this.root);
      this.root = null;
    }
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
    for (const m of this.brandMats) m.dispose();
    this.brandMats.length = 0;
    this.tickMat?.dispose();
    this.tickMat = null;
    this.nodeMat?.dispose();
    this.nodeMat = null;
    for (const m of this.filamentMats) m.dispose();
    this.filamentMats.length = 0;
  }
}

/**
 * Alternate hot-swappable ScenePlugin (`slot: 'renderer.surface'`) demonstrating
 * Vertecs 0.2.0 `host.swap('renderer.surface', next)` zero-downtime surface switching!
 */
class QuantumWireframeSurfacePlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.wireframe';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private cage: T.Group | null = null;
  private pool: InstancedEffectPool | null = null;
  private geos: T.BufferGeometry[] = [];
  private mats: T.Material[] = [];
  private readonly scratchDummy = new T.Object3D();
  private readonly scratchMat = new T.Matrix4();
  private readonly scratchColor = new T.Color();
  private isLight: boolean;
  private getPulse: () => number;
  private getEntities: () => readonly { x: number; y: number; z: number; scale: number; orbitIndex: number }[];

  constructor(
    isLight: boolean,
    getPulse: () => number,
    getEntities: () => readonly { x: number; y: number; z: number; scale: number; orbitIndex: number }[],
  ) {
    this.isLight = isLight;
    this.getPulse = getPulse;
    this.getEntities = getEntities;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    if (this.mats[0] instanceof T.LineBasicMaterial) {
      this.mats[0].color.set(isLight ? '#0284C7' : '#38BDF8');
    }
    if (this.mats[1] instanceof T.LineBasicMaterial) {
      this.mats[1].color.set(isLight ? '#4F46E5' : '#818CF8');
    }
  }

  mount(ctx: SceneContext): void {
    const root = new T.Group();
    this.root = root;
    const cage = new T.Group();
    cage.rotation.z = (-35 * Math.PI) / 180;
    this.cage = cage;
    root.add(cage);

    const sphereSrc = new T.IcosahedronGeometry(1.32, 3);
    const wireGeo = new T.WireframeGeometry(sphereSrc);
    sphereSrc.dispose();
    this.geos.push(wireGeo);
    const wireMat = new T.LineBasicMaterial({
      color: this.isLight ? '#0284C7' : '#38BDF8',
      transparent: true,
      opacity: 0.55,
    });
    this.mats.push(wireMat);
    cage.add(new T.LineSegments(wireGeo, wireMat));

    const ringSrc = new T.TorusGeometry(2.38, 0.14, 6, 48);
    const ringWire = new T.WireframeGeometry(ringSrc);
    ringSrc.dispose();
    this.geos.push(ringWire);
    const ringMat = new T.LineBasicMaterial({
      color: this.isLight ? '#4F46E5' : '#818CF8',
      transparent: true,
      opacity: 0.72,
    });
    this.mats.push(ringMat);
    const ringLines = new T.LineSegments(ringWire, ringMat);
    ringLines.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(ringLines);

    const boxGeo = new T.BoxGeometry(1.5, 1.5, 1.5);
    this.geos.push(boxGeo);
    const boxMat = new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
    this.mats.push(boxMat);
    this.pool = new InstancedEffectPool(root, {
      name: 'orbisloom-wire-nodes',
      geometry: boxGeo,
      material: boxMat,
      capacity: 128,
    });

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.render.wireframe',
        render: () => {
          ctx.renderer.render(ctx.scene, ctx.camera);
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    if (this.cage) {
      this.cage.rotation.y = -frame.timeSec * 0.28;
    }
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(128, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1.25 + pulse * 0.75);
        this.scratchDummy.position.set(n.x, n.y, n.z);
        this.scratchDummy.rotation.set(frame.timeSec * 1.1, frame.timeSec * 0.8 + i, 0);
        this.scratchDummy.scale.set(s, s, s);
        this.scratchDummy.updateMatrix();
        this.scratchMat.copy(this.scratchDummy.matrix);
        this.pool.setMatrixAt(i, this.scratchMat);
        this.scratchColor.set(n.orbitIndex === 0 ? '#38BDF8' : n.orbitIndex === 1 ? '#818CF8' : '#F8FAFC');
        this.pool.setColorAt(i, this.scratchColor);
      }
      this.pool.commit(count);
    }
  }

  dispose(ctx: SceneContext): void {
    this.pool?.dispose();
    this.pool = null;
    if (this.root) {
      ctx.scene.remove(this.root);
      this.root = null;
    }
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
    for (const m of this.mats) m.dispose();
    this.mats.length = 0;
  }
}

export function mountVertecsBackdrop(
  canvas: HTMLCanvasElement,
  initialTheme: 'dark' | 'light',
  onTelemetry?: (t: VertecsTelemetry) => void,
): VertecsRuntimeHandle {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let isLight = initialTheme === 'light';
  let pulseValue = 0;
  let surfaceStyle: SurfaceStyleId = 'loom';
  let swapCount = 0;
  let disposed = false;

  // 1. Real Vertecs headless ECS simulation (`createGame` + `defineSystem` + `CommandBus`)
  const game = createGame({ fixedDt: 1 / 60 });
  const orbitConfigs = [
    { radius: 2.38, tiltX: Math.PI * 0.37, tiltZ: (-35 * Math.PI) / 180, speed: 0.42 },
    { radius: 2.84, tiltX: -Math.PI * 0.31, tiltZ: 0.44, speed: -0.29 },
    { radius: 1.92, tiltX: Math.PI * 0.45, tiltZ: -0.22, speed: 0.35 },
  ];

  const entitySnapshots: { x: number; y: number; z: number; scale: number; orbitIndex: number }[] = [];
  const totalEntities = 96;
  for (let i = 0; i < totalEntities; i++) {
    const oi = i % 3;
    const cfg = orbitConfigs[oi];
    const e = game.world.createEntity(`loom-node-${i}`);
    e.addComponent(new Transform3D());
    e.addComponent(
      new OrbitNode({
        orbitIndex: oi,
        angle: (i / totalEntities) * Math.PI * 2 * 3,
        speed: cfg.speed * (0.85 + ((i * 19) % 10) * 0.03),
        radius: cfg.radius + (((i * 7) % 5) - 2) * 0.045,
        tiltX: cfg.tiltX,
        tiltZ: cfg.tiltZ,
        scale: oi === 0 ? 0.056 : oi === 1 ? 0.042 : 0.038,
        phase: i * 0.7,
      }),
    );
    entitySnapshots.push({ x: 0, y: 0, z: 0, scale: 0.05, orbitIndex: oi });
  }

  game.commands.define({
    op: 'loom.pulse',
    summary: 'Trigger an energy pulse along all orbital ECS nodes',
    args: S.obj({ boost: S.num({ min: 0.1, max: 2 }) }),
    handler: ({ boost }: { boost: number }) => {
      pulseValue = Math.min(1.4, pulseValue + boost);
      return { ok: true };
    },
  });

  const tmpEuler = new T.Euler();
  const tmpVec = new T.Vector3();
  game.world.addSystem(
    defineSystem({
      name: 'OrbitalWeaveSystem',
      phase: 'physics',
      run({ world, dt }) {
        const nodes = world.query(OrbitNode);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const ent = world.getEntity(n.entityId);
          if (!ent) continue;
          const tr = ent.getComponent(Transform3D);
          if (!tr) continue;
          n.angle += n.speed * (1 + pulseValue * 1.4) * dt;
          tmpVec.set(Math.cos(n.angle) * n.radius, 0, Math.sin(n.angle) * n.radius);
          tmpEuler.set(n.tiltX, 0, n.tiltZ);
          tmpVec.applyEuler(tmpEuler);
          tr.position.set(tmpVec.x, tmpVec.y, tmpVec.z);
          const snap = entitySnapshots[i];
          if (snap) {
            snap.x = tmpVec.x;
            snap.y = tmpVec.y;
            snap.z = tmpVec.z;
            snap.scale = n.scale;
            snap.orbitIndex = n.orbitIndex;
          }
        }
        pulseValue = Math.max(0, pulseValue - dt * 1.6);
      },
    }),
  );

  // 2. Real Vertecs SceneHost with WebGL2 Renderer
  const camera = new T.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  camera.position.set(0, 0.4, 8.2);
  const host = createSceneHost({
    canvas,
    camera,
    rendererParams: { alpha: true, antialias: true, powerPreference: 'high-performance' },
  });
  host.renderer.setClearColor(0x000000, 0);
  host.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const loomSurface = new OrbisLoomSurfacePlugin(isLight, () => pulseValue, () => entitySnapshots);
  const wireSurface = new QuantumWireframeSurfacePlugin(isLight, () => pulseValue, () => entitySnapshots);
  host.use(loomSurface);

  // Pointer & scroll reactive camera rig
  let pointerX = 0;
  let pointerY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let scrollNorm = 0;

  const syncSize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    host.renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    host.resize(w, h);
  };
  syncSize();

  const onPointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  };
  const onScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollNorm = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  };
  window.addEventListener('resize', syncSize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });

  // Main animation loop + live telemetry sampling
  let rafId = 0;
  let lastMs = performance.now();
  let startMs = lastMs;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let lastReportMs = lastMs;
  let smoothFps = 60;

  // Step once so frame 0 has exact positions
  game.step(1 / 60);

  const tick = (nowMs: number) => {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;
    const elapsedSec = (nowMs - startMs) * 0.001;

    if (!reducedMotion) {
      game.step(dt);
    }

    smoothX += (pointerX - smoothX) * 0.05;
    smoothY += (pointerY - smoothY) * 0.05;

    // Position the 3D sculpture gracefully: right-offset in Hero on wide screens, drifting gently on scroll
    const wide = window.innerWidth >= 980;
    const heroShiftX = wide ? -2.15 * (1 - Math.min(1, scrollNorm * 2.6)) : 0;
    const orbitYaw = smoothX * 0.45 + scrollNorm * 1.4;
    const dist = (wide ? 7.6 : 9.4) + scrollNorm * 2.2;
    camera.position.set(
      Math.sin(orbitYaw) * dist + heroShiftX,
      0.55 - smoothY * 0.65 - scrollNorm * 1.1,
      Math.cos(orbitYaw) * dist,
    );
    camera.lookAt(heroShiftX * 0.85, -scrollNorm * 0.35, 0);

    host.renderFrame(elapsedSec, dt);

    fpsAccum += dt;
    fpsFrames++;
    if (nowMs - lastReportMs >= 450 && fpsAccum > 0) {
      smoothFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
      lastReportMs = nowMs;
      onTelemetry?.({
        fps: smoothFps,
        entities: game.world.entityCount,
        drawCalls: host.renderer.info.render.calls,
        surface: surfaceStyle,
        swapCount,
        backend: host.backendKind.toUpperCase(),
      });
    }

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }
  };
  rafId = requestAnimationFrame(tick);

  return {
    swapSurface() {
      surfaceStyle = surfaceStyle === 'loom' ? 'wireframe' : 'loom';
      swapCount++;
      host.swap('renderer.surface', surfaceStyle === 'loom' ? loomSurface : wireSurface);
      game.commands.dispatch({ source: 'visitor:ui', op: 'loom.pulse', args: { boost: 0.9 } });
      onTelemetry?.({
        fps: smoothFps,
        entities: game.world.entityCount,
        drawCalls: host.renderer.info.render.calls,
        surface: surfaceStyle,
        swapCount,
        backend: host.backendKind.toUpperCase(),
      });
      return surfaceStyle;
    },
    pulse(boost = 0.8) {
      game.commands.dispatch({ source: 'visitor:ui', op: 'loom.pulse', args: { boost } });
    },
    setTheme(theme) {
      isLight = theme === 'light';
      loomSurface.setLight(isLight);
      wireSurface.setLight(isLight);
      if (reducedMotion) host.renderFrame((performance.now() - startMs) * 0.001, 0);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      host.dispose();
      game.destroy();
    },
  };
}
