# Architecture — Beta

- Vite production target ES2020, relative base path, no network art requests; Playables mode loads the official SDK before game code. ES modules (JavaScript prototype), Three.js 0.188.0. Three.js upstream MIT notice is included in public/third-party; project source license not selected.
- src/rules.js: independent deterministic state, bounded integer cells, occupancy/validation, history, undo/reset, goal. No browser or render dependencies. Persistence and challenge state are handled in separate modules.
- src/main.js: procedural mesh generation, opaque world, orthographic camera, input pointer gestures, raycast picking, render adapter, DOM controls.
- WebGL: deterministic triangulated terrain, connected lake bank/surface meshes, instanced grid and props grouped by geometry/material, instance-to-cell mapping, shared geometry and materials. Asset footprint kept low; no external art or audio.
- Canvas 2D fallback: same orthographic projection and game state with simple shape render and screen-space approximate object picking. WebGL initialization failures and context loss handled. Rendering fallback is deliberately not pixel-identical.
- Default render draws on changes; benchmark query (?bench) forces continuous WebGL draws to establish GPU baseline. High DPR capped 1.5; low .85. Animation callbacks paused in hidden tabs.
- src/terrain.js: deterministic elevation/coast, four-neighbor group and lake level calculation, shared edge masks. Placement preview is transient, confirmation alone commits rule state.
- Physical device performance and full picking matrix remain beta gates. Game rules/progression remain separate from effects.

- src/ecology.js: pure habitat and scoring functions, fixed tool-sequence challenges, read-only placement forecast, reversible deterministic progression. Rendering derives forest growth and visitors from this state. Challenge singleton remains independent from persistent home.

- src/profile.js: schema v3 validation and v1/v2 migration, independent localStorage key, home object list & expansion stage, claimed challenge IDs and max stars, collection IDs. Seed balance derived from claimed IDs minus expansion cost, preventing duplicate rewards. No external services, no 1.x migration. Failed/corrupt reads leave stored value untouched; failed writes remain in-memory and show status. Home undo history is session-only.

- src/discoveries.js: deterministic seasonal catalogue, eligibility and collection transaction, no randomness or paid gating. Challenge ecology scoring separate from home seasonal visits. src/guide-art.js draws original miniatures on canvas. v2 adds season and validated species IDs.

- src/content.js: UTC day/week deterministic level mirror from eight original tutorials, independent rolling record IDs (60 per kind), derived achievements and settings defaults. Challenge rewards and rotating best stars are isolated. src/i18n.js: zh-Hant/en player copy translation. Profile v3 stores settings and records. Native Web Audio short filtered noise feedback (no music, muted initially); local PNG export from rendered canvas, no server upload. Low detail uses Lambert materials for props; 2.5D can also be selected in settings.

- src/entry.js: first-frame splash, prepare platform, then initialize the game. Vite separates the Three.js renderer/core into chunks. Pages and Playables are separate output builds; only the latter includes the official SDK.
- src/platform.js: cloud adapter validates loaded profile before allowing saves; serializes writes and excludes UI locale. SDK unavailable in candidate mode or failed cloud load does not fall back to localStorage. Platform mute overrides feedback; pause saves and cancels rendering/audio and makes controls inert; resume redraws. No player-facing external sharing on Playables.
- Beta: keyboard cursor, focus-specific Enter, low-detail Lambert terrain/props and instanced wildlife; profile remains schema v3.

- Beta.2 batches opaque props and wildlife by shared geometry, material type, flat shading and sidedness; per-instance colors retain the palette. No change to instance-to-cell raycast mapping. Low WebGL mode caps backing pixels at 240,000 (CSS coordinates unchanged). `?bench&full` uses a separate validated benchmark profile in memory; no local/cloud reads or writes, unsupported in Playables build.
