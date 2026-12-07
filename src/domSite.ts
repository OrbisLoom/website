import { MINIMAL_COPY, URLS, type ArtStyle, type Lang } from './copy';
import { mountOrbitalHero } from './heroCanvas';

export interface DomSiteCallbacks {
  readonly webglAvailable: boolean;
  readonly onSwitchToVertecs: () => void;
  readonly onToggleLang: () => void;
  readonly onSelectStyle: (style: ArtStyle) => void;
}

export interface DomSiteHandle {
  updateState(next: { lang: Lang; style: ArtStyle }): void;
  dispose(): void;
}

const BRAND_SVG = `
<svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
  <circle cx="14" cy="14" r="7.2" stroke="currentColor" stroke-width="1.45"/>
  <g transform="translate(14 14) rotate(-35)">
    <ellipse cx="0" cy="0" rx="12.2" ry="4.1" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.15"/>
    <circle cx="11.4" cy="-1.2" r="1.8" fill="currentColor"/>
  </g>
</svg>
`;

/**
 * Pure DOM Architectural Gallery Fallback (zero WebGL / zero Three.js).
 * 1:1 visual parity with `vertecsSite.ts` across all 3 gallery art directions & viewports.
 */
export function mountDomWholeSite(
  container: HTMLElement,
  initial: { lang: Lang; style: ArtStyle },
  callbacks: DomSiteCallbacks,
): DomSiteHandle {
  let lang: Lang = initial.lang;
  let style: ArtStyle = initial.style;
  let copied = false;
  let copyTimer: number | null = null;
  let disposeCanvas: (() => void) | null = null;
  let disposed = false;

  const switcherHtml = (extraClass: string) => {
    const c = MINIMAL_COPY[lang];
    const items: Array<{ id: ArtStyle; full: string; short: string }> = [
      { id: 'obsidian', full: c.styleObsidian, short: c.styleObsidianShort },
      { id: 'silk', full: c.styleSilk, short: c.styleSilkShort },
      { id: 'porcelain', full: c.stylePorcelain, short: c.stylePorcelainShort },
    ];
    return `
      <div class="gal-switcher ${extraClass}" role="tablist" aria-label="Visual direction">
        ${items
          .map(
            (it) => `
          <button
            class="gal-seg ${style === it.id ? 'is-active' : ''}"
            type="button"
            role="tab"
            aria-selected="${style === it.id}"
            data-style="${it.id}"
          >
            <span class="label-full">${it.full}</span>
            <span class="label-short">${it.short}</span>
          </button>`,
          )
          .join('')}
      </div>
    `;
  };

  const render = () => {
    if (disposed) return;
    disposeCanvas?.();
    disposeCanvas = null;

    const c = MINIMAL_COPY[lang];
    container.innerHTML = `
      <div class="gal-site" data-style="${style}">
        <div class="gal-ambient" aria-hidden="true"></div>

        <header class="gal-topbar">
          <a class="gal-brand" href="/" aria-label="OrbisLoom Home">
            ${BRAND_SVG}
            <span>OrbisLoom</span>
          </a>

          ${switcherHtml('gal-switcher-desktop')}

          <div class="gal-controls">
            <button
              id="dom-btn-renderer"
              class="gal-ctrl ${callbacks.webglAvailable ? 'is-interactive' : 'is-static'}"
              type="button"
              ${callbacks.webglAvailable ? '' : 'disabled'}
              title="${callbacks.webglAvailable ? 'Switch to Vertecs WebGL2' : 'WebGL2 unavailable'}"
            >
              <span class="gal-dot"></span>
              <span>${c.rendererDom}</span>
            </button>
            <button id="dom-btn-lang" class="gal-ctrl" type="button" aria-label="Toggle language">
              ${lang === 'zh' ? 'EN' : '中文'}
            </button>
          </div>
        </header>

        <main class="gal-stage">
          <div class="gal-canvas-wrap">
            <canvas id="dom-orb-canvas" class="gal-canvas" aria-label="OrbisLoom Studio Artwork"></canvas>
          </div>
        </main>

        <footer class="gal-footer">
          ${switcherHtml('gal-switcher-mobile')}

          <div class="gal-footer-left">
            <p class="gal-subtag">${c.subTag}  ·  ${c.domFootNote}</p>
            <h1 class="gal-title">${c.title}</h1>
          </div>

          <div class="gal-footer-right">
            <div class="gal-ctas">
              <a class="gal-btn gal-btn-solid" href="${URLS.benchmarks}" target="_blank" rel="noopener">
                ${c.ctaBench}
              </a>
              <div class="gal-ctas-sub">
                <button id="dom-btn-install" class="gal-btn gal-btn-ghost gal-btn-mono" type="button">
                  <span class="gal-copy-label ${copied ? 'is-copied' : ''}">${copied ? c.copied : `$ ${c.installCmd}`}</span>
                </button>
                <a class="gal-btn gal-btn-ghost" href="${URLS.github}" target="_blank" rel="noopener">${c.ctaGithub}</a>
              </div>
            </div>

            <div class="gal-meta-row">
              <span class="gal-mobile-tag">${c.domFootNote}  ·  VERTECS 0.2</span>
              <nav class="gal-links" aria-label="Quick links">
                <a href="${URLS.demoOrig}" target="_blank" rel="noopener">
                  <span class="label-full">${c.linkOrig}</span>
                  <span class="label-short">${c.linkOrigShort}</span>
                </a>
                <a href="${URLS.demoVert}" target="_blank" rel="noopener">
                  <span class="label-full">${c.linkVert}</span>
                  <span class="label-short">${c.linkVertShort}</span>
                </a>
                <a class="gal-link-docs" href="${URLS.docs}" target="_blank" rel="noopener">${c.linkDocs}</a>
              </nav>
            </div>
          </div>
        </footer>
      </div>
    `;

    const canvas = container.querySelector<HTMLCanvasElement>('#dom-orb-canvas');
    if (canvas) {
      disposeCanvas = mountOrbitalHero(canvas, () => style);
    }

    container.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.style as ArtStyle;
        if (next) callbacks.onSelectStyle(next);
      });
    });

    container.querySelector('#dom-btn-renderer')?.addEventListener('click', () => {
      if (callbacks.webglAvailable) callbacks.onSwitchToVertecs();
    });
    container.querySelector('#dom-btn-lang')?.addEventListener('click', () => callbacks.onToggleLang());
    container.querySelector('#dom-btn-install')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(MINIMAL_COPY[lang].installCmd);
      copied = true;
      const el = container.querySelector('.gal-copy-label');
      if (el) {
        el.textContent = MINIMAL_COPY[lang].copied;
        el.classList.add('is-copied');
      }
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copied = false;
        const label = container.querySelector('.gal-copy-label');
        if (label) {
          label.textContent = `$ ${MINIMAL_COPY[lang].installCmd}`;
          label.classList.remove('is-copied');
        }
      }, 1500);
    });
  };

  render();

  return {
    updateState(next) {
      lang = next.lang;
      style = next.style;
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
