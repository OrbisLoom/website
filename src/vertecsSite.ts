import * as T from 'three';
import {
  createGame,
  defineSystem,
  S,
  createSceneHost,
  createUIHost,
  mountUI,
  Texture2D,
  Theme,
  type MountedUI,
  type UINodeDef,
} from '@orbisloom/vertecs';
import {
  MINIMAL_COPY,
  URLS,
  isLightStyle,
  type ArtStyle,
  type Lang,
} from './copy';
import {
  ObsidianAstrolabePlugin,
  PorcelainGlassPlugin,
  SilkLoomPlugin,
  buildStudioEnvironment,
} from './studioPlugins';

export interface VertecsSiteCallbacks {
  readonly onSwitchToDom: () => void;
  readonly onToggleLang: () => void;
  readonly onSelectStyle: (style: ArtStyle) => void;
}

export interface VertecsSiteHandle {
  updateState(next: { lang: Lang; style: ArtStyle }): void;
  dispose(): void;
}

const SANS_STACK =
  '-apple-system, BlinkMacSystemFont, "Inter", "SF Pro Display", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';

function canvasToTexture2D(canvas: HTMLCanvasElement, logicalW: number, logicalH: number): Texture2D {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return new Texture2D(tex, logicalW, logicalH);
}

function makeRoundedBoxTexture(opts: {
  logicalW: number;
  logicalH: number;
  radius: number;
  fill: string;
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
  const r = Math.min(opts.radius, rw * 0.5, rh * 0.5);

  ctx.beginPath();
  ctx.roundRect(pad, pad, rw, rh, r);
  ctx.fillStyle = opts.fill;
  ctx.fill();

  if (opts.topSheen) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad + 0.5, pad + 0.5, rw - 1, rh - 1, Math.max(1, r - 0.5));
    ctx.clip();
    const sg = ctx.createLinearGradient(0, pad, 0, pad + rh * 0.36);
    sg.addColorStop(0, opts.topSheen);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(pad, pad, rw, rh * 0.36);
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

function makeCapsuleTexture(opts: {
  logicalW: number;
  logicalH: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  topSheen?: string;
}): Texture2D {
  return makeRoundedBoxTexture({ ...opts, radius: opts.logicalH * 0.5 });
}

function makeBrandLockupTexture(isLight: boolean): { tex: Texture2D; width: number; height: number } {
  const logicalW = 136;
  const logicalH = 30;
  const dpr = 3;
  const c = document.createElement('canvas');
  c.width = logicalW * dpr;
  c.height = logicalH * dpr;
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);

  const ink = isLight ? '#0B0C0F' : '#F4F5F7';
  const muted = isLight ? 'rgba(11,12,15,0.45)' : 'rgba(244,245,247,0.5)';

  ctx.save();
  ctx.translate(14, 15);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate((-35 * Math.PI) / 180);
  ctx.strokeStyle = muted;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12.2, 4.1, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(11.4, -1.2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `500 15.5px ${SANS_STACK}`;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.fillText('OrbisLoom', 34, 15.5);

  return { tex: canvasToTexture2D(c, logicalW, logicalH), width: logicalW, height: logicalH };
}

function makeHeadlineTexture(
  text: string,
  fontSize: number,
  color: string,
  maxLogicalW: number,
  align: 'left' | 'center',
): { tex: Texture2D; width: number; height: number } {
  const dpr = Math.min(window.devicePixelRatio || 2, 3);
  const mc = document.createElement('canvas');
  const mctx = mc.getContext('2d')!;
  let actualSize = fontSize;
  mctx.font = `500 ${actualSize}px ${SANS_STACK}`;
  const rawW = mctx.measureText(text).width;
  if (rawW > maxLogicalW) {
    actualSize = Math.max(21, Math.floor(fontSize * (maxLogicalW / rawW)));
    mctx.font = `500 ${actualSize}px ${SANS_STACK}`;
  }

  const metrics = mctx.measureText(text);
  const padX = align === 'center' ? 8 : 2;
  const padY = 4;
  const logicalW = Math.ceil(Math.min(maxLogicalW, metrics.width) + padX * 2);
  const logicalH = Math.ceil(actualSize * 1.2 + padY * 2);

  const c = document.createElement('canvas');
  c.width = Math.ceil(logicalW * dpr);
  c.height = Math.ceil(logicalH * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.font = `500 ${actualSize}px ${SANS_STACK}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, align === 'center' ? logicalW * 0.5 : padX, logicalH * 0.52);

  return { tex: canvasToTexture2D(c, logicalW, logicalH), width: logicalW, height: logicalH };
}

function createGalleryUITheme(isLight: boolean): Theme {
  const t = new Theme({
    colors: isLight
      ? {
          'ink-primary': 0x0b0c0f,
          'ink-on-solid': 0xffffff,
          'ink-muted': 0x525866,
          'ink-subtle': 0x6b7280,
          'ink-ok': 0x059669,
          'ink-accent': 0x0284c7,
        }
      : {
          'ink-primary': 0xf4f5f7,
          'ink-on-solid': 0x07080b,
          'ink-muted': 0x9ca3af,
          'ink-subtle': 0x6b7280,
          'ink-ok': 0x34d399,
          'ink-accent': 0x7dd3fc,
        },
    fonts: {
      btn: { fontId: 'main', size: 13 },
      tileTitle: { fontId: 'main', size: 14 },
      mono: { fontId: 'main', size: 12 },
      monoMobile: { fontId: 'main', size: 11 },
      small: { fontId: 'main', size: 12 },
      micro: { fontId: 'main', size: 11 },
    },
    spacing: { xs: 4, sm: 8, md: 14, lg: 20, xl: 28 },
    styleBoxes: {
      'box-clear': { textureKey: 'ol:clear', nineSlice: { top: 1, right: 1, bottom: 1, left: 1 } },
      'box-scrim': { textureKey: isLight ? 'ol:scrim-light' : 'ol:scrim-dark', nineSlice: { top: 2, right: 2, bottom: 2, left: 2 } },
      'box-drawer': { textureKey: isLight ? 'ol:drawer-light' : 'ol:drawer-dark', nineSlice: { top: 22, right: 22, bottom: 22, left: 22 } },
      'box-tile': { textureKey: isLight ? 'ol:tile-light' : 'ol:tile-dark', nineSlice: { top: 14, right: 14, bottom: 14, left: 14 } },
      'box-solid': { textureKey: isLight ? 'ol:solid-light' : 'ol:solid-dark', nineSlice: { top: 21, right: 21, bottom: 21, left: 21 } },
      'box-solid-hover': { textureKey: isLight ? 'ol:solid-hover-light' : 'ol:solid-hover-dark', nineSlice: { top: 21, right: 21, bottom: 21, left: 21 } },
      'box-ghost': { textureKey: isLight ? 'ol:ghost-light' : 'ol:ghost-dark', nineSlice: { top: 21, right: 21, bottom: 21, left: 21 } },
      'box-ghost-hover': { textureKey: isLight ? 'ol:ghost-hover-light' : 'ol:ghost-hover-dark', nineSlice: { top: 21, right: 21, bottom: 21, left: 21 } },
      'box-chip': { textureKey: isLight ? 'ol:chip-light' : 'ol:chip-dark', nineSlice: { top: 17, right: 17, bottom: 17, left: 17 } },
      'box-chip-hover': { textureKey: isLight ? 'ol:chip-hover-light' : 'ol:chip-hover-dark', nineSlice: { top: 17, right: 17, bottom: 17, left: 17 } },
      'box-seg-active': { textureKey: isLight ? 'ol:seg-active-light' : 'ol:seg-active-dark', nineSlice: { top: 15, right: 15, bottom: 15, left: 15 } },
      'box-seg-shell': { textureKey: isLight ? 'ol:seg-shell-light' : 'ol:seg-shell-dark', nineSlice: { top: 19, right: 19, bottom: 19, left: 19 } },
    },
  });

  t.registerTheme('text', 'default', { font: 'btn', color: 'ink-primary' });
  t.registerTheme('text', 'tileTitle', { font: 'tileTitle', color: 'ink-primary' });
  t.registerTheme('text', 'mono', { font: 'mono', color: 'ink-primary' });
  t.registerTheme('text', 'monoMobile', { font: 'monoMobile', color: 'ink-primary' });
  t.registerTheme('text', 'subtle', { font: 'small', color: 'ink-subtle' });
  t.registerTheme('text', 'muted', { font: 'micro', color: 'ink-muted' });
  t.registerTheme('text', 'accent', { font: 'micro', color: 'ink-accent' });
  t.registerTheme('text', 'onSolid', { font: 'btn', color: 'ink-on-solid' });
  t.registerTheme('text', 'smallPrimary', { font: 'small', color: 'ink-primary' });
  t.registerTheme('text', 'smallOnSolid', { font: 'small', color: 'ink-on-solid' });
  t.registerTheme('text', 'ok', { font: 'small', color: 'ink-ok' });

  t.registerTheme('panel', 'default', { background: 'box-clear', padding: 'xs' });
  t.registerTheme('panel', 'container', { background: 'box-clear', padding: 'xs' });
  t.registerTheme('panel', 'scrim', { background: 'box-scrim', padding: 'md' });
  t.registerTheme('panel', 'drawer', { background: 'box-drawer', padding: 'lg' });
  t.registerTheme('panel', 'tile', { background: 'box-tile', padding: 'md' });
  t.registerTheme('panel', 'segShell', { background: 'box-seg-shell', padding: 'xs' });

  t.registerTheme('button', 'default', {
    background: { normal: 'box-ghost', hover: 'box-ghost-hover', pressed: 'box-ghost', disabled: 'box-ghost' },
    text: 'default',
    padding: 'md',
  });
  t.registerTheme('button', 'primary', {
    background: { normal: 'box-solid', hover: 'box-solid-hover', pressed: 'box-solid', disabled: 'box-ghost' },
    text: 'onSolid',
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
  t.registerTheme('button', 'segActive', {
    background: { normal: 'box-seg-active', hover: 'box-seg-active', pressed: 'box-seg-active', disabled: 'box-seg-active' },
    text: 'smallOnSolid',
    padding: 'sm',
  });
  t.registerTheme('button', 'segIdle', {
    background: { normal: 'box-clear', hover: 'box-chip-hover', pressed: 'box-clear', disabled: 'box-clear' },
    text: 'subtle',
    padding: 'sm',
  });
  t.registerTheme('button', 'link', {
    background: { normal: 'box-clear', hover: 'box-chip-hover', pressed: 'box-clear', disabled: 'box-clear' },
    text: 'subtle',
    padding: 'xs',
  });
  t.validate();
  return t;
}

function registerGallerySkins(assets: ReturnType<typeof createUIHost>['assets']): void {
  const clearCanvas = document.createElement('canvas');
  clearCanvas.width = 4;
  clearCanvas.height = 4;
  assets.registerTexture('ol:clear', canvasToTexture2D(clearCanvas, 4, 4));

  assets.registerTexture(
    'ol:scrim-dark',
    makeRoundedBoxTexture({ logicalW: 16, logicalH: 16, radius: 0, fill: 'rgba(4,5,9,0.68)', strokeWidth: 0 }),
  );
  assets.registerTexture(
    'ol:scrim-light',
    makeRoundedBoxTexture({ logicalW: 16, logicalH: 16, radius: 0, fill: 'rgba(244,245,247,0.72)', strokeWidth: 0 }),
  );
  assets.registerTexture(
    'ol:drawer-dark',
    makeRoundedBoxTexture({
      logicalW: 64,
      logicalH: 64,
      radius: 20,
      fill: 'rgba(11,13,20,0.95)',
      stroke: 'rgba(255,255,255,0.14)',
    }),
  );
  assets.registerTexture(
    'ol:drawer-light',
    makeRoundedBoxTexture({
      logicalW: 64,
      logicalH: 64,
      radius: 20,
      fill: 'rgba(255,255,255,0.96)',
      stroke: 'rgba(11,12,15,0.12)',
    }),
  );
  assets.registerTexture(
    'ol:tile-dark',
    makeRoundedBoxTexture({
      logicalW: 48,
      logicalH: 48,
      radius: 13,
      fill: 'rgba(255,255,255,0.035)',
      stroke: 'rgba(255,255,255,0.10)',
    }),
  );
  assets.registerTexture(
    'ol:tile-light',
    makeRoundedBoxTexture({
      logicalW: 48,
      logicalH: 48,
      radius: 13,
      fill: 'rgba(11,12,15,0.028)',
      stroke: 'rgba(11,12,15,0.09)',
    }),
  );

  assets.registerTexture('ol:brand-dark', makeBrandLockupTexture(false).tex);
  assets.registerTexture('ol:brand-light', makeBrandLockupTexture(true).tex);

  assets.registerTexture(
    'ol:solid-dark',
    makeCapsuleTexture({ logicalW: 84, logicalH: 42, fill: '#F4F5F7', stroke: 'rgba(255,255,255,0.9)' }),
  );
  assets.registerTexture(
    'ol:solid-hover-dark',
    makeCapsuleTexture({ logicalW: 84, logicalH: 42, fill: '#FFFFFF', stroke: '#FFFFFF' }),
  );
  assets.registerTexture(
    'ol:solid-light',
    makeCapsuleTexture({ logicalW: 84, logicalH: 42, fill: '#0B0C0F', stroke: '#0B0C0F' }),
  );
  assets.registerTexture(
    'ol:solid-hover-light',
    makeCapsuleTexture({ logicalW: 84, logicalH: 42, fill: '#1F242D', stroke: '#1F242D' }),
  );

  assets.registerTexture(
    'ol:ghost-dark',
    makeCapsuleTexture({
      logicalW: 84,
      logicalH: 42,
      fill: 'rgba(255,255,255,0.04)',
      stroke: 'rgba(255,255,255,0.14)',
      topSheen: 'rgba(255,255,255,0.06)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-hover-dark',
    makeCapsuleTexture({
      logicalW: 84,
      logicalH: 42,
      fill: 'rgba(255,255,255,0.10)',
      stroke: 'rgba(255,255,255,0.28)',
      topSheen: 'rgba(255,255,255,0.10)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-light',
    makeCapsuleTexture({
      logicalW: 84,
      logicalH: 42,
      fill: 'rgba(255,255,255,0.72)',
      stroke: 'rgba(11,12,15,0.12)',
      topSheen: 'rgba(255,255,255,0.9)',
    }),
  );
  assets.registerTexture(
    'ol:ghost-hover-light',
    makeCapsuleTexture({
      logicalW: 84,
      logicalH: 42,
      fill: 'rgba(255,255,255,0.96)',
      stroke: 'rgba(11,12,15,0.26)',
      topSheen: 'rgba(255,255,255,1.0)',
    }),
  );

  assets.registerTexture(
    'ol:chip-dark',
    makeCapsuleTexture({
      logicalW: 68,
      logicalH: 34,
      fill: 'rgba(255,255,255,0.04)',
      stroke: 'rgba(255,255,255,0.13)',
    }),
  );
  assets.registerTexture(
    'ol:chip-hover-dark',
    makeCapsuleTexture({
      logicalW: 68,
      logicalH: 34,
      fill: 'rgba(255,255,255,0.10)',
      stroke: 'rgba(255,255,255,0.26)',
    }),
  );
  assets.registerTexture(
    'ol:chip-light',
    makeCapsuleTexture({
      logicalW: 68,
      logicalH: 34,
      fill: 'rgba(255,255,255,0.72)',
      stroke: 'rgba(11,12,15,0.11)',
    }),
  );
  assets.registerTexture(
    'ol:chip-hover-light',
    makeCapsuleTexture({
      logicalW: 68,
      logicalH: 34,
      fill: 'rgba(255,255,255,0.96)',
      stroke: 'rgba(11,12,15,0.24)',
    }),
  );

  assets.registerTexture(
    'ol:seg-shell-dark',
    makeCapsuleTexture({
      logicalW: 76,
      logicalH: 38,
      fill: 'rgba(255,255,255,0.04)',
      stroke: 'rgba(255,255,255,0.12)',
    }),
  );
  assets.registerTexture(
    'ol:seg-shell-light',
    makeCapsuleTexture({
      logicalW: 76,
      logicalH: 38,
      fill: 'rgba(11,12,15,0.04)',
      stroke: 'rgba(11,12,15,0.10)',
    }),
  );
  assets.registerTexture(
    'ol:seg-active-dark',
    makeCapsuleTexture({ logicalW: 60, logicalH: 30, fill: '#F4F5F7' }),
  );
  assets.registerTexture(
    'ol:seg-active-light',
    makeCapsuleTexture({ logicalW: 60, logicalH: 30, fill: '#0B0C0F' }),
  );
}

/**
 * Whole-site WebGL2 Architectural Gallery powered by `@orbisloom/vertecs@0.3.0`:
 * - Live transactional `host.swap('renderer.surface', ...)` across 3 CAD studio installations
 * - Route A Quasi-DOM UI Engine (`flexGrow`, `%` sizing, `minColWidth` Grid, `overflow: 'hidden'`
 *   WebGL Scissor clipping, built-in `scrollbar`, and `maxLines`/`ellipsis` text clamping)
 */
export function mountVertecsWholeSite(
  container: HTMLElement,
  initial: { lang: Lang; style: ArtStyle },
  callbacks: VertecsSiteCallbacks,
): VertecsSiteHandle {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let lang: Lang = initial.lang;
  let style: ArtStyle = initial.style;
  let specsOpen = false;
  let copied = false;
  let copyTimer: number | null = null;
  let pulseTarget = 0;
  let pulseValue = 0;
  let waveValue = 0;
  let fps = 60;
  let disposed = false;

  const pointer = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };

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
  game.commands.define({
    op: 'loom.pulse',
    summary: 'Trigger studio pulse ripple',
    args: S.obj({ boost: S.num({ min: 0.1, max: 2 }) }),
    handler: ({ boost }: { boost: number }) => {
      pulseTarget = Math.min(1.0, pulseTarget + boost);
      waveValue = 1.0;
      return { ok: true };
    },
  });

  game.world.addSystem(
    defineSystem({
      name: 'PulseDecaySystem',
      phase: 'physics',
      run({ dt }) {
        pulseTarget = Math.max(0, pulseTarget - dt * 1.15);
        pulseValue += (pulseTarget - pulseValue) * Math.min(1, dt * 6.5);
        waveValue = Math.max(0, waveValue - dt * 0.72);
      },
    }),
  );

  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 100);
  const host = createSceneHost({
    canvas,
    camera,
    rendererParams: { alpha: false, antialias: true, powerPreference: 'high-performance' },
  });
  host.renderer.toneMapping = T.ACESFilmicToneMapping;
  host.renderer.toneMappingExposure = 1.12;
  host.renderer.setClearColor(isLightStyle(style) ? 0xf4f5f7 : 0x050609, 1);
  host.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  let cachedDarkEnv: T.Texture | null = null;
  let cachedLightEnv: T.Texture | null = null;
  const getCachedEnv = (isLight: boolean): T.Texture => {
    if (isLight) {
      if (!cachedLightEnv) cachedLightEnv = buildStudioEnvironment(host.renderer, true);
      return cachedLightEnv;
    }
    if (!cachedDarkEnv) cachedDarkEnv = buildStudioEnvironment(host.renderer, false);
    return cachedDarkEnv;
  };

  const plugins: Record<ArtStyle, ObsidianAstrolabePlugin | SilkLoomPlugin | PorcelainGlassPlugin> = {
    obsidian: new ObsidianAstrolabePlugin(() => pulseValue, () => waveValue, getCachedEnv),
    silk: new SilkLoomPlugin(() => pulseValue, () => smooth, getCachedEnv),
    porcelain: new PorcelainGlassPlugin(() => pulseValue, getCachedEnv),
  };
  host.use(plugins[style]);

  const uiHost = createUIHost(game.world, container, {
    sceneHost: host,
    renderViaSceneHost: true,
    theme: createGalleryUITheme(isLightStyle(style)),
    designWidth: 960,
    designHeight: 400,
    crispText: true,
    domBridge: 'dispatch',
    domBridgeName: 'orbisloom-ui',
  });
  registerGallerySkins(uiHost.assets);

  let headlineCacheKey = '';
  let headlineBox = { width: 380, height: 48 };
  const ensureHeadlineTexture = (portrait: boolean): { key: string; width: number; height: number } => {
    const isLight = isLightStyle(style);
    const text = MINIMAL_COPY[lang].title;
    const maxW = portrait ? Math.max(260, uiHost.width - 40) : Math.min(540, uiHost.width * 0.48);
    const key = `ol:hl:${lang}:${isLight ? 'l' : 'd'}:${portrait ? 'p' : 'w'}:${Math.round(maxW)}`;
    if (key !== headlineCacheKey) {
      headlineCacheKey = key;
      const fontSize = portrait ? 26 : 36;
      const color = isLight ? '#0B0C0F' : '#F4F5F7';
      const built = makeHeadlineTexture(text, fontSize, color, maxW, portrait ? 'center' : 'left');
      uiHost.assets.registerTexture(key, built.tex);
      headlineBox = { width: built.width, height: built.height };
    }
    return { key, width: headlineBox.width, height: headlineBox.height };
  };

  const openUrl = (href: string) => window.open(href, '_blank', 'noopener');

  const toggleSpecs = (open?: boolean) => {
    specsOpen = open ?? !specsOpen;
    rebuildUi();
  };

  const triggerCopy = () => {
    navigator.clipboard?.writeText(MINIMAL_COPY[lang].installCmd);
    copied = true;
    rebuildUi();
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copied = false;
      if (!disposed) rebuildUi();
    }, 1500);
  };

  let mountedUi: MountedUI | null = null;
  let lastPortrait = window.innerHeight > window.innerWidth;

  const buildStyleSwitcher = (portrait: boolean): UINodeDef => {
    const c = MINIMAL_COPY[lang];
    const items: Array<{ id: ArtStyle; label: string }> = [
      { id: 'obsidian', label: portrait ? c.styleObsidianShort : c.styleObsidian },
      { id: 'silk', label: portrait ? c.styleSilkShort : c.styleSilk },
      { id: 'porcelain', label: portrait ? c.stylePorcelainShort : c.stylePorcelain },
    ];
    return {
      type: 'panel',
      id: 'style-switcher',
      theme: 'segShell',
      width: 'auto',
      height: 38,
      padding: { top: 4, right: 4, bottom: 4, left: 4 },
      layout: { direction: 'row', align: 'center', gap: 3 },
      blocksInput: false,
      children: items.map((item) => ({
        type: 'button' as const,
        id: `btn-style-${item.id}`,
        theme: style === item.id ? 'segActive' : 'segIdle',
        height: 30,
        label: item.label,
        padding: { top: 0, right: portrait ? 13 : 14, bottom: 0, left: portrait ? 13 : 14 },
        onClick: () => callbacks.onSelectStyle(item.id),
      })),
    };
  };

  /**
   * Architectural Spec Sheet Overlay — directly powered by Vertecs 0.3 Route A Quasi-DOM UI:
   * - Percentage width (`'92%'`) + `max: { w: 700 }`
   * - Responsive `minColWidth` Grid (`minColWidth: 186` desktop / `140` mobile)
   * - `overflow: 'hidden'` WebGL Scissor clipping + `scroll: 'y'` with built-in `scrollbar: true`
   * - `maxLines` + `ellipsis: true` multi-line clamping + `flexGrow` footer actions
   */
  const buildSpecsOverlay = (portrait: boolean): UINodeDef => {
    const c = MINIMAL_COPY[lang];
    const scrollMaxH = portrait ? Math.max(260, Math.round(uiHost.height * 0.56)) : Math.min(360, Math.round(uiHost.height * 0.54));

    return {
      type: 'panel',
      id: 'specs-scrim',
      theme: 'scrim',
      layer: 'popup',
      width: 'fill',
      height: 'fill',
      layout: { direction: 'column', justify: 'center', align: 'center' },
      interactive: true,
      blocksInput: true,
      onClick: () => toggleSpecs(false),
      children: [
        {
          type: 'panel',
          id: 'specs-card',
          theme: 'drawer',
          width: '92%',
          max: { w: 700 },
          height: 'auto',
          padding: { top: portrait ? 18 : 22, right: portrait ? 16 : 24, bottom: portrait ? 18 : 22, left: portrait ? 16 : 24 },
          layout: { direction: 'column', align: 'stretch', gap: 14 },
          blocksInput: true,
          children: [
            {
              type: 'hbox',
              id: 'specs-head',
              width: 'fill',
              height: 'auto',
              layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 10 },
              blocksInput: false,
              children: [
                {
                  type: 'vbox',
                  id: 'specs-head-text',
                  width: 'fill',
                  flexGrow: 1,
                  flexShrink: 1,
                  min: { w: 120 },
                  height: 'auto',
                  layout: { direction: 'column', align: 'stretch', gap: 4 },
                  blocksInput: false,
                  children: [
                    {
                      type: 'text',
                      id: 'specs-title',
                      theme: 'default',
                      width: 'fill',
                      text: c.specsHeader,
                      maxLines: 1,
                      ellipsis: true,
                      blocksInput: false,
                    },
                    {
                      type: 'text',
                      id: 'specs-sub',
                      theme: 'muted',
                      width: 'fill',
                      text: c.specsSub,
                      maxLines: 1,
                      ellipsis: true,
                      blocksInput: false,
                    },
                  ],
                },
                {
                  type: 'button',
                  id: 'btn-specs-close',
                  theme: 'ctrl',
                  height: 34,
                  flexShrink: 0,
                  alignSelf: 'center',
                  label: c.specsClose,
                  padding: { top: 0, right: 12, bottom: 0, left: 12 },
                  onClick: () => toggleSpecs(false),
                },
              ],
            },
            {
              type: 'vbox',
              id: 'specs-scroll',
              width: 'fill',
              height: 'auto',
              max: { h: scrollMaxH },
              overflow: 'hidden',
              scroll: 'y',
              scrollbar: true,
              padding: { top: 2, right: 10, bottom: 4, left: 2 },
              layout: {
                direction: 'row',
                minColWidth: portrait ? 136 : 190,
                gap: 10,
                crossGap: 10,
              },
              children: c.specsTiles.map((tile) => ({
                type: 'panel' as const,
                id: `spec-tile-${tile.index}`,
                theme: 'tile',
                width: 'fill',
                height: 'auto',
                padding: { top: 13, right: 14, bottom: 13, left: 14 },
                layout: { direction: 'column', align: 'stretch', gap: 6 },
                blocksInput: false,
                children: [
                  {
                    type: 'hbox',
                    id: `spec-row-${tile.index}`,
                    width: 'fill',
                    height: 'auto',
                    layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 6 },
                    blocksInput: false,
                    children: [
                      {
                        type: 'text',
                        id: `spec-idx-${tile.index}`,
                        theme: 'muted',
                        text: tile.index,
                        blocksInput: false,
                      },
                      {
                        type: 'text',
                        id: `spec-metric-${tile.index}`,
                        theme: 'accent',
                        text: tile.metric,
                        maxLines: 1,
                        ellipsis: true,
                        blocksInput: false,
                      },
                    ],
                  },
                  {
                    type: 'text',
                    id: `spec-name-${tile.index}`,
                    theme: 'tileTitle',
                    width: 'fill',
                    text: tile.title,
                    maxLines: 1,
                    ellipsis: true,
                    blocksInput: false,
                  },
                  {
                    type: 'text',
                    id: `spec-desc-${tile.index}`,
                    theme: 'subtle',
                    width: 'fill',
                    text: tile.desc,
                    maxLines: 2,
                    ellipsis: true,
                    blocksInput: false,
                  },
                ],
              })),
            },
            {
              type: 'hbox',
              id: 'specs-actions',
              width: 'fill',
              height: 'auto',
              layout: { direction: 'row', align: 'center', gap: 9 },
              blocksInput: false,
              children: [
                {
                  type: 'button',
                  id: 'btn-specs-bench',
                  theme: 'primary',
                  width: 'fill',
                  flexGrow: portrait ? 1.75 : 1.2,
                  height: 40,
                  label: portrait ? c.ctaBenchShort : c.ctaBench,
                  padding: { top: 0, right: portrait ? 10 : 14, bottom: 0, left: portrait ? 10 : 14 },
                  onClick: () => openUrl(URLS.benchmarks),
                },
                {
                  type: 'button',
                  id: 'btn-specs-docs',
                  theme: 'ghost',
                  width: 'fill',
                  flexGrow: 1,
                  height: 40,
                  label: `${c.linkDocs}  ↗`,
                  padding: { top: 0, right: portrait ? 10 : 14, bottom: 0, left: portrait ? 10 : 14 },
                  onClick: () => openUrl(URLS.docs),
                },
              ],
            },
          ],
        },
      ],
    };
  };

  const buildTree = (): UINodeDef => {
    const c = MINIMAL_COPY[lang];
    const portrait = window.innerHeight > window.innerWidth;
    const isLight = isLightStyle(style);
    const padX = portrait ? 20 : 44;
    const padY = portrait ? 18 : 24;
    const hl = ensureHeadlineTexture(portrait);

    const topBar: UINodeDef = {
      type: 'hbox',
      id: 'top-bar',
      width: 'fill',
      height: 'auto',
      anchor: { anchor: 'TOP_LEFT', offsetX: 0, offsetY: 0 },
      padding: { top: padY, right: padX, bottom: 8, left: padX },
      layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 12 },
      blocksInput: false,
      children: [
        {
          type: 'image',
          id: 'brand-lockup',
          textureKey: isLight ? 'ol:brand-light' : 'ol:brand-dark',
          width: portrait ? 120 : 136,
          height: portrait ? 26 : 30,
          fit: 'contain',
          blocksInput: false,
        },
        ...(portrait ? [] : [buildStyleSwitcher(false)]),
        {
          type: 'hbox',
          id: 'top-controls',
          width: 'auto',
          height: 'auto',
          layout: { direction: 'row', align: 'center', gap: 7 },
          blocksInput: false,
          children: [
            {
              type: 'button',
              id: 'btn-renderer',
              theme: 'ctrl',
              height: 34,
              label: `● ${c.rendererVertecs}`,
              padding: { top: 0, right: 12, bottom: 0, left: 12 },
              onClick: () => callbacks.onSwitchToDom(),
            },
            {
              type: 'button',
              id: 'btn-lang',
              theme: 'ctrl',
              height: 34,
              label: lang === 'zh' ? 'EN' : '中文',
              padding: { top: 0, right: 12, bottom: 0, left: 12 },
              onClick: () => callbacks.onToggleLang(),
            },
          ],
        },
      ],
    };

    const installLabel = copied ? c.copied : `$ ${c.installCmd}`;
    const installTheme = copied ? 'monoCopied' : portrait ? 'monoGhostMobile' : 'monoGhost';

    const baseChildren: UINodeDef[] = [topBar];

    if (portrait) {
      // Uses Vertecs 0.3 `width: '100%'` + `max: { w: 326 }` + weighted `flexGrow` (1.95 : 1)
      baseChildren.push({
        type: 'vbox',
        id: 'mobile-lower',
        width: 'fill',
        height: 'auto',
        anchor: { anchor: 'BOTTOM_CENTER', offsetX: 0, offsetY: -18 },
        padding: { top: 0, right: padX, bottom: 0, left: padX },
        layout: { direction: 'column', align: 'center', gap: 15 },
        blocksInput: false,
        children: [
          buildStyleSwitcher(true),
          {
            type: 'image',
            id: 'headline-img',
            textureKey: hl.key,
            width: hl.width,
            height: hl.height,
            fit: 'contain',
            blocksInput: false,
          },
          {
            type: 'vbox',
            id: 'mobile-ctas',
            width: '100%',
            max: { w: 326 },
            height: 'auto',
            layout: { direction: 'column', align: 'stretch', gap: 9 },
            blocksInput: false,
            children: [
              {
                type: 'button',
                id: 'btn-bench',
                theme: 'primary',
                width: 'fill',
                height: 42,
                label: c.ctaBenchShort,
                padding: { top: 0, right: 20, bottom: 0, left: 20 },
                onClick: () => openUrl(URLS.benchmarks),
              },
              {
                type: 'hbox',
                id: 'mobile-ctas-row2',
                width: 'fill',
                height: 'auto',
                layout: { direction: 'row', align: 'center', gap: 9 },
                blocksInput: false,
                children: [
                  {
                    type: 'button',
                    id: 'btn-install',
                    theme: installTheme,
                    width: 'fill',
                    flexGrow: 1.95,
                    height: 42,
                    label: installLabel,
                    padding: { top: 0, right: 10, bottom: 0, left: 10 },
                    onClick: triggerCopy,
                  },
                  {
                    type: 'button',
                    id: 'btn-github',
                    theme: 'ghost',
                    width: 'fill',
                    flexGrow: 1,
                    height: 42,
                    label: c.ctaGithub,
                    padding: { top: 0, right: 10, bottom: 0, left: 10 },
                    onClick: () => openUrl(URLS.github),
                  },
                ],
              },
            ],
          },
          {
            type: 'hbox',
            id: 'mobile-foot',
            width: 'fill',
            height: 'auto',
            layout: { direction: 'row', justify: 'space-between', align: 'center', gap: 8 },
            blocksInput: false,
            children: [
              {
                type: 'text',
                id: 'live-stats',
                theme: 'muted',
                text: `${fps} FPS  ·  VERTECS 0.3`,
                maxLines: 1,
                ellipsis: true,
                blocksInput: false,
              },
              {
                type: 'hbox',
                id: 'mobile-links',
                width: 'auto',
                height: 'auto',
                layout: { direction: 'row', align: 'center', gap: 6 },
                blocksInput: false,
                children: [
                  {
                    type: 'button',
                    id: 'link-specs',
                    theme: 'link',
                    height: 28,
                    label: c.linkSpecs,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => toggleSpecs(true),
                  },
                  {
                    type: 'button',
                    id: 'link-orig',
                    theme: 'link',
                    height: 28,
                    label: c.linkOrigShort,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => openUrl(URLS.demoOrig),
                  },
                  {
                    type: 'button',
                    id: 'link-vert',
                    theme: 'link',
                    height: 28,
                    label: c.linkVertShort,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => openUrl(URLS.demoVert),
                  },
                ],
              },
            ],
          },
        ],
      });
    } else {
      baseChildren.push({
        type: 'hbox',
        id: 'desktop-footer',
        width: 'fill',
        height: 'auto',
        anchor: { anchor: 'BOTTOM_LEFT', offsetX: 0, offsetY: 0 },
        padding: { top: 12, right: padX, bottom: 30, left: padX },
        layout: { direction: 'row', justify: 'space-between', align: 'end', gap: 24 },
        blocksInput: false,
        children: [
          {
            type: 'vbox',
            id: 'footer-left',
            width: 'auto',
            height: 'auto',
            layout: { direction: 'column', align: 'start', gap: 10 },
            blocksInput: false,
            children: [
              {
                type: 'text',
                id: 'sub-tag',
                theme: 'muted',
                text: `${c.subTag}  ·  ${fps} FPS`,
                maxLines: 1,
                ellipsis: true,
                blocksInput: false,
              },
              {
                type: 'image',
                id: 'headline-img',
                textureKey: hl.key,
                width: hl.width,
                height: hl.height,
                fit: 'contain',
                blocksInput: false,
              },
            ],
          },
          {
            type: 'vbox',
            id: 'footer-right',
            width: 'auto',
            height: 'auto',
            layout: { direction: 'column', align: 'end', gap: 12 },
            blocksInput: false,
            children: [
              {
                type: 'hbox',
                id: 'desktop-ctas',
                width: 'auto',
                height: 'auto',
                layout: { direction: 'row', align: 'center', gap: 9 },
                blocksInput: false,
                children: [
                  {
                    type: 'button',
                    id: 'btn-bench',
                    theme: 'primary',
                    height: 42,
                    label: c.ctaBench,
                    padding: { top: 0, right: 20, bottom: 0, left: 20 },
                    onClick: () => openUrl(URLS.benchmarks),
                  },
                  {
                    type: 'button',
                    id: 'btn-install',
                    theme: installTheme,
                    width: 216,
                    height: 42,
                    label: installLabel,
                    padding: { top: 0, right: 16, bottom: 0, left: 16 },
                    onClick: triggerCopy,
                  },
                  {
                    type: 'button',
                    id: 'btn-github',
                    theme: 'ghost',
                    height: 42,
                    label: c.ctaGithub,
                    padding: { top: 0, right: 18, bottom: 0, left: 18 },
                    onClick: () => openUrl(URLS.github),
                  },
                ],
              },
              {
                type: 'hbox',
                id: 'desktop-links',
                width: 'auto',
                height: 'auto',
                layout: { direction: 'row', align: 'center', gap: 10 },
                blocksInput: false,
                children: [
                  {
                    type: 'button',
                    id: 'link-specs',
                    theme: 'link',
                    height: 26,
                    label: c.linkSpecs,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => toggleSpecs(true),
                  },
                  {
                    type: 'button',
                    id: 'link-orig',
                    theme: 'link',
                    height: 26,
                    label: c.linkOrig,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => openUrl(URLS.demoOrig),
                  },
                  {
                    type: 'button',
                    id: 'link-vert',
                    theme: 'link',
                    height: 26,
                    label: c.linkVert,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => openUrl(URLS.demoVert),
                  },
                  {
                    type: 'button',
                    id: 'link-docs',
                    theme: 'link',
                    height: 26,
                    label: c.linkDocs,
                    padding: { top: 0, right: 6, bottom: 0, left: 6 },
                    onClick: () => openUrl(URLS.docs),
                  },
                ],
              },
            ],
          },
        ],
      });
    }

    if (specsOpen) {
      baseChildren.push(buildSpecsOverlay(portrait));
    }

    return {
      type: 'panel',
      id: 'site-root',
      theme: 'container',
      width: 'fill',
      height: 'fill',
      blocksInput: false,
      children: baseChildren,
    };
  };

  function rebuildUi(): void {
    const tree = buildTree();
    if (!mountedUi) {
      mountedUi = mountUI(uiHost.ui, tree);
    } else {
      mountedUi.update(tree);
    }
    uiHost.ui.layoutNow();
  }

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
    if (e.pointerType !== 'mouse') return;
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointer.x = (x / Math.max(1, rect.width) - 0.5) * 2;
    pointer.y = (y / Math.max(1, rect.height) - 0.5) * 2;
    canvas.style.cursor = uiHost.blocksAt(x, y) ? 'pointer' : 'default';
  };
  const onPointerDown = (e: PointerEvent) => {
    if (specsOpen) return;
    const rect = container.getBoundingClientRect();
    if (!uiHost.blocksAt(e.clientX - rect.left, e.clientY - rect.top)) {
      game.commands.dispatch({ source: 'visitor:bg', op: 'loom.pulse', args: { boost: 0.65 } });
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && specsOpen) {
      toggleSpecs(false);
    }
  };

  window.addEventListener('resize', syncSize, { passive: true });
  window.addEventListener('keydown', onKeyDown);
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

    game.step(reducedMotion ? 0 : dt);
    smooth.x += (pointer.x - smooth.x) * 0.05;
    smooth.y += (pointer.y - smooth.y) * 0.05;

    const portrait = window.innerHeight > window.innerWidth;
    const elapsedSec = (nowMs - startMs) * 0.001;
    const yaw = smooth.x * 0.42 + Math.sin(elapsedSec * 0.18) * 0.12;
    const dist = portrait ? 15.0 : 9.1;
    const focusY = portrait ? -1.48 : -0.18;
    camera.position.set(Math.sin(yaw) * dist, 0.42 - smooth.y * 0.48 + focusY, Math.cos(yaw) * dist);
    camera.lookAt(0, focusY, 0);

    host.renderFrame(elapsedSec, dt);

    fpsAccum += dt;
    fpsFrames++;
    if (nowMs - lastHudMs >= 1100 && fpsAccum > 0) {
      const nextFps = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
      lastHudMs = nowMs;
      if (Math.abs(nextFps - fps) >= 5) {
        fps = nextFps;
        rebuildUi();
      }
    }

    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return {
    updateState(next) {
      const styleChanged = next.style !== style;
      const lightChanged = isLightStyle(next.style) !== isLightStyle(style);
      lang = next.lang;
      style = next.style;
      if (styleChanged) {
        host.renderer.setClearColor(isLightStyle(style) ? 0xf4f5f7 : 0x050609, 1);
        host.swap('renderer.surface', plugins[style]);
      }
      if (lightChanged) {
        uiHost.ui.setTheme(createGalleryUITheme(isLightStyle(style)));
      }
      headlineCacheKey = '';
      rebuildUi();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (copyTimer) clearTimeout(copyTimer);
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      mountedUi?.destroy();
      uiHost.dispose();
      host.dispose();
      cachedDarkEnv?.dispose();
      cachedLightEnv?.dispose();
      game.destroy();
      container.innerHTML = '';
    },
  };
}
