export type Lang = 'en' | 'zh';
export type ThemeMode = 'dark' | 'light';
export type RendererMode = 'vertecs' | 'dom';

export interface MinimalCopy {
  readonly title: string;
  readonly installCmd: string;
  readonly copied: string;
  readonly ctaBench: string;
  readonly ctaBenchShort: string;
  readonly ctaGithub: string;
  readonly linkOrig: string;
  readonly linkOrigShort: string;
  readonly linkVert: string;
  readonly linkVertShort: string;
  readonly linkDocs: string;
  readonly swapLoom: string;
  readonly swapWire: string;
  readonly swapShortLoom: string;
  readonly swapShortWire: string;
  readonly rendererVertecs: string;
  readonly rendererVertecsShort: string;
  readonly rendererDom: string;
  readonly rendererDomShort: string;
  readonly domFootNote: string;
}

export const MINIMAL_COPY: Record<Lang, MinimalCopy> = {
  en: {
    title: 'Weave Deterministic Worlds.',
    installCmd: 'npm i @orbisloom/vertecs',
    copied: 'Copied ✓',
    ctaBench: 'Benchmarks & Demos  ↗',
    ctaBenchShort: 'Benchmarks & Demos  ↗',
    ctaGithub: 'GitHub  ↗',
    linkOrig: 'Original Demo',
    linkOrigShort: 'Original',
    linkVert: 'Vertecs Demo',
    linkVertShort: 'Vertecs',
    linkDocs: 'Docs',
    swapLoom: 'Wireframe',
    swapWire: 'Solid Loom',
    swapShortLoom: 'Wire',
    swapShortWire: 'Solid',
    rendererVertecs: 'Vertecs WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM Fallback',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM · Zero WebGL',
  },
  zh: {
    title: '编织确定性的三维世界。',
    installCmd: 'npm i @orbisloom/vertecs',
    copied: '已复制 ✓',
    ctaBench: '基准报告与试玩  ↗',
    ctaBenchShort: '基准报告与试玩  ↗',
    ctaGithub: 'GitHub  ↗',
    linkOrig: '原版试玩',
    linkOrigShort: '原版',
    linkVert: 'Vertecs 版',
    linkVertShort: 'Vertecs',
    linkDocs: '文档',
    swapLoom: '线框模式',
    swapWire: '织纬实体',
    swapShortLoom: '线框',
    swapShortWire: '实体',
    rendererVertecs: 'Vertecs WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM 降级',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM 降级 · 零 WebGL',
  },
};

export const URLS = {
  benchmarks: '/benchmarks/cinderwatch/',
  demoOrig: '/demos/cinderwatch-original/#fps=1',
  demoVert: '/demos/cinderwatch-vertecs/#fps=1',
  github: 'https://github.com/OrbisLoom/vertecs',
  npm: 'https://www.npmjs.com/package/@orbisloom/vertecs',
  docs: 'https://github.com/OrbisLoom/vertecs/blob/main/docs/architecture.md',
} as const;
