# Sproutweave 2.3-dev.1 — Living Stories QA

Tested candidate `51e7eae2c91a2b4f7031a73fa79bf63c79a73661` under [run 52794785960](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52794785960), success. The preceding candidate failed initial home load because wildlife initialization ran before renderer state was initialized; moved first rebuild to after renderer state initialization and repeated the entire suite.

## Scope
- Nine species, six original base conditions unchanged; three rare species with time/weather/season and habitat conditions.
- Connected two-cell habitat routes, cyclical roam/feed/rest, nocturnal behavior and reduced-motion position reset. 3D instancing and 2.5D share movement offsets. Updates capped to about 5.5/s high, 2.5/s low; full scene remains responsive to camera/input.
- v6 journal preserves first time/weather/season for new discoveries. Older collections remain and no fabricated first observation is created. Original six-species achievement remains collectible.
- No animal breeding, survival simulation, random gacha, live telemetry or new license. No changes to challenge scores.

## Regression
| Suite | Status |
|---|---|
| Rules / migrations / new behavior | 21/21 PASS |
| Normal and Playables builds | PASS |
| Rare species, behavior, nine-entry journal and reduce motion | 4/4 PASS |
| Previous 10 browser suites (expeditions, worlds, SDK, content, discovery, home, challenges, responsive, smoke, diagnostic) | 49/49 grouped checks PASS |
| 59-cell dense benchmark | PASS (valid occupancy/low pixel cap) |
| Previous live 2.2 HTML verified in QA job | PASS |

Log evidence: [qa-2.3-ci-excerpts.txt](qa-2.3-ci-excerpts.txt). Screenshots produced by CI artifact `qa-2.3` (ID 18259239631, 7-day retention). The executor was unavailable; screenshot bytes were not independently visually inspected; layout/test assertions and artifact are provided, physical device visual review pending.

## Full home performance, Linux Chromium / SwiftShader

| Simulated device | High FPS | Low FPS | Low rendering pixels |
|---|---:|---:|---:|
| Desktop | 8–10 | 30 | 239553 |
| Portrait | 14 | 46–47 | 237327 |
| Landscape | 13 | 42–44 | 237327 |

43/41 draw calls and 38,572/12,552 triangles, unchanged vs 2.2. Low software FPS remains 30+; not 60 FPS hardware certification. Relative FPS cannot be reliably compared between runner instances. If thermal and high-density hardware review reveals issues, prefer reduced motion/low and consider further LOD. The 15-minute physical/soak and real-player acceptance and official YouTube approval remain open.
