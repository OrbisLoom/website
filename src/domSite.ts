import { MINIMAL_COPY, URLS, type Lang, type ThemeMode } from './copy';
import { mountOrbitalHero } from './heroCanvas';

export interface DomSiteCallbacks {
  readonly webglAvailable: boolean;
  readonly onSwitchToVertecs: () => void;
  readonly onToggleLang: () => void;
  readonly onToggleTheme: () => void;
}

export interface DomSiteHandle {
  updateState(next: { lang: Lang; theme: ThemeMode }): void;
  dispose(): void;
}

/**
 * Pure DOM minimalist whole-site fallback renderer (zero WebGL / zero Three.js).
 * Mirrors `vertecsSite.ts` 1:1 in S-3 brand palette, typography, and single-viewport composition.
 */
export function mountDomWholeSite(
  container: HTMLElement,
  initial: { lang: Lang; theme: ThemeMode },
  callbacks: DomSiteCallbacks,
): DomSiteHandle {
  let lang: Lang = initial.lang;
  let theme: ThemeMode = initial.theme;
  let copied = false;
  let copyTimer: number | null = null;
  let disposeCanvas: (() => void) | null = null;
  let disposed = false;

  const render = () => {
    if (disposed) return;
    disposeCanvas?.();
    disposeCanvas = null;

    const c = MINIMAL_COPY[lang];
    const wordmarkSrc =
      theme === 'light'
        ? '/brand/orbisloom-wordmark-transparent-light.svg'
        : '/brand/orbisloom-wordmark-transparent-dark.svg';

    container.innerHTML = `
      <div class="dom-site">
        <div class="dom-ambient" aria-hidden="true"></div>

        <header class="dom-topbar">
          <a class="dom-brand" href="/" aria-label="OrbisLoom Home">
            <img src="${wordmarkSrc}" alt="OrbisLoom" />
          </a>
          <div class="dom-controls">
            <button
              id="dom-btn-renderer"
              class="dom-pill-ctrl ${callbacks.webglAvailable ? 'is-interactive' : 'is-static'}"
              type="button"
              ${callbacks.webglAvailable ? '' : 'disabled'}
              title="${callbacks.webglAvailable ? 'Switch to Vertecs WebGL2 Renderer' : 'WebGL2 unavailable — DOM Fallback active'}"
            >
              <span class="dom-dot"></span>
              <span class="label-full">${c.rendererDom}</span>
              <span class="label-short">${c.rendererDomShort}</span>
            </button>
            <button id="dom-btn-lang" class="dom-pill-ctrl" type="button" aria-label="Toggle language">
              ${lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button id="dom-btn-theme" class="dom-pill-ctrl" type="button" aria-label="Toggle theme">
              ${theme === 'light' ? '☾' : '☀'}
            </button>
          </div>
        </header>

        <main class="dom-main">
          <div class="dom-orb-wrap">
            <canvas id="dom-orb-canvas" class="dom-orb-canvas" aria-label="OrbisLoom Orbital Emblem"></canvas>
          </div>

          <section class="dom-hero">
            <p class="dom-eyebrow">${c.eyebrow}</p>
            <h1 class="dom-title">${c.title}</h1>
            <p class="dom-subtitle">${c.subtitle}</p>

            <button id="dom-btn-install" class="dom-install" type="button" aria-label="Copy npm install command">
              <span class="dom-prompt">$</span>
              <code>${c.installCmd}</code>
              <span class="dom-sep">·</span>
              <span class="dom-copy-state ${copied ? 'is-copied' : ''}">${copied ? c.copied : c.copy}</span>
            </button>

            <div class="dom-actions">
              <a class="dom-btn dom-btn-primary" href="${URLS.benchmarks}" target="_blank" rel="noopener">
                <span class="label-full">${c.ctaBench}</span>
                <span class="label-short">${c.ctaBenchShort}</span>
              </a>
              <div class="dom-actions-secondary">
                <a class="dom-btn dom-btn-ghost" href="${URLS.github}" target="_blank" rel="noopener">${c.ctaGithub}</a>
                <a class="dom-btn dom-btn-ghost" href="${URLS.npm}" target="_blank" rel="noopener">${c.ctaNpm}</a>
              </div>
            </div>
          </section>
        </main>

        <footer class="dom-bottombar">
          <div class="dom-foot-left">
            <span class="dom-foot-status">${c.domFootNote}</span>
          </div>
          <nav class="dom-foot-links" aria-label="Quick links">
            <a href="${URLS.demoOrig}" target="_blank" rel="noopener">${c.linkOrig}</a>
            <a href="${URLS.demoVert}" target="_blank" rel="noopener">${c.linkVert}</a>
            <a class="dom-link-docs" href="${URLS.docs}" target="_blank" rel="noopener">${c.linkDocs}</a>
          </nav>
        </footer>
      </div>
    `;

    const canvas = container.querySelector<HTMLCanvasElement>('#dom-orb-canvas');
    if (canvas) {
      disposeCanvas = mountOrbitalHero(canvas);
    }

    container.querySelector('#dom-btn-renderer')?.addEventListener('click', () => {
      if (callbacks.webglAvailable) callbacks.onSwitchToVertecs();
    });
    container.querySelector('#dom-btn-lang')?.addEventListener('click', () => callbacks.onToggleLang());
    container.querySelector('#dom-btn-theme')?.addEventListener('click', () => callbacks.onToggleTheme());
    container.querySelector('#dom-btn-install')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(MINIMAL_COPY[lang].installCmd);
      copied = true;
      const stateEl = container.querySelector('.dom-copy-state');
      if (stateEl) {
        stateEl.textContent = MINIMAL_COPY[lang].copied;
        stateEl.classList.add('is-copied');
      }
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copied = false;
        const el = container.querySelector('.dom-copy-state');
        if (el) {
          el.textContent = MINIMAL_COPY[lang].copy;
          el.classList.remove('is-copied');
        }
      }, 1500);
    });
  };

  render();

  return {
    updateState(next) {
      lang = next.lang;
      theme = next.theme;
      render();
    },
    dispose() {
      disposed = true;
      if (copyTimer) clearTimeout(copyTimer);
      disposeCanvas?.();
      disposeCanvas = null;
      container.innerHTML = '';
    },
  };
}
