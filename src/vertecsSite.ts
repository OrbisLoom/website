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
  Texture2D,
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

const SANS_STACK =
  '-apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

const OrbitNode = defineComponent('OrbitNode', () => ({
  orbitIndex: 0,
  angle: 0,
  speed: 0.42,
  radius: 2.15,
  tiltX: 0.42,
  tiltZ: -0.61,
  scale: 0.028,
}));

function canvasToTexture2D(canvas: HTMLCanvasElement, logicalW: number, logicalH: number): Texture2D {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return new Texture2D(tex, logicalW, logicalH);
}

/**
 * Mathematically exact CSS `border-radius: 999px` capsule texture at 2× Retina DPI.
 * Because `nineSlice == logicalH / 2` and `radius == (logicalH - 2) / 2`, horizontal
 * stretching ONLY stretches the flat middle band — zero chamfering, zero edge clipping!
 */
function makeCapsuleTexture(opts: {
  logicalW: number;
  logicalH: number;
  fillStart: string;
  fillMid?: string;
  fillEnd?: string;
  stroke?: string;
  strokeWidth?: number;
  topSheen?: string;
}): Texture2D {
  const dpr = 2;
  const w = opts.logicalW;
  const h = opts.logicalH;
  const c = document.createElement('canvas');
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const sw = opts.strokeWidth ?? 1;
  const pad = Math.max(0.75, sw * 0.5 + 0.5);
  const rw = w - pad * 2;
  const rh = h - pad * 2;
  const r = rh * 0.5;

  ctx.beginPath();
  ctx.roundRect(pad, pad, rw, rh, r);
  if (opts.fillEnd) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, opts.fillStart);
    if (opts.fillMid) g.addColorStop(0.52, opts.fillMid);
    g.addColorStop(1, opts.fillEnd);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = opts.fillStart;
  }
  ctx.fill();

  if (opts.topSheen) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad + 0.5, pad + 0.5, rw - 1, rh - 1, Math.max(1, r - 0.5));
    ctx.clip();
    const sg = ctx.createLinearGradient(0, pad, 0, pad + rh * 0.45);
    sg.addColorStop(0, opts.topSheen);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(pad, pad, rw, rh * 0.45);
    ctx.restore();
  }

  if (opts.stroke && sw > 0) {
    ctx.beginPath();
    ctx.roundRect(pad, pad, rw, rh, r);
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = sw;
    ctx.stroke();
  }

  return canvasToTexture2D(c, w, h);
}

/**
 * 2× Retina sans-serif headline matching DOM `.dom-title` 1:1 (zero serif fallback, zero overlap).
 */
