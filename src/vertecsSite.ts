import * as T from 'three';
import {
  createGame,
  defineComponent,
  defineSystem,
  S,
  Transform3D,
  createSceneHost,
  createUIHost,
  mountUI,
  InstancedEffectPool,
  type MountedUI,
  type SceneContext,
  type SceneFrameState,
  type ScenePlugin,
} from '@orbisloom/vertecs';
import { Theme } from '@orbisloom/vertecs/ui/Theme';
import type { UINodeDef } from '@orbisloom/vertecs/ui/UIDef';
import { MINIMAL_COPY, URLS, type Lang, type ThemeMode } from './copy';

export interface VertecsSiteCallbacks {
  readonly onSwitchToDom: () => void;
  readonly onToggleLang: () => void;
  readonly onToggleTheme: () => void;
}

export interface VertecsSiteHandle {
  updateState(next: { lang: Lang; theme: ThemeMode }): void;
  dispose(): void;
}

type SurfaceKind = 'loom' | 'wireframe';

const OrbitNode = defineComponent('OrbitNode', () => ({
  orbitIndex: 0,
  angle: 0,
  speed: 0.5,
  radius: 2.38,
  tiltX: 0.42,
  tiltZ: -0.61,
  scale: 0.055,
}));

// ── Procedural High-DPI NineSlice UI Pill Skins (S-3 Brand Palette) ──
function makeRoundedSkinDataUrl(opts: {
  fillStart: string;
  fillEnd?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  size?: number;
}): string {
  const size = opts.size ?? 64;
  const r = opts.radius ?? 20;
  const sw = opts.strokeWidth ?? 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const pad = sw * 0.5 + 1;
  const w = size - pad * 2;
  const h = size - pad * 2;

  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, Math.min(r, w * 0.5, h * 0.5));
  if (opts.fillEnd) {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, opts.fillStart);
    g.addColorStop(1, opts.fillEnd);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = opts.fillStart;
  }
  ctx.fill();

  if (opts.stroke && sw > 0) {
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = sw;
    ctx.stroke();
  }
  return c.toDataURL('image/png');
}

