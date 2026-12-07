import './styles.css';
import type { Lang, RendererMode, ThemeMode } from './copy';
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

function resolveInitialTheme(): ThemeMode {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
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
let theme: ThemeMode = resolveInitialTheme();
let rendererMode: RendererMode = resolveInitialRenderer(webglAvailable);

const app = document.getElementById('app')!;
let activeHandle: VertecsSiteHandle | DomSiteHandle | null = null;
let mountSeq = 0;

function syncDocAttrs(): void {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#F8FAFC' : '#060913';
}

function toggleLang(): void {
  lang = lang === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('orbisloom.lang', lang); } catch { /* ignore */ }
  syncDocAttrs();
  activeHandle?.updateState({ lang, theme });
}

function toggleTheme(): void {
  theme = theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('orbisloom.theme', theme); } catch { /* ignore */ }
  syncDocAttrs();
  activeHandle?.updateState({ lang, theme });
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
    <div class="boot-stage" aria-label="Loading OrbisLoom Vertecs">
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
        { lang, theme },
        {
          onSwitchToDom: () => switchRenderer('dom'),
          onToggleLang: toggleLang,
          onToggleTheme: toggleTheme,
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
    { lang, theme },
    {
      webglAvailable,
      onSwitchToVertecs: () => switchRenderer('vertecs'),
      onToggleLang: toggleLang,
      onToggleTheme: toggleTheme,
    },
  );
}

void mountActiveRenderer();