function makeHeadlineTexture(
  text: string,
  fontSize: number,
  color: string,
  maxLogicalW: number,
): { tex: Texture2D; width: number; height: number } {
  const dpr = Math.min(window.devicePixelRatio || 2, 3);
  const mc = document.createElement('canvas');
  const mctx = mc.getContext('2d')!;
  let actualSize = fontSize;
  mctx.font = `700 ${actualSize}px ${SANS_STACK}`;
  const rawW = mctx.measureText(text).width;
  if (rawW > maxLogicalW) {
    actualSize = Math.max(22, Math.floor(fontSize * (maxLogicalW / rawW)));
    mctx.font = `700 ${actualSize}px ${SANS_STACK}`;
  }

  const metrics = mctx.measureText(text);
  const padX = 10;
  const padY = 6;
  const logicalW = Math.ceil(Math.min(maxLogicalW, metrics.width) + padX * 2);
  const logicalH = Math.ceil(actualSize * 1.24 + padY * 2);

  const c = document.createElement('canvas');
  c.width = Math.ceil(logicalW * dpr);
  c.height = Math.ceil(logicalH * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.font = `700 ${actualSize}px ${SANS_STACK}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, logicalW * 0.5, logicalH * 0.52);

  return {
    tex: canvasToTexture2D(c, logicalW, logicalH),
    width: logicalW,
    height: logicalH,
  };
}

// ── Studio Atmospheric Backdrop + Volumetric Halo + Anodized Satin-Glass S-3 Shaders ──
function buildBackdropShader(isLight: boolean): T.ShaderMaterial {
  return new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uBg: { value: new T.Color(isLight ? '#F8FAFC' : '#060913') },
      uGlowA: { value: new T.Color(isLight ? '#0284C7' : '#38BDF8') },
      uGlowB: { value: new T.Color(isLight ? '#4F46E5' : '#6366F1') },
      uStrength: { value: isLight ? 0.12 : 0.2 },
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
        float driftX = sin(uTime * 0.35) * 0.03;
        float driftY = cos(uTime * 0.28) * 0.02;
        vec2 pA = (vUv - vec2(0.5 + driftX, 0.62 + driftY)) * vec2(1.15, 1.35);
        vec2 pB = (vUv - vec2(0.56 - driftX, 0.54 - driftY)) * vec2(1.2, 1.4);
        float dA = exp(-dot(pA, pA) * 5.2);
        float dB = exp(-dot(pB, pB) * 4.6);
        vec3 col = uBg;
        col = mix(col, uGlowA, dA * (uStrength + uPulse * 0.09));
        col = mix(col, uGlowB, dB * (uStrength * 0.68 + uPulse * 0.06));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildSatinBrandShader(isLight: boolean, opacity = 0.96): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: T.DoubleSide,
    uniforms: {
      uC0: { value: new T.Color(isLight ? '#0284C7' : '#38BDF8') },
      uC1: { value: new T.Color(isLight ? '#2563EB' : '#5496F7') },
      uC2: { value: new T.Color(isLight ? '#4F46E5' : '#6366F1') },
      uPulse: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uLightMode: { value: isLight ? 1.0 : 0.0 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uLightMode;
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      void main() {
        float t = clamp((vLocalPos.x * 0.27 - vLocalPos.y * 0.23) + 0.5, 0.0, 1.0);
        vec3 base = t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, (t - 0.5) * 2.0);
        vec3 n = normalize(vNormalView);
        vec3 keyDir = normalize(vec3(0.45 + sin(uTime * 0.4) * 0.12, 0.72, 0.85));
        vec3 rimDir = normalize(vec3(-0.6, -0.35, 0.75));
        float diff = 0.54 + 0.46 * max(dot(n, keyDir), 0.0);
        vec3 halfV = normalize(keyDir + vec3(0.0, 0.0, 1.0));
        float spec = pow(max(dot(n, halfV), 0.0), 32.0) * (uLightMode > 0.5 ? 0.36 : 0.52);
        float fresnel = pow(1.0 - abs(n.z), 2.3);
        float backRim = max(dot(n, rimDir), 0.0) * 0.16;
        // Subtle animated energy shimmer sweeping across the sculpture
        float sweep = exp(-pow(sin(vLocalPos.x * 1.4 - uTime * 1.2 + vLocalPos.y * 0.9), 2.0) * 18.0) * 0.14;
        vec3 col = base * (diff + backRim) + vec3(0.80, 0.92, 1.0) * (spec + sweep);
        col += mix(vec3(0.24, 0.48, 0.74), vec3(0.10, 0.22, 0.48), uLightMode) * fresnel;
        col += vec3(0.22, 0.42, 0.68) * uPulse;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}

function buildCoreHaloShader(isLight: boolean): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: isLight ? T.NormalBlending : T.AdditiveBlending,
    uniforms: {
      uC0: { value: new T.Color(isLight ? '#0284C7' : '#38BDF8') },
      uC1: { value: new T.Color(isLight ? '#4F46E5' : '#6366F1') },
      uPulse: { value: 0 },
      uAlpha: { value: isLight ? 0.16 : 0.34 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uC0;
      uniform vec3 uC1;
      uniform float uPulse;
      uniform float uAlpha;
      varying vec3 vNormalView;
      void main() {
        float rim = pow(1.0 - abs(vNormalView.z), 2.8);
        vec3 col = mix(uC0, uC1, 0.45);
        gl_FragColor = vec4(col, rim * (uAlpha + uPulse * 0.25));
      }
    `,
  });
}

