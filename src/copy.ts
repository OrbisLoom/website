export type Lang = 'en' | 'zh';
export type ArtStyle = 'obsidian' | 'silk' | 'porcelain';
export type RendererMode = 'vertecs' | 'dom';

export interface SpecTile {
  readonly index: string;
  readonly title: string;
  readonly metric: string;
  readonly desc: string;
}

export interface MinimalCopy {
  readonly title: string;
  readonly subTag: string;
  readonly installCmd: string;
  readonly copied: string;
  readonly ctaBench: string;
  readonly ctaBenchShort: string;
  readonly ctaGithub: string;
  readonly linkSpecs: string;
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
  readonly specsHeader: string;
  readonly specsSub: string;
  readonly specsClose: string;
  readonly specsTiles: readonly SpecTile[];
}

export const MINIMAL_COPY: Record<Lang, MinimalCopy> = {
  en: {
    title: 'Weave Deterministic Worlds.',
    subTag: 'VERTECS 0.3  ·  3D ECS ENGINE',
    installCmd: 'npm i @orbisloom/vertecs',
    copied: 'Copied ✓',
    ctaBench: 'Benchmarks & Demos  ↗',
    ctaBenchShort: 'Benchmarks & Demos  ↗',
    ctaGithub: 'GitHub  ↗',
    linkSpecs: 'Specs',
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
    specsHeader: 'VERTECS 0.3  ·  TECHNICAL SPECIFICATIONS',
    specsSub: 'Live Quasi-DOM WebGL2 Grid · Scissor Clip · Built-in Scrollbar',
    specsClose: 'Close ✕',
    specsTiles: [
      {
        index: '01',
        title: 'Headless Core',
        metric: '0 Three.js',
        desc: 'Deterministic ECS, CommandBus & EventBus running natively in Node.js.',
      },
      {
        index: '02',
        title: 'Quasi-DOM UI 0.3',
        metric: 'Flex · Grid · Clip',
        desc: 'Weighted flexGrow/Shrink, % sizing, minColWidth Grid, Scissor clip & Scrollbar.',
      },
      {
        index: '03',
        title: 'Auto BatchedMesh',
        metric: '-81.4% Draw Calls',
        desc: '+131.8% 1% Low FPS on Cinderwatch locked to identical three@0.170.',
      },
      {
        index: '04',
        title: 'Slot Hot-Swap',
        metric: '0ms Rollback',
        desc: 'Transactional swap() across Systems, Plugins & RenderPasses at runtime.',
      },
      {
        index: '05',
        title: 'SoATable & Workers',
        metric: '27× Tick Speed',
        desc: '8-byte aligned typed columns with SharedArrayBuffer frame transport.',
      },
      {
        index: '06',
        title: 'Dual Backend & Kits',
        metric: 'WebGL2 / WebGPU',
        desc: '6 tree-shakeable opt-in kits (effects, camera, postprocess, replay, storage, neural).',
      },
    ],
  },
  zh: {
    title: '编织确定性的三维世界。',
    subTag: 'VERTECS 0.3  ·  3D ECS 引擎',
    installCmd: 'npm i @orbisloom/vertecs',
    copied: '已复制 ✓',
    ctaBench: '基准报告与试玩  ↗',
    ctaBenchShort: '基准报告与试玩  ↗',
    ctaGithub: 'GitHub  ↗',
    linkSpecs: '引擎规格',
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
    specsHeader: 'VERTECS 0.3  ·  技术规格总览',
    specsSub: '当前面板由 WebGL2 准 DOM 网格 · Scissor 裁切 · 内置滚动条原生渲染',
    specsClose: '关闭 ✕',
    specsTiles: [
      {
        index: '01',
        title: '无头确定性核心',
        metric: '零 Three.js 依赖',
        desc: '纯 Node.js 确定性 ECS、CommandBus 与 24 通道 EventBus。',
      },
      {
        index: '02',
        title: '准 DOM UI 0.3',
        metric: 'Flex · Grid · 裁切',
        desc: '加权 flexGrow/Shrink、百分比、响应式 Grid、Scissor 裁切与滚动条。',
      },
      {
        index: '03',
        title: '硬件 BatchedMesh',
        metric: 'Draw Calls -81.4%',
        desc: '同渲染后端 Cinderwatch 基准：120Hz 1% Low 帧率提升 +131.8%。',
      },
      {
        index: '04',
        title: '槽位原子热切',
        metric: '零停机回滚',
        desc: '运行时按 slot 原子热替换系统、插件与渲染 Pass，失败自动回滚。',
      },
      {
        index: '05',
        title: 'SoA 与多线程桥',
        metric: '27× 批算提速',
        desc: '8 字节对齐连续内存列，支持 Transfer 与 SharedArrayBuffer 传输。',
      },
      {
        index: '06',
        title: '双后端与按需套件',
        metric: 'WebGL2 / WebGPU',
        desc: '6 大可摇树独立子包（特效、相机、后处理、回放、存储、神经渲染）。',
      },
    ],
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
