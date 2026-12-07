import './styles.css';
import { isLightStyle, type ArtStyle, type Lang, type RendererMode } from './copy';
import { mountDomWholeSite, type DomSiteHandle } from './domSite';
import type { VertecsSiteHandle } from './vertecsSite';

function detectWebGL2Support(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function resolveInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('orbisloom.lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch { /* ignore */ }
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function resolveInitialStyle(): ArtStyle {
  const qp = new URLSearchParams(window.location.search).get('style');
  if (qp === 'obsidian' || qp === 'silk' || qp === 'porcelain') return qp;
  try {
    const saved = localStorage.getItem('orbisloom.style');
    if (saved === 'obsidian' || saved === 'silk' || saved === 'porcelain') return saved;
  } catch { /* ignore */ }
  return 'obsidian';
}

function resolveInitialRenderer(webglAvailable: boolean): RendererMode {
  const qp = new URLSearchParams(window.location.search).get('renderer');
  if (qp === 'dom') return 'dom';
  if (qp === 'vertecs' && webglAvailable) return 'vertecs';
  try {
    const saved = localStorage.getItem('orbisloom.renderer');
    if (saved === 'dom') return 'dom';
  } catch { /* ignore */ }
  return webglAvailable ? 'vertecs' : 'dom';
}

const webglAvailable = detectWebGL2Support();
let lang: Lang = resolveInitialLang();
let style: ArtStyle = resolveInitialStyle();
let rendererMode: RendererMode = resolveInitialRenderer(webglAvailable);

const app = document.getElementById('app')!;
let activeHandle: VertecsSiteHandle | DomSiteHandle | null = null;
let mountSeq = 0;

function syncDocAttrs(): void {
  const light = isLightStyle(style);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = light ? '#F4F5F7' : '#050609';
}

function toggleLang(): void {
  lang = lang === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('orbisloom.lang', lang); } catch { /* ignore */ }
  syncDocAttrs();
  activeHandle?.updateState({ lang, style });
}

function selectStyle(next: ArtStyle): void {
  if (next === style && activeHandle) return;
  style = next;
  try { localStorage.setItem('orbisloom.style', style); } catch { /* ignore */ }
  syncDocAttrs();
  activeHandle?.updateState({ lang, style });
}

function switchRenderer(next: RendererMode): void {
  if (next === 'vertecs' && !webglAvailable) return;
  if (next === rendererMode && activeHandle) return;
  rendererMode = next;
  try { localStorage.setItem('orbisloom.renderer', next); } catch { /* ignore */ }
  void mountActiveRenderer();
}

function renderBootPlaceholder(): void {
  app.innerHTML = `
    <div class="boot-stage" aria-label="Loading OrbisLoom">
      <div class="boot-ring"></div>
      <span class="boot-label">ORBISLOOM</span>
    </div>
  `;
}

function importVertecsWithTimeout(timeoutMs = 7000): Promise<typeof import('./vertecsSite')> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Vertecs chunk load timeout')), timeoutMs);
    import('./vertecsSite').then(
      (mod) => {
        clearTimeout(timer);
        resolve(mod);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function mountActiveRenderer(): Promise<void> {
  const seq = ++mountSeq;
  syncDocAttrs();

  activeHandle?.dispose();
  activeHandle = null;

  if (rendererMode === 'vertecs' && webglAvailable) {
    renderBootPlaceholder();
    try {
      const mod = await importVertecsWithTimeout(7000);
      if (seq !== mountSeq) return;
      activeHandle = mod.mountVertecsWholeSite(
        app,
        { lang, style },
        {
          onSwitchToDom: () => switchRenderer('dom'),
          onToggleLang: toggleLang,
          onSelectStyle: selectStyle,
        },
      );
      return;
    } catch {
      if (seq !== mountSeq) return;
      rendererMode = 'dom';
    }
  }

  activeHandle = mountDomWholeSite(
    app,
    { lang, style },
    {
      webglAvailable,
      onSwitchToVertecs: () => switchRenderer('vertecs'),
      onToggleLang: toggleLang,
      onSelectStyle: selectStyle,
    },
  );
}

void mountActiveRenderer();