function syncSatinShaderTheme(mat: T.ShaderMaterial, isLight: boolean): void {
  mat.uniforms.uC0.value.set(isLight ? '#0284C7' : '#38BDF8');
  mat.uniforms.uC1.value.set(isLight ? '#2563EB' : '#5496F7');
  mat.uniforms.uC2.value.set(isLight ? '#4F46E5' : '#6366F1');
  mat.uniforms.uLightMode.value = isLight ? 1.0 : 0.0;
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
  private shockwaveRing: T.Mesh | null = null;
  private shockwaveMat: T.MeshBasicMaterial | null = null;
  private haloMat: T.ShaderMaterial | null = null;
  private bgMat: T.ShaderMaterial | null = null;
  private bgScene: T.Scene | null = null;
  private bgCam: T.OrthographicCamera | null = null;
  private dustPoints: T.Points | null = null;
  private dustMat: T.PointsMaterial | null = null;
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
    private readonly getWave: () => number,
    private readonly getEntities: () => readonly EntitySnap[],
  ) {
    this.isLight = isLight;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    for (const m of this.brandMats) syncSatinShaderTheme(m, isLight);
    if (this.tickMat) this.tickMat.color.set(isLight ? '#0F172A' : '#F8FAFC');
    if (this.wireMat) {
      this.wireMat.color.set(isLight ? '#2563EB' : '#38BDF8');
      this.wireMat.opacity = isLight ? 0.12 : 0.1;
    }
    if (this.haloMat) {
      this.haloMat.uniforms.uC0.value.set(isLight ? '#0284C7' : '#38BDF8');
      this.haloMat.uniforms.uC1.value.set(isLight ? '#4F46E5' : '#6366F1');
      this.haloMat.uniforms.uAlpha.value = isLight ? 0.16 : 0.34;
      this.haloMat.blending = isLight ? T.NormalBlending : T.AdditiveBlending;
    }
    if (this.shockwaveMat) {
      this.shockwaveMat.color.set(isLight ? '#2563EB' : '#38BDF8');
    }
    if (this.dustMat) {
      this.dustMat.color.set(isLight ? '#64748B' : '#94A3B8');
      this.dustMat.opacity = isLight ? 0.24 : 0.34;
    }
    if (this.bgMat) {
      this.bgMat.uniforms.uBg.value.set(isLight ? '#F8FAFC' : '#060913');
      this.bgMat.uniforms.uGlowA.value.set(isLight ? '#0284C7' : '#38BDF8');
      this.bgMat.uniforms.uGlowB.value.set(isLight ? '#4F46E5' : '#6366F1');
      this.bgMat.uniforms.uStrength.value = isLight ? 0.12 : 0.2;
    }
  }

  mount(ctx: SceneContext): void {
    this.bgScene = new T.Scene();
    this.bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bgGeo = new T.PlaneGeometry(2, 2);
    this.geos.push(bgGeo);
    this.bgMat = buildBackdropShader(this.isLight);
    this.bgScene.add(new T.Mesh(bgGeo, this.bgMat));

    const root = new T.Group();
    this.root = root;

    // Subtle deep-field ambient micro-dust for cinematic parallax depth
    const dustCount = 120;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = i * 2.39996;
      const rad = 3.2 + (i % 19) * 0.28;
      dustPos[i * 3] = Math.cos(a) * rad * 1.45;
      dustPos[i * 3 + 1] = ((i * 37) % 100) / 100 * 5.2 - 1.6;
      dustPos[i * 3 + 2] = -2.0 - ((i * 53) % 100) / 100 * 6.0;
    }
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
    this.geos.push(dustGeo);
    this.dustMat = new T.PointsMaterial({
      color: this.isLight ? '#64748B' : '#94A3B8',
      size: 0.036,
      transparent: true,
      opacity: this.isLight ? 0.24 : 0.34,
      depthWrite: false,
    });
    this.dustPoints = new T.Points(dustGeo, this.dustMat);
    root.add(this.dustPoints);

    // Volumetric inner Fresnel halo sphere
    const haloGeo = new T.SphereGeometry(1.36, 40, 40);
    this.geos.push(haloGeo);
    this.haloMat = buildCoreHaloShader(this.isLight);
    root.add(new T.Mesh(haloGeo, this.haloMat));

    // S-3 Planck-sliced planetary sphere
    const pivot = new T.Group();
    pivot.rotation.z = (-35 * Math.PI) / 180;
    this.spherePivot = pivot;
    root.add(pivot);

    const sliceMat = buildSatinBrandShader(this.isLight, 0.96);
    this.brandMats.push(sliceMat);

    const slices = [
      { y: 0.96, r: 0.58, tube: 0.032 },
      { y: 0.6, r: 0.94, tube: 0.04 },
      { y: 0.21, r: 1.15, tube: 0.046 },
      { y: -0.21, r: 1.15, tube: 0.046 },
      { y: -0.6, r: 0.94, tube: 0.04 },
      { y: -0.96, r: 0.58, tube: 0.032 },
    ];
    for (const s of slices) {
      const geo = new T.TorusGeometry(s.r, s.tube, 20, 108);
      geo.rotateX(Math.PI / 2);
      this.geos.push(geo);
      const m = new T.Mesh(geo, sliceMat);
      m.position.y = s.y;
      pivot.add(m);
    }

    // Crisp S-3 Quantum Tick accent arc
    const tickGeo = new T.TorusGeometry(1.09, 0.058, 20, 40, Math.PI * 0.36);
    tickGeo.rotateX(Math.PI / 2);
    this.geos.push(tickGeo);
    this.tickMat = new T.MeshBasicMaterial({ color: this.isLight ? '#0F172A' : '#F8FAFC' });
    const tick = new T.Mesh(tickGeo, this.tickMat);
    tick.position.y = 0.41;
    tick.rotation.y = 0.42;
    pivot.add(tick);

    // Delicate inner geodesic core
    const ico = new T.IcosahedronGeometry(1.03, 2);
    const wire = new T.WireframeGeometry(ico);
    ico.dispose();
    this.geos.push(wire);
    this.wireMat = new T.LineBasicMaterial({
      color: this.isLight ? '#2563EB' : '#38BDF8',
      transparent: true,
      opacity: this.isLight ? 0.12 : 0.1,
    });
    pivot.add(new T.LineSegments(wire, this.wireMat));

    // Precision -35° primary orbital ring
    const mainOrbitGeo = new T.TorusGeometry(2.14, 0.028, 20, 180);
    this.geos.push(mainOrbitGeo);
    const orbitMat = buildSatinBrandShader(this.isLight, 0.96);
    this.brandMats.push(orbitMat);
    const mainOrbit = new T.Mesh(mainOrbitGeo, orbitMat);
    mainOrbit.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(mainOrbit);

    // Hair-thin secondary harmonic ring
    const secGeo = new T.TorusGeometry(2.5, 0.01, 12, 180);
    this.geos.push(secGeo);
    const secMat = buildSatinBrandShader(this.isLight, 0.38);
    this.brandMats.push(secMat);
    const secOrbit = new T.Mesh(secGeo, secMat);
    secOrbit.rotation.set(-Math.PI * 0.31, 0.25, 0.44);
    root.add(secOrbit);

    // Click-triggered expanding quantum shockwave ring
    const waveGeo = new T.TorusGeometry(1.2, 0.014, 12, 120);
    this.geos.push(waveGeo);
    this.shockwaveMat = new T.MeshBasicMaterial({
      color: this.isLight ? '#2563EB' : '#38BDF8',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.shockwaveRing = new T.Mesh(waveGeo, this.shockwaveMat);
    this.shockwaveRing.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(this.shockwaveRing);

    // 48 precision ECS nodes orbiting tightly along the rings
    const nodeGeo = new T.SphereGeometry(1, 12, 12);
    this.geos.push(nodeGeo);
    this.nodeMat = new T.MeshBasicMaterial({ color: 0xffffff });
    this.pool = new InstancedEffectPool(root, {
      name: 'orbisloom-nodes',
      geometry: nodeGeo,
      material: this.nodeMat,
      capacity: 64,
    });

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.loom',
        render: () => {
          const prevAutoClear = ctx.renderer.autoClear;
          ctx.renderer.autoClear = false;
          ctx.renderer.clear(true, true, true);
          if (this.bgScene && this.bgCam) {
            ctx.renderer.render(this.bgScene, this.bgCam);
          }
          ctx.renderer.clearDepth();
          ctx.renderer.render(ctx.scene, ctx.camera);
          ctx.renderer.autoClear = prevAutoClear;
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    const wave = this.getWave();
    for (const m of this.brandMats) {
      m.uniforms.uPulse.value = pulse;
      m.uniforms.uTime.value = frame.timeSec;
    }
    if (this.bgMat) {
      this.bgMat.uniforms.uPulse.value = pulse;
      this.bgMat.uniforms.uTime.value = frame.timeSec;
    }
    if (this.haloMat) {
      this.haloMat.uniforms.uPulse.value = pulse;
    }
    if (this.shockwaveRing && this.shockwaveMat) {
      if (wave > 0.001) {
        const p = 1 - wave;
        const sc = 1 + p * 2.2;
        this.shockwaveRing.scale.set(sc, sc, sc);
        this.shockwaveMat.opacity = wave * 0.75;
        this.shockwaveRing.visible = true;
      } else {
        this.shockwaveRing.visible = false;
      }
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y = frame.timeSec * 0.02;
    }
    if (this.spherePivot) {
      this.spherePivot.rotation.y = frame.timeSec * 0.2;
    }
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(64, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1 + pulse * 0.55);
        this.dummy.position.set(n.x, n.y, n.z);
        this.dummy.rotation.set(0, 0, 0);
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
                : '#E2E8F0',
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
    this.bgMat?.dispose();
    this.haloMat?.dispose();
    this.shockwaveMat?.dispose();
    this.dustMat?.dispose();
    this.bgMat = null;
    this.bgScene = null;
    this.bgCam = null;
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
  private bgMat: T.ShaderMaterial | null = null;
  private bgScene: T.Scene | null = null;
  private bgCam: T.OrthographicCamera | null = null;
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
    if (this.bgMat) {
      this.bgMat.uniforms.uBg.value.set(isLight ? '#F8FAFC' : '#060913');
      this.bgMat.uniforms.uGlowA.value.set(isLight ? '#0284C7' : '#38BDF8');
      this.bgMat.uniforms.uGlowB.value.set(isLight ? '#4F46E5' : '#6366F1');
      this.bgMat.uniforms.uStrength.value = isLight ? 0.11 : 0.18;
    }
  }

  mount(ctx: SceneContext): void {
    this.bgScene = new T.Scene();
    this.bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bgGeo = new T.PlaneGeometry(2, 2);
    this.geos.push(bgGeo);
    this.bgMat = buildBackdropShader(this.isLight);
    this.bgScene.add(new T.Mesh(bgGeo, this.bgMat));

    const root = new T.Group();
    this.root = root;
    const cage = new T.Group();
    cage.rotation.z = (-35 * Math.PI) / 180;
    this.cage = cage;
    root.add(cage);

    const ico = new T.IcosahedronGeometry(1.18, 3);
    const wire = new T.WireframeGeometry(ico);
    ico.dispose();
    this.geos.push(wire);
    const matA = new T.LineBasicMaterial({ color: this.isLight ? '#0284C7' : '#38BDF8', transparent: true, opacity: 0.45 });
    this.mats.push(matA);
    cage.add(new T.LineSegments(wire, matA));

    const ring = new T.TorusGeometry(2.14, 0.08, 6, 56);
    const rWire = new T.WireframeGeometry(ring);
    ring.dispose();
    this.geos.push(rWire);
    const matB = new T.LineBasicMaterial({ color: this.isLight ? '#4F46E5' : '#818CF8', transparent: true, opacity: 0.58 });
    this.mats.push(matB);
    const ringLines = new T.LineSegments(rWire, matB);
    ringLines.rotation.set(Math.PI * 0.37, 0, (-35 * Math.PI) / 180);
    root.add(ringLines);

    const boxGeo = new T.OctahedronGeometry(1.15, 0);
    this.geos.push(boxGeo);
    const boxMat = new T.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
    this.mats.push(boxMat);
    this.pool = new InstancedEffectPool(root, {
      name: 'orbisloom-wire-nodes',
      geometry: boxGeo,
      material: boxMat,
      capacity: 64,
    });

    ctx.scene.add(root);
    ctx.pipeline.addPass(
      'opaque',
      {
        id: 'orbisloom.pass.wireframe',
        render: () => {
          const prevAutoClear = ctx.renderer.autoClear;
          ctx.renderer.autoClear = false;
          ctx.renderer.clear(true, true, true);
          if (this.bgScene && this.bgCam) {
            ctx.renderer.render(this.bgScene, this.bgCam);
          }
          ctx.renderer.clearDepth();
          ctx.renderer.render(ctx.scene, ctx.camera);
          ctx.renderer.autoClear = prevAutoClear;
        },
      },
      { owner: this.name },
    );
  }

  beforeRender(_ctx: SceneContext, frame: SceneFrameState): void {
    const pulse = this.getPulse();
    if (this.bgMat) {
      this.bgMat.uniforms.uPulse.value = pulse;
      this.bgMat.uniforms.uTime.value = frame.timeSec;
    }
    if (this.cage) this.cage.rotation.y = -frame.timeSec * 0.22;
    if (this.pool) {
      const list = this.getEntities();
      const count = Math.min(64, list.length);
      for (let i = 0; i < count; i++) {
        const n = list[i];
        const s = n.scale * (1.25 + pulse * 0.6);
        this.dummy.position.set(n.x, n.y, n.z);
        this.dummy.rotation.set(frame.timeSec * 1.1, frame.timeSec * 0.7 + i, 0);
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.mat4.copy(this.dummy.matrix);
        this.pool.setMatrixAt(i, this.mat4);
        this.color.set(n.orbitIndex === 0 ? '#38BDF8' : n.orbitIndex === 1 ? '#818CF8' : '#E2E8F0');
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
    this.bgMat?.dispose();
    this.bgMat = null;
    this.bgScene = null;
    this.bgCam = null;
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
          'ink-subtle': 0x64748b,
          'ink-on-grad': 0xffffff,
          'ink-ok': 0x059669,
        }
      : {
          'ink-primary': 0xf8fafc,
          'ink-subtle': 0x64748b,
          'ink-on-grad': 0xffffff,
          'ink-ok': 0x34d399,
        },
    fonts: {
      btn: { fontId: 'main', size: 14 },
      mono: { fontId: 'main', size: 13 },
      monoMobile: { fontId: 'main', size: 11 },
      small: { fontId: 'main', size: 12 },
    },
    spacing: { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 },
    styleBoxes: {
      'box-clear': { textureKey: 'ol:clear', nineSlice: { top: 1, right: 1, bottom: 1, left: 1 } },
      // 44px true capsule (22 + 22 == 44)
      'box-ghost': { textureKey: isLight ? 'ol:ghost-light' : 'ol:ghost-dark', nineSlice: { top: 22, right: 22, bottom: 22, left: 22 } },
      'box-ghost-hover': { textureKey: isLight ? 'ol:ghost-hover-light' : 'ol:ghost-hover-dark', nineSlice: { top: 22, right: 22, bottom: 22, left: 22 } },
      'box-primary': { textureKey: isLight ? 'ol:primary-light' : 'ol:primary-dark', nineSlice: { top: 22, right: 22, bottom: 22, left: 22 } },
      'box-primary-hover': { textureKey: isLight ? 'ol:primary-hover-light' : 'ol:primary-hover-dark', nineSlice: { top: 22, right: 22, bottom: 22, left: 22 } },
      // 36px true capsule (18 + 18 == 36)
      'box-chip': { textureKey: isLight ? 'ol:chip-light' : 'ol:chip-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
      'box-chip-hover': { textureKey: isLight ? 'ol:chip-hover-light' : 'ol:chip-hover-dark', nineSlice: { top: 18, right: 18, bottom: 18, left: 18 } },
    },
  });

  t.registerTheme('text', 'default', { font: 'btn', color: 'ink-primary' });
  t.registerTheme('text', 'mono', { font: 'mono', color: 'ink-primary' });
  t.registerTheme('text', 'monoMobile', { font: 'monoMobile', color: 'ink-primary' });
  t.registerTheme('text', 'subtle', { font: 'small', color: 'ink-subtle' });
  t.registerTheme('text', 'onGrad', { font: 'btn', color: 'ink-on-grad' });
  t.registerTheme('text', 'smallPrimary', { font: 'small', color: 'ink-primary' });
  t.registerTheme('text', 'ok', { font: 'small', color: 'ink-ok' });

  t.registerTheme('panel', 'default', { background: 'box-clear', padding: 'xs' });
  t.registerTheme('panel', 'container', { background: 'box-clear', padding: 'xs' });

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
  t.registerTheme('button', 'monoGhost', {
    background: { normal: 'box-ghost', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'mono',
    padding: 'md',
  });
  t.registerTheme('button', 'monoGhostMobile', {
    background: { normal: 'box-ghost', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'monoMobile',
    padding: 'sm',
  });
  t.registerTheme('button', 'monoCopied', {
    background: { normal: 'box-ghost-hover', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'ok',
    padding: 'md',
  });
  t.registerTheme('button', 'ctrl', {
    background: { normal: 'box-chip', hover: 'box-chip-hover', pressed: 'box-chip', disabled: 'box-chip' },
    text: 'smallPrimary',
    padding: 'sm',
  });
  t.registerTheme('button', 'link', {
    background: { normal: 'box-clear', hover: 'box-chip', pressed: 'box-clear', disabled: 'box-clear' },
    text: 'subtle',
    padding: 'xs',
  });
  t.validate();
  return t;
}

function registerOrbisSkins(assets: ReturnType<typeof createUIHost>['assets']): void {
  const clearCanvas = document.createElement('canvas');
  clearCanvas.width = 4;
  clearCanvas.height = 4;
  assets.registerTexture('ol:clear', canvasToTexture2D(clearCanvas, 4, 4));

  assets.registerTexture(
    'ol:primary-dark',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: '#38BDF8',
      fillMid: '#5496F7',
      fillEnd: '#6366F1',
      stroke: 'rgba(255,255,255,0.24)',
      topSheen: 'rgba(255,255,255,0.26)',
    }),
  );
  assets.registerTexture(
    'ol:primary-hover-dark',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: '#56CCF8',
      fillMid: '#6CA7FA',
      fillEnd: '#7B7EF8',
      stroke: 'rgba(255,255,255,0.42)',
      topSheen: 'rgba(255,255,255,0.34)',
    }),
  );
  assets.registerTexture(
    'ol:primary-light',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: '#0284C7',
      fillMid: '#2563EB',
      fillEnd: '#4F46E5',
      stroke: 'rgba(255,255,255,0.28)',
      topSheen: 'rgba(255,255,255,0.24)',
    }),
  );
  assets.registerTexture(
    'ol:primary-hover-light',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: '#0EA5E9',
      fillMid: '#3B82F6',
      fillEnd: '#6366F1',
      stroke: 'rgba(255,255,255,0.45)',
      topSheen: 'rgba(255,255,255,0.32)',
    }),
  );

  assets.registerTexture(
    'ol:ghost-dark',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: 'rgba(15,23,42,0.66)',
      stroke: 'rgba(148,163,184,0.20)',
      topSheen: 'rgba(255,255,255,0.09)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-hover-dark',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: 'rgba(30,41,59,0.86)',
      stroke: 'rgba(56,189,248,0.48)',
      topSheen: 'rgba(255,255,255,0.14)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-light',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: 'rgba(255,255,255,0.86)',
      stroke: 'rgba(15,23,42,0.11)',
      topSheen: 'rgba(255,255,255,0.9)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-hover-light',
    makeCapsuleTexture({
      logicalW: 88,
      logicalH: 44,
      fillStart: 'rgba(255,255,255,0.98)',
      stroke: 'rgba(37,99,235,0.38)',
      topSheen: 'rgba(255,255,255,0.96)',
    }),
  );

  assets.registerTexture(
    'ol:chip-dark',
    makeCapsuleTexture({
      logicalW: 72,
      logicalH: 36,
      fillStart: 'rgba(15,23,42,0.64)',
      stroke: 'rgba(148,163,184,0.18)',
      topSheen: 'rgba(255,255,255,0.08)',
    }),
  );
  assets.registerTexture(
    'ol:chip-hover-dark',
    makeCapsuleTexture({
      logicalW: 72,
      logicalH: 36,
      fillStart: 'rgba(30,41,59,0.88)',
      stroke: 'rgba(56,189,248,0.48)',
      topSheen: 'rgba(255,255,255,0.14)',
    }),
  );
  assets.registerTexture(
    'ol:chip-light',
    makeCapsuleTexture({
      logicalW: 72,
      logicalH: 36,
      fillStart: 'rgba(255,255,255,0.86)',
      stroke: 'rgba(15,23,42,0.11)',
      topSheen: 'rgba(255,255,255,0.88)',
    }),
  );
  assets.registerTexture(
    'ol:chip-hover-light',
    makeCapsuleTexture({
      logicalW: 72,
      logicalH: 36,
      fillStart: 'rgba(255,255,255,0.98)',
      stroke: 'rgba(37,99,235,0.38)',
      topSheen: 'rgba(255,255,255,0.96)',
    }),
  );
}

