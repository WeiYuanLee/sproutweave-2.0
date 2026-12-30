# Foundation architecture

- Vite production target ES2020, relative base path, no network asset requests after load. ES modules (JavaScript prototype), Three.js 0.188.0. Three.js upstream MIT notice is included in public/third-party; project source license not selected.
- src/rules.js: independent deterministic state, bounded integer cells, occupancy/validation, history, undo/reset, goal. No browser or render dependencies. No persistence or challenge state yet.
- src/main.js: procedural mesh generation, opaque world, orthographic camera, input pointer gestures, raycast picking, render adapter, DOM controls.
- WebGL: terrain contour bands, instanced grid and props grouped by geometry/material, instance-to-cell mapping, shared geometry and materials. Asset footprint kept low; no external art or audio.
- Canvas 2D fallback: same orthographic projection and game state with simple shape render and screen-space approximate object picking. WebGL initialization failures and context loss handled. Rendering fallback is deliberately not pixel-identical.
- Default render draws on changes; benchmark query (?bench) forces continuous WebGL draws to establish GPU baseline. High DPR capped 1.5; low .85. Animation callbacks paused in hidden tabs.
- Dev.1 gate: smooth mobile real-device testing, visual review and picking matrix. Game rules/progression remain separate from effects.