function buildBrandShader(isLight: boolean, opacity = 0.94): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    uniforms: {
      uC0: { value: new T.Color(isLight ? '#0284C7' : '#38BDF8') },
      uC1: { value: new T.Color(isLight ? '#2563EB' : '#5496F7') },
      uC2: { value: new T.Color(isLight ? '#4F46E5' : '#6366F1') },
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
      uniform float uPulse;
      uniform float uOpacity;
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      void main() {
        float t = clamp((vLocalPos.x * 0.28 - vLocalPos.y * 0.22) + 0.5, 0.0, 1.0);
        vec3 col = t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, (t - 0.5) * 2.0);
        float fresnel = pow(1.0 - abs(vNormalView.z), 1.9);
        col += vec3(0.16, 0.30, 0.45) * fresnel + vec3(0.24, 0.40, 0.62) * uPulse;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

function syncShaderTheme(mat: T.ShaderMaterial, isLight: boolean): void {
  mat.uniforms.uC0.value.set(isLight ? '#0284C7' : '#38BDF8');
  mat.uniforms.uC1.value.set(isLight ? '#2563EB' : '#5496F7');
  mat.uniforms.uC2.value.set(isLight ? '#4F46E5' : '#6366F1');
}

interface EntitySnap {
  x: number;
  y: number;
  z: number;
  scale: number;
  orbitIndex: number;
}

class OrbisLoomSurfacePlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.loom';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private spherePivot: T.Group | null = null;
  private pool: InstancedEffectPool | null = null;
  private brandMats: T.ShaderMaterial[] = [];
  private tickMat: T.MeshBasicMaterial | null = null;
  private wireMat: T.LineBasicMaterial | null = null;
  private nodeMat: T.MeshBasicMaterial | null = null;
  private geos: T.BufferGeometry[] = [];
  private readonly dummy = new T.Object3D();
  private readonly mat4 = new T.Matrix4();
  private readonly color = new T.Color();
  private isLight: boolean;

  constructor(
    isLight: boolean,
    private readonly getPulse: () => number,
    private readonly getEntities: () => readonly EntitySnap[],
  ) {
    this.isLight = isLight;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    for (const m of this.brandMats) syncShaderTheme(m, isLight);
    if (this.tickMat) this.tickMat.color.set(isLight ? '#0F172A' : '#F8FAFC');
    if (this.wireMat) this.wireMat.color.set(isLight ? '#2563EB' : '#38BDF8');
  }

  mount(ctx: SceneContext): void {
    const root = new T.Group();
    this.root = root;

    const pivot = new T.Group();
    pivot.rotation.z = (-35 * Math.PI) / 180;
    this.spherePivot = pivot;
    root.add(pivot);

    const sliceMat = buildBrandShader(this.isLight, 0.92);
    this.brandMats.push(sliceMat);

    const slices = [
      { y: 0.96, r: 0.62, tube: 0.044 },
      { y: 0.62, r: 0.98, tube: 0.058 },
      { y: 0.22, r: 1.18, tube: 0.068 },
      { y: -0.22, r: 1.18, tube: 0.068 },
      { y: -0.62, r: 0.98, tube: 0.058 },
      { y: -0.96, r: 0.62, tube: 0.044 },
    ];
    for (const s of slices) {
      const geo = new T.TorusGeometry(s.r, s.tube, 14, 72);
      geo.rotateX(Math.PI / 2);
      this.geos.push(geo);
      const m = new T.Mesh(geo, sliceMat);
      m.position.y = s.y;
      pivot.add(m);
    }

    // S-3 Quantum Tick accent arc
    const tickGeo = new T.TorusGeometry(1.11, 0.082, 16, 28, Math.PI * 0.42);
    tickGeo.rotateX(Math.PI / 2);
    this.geos.push(tickGeo);
    this.tickMat = new T.MeshBasicMaterial({ color: this.isLight ? '#0F172A' : '#F8FAFC' });
    const tick = new T.Mesh(tickGeo, this.tickMat);
    tick.position.y = 0.42;
    tick.rotation.y = 0.4;
    pivot.add(tick);

    const ico = new T.IcosahedronGeometry(1.06, 2);
    const wire = new T.WireframeGeometry(ico);
    ico.dispose();
    this.geos.push(wire);
    this.wireMat = new T.LineBasicMaterial({
      color: this.isLight ? '#2563EB' : '#38BDF8',
      transparent: true,
      opacity: this.isLight ? 0.16 : 0.14,
    });
    pivot.add(new T.LineSegments(wire, this.wireMat));

    const mainOrbitGeo = new T.TorusGeometry(2.26, 0.042, 16, 128);
    this.geos.push(mainOrbitGeo);
    const orbitMat = buildBrandShader(this.isLight, 0.96);
    this.brandMats.push(orbitMat);
    const mainOrbit = new T.Mesh(mainOrbitGeo, orbitMat);
    mainOrbit.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(mainOrbit);

    const secGeo = new T.TorusGeometry(2.72, 0.014, 10, 128);
    this.geos.push(secGeo);
    const secMat = buildBrandShader(this.isLight, 0.36);
    this.brandMats.push(secMat);
    const secOrbit = new T.Mesh(secGeo, secMat);
    secOrbit.rotation.set(-Math.PI * 0.31, 0.25, 0.44);
    root.add(secOrbit);

    const nodeGeo = new T.OctahedronGeometry(1, 1);
    this.geos.push(nodeGeo);
    this.nodeMat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.pool = new InstancedEffectPool(root, {
      name: 'orbisloom-nodes',
      geometry: nodeGeo,
      material: this.nodeMat,
      capacity: 128,
    });

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.loom',
        render: () => {
          ctx.renderer.render(ctx.scene, ctx.camera);
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    for (const m of this.brandMats) m.uniforms.uPulse.value = pulse;
    if (this.spherePivot) this.spherePivot.rotation.y = frame.timeSec * 0.2;
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(128, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1 + pulse * 0.6);
        this.dummy.position.set(n.x, n.y, n.z);
        this.dummy.rotation.set(frame.timeSec + i, frame.timeSec * 0.7, 0);
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.mat4.copy(this.dummy.matrix);
        this.pool.setMatrixAt(i, this.mat4);
        this.color.set(
          n.orbitIndex === 0
            ? this.isLight
              ? '#0284C7'
              : '#38BDF8'
            : n.orbitIndex === 1
              ? this.isLight
                ? '#4F46E5'
                : '#818CF8'
              : this.isLight
                ? '#0F172A'
                : '#F8FAFC',
        );
        this.pool.setColorAt(i, this.color);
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
    for (const m of this.brandMats) m.dispose();
    this.brandMats.length = 0;
    this.tickMat?.dispose();
    this.wireMat?.dispose();
    this.nodeMat?.dispose();
  }
}

class WireframeSurfacePlugin implements ScenePlugin {
  readonly name = 'orbisloom.surface.wireframe';
  readonly slot = 'renderer.surface';
  readonly priority = 10;

  private root: T.Group | null = null;
  private cage: T.Group | null = null;
  private pool: InstancedEffectPool | null = null;
  private geos: T.BufferGeometry[] = [];
  private mats: T.Material[] = [];
  private readonly dummy = new T.Object3D();
  private readonly mat4 = new T.Matrix4();
  private readonly color = new T.Color();
  private isLight: boolean;

  constructor(
    isLight: boolean,
    private readonly getPulse: () => number,
    private readonly getEntities: () => readonly EntitySnap[],
  ) {
    this.isLight = isLight;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    if (this.mats[0] instanceof T.LineBasicMaterial) this.mats[0].color.set(isLight ? '#0284C7' : '#38BDF8');
    if (this.mats[1] instanceof T.LineBasicMaterial) this.mats[1].color.set(isLight ? '#4F46E5' : '#818CF8');
  }

  mount(ctx: SceneContext): void {
    const root = new T.Group();
    this.root = root;
    const cage = new T.Group();
    cage.rotation.z = (-35 * Math.PI) / 180;
    this.cage = cage;
    root.add(cage);

    const ico = new T.IcosahedronGeometry(1.24, 3);
    const wire = new T.WireframeGeometry(ico);
    ico.dispose();
    this.geos.push(wire);
    const matA = new T.LineBasicMaterial({ color: this.isLight ? '#0284C7' : '#38BDF8', transparent: true, opacity: 0.56 });
    this.mats.push(matA);
    cage.add(new T.LineSegments(wire, matA));

    const ring = new T.TorusGeometry(2.26, 0.12, 6, 48);
    const rWire = new T.WireframeGeometry(ring);
    ring.dispose();
    this.geos.push(rWire);
    const matB = new T.LineBasicMaterial({ color: this.isLight ? '#4F46E5' : '#818CF8', transparent: true, opacity: 0.7 });
    this.mats.push(matB);
    const ringLines = new T.LineSegments(rWire, matB);
    ringLines.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(ringLines);

    const boxGeo = new T.BoxGeometry(1.4, 1.4, 1.4);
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
        id: 'orbisloom.pass.wireframe',
        render: () => {
          ctx.renderer.render(ctx.scene, ctx.camera);
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    if (this.cage) this.cage.rotation.y = -frame.timeSec * 0.25;
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(128, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1.2 + pulse * 0.65);
        this.dummy.position.set(n.x, n.y, n.z);
        this.dummy.rotation.set(frame.timeSec * 1.1, frame.timeSec * 0.7 + i, 0);
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.mat4.copy(this.dummy.matrix);
        this.pool.setMatrixAt(i, this.mat4);
        this.color.set(n.orbitIndex === 0 ? '#38BDF8' : n.orbitIndex === 1 ? '#818CF8' : '#F8FAFC');
        this.pool.setColorAt(i, this.color);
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

function createOrbisUITheme(isLight: boolean): Theme {
  const t = new Theme({
    colors: isLight
      ? {
          'ink-primary': 0x0f172a,
          'ink-muted': 0x475569,
          'ink-subtle': 0x64748b,
          'ink-accent': 0x0284c7,
          'ink-on-grad': 0xffffff,
          'ink-ok': 0x059669,
        }
      : {
          'ink-primary': 0xf8fafc,
          'ink-muted': 0xcbd5e1,
          'ink-subtle': 0x94a3b8,
          'ink-accent': 0x38bdf8,
          'ink-on-grad': 0xffffff,
          'ink-ok': 0x34d399,
        },
    fonts: {
      hero: { fontId: 'main', size: 50 },
      heroMobile: { fontId: 'main', size: 32 },
      sub: { fontId: 'main', size: 17 },
      subMobile: { fontId: 'main', size: 15 },
      btn: { fontId: 'main', size: 14 },
      small: { fontId: 'main', size: 12 },
      micro: { fontId: 'main', size: 11 },
    },
    spacing: { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 },
    styleBoxes: {
      'box-clear': { textureKey: 'ol:clear', nineSlice: { top: 2, right: 2, bottom: 2, left: 2 } },
      'box-pill': { textureKey: isLight ? 'ol:pill-light' : 'ol:pill-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-ghost': { textureKey: isLight ? 'ol:ghost-light' : 'ol:ghost-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-ghost-hover': { textureKey: isLight ? 'ol:ghost-hover-light' : 'ol:ghost-hover-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-primary': { textureKey: isLight ? 'ol:primary-light' : 'ol:primary-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-primary-hover': { textureKey: isLight ? 'ol:primary-hover-light' : 'ol:primary-hover-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-chip': { textureKey: isLight ? 'ol:chip-light' : 'ol:chip-dark', nineSlice: { top: 14, right: 14, bottom: 14, left: 14 } },
    },
  });

  t.registerTheme('text', 'default', { font: 'btn', color: 'ink-primary' });
  t.registerTheme('text', 'hero', { font: 'hero', color: 'ink-primary' });
  t.registerTheme('text', 'heroMobile', { font: 'heroMobile', color: 'ink-primary' });
  t.registerTheme('text', 'sub', { font: 'sub', color: 'ink-muted' });
  t.registerTheme('text', 'subMobile', { font: 'subMobile', color: 'ink-muted' });
  t.registerTheme('text', 'eyebrow', { font: 'micro', color: 'ink-accent' });
  t.registerTheme('text', 'subtle', { font: 'small', color: 'ink-subtle' });
  t.registerTheme('text', 'onGrad', { font: 'btn', color: 'ink-on-grad' });
  t.registerTheme('text', 'smallPrimary', { font: 'small', color: 'ink-primary' });
  t.registerTheme('text', 'ok', { font: 'small', color: 'ink-ok' });

  t.registerTheme('panel', 'default', { background: 'box-clear', padding: 'xs' });
  t.registerTheme('panel', 'container', { background: 'box-clear', padding: 'xs' });
  t.registerTheme('panel', 'pill', { background: 'box-pill', padding: 'sm' });

  t.registerTheme('button', 'default', {
    background: { normal: 'box-ghost', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'default',
    padding: 'md',
  });
  t.registerTheme('button', 'primary', {
    background: { normal: 'box-primary', hover: 'box-primary-hover', pressed: 'box-primary', disabled: 'box-ghost' },
    text: 'onGrad',
    padding: 'md',
  });
  t.registerTheme('button', 'ghost', {
    background: { normal: 'box-ghost', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'default',
    padding: 'md',
  });
  t.registerTheme('button', 'ctrl', {
    background: { normal: 'box-chip', hover: 'box-ghost-hover', pressed: 'box-chip', disabled: 'box-chip' },
    text: 'smallPrimary',
    padding: 'sm',
  });
  t.registerTheme('button', 'link', {
    background: { normal: 'box-clear', hover: 'box-chip', pressed: 'box-clear', disabled: 'box-clear' },
    text: 'subtle',
    padding: 'xs',
  });
  t.registerTheme('button', 'install', {
    background: { normal: 'box-pill', hover: 'box-ghost-hover', pressed: 'box-pill', disabled: 'box-pill' },
    text: 'default',
    padding: 'sm',
  });
  t.validate();
  return t;
}

function registerOrbisSkins(assets: ReturnType<typeof createUIHost>['assets']): void {
  const transparent = document.createElement('canvas');
  transparent.width = 4;
  transparent.height = 4;
  assets.loadDataUrlTexture('ol:clear', transparent.toDataURL('image/png'), false);

  assets.loadDataUrlTexture(
    'ol:primary-dark',
    makeRoundedSkinDataUrl({ fillStart: '#38BDF8', fillEnd: '#6366F1', stroke: 'rgba(248,250,252,0.28)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:primary-hover-dark',
    makeRoundedSkinDataUrl({ fillStart: '#56CCF8', fillEnd: '#7B7EF8', stroke: 'rgba(248,250,252,0.52)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:primary-light',
    makeRoundedSkinDataUrl({ fillStart: '#0284C7', fillEnd: '#4F46E5', stroke: 'rgba(255,255,255,0.35)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:primary-hover-light',
    makeRoundedSkinDataUrl({ fillStart: '#0EA5E9', fillEnd: '#6366F1', stroke: 'rgba(255,255,255,0.55)', strokeWidth: 2, radius: 22 }),
    false,
  );

  assets.loadDataUrlTexture(
    'ol:ghost-dark',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(15,23,42,0.72)', stroke: 'rgba(148,163,184,0.28)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:ghost-hover-dark',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(30,41,59,0.88)', stroke: 'rgba(56,189,248,0.68)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:ghost-light',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(255,255,255,0.86)', stroke: 'rgba(15,23,42,0.16)', strokeWidth: 2, radius: 22 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:ghost-hover-light',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(241,245,249,0.96)', stroke: 'rgba(37,99,235,0.55)', strokeWidth: 2, radius: 22 }),
    false,
  );

  assets.loadDataUrlTexture(
    'ol:pill-dark',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(11,17,32,0.78)', stroke: 'rgba(56,189,248,0.38)', strokeWidth: 2, radius: 24 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:pill-light',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(255,255,255,0.90)', stroke: 'rgba(37,99,235,0.32)', strokeWidth: 2, radius: 24 }),
    false,
  );

  assets.loadDataUrlTexture(
    'ol:chip-dark',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(15,23,42,0.66)', stroke: 'rgba(148,163,184,0.22)', strokeWidth: 2, radius: 18 }),
    false,
  );
  assets.loadDataUrlTexture(
    'ol:chip-light',
    makeRoundedSkinDataUrl({ fillStart: 'rgba(255,255,255,0.84)', stroke: 'rgba(15,23,42,0.14)', strokeWidth: 2, radius: 18 }),
    false,
  );
}

/**
 * Whole-site WebGL2 renderer powered 100% by `@orbisloom/vertecs@0.2.0`:
 * - Pass 1 (`SceneHost`): S-3 3D OrbisLoom sculpture + 96 ECS entities (`InstancedEffectPool`) + live `host.swap()`
 * - Pass 2 (`UIHost`): Entire minimalist website UI rendered natively inside WebGL2 with `crispText: true`
 */
export function mountVertecsWholeSite(
  container: HTMLElement,
  initial: { lang: Lang; theme: ThemeMode },
  callbacks: VertecsSiteCallbacks,
): VertecsSiteHandle {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let lang: Lang = initial.lang;
  let themeMode: ThemeMode = initial.theme;
  let surface: SurfaceKind = 'loom';
  let copied = false;
  let copyTimer: number | null = null;
  let pulseValue = 0;
  let fps = 60;
  let disposed = false;

  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100dvh',
    display: 'block',
  });
  container.innerHTML = '';
  container.appendChild(canvas);

  // 1. ECS World & 96 orbital entities
  const game = createGame({ fixedDt: 1 / 60 });
  const orbitConfigs = [
    { radius: 2.26, tiltX: Math.PI * 0.37, tiltZ: (-35 * Math.PI) / 180, speed: 0.42 },
    { radius: 2.72, tiltX: -Math.PI * 0.31, tiltZ: 0.44, speed: -0.28 },
    { radius: 1.84, tiltX: Math.PI * 0.45, tiltZ: -0.22, speed: 0.34 },
  ];
  const snaps: EntitySnap[] = [];
  for (let i = 0; i < 96; i++) {
    const oi = i % 3;
    const cfg = orbitConfigs[oi];
    const e = game.world.createEntity(`orb-${i}`);
    e.addComponent(new Transform3D());
    e.addComponent(
      new OrbitNode({
        orbitIndex: oi,
        angle: (i / 96) * Math.PI * 2 * 3,
        speed: cfg.speed * (0.86 + ((i * 17) % 10) * 0.03),
        radius: cfg.radius + (((i * 7) % 5) - 2) * 0.04,
        tiltX: cfg.tiltX,
        tiltZ: cfg.tiltZ,
        scale: oi === 0 ? 0.052 : 0.038,
      }),
    );
    snaps.push({ x: 0, y: 0, z: 0, scale: 0.045, orbitIndex: oi });
  }

  game.commands.define({
    op: 'loom.pulse',
    summary: 'Trigger orbital energy wave',
    args: S.obj({ boost: S.num({ min: 0.1, max: 2 }) }),
    handler: ({ boost }: { boost: number }) => {
      pulseValue = Math.min(1.4, pulseValue + boost);
      return { ok: true };
    },
  });

  const tmpVec = new T.Vector3();
  const tmpEuler = new T.Euler();
  game.world.addSystem(
    defineSystem({
      name: 'OrbitalWeaveSystem',
      phase: 'physics',
      run({ world, dt }) {
        const nodes = world.query(OrbitNode);
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const ent = world.getEntity(n.entityId);
          const tr = ent?.getComponent(Transform3D);
          if (!tr) continue;
          n.angle += n.speed * (1 + pulseValue * 1.4) * dt;
          tmpVec.set(Math.cos(n.angle) * n.radius, 0, Math.sin(n.angle) * n.radius);
          tmpEuler.set(n.tiltX, 0, n.tiltZ);
          tmpVec.applyEuler(tmpEuler);
          tr.position.set(tmpVec.x, tmpVec.y, tmpVec.z);
          const s = snaps[i];
          if (s) {
            s.x = tmpVec.x;
            s.y = tmpVec.y;
            s.z = tmpVec.z;
            s.scale = n.scale;
            s.orbitIndex = n.orbitIndex;
          }
        }
        pulseValue = Math.max(0, pulseValue - dt * 1.6);
      },
    }),
  );

  // 2. SceneHost (Pass 1: 3D OrbisLoom)
  const camera = new T.PerspectiveCamera(40, 16 / 9, 0.1, 100);
  const host = createSceneHost({
    canvas,
    camera,
    rendererParams: { alpha: false, antialias: true, powerPreference: 'high-performance' },
  });
  host.renderer.setClearColor(themeMode === 'light' ? 0xf8fafc : 0x070b14, 1);
  host.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const loomPlugin = new OrbisLoomSurfacePlugin(themeMode === 'light', () => pulseValue, () => snaps);
  const wirePlugin = new WireframeSurfacePlugin(themeMode === 'light', () => pulseValue, () => snaps);
  host.use(loomPlugin);

  // 3. UIHost (Pass 2: Whole Website UI inside WebGL2!)
  const uiTheme = createOrbisUITheme(themeMode === 'light');
  const uiHost = createUIHost(game.world, container, {
    sceneHost: host,
    renderViaSceneHost: true,
    theme: uiTheme,
    designWidth: 960,
    designHeight: 400,
    crispText: true,
    domBridge: 'dispatch',
    domBridgeName: 'orbisloom-ui',
  });
  registerOrbisSkins(uiHost.assets);

  // Rasterize S-3 SVG wordmarks at 2x linear-filtered resolution for crisp WebGL2 rendering
  let wordmarkReady = false;
  const loadCrispSvgTexture = (key: string, url: string, w = 440, h = 128): Promise<void> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed) return resolve();
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx2d = c.getContext('2d')!;
        ctx2d.drawImage(img, 0, 0, w, h);
        uiHost.assets.loadDataUrlTexture(key, c.toDataURL('image/png'), false);
        resolve();
      };
      img.onerror = () => reject(new Error(`Failed to load ${url}`));
      img.src = url;
    });

  void Promise.all([
    loadCrispSvgTexture('ol:wordmark-dark', '/brand/orbisloom-wordmark-transparent-dark.svg'),
    loadCrispSvgTexture('ol:wordmark-light', '/brand/orbisloom-wordmark-transparent-light.svg'),
  ])
    .then(() => {
      if (disposed) return;
      wordmarkReady = true;
      rebuildUi();
    })
    .catch(() => { /* fallback text mark stays active */ });

  const openUrl = (href: string, sameTab = false) => {
    if (sameTab) window.location.href = href;
    else window.open(href, '_blank', 'noopener');
  };

  const triggerCopy = () => {
    navigator.clipboard?.writeText(MINIMAL_COPY[lang].installCmd);
    copied = true;
    game.commands.dispatch({ source: 'visitor:ui', op: 'loom.pulse', args: { boost: 0.7 } });
    rebuildUi();
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied = false;
      if (!disposed) rebuildUi();
    }, 1500);
  };

  const triggerSwap = () => {
    surface = surface === 'loom' ? 'wireframe' : 'loom';
    host.swap('renderer.surface', surface === 'loom' ? loomPlugin : wirePlugin);
    game.commands.dispatch({ source: 'visitor:ui', op: 'loom.pulse', args: { boost: 1.0 } });
    rebuildUi();
  };

  let mountedUi: MountedUI | null = null;
  let lastPortrait = window.innerHeight > window.innerWidth;

  const buildTree = (): UINodeDef => {
    const c = MINIMAL_COPY[lang];
    const portrait = uiHost.height > uiHost.width;
    const isLight = themeMode === 'light';
    const wordmarkKey = isLight ? 'ol:wordmark-light' : 'ol:wordmark-dark';
    const padX = portrait ? 20 : 40;
    const padY = portrait ? 18 : 24;

    const brandNode: UINodeDef = wordmarkReady
      ? {
          type: 'image',
          id: 'brand-logo',
          textureKey: wordmarkKey,
          width: portrait ? 124 : 152,
          height: portrait ? 36 : 44,
          blocksInput: false,
        }
      : {
          type: 'text',
          id: 'brand-text',
          text: 'OrbisLoom',
          theme: 'default',
          blocksInput: false,
        };

    const topBar: UINodeDef = {
      type: 'hbox',
      id: 'top-bar',
      width: 'fill',
      height: 'auto',
      anchor: { anchor: 'TOP_LEFT', offsetX: 0, offsetY: 0 },
      padding: { top: padY, right: padX, bottom: 10, left: padX },
      layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 10 },
      blocksInput: false,
      children: [
        brandNode,
        {
          type: 'hbox',
          id: 'top-controls',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: 8 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'btn-renderer',
              theme: 'ctrl',
              label: `● ${portrait ? c.rendererVertecsShort : c.rendererVertecs}`,
              padding: { top: 8, right: 12, bottom: 8, left: 12 },
              onClick: () => callbacks.onSwitchToDom(),
            },
            {
              type: 'button',
              id: 'btn-lang',
              theme: 'ctrl',
              label: lang === 'zh' ? 'EN' : '中文',
              padding: { top: 8, right: 11, bottom: 8, left: 11 },
              onClick: () => callbacks.onToggleLang(),
            },
            {
              type: 'button',
              id: 'btn-theme',
              theme: 'ctrl',
              label: isLight ? '☾' : '☀',
              padding: { top: 8, right: 11, bottom: 8, left: 11 },
              onClick: () => callbacks.onToggleTheme(),
            },
          ],
        },
      ],
    };

    const heroActions: UINodeDef = portrait
      ? {
          type: 'vbox',
          id: 'hero-actions-mobile',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'column', align: 'center', gap: 10 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'btn-bench',
              theme: 'primary',
              width: 304,
              label: c.ctaBenchShort,
              padding: { top: 12, right: 20, bottom: 12, left: 20 },
              onClick: () => openUrl(URLS.benchmarks),
            },
            {
              type: 'hbox',
              id: 'hero-actions-row2',
              width: 'auto',
              height: 'auto',
              layout: { direction: 'row', align: 'center', gap: 10 },
              blocksInput: false,
              children: [
                {
                  type: 'button',
                  id: 'btn-github',
                  theme: 'ghost',
                  width: 147,
                  label: c.ctaGithub,
                  padding: { top: 10, right: 14, bottom: 10, left: 14 },
                  onClick: () => openUrl(URLS.github),
                },
                {
                  type: 'button',
                  id: 'btn-npm',
                  theme: 'ghost',
                  width: 147,
                  label: c.ctaNpm,
                  padding: { top: 10, right: 14, bottom: 10, left: 14 },
                  onClick: () => openUrl(URLS.npm),
                },
              ],
            },
          ],
        }
      : {
          type: 'hbox',
          id: 'hero-actions-desktop',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: 12 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'btn-bench',
              theme: 'primary',
              label: c.ctaBench,
              padding: { top: 13, right: 24, bottom: 13, left: 24 },
              onClick: () => openUrl(URLS.benchmarks),
            },
            {
              type: 'button',
              id: 'btn-github',
              theme: 'ghost',
              label: c.ctaGithub,
              padding: { top: 13, right: 20, bottom: 13, left: 20 },
              onClick: () => openUrl(URLS.github),
            },
            {
              type: 'button',
              id: 'btn-npm',
              theme: 'ghost',
              label: c.ctaNpm,
              padding: { top: 13, right: 20, bottom: 13, left: 20 },
              onClick: () => openUrl(URLS.npm),
            },
          ],
        };

    const heroStack: UINodeDef = {
      type: 'vbox',
      id: 'hero-stack',
      width: 'fill',
      height: 'auto',
      anchor: { anchor: 'BOTTOM_CENTER', offsetX: 0, offsetY: portrait ? -82 : -92 },
      padding: { top: 0, right: padX, bottom: 0, left: padX },
      layout: { direction: 'column', align: 'center', gap: portrait ? 13 : 16 },
      blocksInput: false,
      children: [
        {
          type: 'text',
          id: 'eyebrow',
          theme: 'eyebrow',
          text: c.eyebrow,
          align: 'center',
          blocksInput: false,
        },
        {
          type: 'text',
          id: 'headline',
          theme: portrait ? 'heroMobile' : 'hero',
          text: c.title,
          align: 'center',
          maxWidth: portrait ? 380 : 920,
          blocksInput: false,
        },
        {
          type: 'text',
          id: 'subtitle',
          theme: portrait ? 'subMobile' : 'sub',
          text: c.subtitle,
          align: 'center',
          maxWidth: portrait ? 360 : 680,
          blocksInput: false,
        },
        {
          type: 'button',
          id: 'btn-install',
          theme: 'install',
          label: `$ ${c.installCmd}   ·   ${copied ? c.copied : c.copy}`,
          padding: { top: 10, right: 18, bottom: 10, left: 18 },
          onClick: triggerCopy,
        },
        heroActions,
      ],
    };

    const bottomBar: UINodeDef = {
      type: 'hbox',
      id: 'bottom-bar',
      width: 'fill',
      height: 'auto',
      anchor: { anchor: 'BOTTOM_LEFT', offsetX: 0, offsetY: 0 },
      padding: { top: 10, right: padX, bottom: portrait ? 18 : 22, left: padX },
      layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 10 },
      blocksInput: false,
      children: [
        {
          type: 'hbox',
          id: 'bottom-left',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: 10 },
          blocksInput: false,
          children: [
            {
              type: 'text',
              id: 'live-stats',
              theme: 'ok',
              text: portrait ? `${fps} FPS · 96 ECS` : `Vertecs WebGL2 · ${fps} FPS · 96 ECS`,
              blocksInput: false,
            },
            {
              type: 'button',
              id: 'btn-swap',
              theme: 'ctrl',
              label: surface === 'loom' ? c.swapLoom : c.swapWire,
              padding: { top: 6, right: 11, bottom: 6, left: 11 },
              onClick: triggerSwap,
            },
          ],
        },
        {
          type: 'hbox',
          id: 'bottom-right',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: portrait ? 6 : 10 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'link-orig',
              theme: 'link',
              label: c.linkOrig,
              padding: { top: 6, right: 8, bottom: 6, left: 8 },
              onClick: () => openUrl(URLS.demoOrig),
            },
            {
              type: 'button',
              id: 'link-vert',
              theme: 'link',
              label: c.linkVert,
              padding: { top: 6, right: 8, bottom: 6, left: 8 },
              onClick: () => openUrl(URLS.demoVert),
            },
            ...(portrait
              ? []
              : [
                  {
                    type: 'button' as const,
                    id: 'link-docs',
                    theme: 'link',
                    label: c.linkDocs,
                    padding: { top: 6, right: 8, bottom: 6, left: 8 },
                    onClick: () => openUrl(URLS.docs),
                  },
                ]),
          ],
        },
      ],
    };

    return {
      type: 'panel',
      id: 'site-root',
      theme: 'container',
      width: 'fill',
      height: 'fill',
      blocksInput: false,
      children: [topBar, heroStack, bottomBar],
    };
  };

  function rebuildUi(): void {
    const tree = buildTree();
    if (!mountedUi) {
      mountedUi = mountUI(uiHost.ui, tree);
    } else {
      mountedUi.update(tree);
    }
  }

  // Pointer parallax + cursor hint + background click pulse
  let pointerX = 0;
  let pointerY = 0;
  let smoothX = 0;
  let smoothY = 0;

  const syncSize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    host.renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    host.resize(w, h);
    const portrait = h > w;
    if (portrait !== lastPortrait) {
      lastPortrait = portrait;
      rebuildUi();
    }
  };
  syncSize();
  // Step once so UIHost computes logical size before mounting UI tree
  game.step(1 / 60);
  rebuildUi();

  const onPointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerX = (x / Math.max(1, rect.width) - 0.5) * 2;
    pointerY = (y / Math.max(1, rect.height) - 0.5) * 2;
    canvas.style.cursor = uiHost.blocksAt(x, y) ? 'pointer' : 'default';
  };
  const onPointerDown = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (!uiHost.blocksAt(e.clientX - rect.left, e.clientY - rect.top)) {
      game.commands.dispatch({ source: 'visitor:bg', op: 'loom.pulse', args: { boost: 0.9 } });
    }
  };

  window.addEventListener('resize', syncSize, { passive: true });
  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerdown', onPointerDown, { passive: true });

  // Animation loop
  let rafId = 0;
  let lastMs = performance.now();
  const startMs = lastMs;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let lastHudMs = lastMs;

  const tick = (nowMs: number) => {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;

    if (!reducedMotion) {
      game.step(dt);
    } else {
      game.step(0);
    }

    smoothX += (pointerX - smoothX) * 0.06;
    smoothY += (pointerY - smoothY) * 0.06;

    // Frame the 3D S-3 sculpture cleanly in the upper focal band so text below NEVER overlaps it!
    const portrait = window.innerHeight > window.innerWidth;
    const elapsedSec = (nowMs - startMs) * 0.001;
    const yaw = smoothX * 0.55 + Math.sin(elapsedSec * 0.22) * 0.14;
    const dist = portrait ? 10.6 : 9.0;
    const focusY = portrait ? -1.45 : -1.05;
    camera.position.set(Math.sin(yaw) * dist, 0.45 - smoothY * 0.75 + focusY, Math.cos(yaw) * dist);
    camera.lookAt(0, focusY, 0);

    host.renderFrame(elapsedSec, dt);

    fpsAccum += dt;
    fpsFrames++;
    if (nowMs - lastHudMs >= 800 && fpsAccum > 0) {
      const nextFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
      lastHudMs = nowMs;
      if (Math.abs(nextFps - fps) >= 2) {
        fps = nextFps;
        rebuildUi();
      }
    }

    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return {
    updateState(next) {
      const themeChanged = next.theme !== themeMode;
      lang = next.lang;
      themeMode = next.theme;
      if (themeChanged) {
        const isLight = themeMode === 'light';
        host.renderer.setClearColor(isLight ? 0xf8fafc : 0x070b14, 1);
        loomPlugin.setLight(isLight);
        wirePlugin.setLight(isLight);
        uiHost.ui.setTheme(createOrbisUITheme(isLight));
      }
      rebuildUi();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (copyTimer) clearTimeout(copyTimer);
      window.removeEventListener('resize', syncSize);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      mountedUi?.destroy();
      uiHost.dispose();
      host.dispose();
      game.destroy();
      container.innerHTML = '';
    },
  };
}
