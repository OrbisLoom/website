# OrbisLoom Official Website (`orbisloom.com`)

Official brand & engine showcase for **[OrbisLoom](https://github.com/OrbisLoom)** and **`@orbisloom/vertecs`**.

## Dual-Renderer Architecture

- **Vertecs WebGL2 Edition (Default on WebGL2 devices)**: Lazily loads `@orbisloom/vertecs@0.2.0` (`createGame`, `defineSystem`, `CommandBus`, `SceneHost`, `InstancedEffectPool`) to render an interactive S-3 3D Orbital Loom with 96 live ECS entities, live telemetry, and real `host.swap('renderer.surface', ...)` surface hot-swapping.
- **DOM Fallback Edition (Automatic when WebGL2 is unavailable, or `?renderer=dom`)**: Never downloads Three.js; renders an ultra-lightweight (~21 kB gzip) celestial UI shell with a zero-dependency 2D Canvas orbital preview.

## Development & Build

```bash
npm install
npm run dev      # http://localhost:5192
npm run build    # outputs dist/
```

## License

MIT
