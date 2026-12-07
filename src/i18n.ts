export type Lang = 'en' | 'zh';

export interface KitItem {
  readonly id: string;
  readonly subpath: string;
  readonly size: string;
  readonly headless: boolean;
  readonly badge: string;
  readonly title: string;
  readonly summary: string;
  readonly classes: readonly string[];
  readonly code: string;
}

export interface CodeTab {
  readonly id: string;
  readonly label: string;
  readonly filename: string;
  readonly code: string;
}

export interface SiteCopy {
  readonly nav: {
    readonly architecture: string;
    readonly kits: string;
    readonly benchmarks: string;
    readonly quickstart: string;
    readonly report: string;
  };
  readonly hero: {
    readonly eyebrow: string;
    readonly titleLine1: string;
    readonly titleLine2: string;
    readonly subtitle: string;
    readonly ctaPrimary: string;
    readonly ctaSecondary: string;
    readonly ctaReport: string;
    readonly copied: string;
    readonly copyLabel: string;
    readonly stats: readonly { value: string; label: string }[];
  };
  readonly pillars: {
    readonly tag: string;
    readonly heading: string;
    readonly lead: string;
    readonly items: readonly {
      readonly eyebrow: string;
      readonly title: string;
      readonly desc: string;
      readonly metric: string;
    }[];
  };
  readonly architecture: {
    readonly tag: string;
    readonly heading: string;
    readonly lead: string;
    readonly caption: string;
    readonly docLink: string;
  };
  readonly kits: {
    readonly tag: string;
    readonly heading: string;
    readonly lead: string;
    readonly headlessBadge: string;
    readonly threeBadge: string;
    readonly items: readonly KitItem[];
  };
  readonly benchmarks: {
    readonly tag: string;
    readonly heading: string;
    readonly lead: string;
    readonly cinderTitle: string;
    readonly cinderSubtitle: string;
    readonly cinderCta: string;
    readonly cinderCards: readonly {
      readonly metric: string;
      readonly delta: string;
      readonly detail: string;
    }[];
    readonly microTitle: string;
    readonly microRows: readonly {
      readonly name: string;
      readonly time: string;
      readonly note: string;
    }[];
    readonly envNote: string;
  };
  readonly quickstart: {
    readonly tag: string;
    readonly heading: string;
    readonly lead: string;
    readonly tabs: readonly CodeTab[];
  };
  readonly footer: {
    readonly tagline: string;
    readonly colEngine: string;
    readonly colResources: string;
    readonly colCommunity: string;
    readonly rights: string;
  };
}