/**
 * Whole-site WebGL2 renderer powered 100% by `@orbisloom/vertecs@0.2.0`:
 * - 75% viewport dedicated to the tactile 3D OrbisLoom sculpture + halo + click shockwave + deep-field dust
 * - Ultra-minimalist UIHost Pass 2 matching native DOM 1:1 (1 headline + 3 tactile pills + clean edge bars)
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
  let waveValue = 0;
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

  const game = createGame({ fixedDt: 1 / 60 });
  const orbitConfigs = [
    { radius: 2.14, tiltX: Math.PI * 0.37, tiltZ: (-35 * Math.PI) / 180, speed: 0.38 },
    { radius: 2.5, tiltX: -Math.PI * 0.31, tiltZ: 0.44, speed: -0.24 },
    { radius: 1.72, tiltX: Math.PI * 0.45, tiltZ: -0.22, speed: 0.3 },
  ];
  const snaps: EntitySnap[] = [];
  for (let i = 0; i < 48; i++) {
    const oi = i % 3;
    const cfg = orbitConfigs[oi];
    const e = game.world.createEntity(`orb-${i}`);
    e.addComponent(new Transform3D());
    e.addComponent(
      new OrbitNode({
        orbitIndex: oi,
        angle: (i / 48) * Math.PI * 2 * 3,
        speed: cfg.speed * (0.9 + ((i * 13) % 7) * 0.028),
        radius: cfg.radius + (((i * 5) % 3) - 1) * 0.014,
        tiltX: cfg.tiltX,
        tiltZ: cfg.tiltZ,
        scale: oi === 0 ? 0.032 : 0.022,
      }),
    );
    snaps.push({ x: 0, y: 0, z: 0, scale: 0.026, orbitIndex: oi });
  }

  game.commands.define({
    op: 'loom.pulse',
    summary: 'Trigger orbital energy wave',
    args: S.obj({ boost: S.num({ min: 0.1, max: 2 }) }),
    handler: ({ boost }: { boost: number }) => {
      pulseValue = Math.min(1.3, pulseValue + boost);
      waveValue = 1.0;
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
          n.angle += n.speed * (1 + pulseValue * 1.25) * dt;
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
        pulseValue = Math.max(0, pulseValue - dt * 1.45);
        waveValue = Math.max(0, waveValue - dt * 0.9);
      },
    }),
  );

  const camera = new T.PerspectiveCamera(38, 16 / 9, 0.1, 100);
  const host = createSceneHost({
    canvas,
    camera,
    rendererParams: { alpha: false, antialias: true, powerPreference: 'high-performance' },
  });
  host.renderer.setClearColor(themeMode === 'light' ? 0xf8fafc : 0x060913, 1);
  host.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const loomPlugin = new OrbisLoomSurfacePlugin(
    themeMode === 'light',
    () => pulseValue,
    () => waveValue,
    () => snaps,
  );
  const wirePlugin = new WireframeSurfacePlugin(themeMode === 'light', () => pulseValue, () => snaps);
  host.use(loomPlugin);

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

  let wordmarkReady = false;
  const loadCrispSvgTexture = (key: string, url: string, logicalW = 140, logicalH = 40): Promise<void> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed) return resolve();
        const dpr = 3;
        const c = document.createElement('canvas');
        c.width = logicalW * dpr;
        c.height = logicalH * dpr;
        const ctx2d = c.getContext('2d')!;
        ctx2d.drawImage(img, 0, 0, c.width, c.height);
        uiHost.assets.registerTexture(key, canvasToTexture2D(c, logicalW, logicalH));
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
    .catch(() => {});

  let headlineCacheKey = '';
  let headlineBox = { width: 420, height: 60 };
  const ensureHeadlineTexture = (portrait: boolean): { key: string; width: number; height: number } => {
    const isLight = themeMode === 'light';
    const text = MINIMAL_COPY[lang].title;
    const maxW = portrait ? Math.max(260, uiHost.width - 36) : Math.min(820, uiHost.width - 84);
    const key = `ol:headline:${lang}:${themeMode}:${portrait ? 'p' : 'l'}:${Math.round(maxW)}`;
    if (key !== headlineCacheKey) {
      headlineCacheKey = key;
      const fontSize = portrait ? 27 : 46;
      const color = isLight ? '#0F172A' : '#F8FAFC';
      const built = makeHeadlineTexture(text, fontSize, color, maxW);
      uiHost.assets.registerTexture(key, built.tex);
      headlineBox = { width: built.width, height: built.height };
    }
    return { key, width: headlineBox.width, height: headlineBox.height };
  };

  const openUrl = (href: string) => {
    window.open(href, '_blank', 'noopener');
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
    game.commands.dispatch({ source: 'visitor:ui', op: 'loom.pulse', args: { boost: 0.9 } });
    rebuildUi();
  };

  let mountedUi: MountedUI | null = null;
  let lastPortrait = window.innerHeight > window.innerWidth;

  const buildTree = (): UINodeDef => {
    const c = MINIMAL_COPY[lang];
    const portrait = window.innerHeight > window.innerWidth;
    const isLight = themeMode === 'light';
    const wordmarkKey = isLight ? 'ol:wordmark-light' : 'ol:wordmark-dark';
    const padX = portrait ? 18 : 42;
    const padY = portrait ? 18 : 20;
    const hl = ensureHeadlineTexture(portrait);

    const brandNode: UINodeDef = wordmarkReady
      ? {
          type: 'image',
          id: 'brand-logo',
          textureKey: wordmarkKey,
          width: portrait ? 104 : 128,
          height: portrait ? 30 : 36,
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
      padding: { top: padY, right: padX, bottom: 8, left: padX },
      layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 8 },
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
              height: 36,
              label: `● ${portrait ? c.rendererVertecsShort : c.rendererVertecs}`,
              padding: { top: 0, right: portrait ? 12 : 14, bottom: 0, left: portrait ? 12 : 14 },
              onClick: () => callbacks.onSwitchToDom(),
            },
            {
              type: 'button',
              id: 'btn-lang',
              theme: 'ctrl',
              height: 36,
              label: lang === 'zh' ? 'EN' : '中文',
              padding: { top: 0, right: 13, bottom: 0, left: 13 },
              onClick: () => callbacks.onToggleLang(),
            },
            {
              type: 'button',
              id: 'btn-theme',
              theme: 'ctrl',
              width: 36,
              height: 36,
              label: isLight ? '☾' : '☀',
              padding: { top: 0, right: 0, bottom: 0, left: 0 },
              onClick: () => callbacks.onToggleTheme(),
            },
          ],
        },
      ],
    };

    const installLabel = copied ? c.copied : `$ ${c.installCmd}`;
    const installTheme = copied ? 'monoCopied' : portrait ? 'monoGhostMobile' : 'monoGhost';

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
              width: 326,
              height: 44,
              label: c.ctaBenchShort,
              padding: { top: 0, right: 20, bottom: 0, left: 20 },
              onClick: () => openUrl(URLS.benchmarks),
            },
            {
              type: 'hbox',
              id: 'hero-actions-row2',
              width: 'auto',
              height: 'auto',
              layout: { direction: 'row', align: 'center', gap: 9 },
              blocksInput: false,
              children: [
                {
                  type: 'button',
                  id: 'btn-install',
                  theme: installTheme,
                  width: 212,
                  height: 44,
                  label: installLabel,
                  padding: { top: 0, right: 10, bottom: 0, left: 10 },
                  onClick: triggerCopy,
                },
                {
                  type: 'button',
                  id: 'btn-github',
                  theme: 'ghost',
                  width: 105,
                  height: 44,
                  label: c.ctaGithub,
                  padding: { top: 0, right: 12, bottom: 0, left: 12 },
                  onClick: () => openUrl(URLS.github),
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
          layout: { direction: 'row', align: 'center', gap: 11 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'btn-bench',
              theme: 'primary',
              height: 44,
              label: c.ctaBench,
              padding: { top: 0, right: 24, bottom: 0, left: 24 },
              onClick: () => openUrl(URLS.benchmarks),
            },
            {
              type: 'button',
              id: 'btn-install',
              theme: installTheme,
              height: 44,
              label: installLabel,
              padding: { top: 0, right: 20, bottom: 0, left: 20 },
              onClick: triggerCopy,
            },
            {
              type: 'button',
              id: 'btn-github',
              theme: 'ghost',
              height: 44,
              label: c.ctaGithub,
              padding: { top: 0, right: 20, bottom: 0, left: 20 },
              onClick: () => openUrl(URLS.github),
            },
          ],
        };

    // Ultra-clean 2-element hero anchor sitting cleanly near bottom — leaves 75% of screen for 3D sculpture!
    const heroStack: UINodeDef = {
      type: 'vbox',
      id: 'hero-stack',
      width: 'fill',
      height: 'auto',
      anchor: { anchor: 'BOTTOM_CENTER', offsetX: 0, offsetY: portrait ? -80 : -86 },
      padding: { top: 0, right: padX, bottom: 0, left: padX },
      layout: { direction: 'column', align: 'center', gap: portrait ? 16 : 20 },
      blocksInput: false,
      children: [
        {
          type: 'image',
          id: 'headline-img',
          textureKey: hl.key,
          width: hl.width,
          height: hl.height,
          blocksInput: false,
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
      padding: { top: 8, right: padX, bottom: portrait ? 16 : 18, left: padX },
      layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 8 },
      blocksInput: false,
      children: [
        {
          type: 'hbox',
          id: 'bottom-left',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: portrait ? 8 : 10 },
          blocksInput: false,
          children: [
            {
              type: 'text',
              id: 'live-stats',
              theme: 'ok',
              text: portrait ? `${fps} FPS` : `Vertecs WebGL2 · ${fps} FPS`,
              blocksInput: false,
            },
            {
              type: 'button',
              id: 'btn-swap',
              theme: 'ctrl',
              height: 36,
              label: portrait
                ? surface === 'loom'
                  ? c.swapShortLoom
                  : c.swapShortWire
                : surface === 'loom'
                  ? c.swapLoom
                  : c.swapWire,
              padding: { top: 0, right: portrait ? 11 : 13, bottom: 0, left: portrait ? 11 : 13 },
              onClick: triggerSwap,
            },
          ],
        },
        {
          type: 'hbox',
          id: 'bottom-right',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: portrait ? 8 : 12 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'link-orig',
              theme: 'link',
              height: 32,
              label: portrait ? c.linkOrigShort : c.linkOrig,
              padding: { top: 0, right: 6, bottom: 0, left: 6 },
              onClick: () => openUrl(URLS.demoOrig),
            },
            {
              type: 'button',
              id: 'link-vert',
              theme: 'link',
              height: 32,
              label: portrait ? c.linkVertShort : c.linkVert,
              padding: { top: 0, right: 6, bottom: 0, left: 6 },
              onClick: () => openUrl(URLS.demoVert),
            },
            ...(portrait
              ? []
              : [
                  {
                    type: 'button' as const,
                    id: 'link-docs',
                    theme: 'link',
                    height: 32,
                    label: c.linkDocs,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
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
    game.step(0);
    const portrait = h > w;
    if (portrait !== lastPortrait) {
      lastPortrait = portrait;
      headlineCacheKey = '';
      rebuildUi();
    }
  };
  syncSize();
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

    // Give the S-3 sculpture heroic scale in the vast upper 72% space — zero overlap with the bottom UI anchor!
    const portrait = window.innerHeight > window.innerWidth;
    const elapsedSec = (nowMs - startMs) * 0.001;
    const yaw = smoothX * 0.48 + Math.sin(elapsedSec * 0.22) * 0.14;
    const dist = portrait ? 14.4 : 9.4;
    const focusY = portrait ? -1.55 : -0.82;
    camera.position.set(Math.sin(yaw) * dist, 0.32 - smoothY * 0.55 + focusY, Math.cos(yaw) * dist);
    camera.lookAt(0, focusY, 0);

    host.renderFrame(elapsedSec, dt);

    fpsAccum += dt;
    fpsFrames++;
    if (nowMs - lastHudMs >= 900 && fpsAccum > 0) {
      const nextFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
      lastHudMs = nowMs;
      if (Math.abs(nextFps - fps) >= 3) {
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
        host.renderer.setClearColor(isLight ? 0xf8fafc : 0x060913, 1);
        loomPlugin.setLight(isLight);
        wirePlugin.setLight(isLight);
        uiHost.ui.setTheme(createOrbisUITheme(isLight));
      }
      headlineCacheKey = '';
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
