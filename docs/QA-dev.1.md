# QA — 2.0-dev.1 Living Terrain
2026-12-30 | **Automated functional PASS; hardware acceptance pending**

## Scope and environment
Production Vite build, Node 24, Chromium headless with SwiftShader software WebGL, Linux cloud. Touch emulation, not physical devices. Same browser harness as dev.0. Screenshots inspected for desktop, portrait, landscape and forced 2.5D; natural shoreline, initial forest and L-shaped lake visible in each. Stylized geometry remains provisional.

| Functional check | Desktop | Portrait 390×844 | Landscape 844×390 | Forced 2.5D |
|---|---|---|---|---|
| Load, mode, five builds with preview/confirm, occupied rejection | PASS | PASS | PASS | PASS |
| Undo, zoom/reset, drag/pinch, restart confirmation, Esc | PASS | PASS | PASS | PASS |
| Adjacent lake merge and undo separation | PASS | PASS | PASS | PASS |
| Browser errors | None | None | None | None |
| Quality / WebGL context loss | PASS | PASS | PASS | N/A |

WebGL disabled (no override) auto-fallback and build: PASS. Node unit tests 5/5 (including deterministic terrain, edge-only water grouping, common lake level and undo). Production build PASS, 586.06 KB JS / 151.71 KB gzip; Vite chunk warning remains.

## Continuous-render benchmark
Three one-second samples per profile, initial island (nine props) vs five extra flower groups; low after one undo. Fallback numbers are RAF callback rate, not GPU frame throughput.

| Profile | Initial FPS | Loaded FPS | Low quality FPS |
|---|---|---|---|
| Desktop | 26–49 | 23–29 | 26–28 |
| Mobile portrait | 41–51 | 35–42 | 42–55 |
| Mobile landscape | 36–46 | 35–41 | 31–54 |
| 2.5D | 60 RAF/s | 60 RAF/s | N/A |

WebGL draw calls 34→36, loaded 20,420 triangles. Compared with dev.0, added vegetation, terrain mesh, initial props, water geometry; desktop software performance regressed and misses 30 FPS floor. Default renders only when dirty. Do not infer real phone performance. Raw [results](qa-dev.1-results.json).

## Open issues / acceptance
- Existing 3D frontmost raycast and terrain picking, selection outlines, visible lake bank; actual dense canopy/transparency and all camera occlusion angles still need manual QA. Fallback picking is approximate.
- Preview of lake uses connected-level data; final water boundary is grid-backed rather than freeform. No dynamic shadows.
- Physical iOS/Android, touch latency, battery/thermal, maximum occupancy and accessibility still unverified. Physical acceptance deferred to beta at the owner's request to advance milestones sequentially; not considered passed.
- No ecology scoring or permanent save until following milestones.

Reproduce: npm ci; npm test; npm run build; python tests/browser_smoke.py (Playwright + Chromium, optional CHROMIUM_PATH). Live deployment tracked in repository Actions.

## Published smoke (2026-12-30)
Commit 338b7b111efd5cfc79fbbb7d5bf0477430aaaa18; [Actions run 52707445702](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52707445702): build/deploy success. Public Pages Chrome forced 2.5D showed dev.1, preview lake (count stayed 0), confirm (1/5), and undo (0/5), PASS. Actual public WebGL/physical mobile pending.
