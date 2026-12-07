import './styles.css';
import { COPY, type Lang } from './i18n';
import { mountOrbitalHero } from './heroCanvas';
import type { SurfaceStyleId, VertecsRuntimeHandle, VertecsTelemetry } from './vertecsRenderer';

type Theme = 'dark' | 'light';
type RendererMode = 'vertecs' | 'dom';

function detectWebGL2Support(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('orbisloom.lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch { /* ignore */ }
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function resolveInitialTheme(): Theme {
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
let theme: Theme = resolveInitialTheme();
let rendererMode: RendererMode = resolveInitialRenderer(webglAvailable);
let activeKitId = 'core';
let activeCodeTabId = 'headless';
let currentSurface: SurfaceStyleId = 'loom';
let telemetry: VertecsTelemetry = {
  fps: 60,
  entities: 96,
  drawCalls: 11,
  surface: 'loom',
  swapCount: 0,
  backend: 'WEBGL2',
};

let vertecsHandle: VertecsRuntimeHandle | null = null;
let domHeroDispose: (() => void) | null = null;
let backdropCanvas: HTMLCanvasElement | null = null;

const app = document.getElementById('app')!;

function ensureBackdropCanvas(): HTMLCanvasElement {
  if (!backdropCanvas) {
    backdropCanvas = document.createElement('canvas');
    backdropCanvas.className = 'vertecs-backdrop';
    backdropCanvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(backdropCanvas);
  }
  return backdropCanvas;
}

function updateTelemetryDom(): void {
  const el = document.getElementById('telemetry-metrics');
  if (!el) return;
  if (rendererMode === 'vertecs') {
    el.innerHTML =
      `<span><strong>Vertecs 0.2.0</strong> (${telemetry.backend})</span>` +
      `<span>FPS <strong>${telemetry.fps}</strong></span>` +
      `<span>ECS <strong>${telemetry.entities}</strong></span>` +
      `<span>DC <strong>${telemetry.drawCalls}</strong></span>`;
  } else {
    el.innerHTML =
      lang === 'zh'
        ? `<span><strong>DOM 降级模式</strong> · 零 WebGL 依赖</span><span>2D Canvas 轨道预览</span>`
        : `<span><strong>DOM Fallback</strong> · Zero WebGL</span><span>2D Canvas Orbital Preview</span>`;
  }
}

async function syncRendererEngine(): Promise<void> {
  // Tear down DOM 2D canvas if active
  domHeroDispose?.();
  domHeroDispose = null;

  if (rendererMode === 'vertecs' && webglAvailable) {
    const bgCanvas = ensureBackdropCanvas();
    bgCanvas.dataset.hidden = 'false';
    if (!vertecsHandle) {
      try {
        const mod = await import('./vertecsRenderer');
        if (rendererMode !== 'vertecs') return;
        vertecsHandle = mod.mountVertecsBackdrop(bgCanvas, theme, (t) => {
          telemetry = t;
          currentSurface = t.surface;
          updateTelemetryDom();
        });
      } catch {
        // Automatic graceful downgrade to DOM renderer if WebGL initialization fails at runtime
        rendererMode = 'dom';
        bgCanvas.dataset.hidden = 'true';
        renderApp();
        return;
      }
    } else {
      vertecsHandle.setTheme(theme);
    }
  } else {
    if (vertecsHandle) {
      vertecsHandle.dispose();
      vertecsHandle = null;
    }
    if (backdropCanvas) {
      backdropCanvas.dataset.hidden = 'true';
    }
    const domCanvas = document.getElementById('dom-hero-canvas') as HTMLCanvasElement | null;
    if (domCanvas) {
      domHeroDispose = mountOrbitalHero(domCanvas);
    }
  }
  updateTelemetryDom();
}

function copyText(text: string, btn: HTMLButtonElement): void {
  const orig = btn.textContent || '';
  navigator.clipboard?.writeText(text).then(() => {
    btn.textContent = COPY[lang].hero.copied;
    setTimeout(() => {
      btn.textContent = orig;
    }, 1500);
  });
}

function renderApp(): void {
  const c = COPY[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.theme = theme;

  const wordmarkSrc =
    theme === 'light'
      ? '/brand/orbisloom-wordmark-transparent-light.svg'
      : '/brand/orbisloom-wordmark-transparent-dark.svg';
  const archSrc = theme === 'light' ? '/diagrams/architecture-light.svg' : '/diagrams/architecture-dark.svg';

  const selectedKit = c.kits.items.find((k) => k.id === activeKitId) ?? c.kits.items[0];
  const selectedTab = c.quickstart.tabs.find((t) => t.id === activeCodeTabId) ?? c.quickstart.tabs[0];

  const rendererLabel =
    rendererMode === 'vertecs'
      ? 'Vertecs WebGL2'
      : webglAvailable
        ? 'DOM Fallback'
        : 'DOM (No WebGL)';

  const swapBtnLabel =
    lang === 'zh'
      ? `热切表面: ${currentSurface === 'loom' ? '线框' : '织纬'}`
      : `Swap Surface: ${currentSurface === 'loom' ? 'Wireframe' : 'Loom'}`;

  app.innerHTML = `
    <div class="celestial-grid" aria-hidden="true"></div>
    <div class="site-shell">
      <header class="navbar">
        <div class="container navbar-inner">
          <a href="#" class="brand-link" aria-label="OrbisLoom Home">
            <img class="brand-wordmark" src="${wordmarkSrc}" alt="OrbisLoom" />
          </a>
          <nav class="nav-links" aria-label="Primary">
            <a href="#architecture">${c.nav.architecture}</a>
            <a href="#kits">${c.nav.kits}</a>
            <a href="#benchmarks">${c.nav.benchmarks}</a>
            <a href="#quickstart">${c.nav.quickstart}</a>
            <a href="/benchmarks/cinderwatch/" target="_blank" rel="noopener">${c.nav.report} ↗</a>
          </nav>
          <div class="nav-controls">
            <button
              id="btn-renderer"
              class="ctrl-btn"
              data-mode="${rendererMode}"
              title="${webglAvailable ? 'Toggle between live Vertecs WebGL2 and DOM Fallback' : 'WebGL2 unavailable — running DOM Fallback'}"
            >
              <span class="dot"></span>
              <span>${rendererLabel}</span>
            </button>
            <button id="btn-lang" class="ctrl-btn" aria-label="Toggle language">
              ${lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button id="btn-theme" class="ctrl-btn" aria-label="Toggle theme">
              ${theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section class="hero">
          <div class="container">
            <div class="hero-grid">
              <div>
                <div class="eyebrow">
                  <span>●</span>
                  <span>${c.hero.eyebrow}</span>
                </div>
                <h1>
                  ${c.hero.titleLine1}<br />
                  <span class="grad-text">${c.hero.titleLine2}</span>
                </h1>
                <p class="hero-subtitle">${c.hero.subtitle}</p>

                <div class="install-bar">
                  <span class="prompt">$</span>
                  <code>npm install @orbisloom/vertecs</code>
                  <button id="btn-copy-install" class="copy-btn">${c.hero.copyLabel}</button>
                </div>

                <div class="hero-actions">
                  <a href="#quickstart" class="btn btn-primary">${c.hero.ctaPrimary}</a>
                  <a href="/benchmarks/cinderwatch/" target="_blank" rel="noopener" class="btn btn-secondary">
                    ${c.hero.ctaReport} ↗
                  </a>
                  <a href="https://github.com/OrbisLoom/vertecs" target="_blank" rel="noopener" class="btn btn-secondary">
                    ${c.hero.ctaSecondary}
                  </a>
                </div>
              </div>

              <div class="hero-stage ${rendererMode === 'vertecs' ? 'is-webgl' : 'is-dom'}">
                ${
                  rendererMode === 'dom'
                    ? `<canvas id="dom-hero-canvas" class="dom-hero-canvas" aria-label="OrbisLoom Orbital Preview"></canvas>`
                    : `<div style="flex:1;width:100%;min-height:290px"></div>`
                }
                <div class="telemetry-hud">
                  <div id="telemetry-metrics" class="telemetry-metrics"></div>
                  <div class="telemetry-actions">
                    ${
                      rendererMode === 'vertecs'
                        ? `<button id="btn-swap-surface" class="mini-btn">${swapBtnLabel}</button>
                           <button id="btn-pulse" class="mini-btn">${lang === 'zh' ? '脉冲' : 'Pulse'}</button>`
                        : webglAvailable
                          ? `<button id="btn-enable-webgl" class="mini-btn">${lang === 'zh' ? '启用 Vertecs WebGL2' : 'Enable Vertecs WebGL2'}</button>`
                          : ''
                    }
                  </div>
                </div>
              </div>
            </div>

            <div class="stat-strip">
              ${c.hero.stats
                .map(
                  (s) => `
                <div class="stat-card">
                  <div class="stat-value">${s.value}</div>
                  <div class="stat-label">${s.label}</div>
                </div>`,
                )
                .join('')}
            </div>
          </div>
        </section>

        <section class="section">
          <div class="container">
            <div class="section-header">
              <div class="section-tag">${c.pillars.tag}</div>
              <h2>${c.pillars.heading}</h2>
              <p>${c.pillars.lead}</p>
            </div>
            <div class="pillars-grid">
              ${c.pillars.items
                .map(
                  (item) => `
                <article class="pillar-card">
                  <div>
                    <div class="pillar-eyebrow">${item.eyebrow}</div>
                    <h3>${item.title}</h3>
                    <p>${item.desc}</p>
                  </div>
                  <span class="metric-chip">${item.metric}</span>
                </article>`,
                )
                .join('')}
            </div>
          </div>
        </section>

        <section id="architecture" class="section">
          <div class="container">
            <div class="section-header">
              <div class="section-tag">${c.architecture.tag}</div>
              <h2>${c.architecture.heading}</h2>
              <p>${c.architecture.lead}</p>
            </div>
            <div class="arch-frame">
              <img src="${archSrc}" alt="Vertecs Architecture Diagram" loading="lazy" />
              <div class="arch-footer">
                <span>${c.architecture.caption}</span>
                <a href="https://github.com/OrbisLoom/vertecs/blob/main/docs/architecture.md" target="_blank" rel="noopener">
                  ${c.architecture.docLink}
                </a>
              </div>
            </div>
          </div>
        </section>

        <section id="kits" class="section">
          <div class="container">
            <div class="section-header">
              <div class="section-tag">${c.kits.tag}</div>
              <h2>${c.kits.heading}</h2>
              <p>${c.kits.lead}</p>
            </div>
            <div class="kits-layout">
              <div class="kit-list" role="tablist">
                ${c.kits.items
                  .map(
                    (k) => `
                  <button
                    class="kit-tab"
                    role="tab"
                    data-kit="${k.id}"
                    aria-selected="${k.id === selectedKit.id ? 'true' : 'false'}"
                  >
                    <div class="kit-tab-top">
                      <span class="kit-subpath">${k.subpath.replace('@orbisloom/vertecs', 'vertecs')}</span>
                      <span class="kit-size">${k.size}</span>
                    </div>
                    <div class="kit-tab-desc">${k.badge} · ${k.title}</div>
                  </button>`,
                  )
                  .join('')}
              </div>
              <div class="kit-detail">
                <div class="kit-meta-row">
                  <span class="badge ${selectedKit.headless ? 'badge-headless' : 'badge-three'}">
                    ${selectedKit.headless ? c.kits.headlessBadge : c.kits.threeBadge}
                  </span>
                  <span class="badge badge-three">${selectedKit.subpath}</span>
                  <span class="kit-size">${selectedKit.size}</span>
                </div>
                <h3>${selectedKit.title}</h3>
                <p>${selectedKit.summary}</p>
                <div class="class-chips">
                  ${selectedKit.classes.map((cls) => `<span class="class-chip">${cls}</span>`).join('')}
                </div>
                <div class="code-window">
                  <div class="code-window-bar">
                    <span>${selectedKit.subpath}</span>
                    <button id="btn-copy-kit" class="copy-btn">${lang === 'zh' ? '复制' : 'Copy'}</button>
                  </div>
                  <pre><code>${escapeHtml(selectedKit.code)}</code></pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="benchmarks" class="section">
          <div class="container">
            <div class="section-header">
              <div class="section-tag">${c.benchmarks.tag}</div>
              <h2>${c.benchmarks.heading}</h2>
              <p>${c.benchmarks.lead}</p>
            </div>

            <div class="bench-hero-box">
              <div class="bench-hero-top">
                <div>
                  <h3>${c.benchmarks.cinderTitle}</h3>
                  <p>${c.benchmarks.cinderSubtitle}</p>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px">
                  <a href="/demos/cinderwatch-original/#fps=1" target="_blank" rel="noopener" class="btn btn-secondary">
                    ${lang === 'zh' ? '▶ 试玩原版' : '▶ Play Original'} ↗
                  </a>
                  <a href="/demos/cinderwatch-vertecs/#fps=1" target="_blank" rel="noopener" class="btn btn-secondary">
                    ${lang === 'zh' ? '▶ 试玩 Vertecs 版' : '▶ Play Vertecs'} ↗
                  </a>
                  <a href="/benchmarks/cinderwatch/" target="_blank" rel="noopener" class="btn btn-primary">
                    ${c.benchmarks.cinderCta}
                  </a>
                </div>
              </div>
              <div class="bench-cards">
                ${c.benchmarks.cinderCards
                  .map(
                    (b) => `
                  <div class="bench-card">
                    <div class="bench-metric">${b.metric}</div>
                    <div class="bench-delta">${b.delta}</div>
                    <div class="bench-detail">${b.detail}</div>
                  </div>`,
                  )
                  .join('')}
              </div>
            </div>

            <h3 style="font-family:var(--font-display);font-size:19px;margin:28px 0 14px">${c.benchmarks.microTitle}</h3>
            <table class="micro-table">
              <thead>
                <tr>
                  <th>${lang === 'zh' ? '微基准项' : 'Benchmark'}</th>
                  <th>${lang === 'zh' ? '耗时' : 'Time / op'}</th>
                  <th>${lang === 'zh' ? '对比说明' : 'Highlight'}</th>
                </tr>
              </thead>
              <tbody>
                ${c.benchmarks.microRows
                  .map(
                    (r) => `
                  <tr>
                    <td>${r.name}</td>
                    <td class="micro-time">${r.time}</td>
                    <td style="color:var(--text-muted)">${r.note}</td>
                  </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>
            <p class="env-note">${c.benchmarks.envNote}</p>
          </div>
        </section>

        <section id="quickstart" class="section">
          <div class="container">
            <div class="section-header">
              <div class="section-tag">${c.quickstart.tag}</div>
              <h2>${c.quickstart.heading}</h2>
              <p>${c.quickstart.lead}</p>
            </div>
            <div class="tab-bar" role="tablist">
              ${c.quickstart.tabs
                .map(
                  (t) => `
                <button
                  class="tab-btn"
                  role="tab"
                  data-code-tab="${t.id}"
                  aria-selected="${t.id === selectedTab.id ? 'true' : 'false'}"
                >
                  ${t.label}
                </button>`,
                )
                .join('')}
            </div>
            <div class="code-window">
              <div class="code-window-bar">
                <span>${selectedTab.filename}</span>
                <button id="btn-copy-qs" class="copy-btn">${lang === 'zh' ? '复制代码' : 'Copy snippet'}</button>
              </div>
              <pre><code>${escapeHtml(selectedTab.code)}</code></pre>
            </div>
          </div>
        </section>
      </main>

      <footer class="footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <img class="brand-wordmark" src="${wordmarkSrc}" alt="OrbisLoom" style="margin-bottom:12px" />
              <p style="font-size:14px;color:var(--text-muted);line-height:1.6;margin:0;max-width:300px">
                ${c.footer.tagline}
              </p>
            </div>
            <div class="footer-col">
              <h4>${c.footer.colEngine}</h4>
              <ul>
                <li><a href="https://www.npmjs.com/package/@orbisloom/vertecs" target="_blank" rel="noopener">@orbisloom/vertecs</a></li>
                <li><a href="#kits">@orbisloom/vertecs/core</a></li>
                <li><a href="#kits">@orbisloom/vertecs/webgpu</a></li>
                <li><a href="#kits">@orbisloom/vertecs/neural</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>${c.footer.colResources}</h4>
              <ul>
                <li><a href="https://github.com/OrbisLoom/vertecs/blob/main/docs/architecture.md" target="_blank" rel="noopener">Architecture</a></li>
                <li><a href="https://github.com/OrbisLoom/vertecs/blob/main/CHANGELOG.md" target="_blank" rel="noopener">Changelog (v0.2.0)</a></li>
                <li><a href="/benchmarks/cinderwatch/" target="_blank" rel="noopener">Cinderwatch Report</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>${c.footer.colCommunity}</h4>
              <ul>
                <li><a href="https://github.com/OrbisLoom" target="_blank" rel="noopener">GitHub Organization</a></li>
                <li><a href="https://github.com/OrbisLoom/vertecs" target="_blank" rel="noopener">Vertecs Repository</a></li>
                <li><a href="https://github.com/OrbisLoom/website" target="_blank" rel="noopener">Website Source</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>${c.footer.rights}</span>
            <span>orbisloom.com · Powered by @orbisloom/vertecs@0.2.0</span>
          </div>
        </div>
      </footer>
    </div>
  `;

  // Wire event handlers
  document.getElementById('btn-lang')?.addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('orbisloom.lang', lang); } catch { /* ignore */ }
    renderApp();
  });

  document.getElementById('btn-theme')?.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('orbisloom.theme', theme); } catch { /* ignore */ }
    renderApp();
  });

  document.getElementById('btn-renderer')?.addEventListener('click', () => {
    if (!webglAvailable) return;
    rendererMode = rendererMode === 'vertecs' ? 'dom' : 'vertecs';
    try { localStorage.setItem('orbisloom.renderer', rendererMode); } catch { /* ignore */ }
    renderApp();
  });

  document.getElementById('btn-enable-webgl')?.addEventListener('click', () => {
    if (!webglAvailable) return;
    rendererMode = 'vertecs';
    try { localStorage.setItem('orbisloom.renderer', 'vertecs'); } catch { /* ignore */ }
    renderApp();
  });

  document.getElementById('btn-swap-surface')?.addEventListener('click', () => {
    if (!vertecsHandle) return;
    currentSurface = vertecsHandle.swapSurface();
    const btn = document.getElementById('btn-swap-surface');
    if (btn) {
      btn.textContent =
        lang === 'zh'
          ? `热切表面: ${currentSurface === 'loom' ? '线框' : '织纬'}`
          : `Swap Surface: ${currentSurface === 'loom' ? 'Wireframe' : 'Loom'}`;
    }
  });

  document.getElementById('btn-pulse')?.addEventListener('click', () => {
    vertecsHandle?.pulse(1.0);
  });

  const copyInstallBtn = document.getElementById('btn-copy-install') as HTMLButtonElement | null;
  copyInstallBtn?.addEventListener('click', () => copyText('npm install @orbisloom/vertecs', copyInstallBtn));

  const copyKitBtn = document.getElementById('btn-copy-kit') as HTMLButtonElement | null;
  copyKitBtn?.addEventListener('click', () => copyText(selectedKit.code, copyKitBtn));

  const copyQsBtn = document.getElementById('btn-copy-qs') as HTMLButtonElement | null;
  copyQsBtn?.addEventListener('click', () => copyText(selectedTab.code, copyQsBtn));

  document.querySelectorAll<HTMLButtonElement>('[data-kit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeKitId = btn.dataset.kit || 'core';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-code-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCodeTabId = btn.dataset.codeTab || 'headless';
      renderApp();
    });
  });

  void syncRendererEngine();
}

renderApp();
