export type Lang = 'en' | 'zh';
export type ArtStyle = 'obsidian' | 'silk' | 'porcelain';
export type RendererMode = 'vertecs' | 'dom';

export interface MinimalCopy {
  readonly title: string;
  readonly subTag: string;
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
  readonly styleObsidian: string;
  readonly styleObsidianShort: string;
  readonly styleSilk: string;
  readonly styleSilkShort: string;
  readonly stylePorcelain: string;
  readonly stylePorcelainShort: string;
  readonly rendererVertecs: string;
  readonly rendererVertecsShort: string;
  readonly rendererDom: string;
  readonly rendererDomShort: string;
  readonly domFootNote: string;
}

export const MINIMAL_COPY: Record<Lang, MinimalCopy> = {
  en: {
    title: 'Weave Deterministic Worlds.',
    subTag: 'VERTECS 0.2  ·  3D ECS ENGINE',
    installCmd: 'npm i @orbisloom/vertecs',
    copied: 'Copied ✓',
    ctaBench: 'Benchmarks & Demos  ↗',
    ctaBenchShort: 'Benchmarks & Demos  ↗',
    ctaGithub: 'GitHub  ↗',
    linkOrig: 'Original',
    linkOrigShort: 'Original',
    linkVert: 'Vertecs',
    linkVertShort: 'Vertecs',
    linkDocs: 'Docs',
    styleObsidian: '01 Obsidian',
    styleObsidianShort: 'Obsidian',
    styleSilk: '02 Silk Loom',
    styleSilkShort: 'Silk',
    stylePorcelain: '03 Porcelain',
    stylePorcelainShort: 'Porcelain',
    rendererVertecs: 'WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM Fallback',
  },
  zh: {
    title: '编织确定性的三维世界。',
    subTag: 'VERTECS 0.2  ·  3D ECS 引擎',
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
    styleObsidian: '01 黑曜石',
    styleObsidianShort: '黑曜石',
    styleSilk: '02 光丝织机',
    styleSilkShort: '光丝',
    stylePorcelain: '03 白画廊',
    stylePorcelainShort: '白画廊',
    rendererVertecs: 'WebGL2',
    rendererVertecsShort: 'WebGL2',
    rendererDom: 'DOM',
    rendererDomShort: 'DOM',
    domFootNote: 'DOM 降级',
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

export function isLightStyle(style: ArtStyle): boolean {
  return style === 'porcelain';
}