export const COPY: Record<Lang, SiteCopy> = {
  en: {
    nav: {
      architecture: 'Architecture',
      kits: 'Opt-In Kits',
      benchmarks: 'Benchmarks',
      quickstart: 'Quick Start',
      report: 'Cinderwatch Report',
    },
    hero: {
      eyebrow: '@orbisloom/vertecs v0.2.0 · MIT · Sigstore Verified',
      titleLine1: 'Weave Deterministic',
      titleLine2: '3D Worlds at Scale.',
      subtitle:
        'OrbisLoom builds Vertecs — a headless-first, AI-native TypeScript 3D ECS engine with schema-validated CommandBus, zero-downtime slot hot-swapping, and automatic BatchedMesh WebGL2 / WebGPU rendering.',
      ctaPrimary: 'Get Started',
      ctaSecondary: 'GitHub',
      ctaReport: 'Live Cinderwatch Report',
      copied: 'Copied!',
      copyLabel: 'Copy install command',
      stats: [
        { value: '2.39 kB', label: 'Headless Core Entry (0 Three.js)' },
        { value: '329×', label: 'Realtime Node.js Simulation' },
        { value: '-73.4%', label: 'Draw Calls via BatchedMesh' },
        { value: '79 / 79', label: 'Automated Architecture Tests' },
      ],
    },
    pillars: {
      tag: 'Core Principles',
      heading: 'Built for Mechanical Sympathy & AI-Native Worlds',
      lead: 'Every abstraction in Vertecs aligns directly with CPU cache locality, single-frame GPU submission, and deterministic agent control.',
      items: [
        {
          eyebrow: '01 · Headless-First CWM',
          title: 'Zero-DOM Deterministic Simulation',
          desc: 'Import @orbisloom/vertecs/core in Node.js with zero Three.js or DOM dependencies. Run 60Hz fixed-timestep worlds, contiguous SoATable physics, and deterministic replay at 329× realtime.',
          metric: '25.9× faster 10k-body tick',
        },
        {
          eyebrow: '02 · Smart Render Layer',
          title: 'Automatic BatchedMesh & Dual Backend',
          desc: 'Style-agnostic SceneHost with automatic THREE.BatchedMesh pooling, DataTexture MaterialRegistry, GPU probing, AdaptiveRenderGovernor, and WebGL2 / WebGPU switching with compile-time DCE.',
          metric: '+11.6% FPS · -73.4% DC',
        },
        {
          eyebrow: '03 · Dynamic Assembly',
          title: 'Slot-Based Zero-Downtime Hot-Swap',
          desc: 'Swap gameplay plugins (game.swap) or rendering surfaces (host.swap) live by capability slot without destroying world entities — with automatic owner cleanup and transactional rollback.',
          metric: '3.23 µs hot-swap cycle',
        },
        {
          eyebrow: '04 · AI-Native Tooling',
          title: 'CommandBus, DAG Events & Native TSX',
          desc: 'Every external mutation routes through S-schema-validated CommandBus (exporting JSON Schema for AI agents), backed by hierarchical EventBus DAGs and zero-React EC/UI TSX reconciliation.',
          metric: '2.47× faster UI patching',
        },
      ],
    },
    architecture: {
      tag: 'System Architecture',
      heading: 'Clean Separation Between World Truth and GPU Presentation',
      lead: 'Vertecs stays 100% style-agnostic and domain-neutral. Art styles, post-processing, camera rigs, replay logs, and neural bridges plug in cleanly through tree-shakeable subpath kits.',
      caption: 'Pure-vector architectural map — automatically adapts to dark and light themes.',
      docLink: 'Read full Architecture Spec →',
    },
    kits: {
      tag: 'Tree-Shakeable Subpath Kits',
      heading: 'Pay Only For What You Import — Extend Like System',
      lead: 'Every optional kit ships as an isolated ESM subpath export (sideEffects: false) with zero pollution of core or main bundles, and exposes protected template methods for OOP class inheritance.',
      headlessBadge: 'Headless · 0 Three.js',
      threeBadge: 'Three.js Opt-In',
      items: [
        {
          id: 'core',
          subpath: '@orbisloom/vertecs/core',
          size: '2.39 kB',
          headless: true,
          badge: 'Kernel',
          title: 'Headless ECS, Slot Hot-Swap & CommandBus',
          summary: 'World, FixedTimestep, SoATable, CommandBus + S schema, EventBus DAG, SaveRegistry, and transactional game.swap().',
          classes: ['World', 'System', 'CommandBus', 'SoATable', 'SaveRegistry'],
          code: `import { createGame, definePlugin } from '@orbisloom/vertecs/core';

const rulesAi = definePlugin({ id: 'ai.rules', slot: 'ai.brain', setup(ctx) { /* ... */ } });
const agentAi = definePlugin({ id: 'ai.agent', slot: 'ai.brain', setup(ctx) { /* ... */ } });

const game = createGame({ plugins: [rulesAi] });
// Zero-downtime swap by capability slot — keeps world entities alive
game.swap('ai.brain', agentAi, { transferEntities: true });`,
        },
        {
          id: 'effects',
          subpath: '@orbisloom/vertecs/effects',
          size: '16.1 kB',
          headless: false,
          badge: '3D Effects',
          title: 'Contact Shadows, Spatial Batching & Occlusion Dither',
          summary: 'Single draw-call ContactShadowPool, floating-origin SpatialInstanceBatch, and screen-space occlusion dither shaders.',
          classes: ['ContactShadowPool', 'SpatialInstanceBatch', 'createOcclusionDither'],
          code: `import * as THREE from 'three';
import { ContactShadowPool, type ContactShadowSlot } from '@orbisloom/vertecs/effects';

class HexShadowPool extends ContactShadowPool {
  protected override createGeometry() { return new THREE.CircleGeometry(1, 6); }
  protected override writeSlotMatrix(slot: Readonly<ContactShadowSlot>, out: THREE.Matrix4) {
    super.writeSlotMatrix(slot, out);
    // Custom elevation scaling or yaw alignment
  }
}`,
        },
        {
          id: 'camera',
          subpath: '@orbisloom/vertecs/camera',
          size: '12.2 kB',
          headless: false,
          badge: 'Camera',
          title: 'Floating-Origin Orbit Camera ScenePlugin',
          summary: 'Passive pointer-move frame latching, perspective/orthographic switching, frustum window checks, and protected hooks.',
          classes: ['CameraOrbitPlugin', 'createCameraOrbitPlugin', 'CAMERA_ORBIT'],
          code: `import { CameraOrbitPlugin, type CameraAppliedInfo } from '@orbisloom/vertecs/camera';

class TacticianCamera extends CameraOrbitPlugin {
  protected override computePerspectiveDistance(span: number, fov: number, aspect: number) {
    return super.computePerspectiveDistance(span, fov, aspect) * 1.15;
  }
  protected override onCameraApplied(ev: CameraAppliedInfo) {
    super.onCameraApplied(ev);
    syncMinimapFrustum(ev.worldPosition, ev.span);
  }
}`,
        },
        {
          id: 'postprocess',
          subpath: '@orbisloom/vertecs/postprocess',
          size: '10.8 kB',
          headless: false,
          badge: 'Post-FX',
          title: 'Lazy Post-Process Graph with Fast-Path Gate',
          summary: 'Isolates EffectComposer, GTAOPass, and UnrealBloomPass from the main bundle; zero offscreen overhead when disabled.',
          classes: ['PostProcessPlugin', 'createPostProcessPlugin', 'POST_PROCESS'],
          code: `import { PostProcessPlugin } from '@orbisloom/vertecs/postprocess';

class InkPostProcess extends PostProcessPlugin {
  outlineEnabled = true;
  protected override wantExtraPasses() { return this.outlineEnabled; }
  protected override createExtraPasses(ctx) {
    return [new MyInkOutlinePass(ctx.scene, ctx.camera)];
  }
}`,
        },
        {
          id: 'replay',
          subpath: '@orbisloom/vertecs/replay',
          size: '5.03 kB',
          headless: true,
          badge: 'Determinism',
          title: 'Deterministic CommandLog & World Digest',
          summary: 'Records external CommandBus actions + WorldClock scale changes for bit-exact Node.js replay and regression checks.',
          classes: ['CommandLog', 'installCommandLog', 'replayLog', 'worldDigest'],
          code: `import { CommandLog, installCommandLog, replayLog } from '@orbisloom/vertecs/replay';

class FilteredLog extends CommandLog {
  protected override shouldRecord(ev) {
    return super.shouldRecord(ev) && !ev.cmd.op.startsWith('debug.');
  }
}
const log = installCommandLog(world, saveRegistry, new FilteredLog(world));`,
        },
        {
          id: 'storage',
          subpath: '@orbisloom/vertecs/storage',
          size: '4.55 kB',
          headless: true,
          badge: 'Persistence',
          title: 'Monotonic LoadProgress & IndexedDB Cache',
          summary: 'Smooth asymptotic boot progress tracker and version-hashed IndexedDB cache with automatic Node.js fallback.',
          classes: ['LoadProgress', 'createPersistCache'],
          code: `import { LoadProgress, createPersistCache } from '@orbisloom/vertecs/storage';

const cache = createPersistCache({ dbName: 'world-cache', versionHash: 'v2' });
const terrain = await cache.persisted('terrain', seedKey, () => generatePlanet(seedKey));`,
        },
        {
          id: 'neural',
          subpath: '@orbisloom/vertecs/neural',
          size: '4.6 kB schema · 62 kB full',
          headless: false,
          badge: 'Experimental',
          title: 'Greybox Conditioning & Async Neural Bridge',
          summary: 'SemanticVisual, bijective 24-bit EntityId color codec, WebGL2 MRT GreyboxConditionPlugin, and WebSocket/WebRTC transports.',
          classes: ['GreyboxConditionPlugin', 'NeuralRendererPlugin', 'WebRtcNeuralTransport', 'WebSocketNeuralTransport'],
          code: `import { NeuralRendererPlugin, WebSocketNeuralTransport } from '@orbisloom/vertecs/neural';

// Lazy-load and hot-swap the live rendering surface without restarting gameplay
host.swap('renderer.surface', new NeuralRendererPlugin({
  transport: new WebSocketNeuralTransport({ url: 'ws://127.0.0.1:8090/ws/vtnl', mode: 'push' }),
  mode: 'split',
}));`,
        },
      ],
    },
    benchmarks: {
      tag: 'Verified Benchmarks',
      heading: 'Measured Against Real Production 3D Workloads',
      lead: 'Refactored Cinderwatch (a 19-subsystem 3D tower defense game) on the exact same Three.js WebGL2 backend — 94.45% bit-exact 0-diff pixels, zero GL errors.',
      cinderTitle: 'Cinderwatch 3D Refactor (Same three@0.170.0 Backend)',
      cinderSubtitle: '19 global scripts & 135 standalone meshes → Headless Vertecs ECS + 5 BatchedMesh pools.',
      cinderCta: 'Open Interactive Full Report ↗',
      cinderCards: [
        { metric: '1,610.2 FPS', delta: '+11.6% FPS · +17.7% 1% Low', detail: 'Wave 4 uncapped vs 1,442.7 FPS original' },
        { metric: '42.9 Draw Calls', delta: '-73.4% GPU Draw Calls', detail: 'Down from 161.3 DC via BatchedMesh' },
        { metric: '269.3 kB gzip', delta: '-19.3% Decoded Bundle', detail: '879.9 kB decoded vs 1,090.2 kB original' },
        { metric: '289 ms / 95s', delta: '329× Realtime Headless', detail: '4-wave combat bit-exact in Node.js' },
      ],
      microTitle: 'Engine Core Microbenchmarks (npm run bench)',
      microRows: [
        { name: 'Tick 10,000 bodies (SoATable Float32Array)', time: '15.74 µs', note: '25.9× faster than JS objects' },
        { name: '10k SoA commit + poll (InlineTransport)', time: '1.58 µs', note: 'Zero-copy single-thread sync' },
        { name: 'Idle frame w/ 50 hasEvents systems', time: '0.56 µs', note: '1.78M ops/sec empty-frame fast path' },
        { name: 'Plugin hot-swap cycle (use + unuse)', time: '3.23 µs', note: 'Leak-free dynamic mount/unmount' },
        { name: 'UI 37 nodes incremental patch (mountUI)', time: '21.98 µs', note: '2.47× faster than rebuild' },
      ],
      envNote: 'Intel Core i7-14700K · 64 GB RAM · RTX 5090 D · Node.js v24.22.1 · Chrome 158 (1280×720, isolated browser profile per run).',
    },
    quickstart: {
      tag: 'Quick Start',
      heading: 'Start Headless in 20 Lines. Scale to Full 3D.',
      lead: 'Zero boilerplate. Progressive microkernel APIs scale smoothly from a 15-line prototype to multi-team plugin architectures.',
      tabs: [
        {
          id: 'headless',
          label: 'Headless ECS',
          filename: 'sim.ts',
          code: `import { createGame, defineComponent, defineSystem, S } from '@orbisloom/vertecs/core';

const Position = defineComponent('Position', { x: 0, y: 0 });
const Velocity = defineComponent('Velocity', { vx: 2, vy: 0 });

const MoveSystem = defineSystem({
  name: 'MoveSystem',
  phase: 'physics',
  run({ world, dt }) {
    for (const e of world.queryEntities(Position, Velocity)) {
      e.getComponent(Position)!.x += e.getComponent(Velocity)!.vx * dt;
    }
  },
});

const game = createGame({ fixedDt: 1 / 60 });
const scout = game.world.createEntity('scout');
scout.addComponent(new Position({ x: 0, y: 0 }));
scout.addComponent(new Velocity({ vx: 2, vy: 0 }));
game.world.addSystem(MoveSystem);

game.commands.define({
  op: 'actor.boost',
  summary: 'Boost velocity',
  args: S.obj({ delta: S.num({ min: -10, max: 10 }) }),
  handler: ({ delta }) => {
    scout.getComponent(Velocity)!.vx += delta;
    return { ok: true };
  },
});

game.commands.dispatch({ source: 'player:1', op: 'actor.boost', args: { delta: 3 } });
game.step(1 / 60); // Deterministic 60Hz tick in pure Node.js`,
        },
        {
          id: 'hotswap',
          label: 'Slot Hot-Swap',
          filename: 'hotswap.ts',
          code: `import { createSceneHost } from '@orbisloom/vertecs';

const host = createSceneHost({ canvas });
host.use(pbrSurfacePlugin); // slot: 'renderer.surface'

// Dynamically load & swap render surface at runtime — zero downtime, UI stays crisp
const { GreyboxConditionPlugin } = await import('@orbisloom/vertecs/neural');
host.swap('renderer.surface', new GreyboxConditionPlugin({
  slot: 'renderer.surface',
  presentToScreen: true,
  resolution: [512, 288],
}));

// If a replacement plugin throws during mount(), SceneHost automatically rolls back`,
        },
        {
          id: 'webgpu',
          label: 'WebGL2 / WebGPU',
          filename: 'scene.ts',
          code: `import { createSceneHostAsync } from '@orbisloom/vertecs/webgpu';
import { createCameraOrbitPlugin } from '@orbisloom/vertecs/camera';

// Automatically uses WebGPU when navigator.gpu is available, falls back to WebGL2.
// Set Vite define { __VERTECS_BACKEND__: '"webgl"' } to strip WebGPU chunks completely.
const host = await createSceneHostAsync({
  canvas,
  backend: 'auto',
});

host.use(createCameraOrbitPlugin({
  camFree: true,
  isRuntime: true,
  orbit: { pitch: 42, yaw: 35, fov: 45 },
  params: { tx: 0, tz: 0, span: 48 },
  getGroundHeight: () => 0,
}));`,
        },
      ],
    },
    footer: {
      tagline: 'Open-source deterministic 3D engine & AI-native world tooling.',
      colEngine: 'Engine',
      colResources: 'Resources',
      colCommunity: 'Ecosystem',
      rights: '© 2026 OrbisLoom. Released under the MIT License.',
    },
  },
  zh: {
    nav: {
      architecture: '分层架构',
      kits: '按需套件',
      benchmarks: '实测基准',
      quickstart: '快速上手',
      report: 'Cinderwatch 报告',
    },
    hero: {
      eyebrow: '@orbisloom/vertecs v0.2.0 · MIT 开源 · Sigstore 溯源认证',
      titleLine1: '编织全端确定性运行的',
      titleLine2: '3D 游戏世界。',
      subtitle:
        'OrbisLoom 开源推出 Vertecs —— 无头优先、AI 原生友好的 TypeScript 3D ECS 引擎：内置 Schema 校验 CommandBus、不断电槽位热拆装与自动 BatchedMesh（WebGL2 / WebGPU）渲染管线。',
      ctaPrimary: '快速开始',
      ctaSecondary: 'GitHub 仓库',
      ctaReport: '查看 Cinderwatch 基准报告',
      copied: '已复制！',
      copyLabel: '复制安装命令',
      stats: [
        { value: '2.39 kB', label: '无头核心入口（零 Three.js）' },
        { value: '329×', label: 'Node.js 确定性加速模拟' },
        { value: '-73.4%', label: 'BatchedMesh Draw Call 降幅' },
        { value: '79 / 79', label: '自动化架构与单元守卫' },
      ],
    },
    pillars: {
      tag: '核心设计原则',
      heading: '为硬件亲和与 AI 原生世界而生的微内核',
      lead: 'Vertecs 的每一层抽象都围绕 CPU 缓存局部性、单帧 GPU 合批提交以及确定性指令流展开。',
      items: [
        {
          eyebrow: '01 · 无头优先 CWM',
          title: '零 DOM 确定性代码世界模型',
          desc: '@orbisloom/vertecs/core 零 Three.js 与 DOM 依赖，在纯 Node.js 中运行 60Hz 固定步长 ECS、连续内存 SoATable 物理与确定性指令回放，速度达 329× 实时。',
          metric: '万体更新快 25.9×',
        },
        {
          eyebrow: '02 · 智能渲染合批层',
          title: '自动 BatchedMesh 与双后端',
          desc: '默认风格中立的 SceneHost 微内核，内置自动 THREE.BatchedMesh 合批、DataTexture 材质表、GPU 能力探测与自适应降级，支持 WebGL2 / WebGPU 编译期裁剪。',
          metric: 'FPS +11.6% · DC -73.4%',
        },
        {
          eyebrow: '03 · 运行时动态拆装',
          title: '基于槽位的不断电热替换',
          desc: '通过能力槽位（slot）随时执行 game.swap / host.swap 热替换逻辑或渲染插件，保留世界实体不断电，自动回收旧 Pass 并在异常时原子回滚。',
          metric: '热插拔周期仅 3.23 µs',
        },
        {
          eyebrow: '04 · AI 原生接口',
          title: 'CommandBus、DAG 事件与零 React TSX',
          desc: '所有外部变更经由内置 S Schema 校验的 CommandBus（一键导出 JSON Schema 供 AI Agent 调用），配合层级 EventBus 并行波次与原生 EC/UI TSX 增量协调。',
          metric: 'UI 增量刷新快 2.47×',
        },
      ],
    },
    architecture: {
      tag: '系统分层架构',
      heading: '世界逻辑真相与 GPU 表现层彻底解耦',
      lead: '核心引擎保持 100% 风格中立与领域无关；美术风格、后处理、相机、回放与神经渲染桥接全部以树摇子路径按需装载。',
      caption: '纯矢量架构全景图 —— 自动跟随页面暗色 / 亮色主题无缝切换。',
      docLink: '阅读完整架构规范文档 →',
    },
    kits: {
      tag: '按需子路径能力包',
      heading: '按需引入零污染，支持像 System 一样 extends 扩写',
      lead: '全部扩展套件独立分包导出（sideEffects: false），绝不污染主入口或无头核心，同时开放 protected 模板方法供子类做代码级定制。',
      headlessBadge: '纯无头 · 零 Three.js',
      threeBadge: 'Three.js 按需包',
      items: [
        {
          id: 'core',
          subpath: '@orbisloom/vertecs/core',
          size: '2.39 kB',
          headless: true,
          badge: '核心微内核',
          title: '无头 ECS、槽位热替换与 CommandBus',
          summary: '包含 World、FixedTimestep、SoATable、CommandBus + S 校验、EventBus DAG、SaveRegistry 与事务级 game.swap()。',
          classes: ['World', 'System', 'CommandBus', 'SoATable', 'SaveRegistry'],
          code: `import { createGame, definePlugin } from '@orbisloom/vertecs/core';

const rulesAi = definePlugin({ id: 'ai.rules', slot: 'ai.brain', setup(ctx) { /* ... */ } });
const agentAi = definePlugin({ id: 'ai.agent', slot: 'ai.brain', setup(ctx) { /* ... */ } });

const game = createGame({ plugins: [rulesAi] });
// 按能力槽位不断电热替换，世界实体状态原地保留
game.swap('ai.brain', agentAi, { transferEntities: true });`,
        },
        {
          id: 'effects',
          subpath: '@orbisloom/vertecs/effects',
          size: '16.1 kB',
          headless: false,
          badge: '3D 视效',
          title: '单 Draw Call 接触阴影、空间合批与遮挡镂空',
          summary: 'ContactShadowPool、浮动原点 SpatialInstanceBatch 与屏幕空间遮挡抖动着色器（SEE_GLSL）。',
          classes: ['ContactShadowPool', 'SpatialInstanceBatch', 'createOcclusionDither'],
          code: `import * as THREE from 'three';
import { ContactShadowPool, type ContactShadowSlot } from '@orbisloom/vertecs/effects';

class HexShadowPool extends ContactShadowPool {
  protected override createGeometry() { return new THREE.CircleGeometry(1, 6); }
  protected override writeSlotMatrix(slot: Readonly<ContactShadowSlot>, out: THREE.Matrix4) {
    super.writeSlotMatrix(slot, out);
    // 可叠加高度衰减或朝向旋转
  }
}`,
        },
        {
          id: 'camera',
          subpath: '@orbisloom/vertecs/camera',
          size: '12.2 kB',
          headless: false,
          badge: '相机插件',
          title: '浮动原点自由轨道相机插件',
          summary: '被动指针合帧防卡顿、透视/正交切换、视锥窗口检测与完整 protected 扩写钩子。',
          classes: ['CameraOrbitPlugin', 'createCameraOrbitPlugin', 'CAMERA_ORBIT'],
          code: `import { CameraOrbitPlugin, type CameraAppliedInfo } from '@orbisloom/vertecs/camera';

class TacticianCamera extends CameraOrbitPlugin {
  protected override computePerspectiveDistance(span: number, fov: number, aspect: number) {
    return super.computePerspectiveDistance(span, fov, aspect) * 1.15;
  }
  protected override onCameraApplied(ev: CameraAppliedInfo) {
    super.onCameraApplied(ev);
    syncMinimapFrustum(ev.worldPosition, ev.span);
  }
}`,
        },
        {
          id: 'postprocess',
          subpath: '@orbisloom/vertecs/postprocess',
          size: '10.8 kB',
          headless: false,
          badge: '后处理',
          title: '懒加载后处理管线与零拷贝 Fast Path 闸门',
          summary: '将 EffectComposer、GTAOPass、UnrealBloomPass 彻底隔离出主包，关闭时零离屏开销。',
          classes: ['PostProcessPlugin', 'createPostProcessPlugin', 'POST_PROCESS'],
          code: `import { PostProcessPlugin } from '@orbisloom/vertecs/postprocess';

class InkPostProcess extends PostProcessPlugin {
  outlineEnabled = true;
  protected override wantExtraPasses() { return this.outlineEnabled; }
  protected override createExtraPasses(ctx) {
    return [new MyInkOutlinePass(ctx.scene, ctx.camera)];
  }
}`,
        },
        {
          id: 'replay',
          subpath: '@orbisloom/vertecs/replay',
          size: '5.03 kB',
          headless: true,
          badge: '确定性回放',
          title: '确定性指令日志与世界摘要校验',
          summary: '记录外部 CommandBus 指令与 WorldClock 倍速切换，支持纯 Node.js 逐帧复现与 worldDigest 校验。',
          classes: ['CommandLog', 'installCommandLog', 'replayLog', 'worldDigest'],
          code: `import { CommandLog, installCommandLog, replayLog } from '@orbisloom/vertecs/replay';

class FilteredLog extends CommandLog {
  protected override shouldRecord(ev) {
    return super.shouldRecord(ev) && !ev.cmd.op.startsWith('debug.');
  }
}
const log = installCommandLog(world, saveRegistry, new FilteredLog(world));`,
        },
        {
          id: 'storage',
          subpath: '@orbisloom/vertecs/storage',
          size: '4.55 kB',
          headless: true,
          badge: '持久化缓存',
          title: '单调加载进度与 IndexedDB 缓存',
          summary: '平滑防倒退启动进度条 LoadProgress 与带版本指纹的 IndexedDB 持久化缓存（无头环境自动降级）。',
          classes: ['LoadProgress', 'createPersistCache'],
          code: `import { LoadProgress, createPersistCache } from '@orbisloom/vertecs/storage';

const cache = createPersistCache({ dbName: 'world-cache', versionHash: 'v2' });
const terrain = await cache.persisted('terrain', seedKey, () => generatePlanet(seedKey));`,
        },
        {
          id: 'neural',
          subpath: '@orbisloom/vertecs/neural',
          size: '4.6 kB schema · 62 kB 完整包',
          headless: false,
          badge: '前瞻接口',
          title: '白模条件帧与异步神经渲染桥接',
          summary: '预留厂商中立接口：SemanticVisual、24-bit 可逆 EntityId 色码、WebGL2 MRT 白模导出与 WebSocket / WebRTC 传输器。',
          classes: ['GreyboxConditionPlugin', 'NeuralRendererPlugin', 'WebRtcNeuralTransport', 'WebSocketNeuralTransport'],
          code: `import { NeuralRendererPlugin, WebSocketNeuralTransport } from '@orbisloom/vertecs/neural';

// 按需动态加载并不断电热替换表面渲染插件
host.swap('renderer.surface', new NeuralRendererPlugin({
  transport: new WebSocketNeuralTransport({ url: 'ws://127.0.0.1:8090/ws/vtnl', mode: 'push' }),
  mode: 'split',
}));`,
        },
      ],
    },
    benchmarks: {
      tag: '真实性能基准',
      heading: '经由真实多系统 3D 游戏重构检验',
      lead: '在严格同版 Three.js WebGL2 后端下重构开源 3D 塔防游戏 Cinderwatch（19 个子系统）—— 静态画面 94.45% 逐比特 0 误差，全程 0 GL 错误。',
      cinderTitle: 'Cinderwatch 3D 塔防重构对比（同版 three@0.170.0）',
      cinderSubtitle: '19 份全局脚本 + 135 个独立 Mesh → 无头 Vertecs ECS + 5 个 BatchedMesh 合批池。',
      cinderCta: '打开完整交互对比报告 ↗',
      cinderCards: [
        { metric: '1,610.2 FPS', delta: 'FPS +11.6% · 1% Low +17.7%', detail: '第 4 波不限帧对比原版 1,442.7 FPS' },
        { metric: '42.9 Draw Calls', delta: 'GPU Draw Call 降幅 -73.4%', detail: '通过 BatchedMesh 从 161.3 DC 压至 42.9' },
        { metric: '269.3 kB gzip', delta: '解压后包体缩小 -19.3%', detail: '879.9 kB 对比原版 1,090.2 kB' },
        { metric: '289 ms / 95s', delta: '329× 实时无头模拟', detail: '纯 Node.js 完整 4 波战斗逐比特复现' },
      ],
      microTitle: '引擎内核微基准（npm run bench）',
      microRows: [
        { name: '10,000 实体更新（SoATable Float32Array）', time: '15.74 µs', note: '比传统 JS 组件对象快 25.9×' },
        { name: '10k SoA 帧提交 + 拉取（InlineTransport）', time: '1.58 µs', note: '单线程零拷贝同步' },
        { name: '50 个 hasEvents 系统空帧快路径', time: '0.56 µs', note: '178 万 ops/sec O(1) 跳过' },
        { name: '插件热插拔周期（use + unuse）', time: '3.23 µs', note: '零泄漏动态挂载与回收' },
        { name: '37 节点 UI 增量更新（mountUI）', time: '21.98 µs', note: '比全量重建快 2.47×' },
      ],
      envNote: '测试环境：Intel Core i7-14700K · 64 GB RAM · RTX 5090 D · Node.js v24.22.1 · Chrome 158（1280×720，每项均独立冷启浏览器）。',
    },
    quickstart: {
      tag: '快速上手',
      heading: '20 行启动无头世界，平滑演进至完整 3D。',
      lead: '渐进式微内核 API：从单文件原型到多团队插件化工程与动态热替换，零学习断层。',
      tabs: [
        {
          id: 'headless',
          label: '无头 ECS',
          filename: 'sim.ts',
          code: `import { createGame, defineComponent, defineSystem, S } from '@orbisloom/vertecs/core';

const Position = defineComponent('Position', { x: 0, y: 0 });
const Velocity = defineComponent('Velocity', { vx: 2, vy: 0 });

const MoveSystem = defineSystem({
  name: 'MoveSystem',
  phase: 'physics',
  run({ world, dt }) {
    for (const e of world.queryEntities(Position, Velocity)) {
      e.getComponent(Position)!.x += e.getComponent(Velocity)!.vx * dt;
    }
  },
});

const game = createGame({ fixedDt: 1 / 60 });
const scout = game.world.createEntity('scout');
scout.addComponent(new Position({ x: 0, y: 0 }));
scout.addComponent(new Velocity({ vx: 2, vy: 0 }));
game.world.addSystem(MoveSystem);

game.commands.define({
  op: 'actor.boost',
  summary: '提升移动速度',
  args: S.obj({ delta: S.num({ min: -10, max: 10 }) }),
  handler: ({ delta }) => {
    scout.getComponent(Velocity)!.vx += delta;
    return { ok: true };
  },
});

game.commands.dispatch({ source: 'player:1', op: 'actor.boost', args: { delta: 3 } });
game.step(1 / 60); // 纯 Node.js 60Hz 确定性步进`,
        },
        {
          id: 'hotswap',
          label: '槽位热替换',
          filename: 'hotswap.ts',
          code: `import { createSceneHost } from '@orbisloom/vertecs';

const host = createSceneHost({ canvas });
host.use(pbrSurfacePlugin); // slot: 'renderer.surface'

// 运行时按需动态加载并不断电热替换表面渲染，UI 始终锐利
const { GreyboxConditionPlugin } = await import('@orbisloom/vertecs/neural');
host.swap('renderer.surface', new GreyboxConditionPlugin({
  slot: 'renderer.surface',
  presentToScreen: true,
  resolution: [512, 288],
}));

// 若新插件 mount() 抛错，SceneHost 自动原子回滚至旧插件`,
        },
        {
          id: 'webgpu',
          label: 'WebGL2 / WebGPU',
          filename: 'scene.ts',
          code: `import { createSceneHostAsync } from '@orbisloom/vertecs/webgpu';
import { createCameraOrbitPlugin } from '@orbisloom/vertecs/camera';

// 自动优先 WebGPU，不可用时无缝回退 WebGL2；
// 构建时配置 __VERTECS_BACKEND__: '"webgl"' 可彻底剔除 WebGPU 产物
const host = await createSceneHostAsync({
  canvas,
  backend: 'auto',
});

host.use(createCameraOrbitPlugin({
  camFree: true,
  isRuntime: true,
  orbit: { pitch: 42, yaw: 35, fov: 45 },
  params: { tx: 0, tz: 0, span: 48 },
  getGroundHeight: () => 0,
}));`,
        },
      ],
    },
    footer: {
      tagline: '开源确定性 3D 引擎与 AI 原生世界工具栈。',
      colEngine: '引擎',
      colResources: '资源文档',
      colCommunity: '生态链接',
      rights: '© 2026 OrbisLoom. 基于 MIT 许可证开源。',
    },
  },
};
