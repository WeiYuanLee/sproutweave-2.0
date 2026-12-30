# Sproutweave 2.2-dev.1 — Island Exploration QA

**Tested commit:** `f0d039109ba48999569648d9888284df9ae9cd20`. GitHub Actions [run 52791296274](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52791296274) completed successfully; the release changes after it are documentation only. The recovery candidate was reconstructed from the original workspace edits after disconnection, so the full CI re-test was required.

## Tested scope
- Five original expedition islands, tasks and procedural previews. Distinct biomes in both 3D and fallback; shared legal building cells and ground elevations.
- All five missions are solvable, first reward adds one seed, repeat claim cannot farm seeds, stars improve, undo and home isolation remain intact.
- Save v5 migration reads v1–v4, rejects invalid expeditions; prior tutorial rewards and daily/weekly records remain independent.
- Map UI inspected in the original local workspace before disconnect. Recovery CI creates fresh screenshots in `recovery-qa` artifact 18258367738 (retention 7 days); reconstructed screenshots weren't separately inspected after the disconnection.

## Test results
| Suite | Result |
|---|---|
| Node rules and persistence | 20/20 PASS |
| Production and Playables builds | PASS |
| Expedition browser | 4/4 PASS; 20 three-star island solves, reward/reload/expansion |
| Existing world controls | 4/4 PASS |
| SDK mock | 3/3 PASS |
| Locale / rotation | 4/4 PASS |
| Discovery | 4/4 PASS |
| Home / error handling | 6/6 PASS (whole script exit 0) |
| Original challenges | 4/4 PASS; 32 three-star scores |
| Responsive / keyboard / occlusion / cold load / repeat undo | 14/14 PASS (whole script exit 0) |
| Rendering smoke | 4/4 PASS |
| Diagnostic save isolation | 2/2 PASS |
| 59-cell full home benchmark | PASS (pixel budget and data validity) |

The 10 browser scripts completed successfully; 49 grouped checks, distinct from island/level solves. Raw selected logs: [qa-2.2-ci-excerpts.txt](qa-2.2-ci-excerpts.txt).

## Performance (Linux GitHub-hosted Chromium / SwiftShader, five readings after warmup)
| Simulated device | High FPS | Low FPS | Low backing pixels |
|---|---:|---:|---:|
| Desktop 1280×800 | 11 | 33 | 239553 |
| Portrait 390×844 | 16 | 49–50 | 237327 |
| Landscape 844×390 | 15 | 47–48 | 237327 |

43/41 high/low calls, 38,572/12,552 triangles. Full island low software-rendered performance is below the aspirational 60 FPS in CI; lower compute capacity than earlier local 2.1 tests means direct FPS comparisons are not valid. Geometry count unchanged vs 2.1. Actual mobile GPU/thermal and player onboarding not independently tested. Keep selectable low/2.5D, no claims of actual mobile 60 FPS.

## Limits
This is a development candidate, not 2.2 formal release or YouTube Playables certification. Weather is manual; terrain deco isn't hydrological simulation. Five islands use shared cell/elevation geometry, distinct biome visuals, starter objects and missions; no persistent free building on expeditions. No external assets, advertisements or new license. 1.x unchanged.
