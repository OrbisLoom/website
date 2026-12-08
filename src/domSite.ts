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
 * 1:1 visual parity with `vertecsSite.ts` including the responsive Technical Specs sheet.
 */
export function mountDomWholeSite(
  container: HTMLElement,
  initial: { lang: Lang; style: ArtStyle },
  callbacks: DomSiteCallbacks,
): DomSiteHandle {
  let lang: Lang = initial.lang;
  let style: ArtStyle = initial.style;
  let specsOpen = false;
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

  const specsModalHtml = () => {
    if (!specsOpen) return '';
    const c = MINIMAL_COPY[lang];
    return `
      <div id="dom-specs-scrim" class="gal-scrim" role="dialog" aria-modal="true" aria-label="Technical Specifications">
        <div class="gal-drawer" id="dom-specs-card">
          <div class="gal-drawer-head">
            <div class="gal-drawer-titles">
              <div class="gal-drawer-title">${c.specsHeader}</div>
              <div class="gal-drawer-sub">${c.specsSub}</div>
            </div>
            <button id="dom-btn-specs-close" class="gal-ctrl" type="button">${c.specsClose}</button>
          </div>
          <div class="gal-drawer-grid">
            ${c.specsTiles
              .map(
                (t) => `
              <article class="gal-tile">
                <div class="gal-tile-top">
                  <span class="gal-tile-idx">${t.index}</span>
                  <span class="gal-tile-metric">${t.metric}</span>
                </div>
                <h3>${t.title}</h3>
                <p>${t.desc}</p>
              </article>`,
              )
              .join('')}
          </div>
          <div class="gal-drawer-actions">
            <a class="gal-btn gal-btn-solid" href="${URLS.benchmarks}" target="_blank" rel="noopener">${c.ctaBench}</a>
            <a class="gal-btn gal-btn-ghost" href="${URLS.docs}" target="_blank" rel="noopener">${c.linkDocs}  ↗</a>
          </div>
        </div>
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
              <span class="gal-mobile-tag">${c.domFootNote}  ·  VERTECS 0.3</span>
              <nav class="gal-links" aria-label="Quick links">
                <button id="dom-btn-specs" class="gal-link-btn" type="button">${c.linkSpecs}</button>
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

        ${specsModalHtml()}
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
    container.querySelector('#dom-btn-specs')?.addEventListener('click', () => {
      specsOpen = true;
      render();
    });
    container.querySelector('#dom-btn-specs-close')?.addEventListener('click', () => {
      specsOpen = false;
      render();
    });
    container.querySelector('#dom-specs-scrim')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        specsOpen = false;
        render();
      }
    });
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

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && specsOpen) {
      specsOpen = false;
      render();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  render();

  return {
    updateState(next) {
      lang = next.lang;
      style = next.style;
      render();
    },
    dispose() {
      disposed = true;
      window.removeEventListener('keydown', onKeyDown);
      if (copyTimer) clearTimeout(copyTimer);
      disposeCanvas?.();
      disposeCanvas = null;
      container.innerHTML = '';
    },
  };
}
