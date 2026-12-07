export type Lang = 'en' | 'zh';
export type ThemeMode = 'dark' | 'light';
export type RendererMode = 'vertecs' | 'dom';

export interface MinimalCopy {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly installCmd: string;
  readonly copy: string;
  readonly copied: string;
  readonly ctaBench: string;
  readonly ctaBenchShort: string;
  readonly ctaGithub: string;
  readonly ctaNpm: string;
  readonly linkOrig: string;
  readonly linkVert: string;
  readonly linkDocs: string;
  readonly swapLoom: string;
  readonly swapWire: string;
  readonly rendererVertecs: string;
  readonly rendererVertecsShort: string;
  readonly rendererDom: string;
  readonly rendererDomShort: string;
  readonly domFootNote: string;
}

export const MINIMAL_COPY: Record<Lang, MinimalCopy> = {
  en: {
    eyebrow: 'ORBISLOOM  ·  VERTECS v0.2.0  ·  MIT',
    title: 'Weave Deterministic Worlds.',
    subtitle: 'Headless-first TypeScript 3D ECS Engine · WebGL2 / WebGPU',
    installCmd: 'npm i @orbisloom/vertecs',
    copy: 'Copy',
    copied: 'Copied',
    ctaBench: 'Benchmarks & Live Demos  ↗',
    ctaBenchShort: 'Benchmarks & Demos ↗',
    ctaGithub: 'GitHub  ↗',
    ctaNpm: 'npm  ↗',
    linkOrig: 'Original Demo',
    linkVert: 'Vertecs Demo',
    linkDocs: 'Docs',
    swapLoom: 'Swap: Wireframe',
    swapWire: 'Swap: Loom',
    rendererVertecs: 'Vertecs WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM Fallback',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM Fallback · Zero WebGL',
  },
  zh: {
    eyebrow: 'ORBISLOOM  ·  VERTECS v0.2.0  ·  MIT 开源',
    title: '编织确定性的三维世界。',
    subtitle: '无头优先的 TypeScript 3D ECS 引擎 · WebGL2 / WebGPU',
    installCmd: 'npm i @orbisloom/vertecs',
    copy: '复制',
    copied: '已复制',
    ctaBench: '性能基准与实机试玩  ↗',
    ctaBenchShort: '基准报告与试玩 ↗',
    ctaGithub: 'GitHub  ↗',
    ctaNpm: 'npm  ↗',
    linkOrig: '原版试玩',
    linkVert: 'Vertecs 版',
    linkDocs: '架构文档',
    swapLoom: '热切: 线框',
    swapWire: '热切: 织纬',
    rendererVertecs: 'Vertecs WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM 降级',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM 降级模式 · 零 WebGL',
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
