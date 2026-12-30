# QA — 2.0-dev.4 Discoveries
2026-12-30 | **Functional PASS / real-device acceptance pending**

## Functionality
- 6 original stylized animal species, common vs rare, eligibility computed from actual adjacency/habitat and season. Season freely selected; habitat loss/season change causes visitors to leave, previous discoveries remain recorded. Challenge score and visitors unchanged.
- Guide: original procedural canvas miniatures, silhouettes before discovery, rarity, explicit requirement, visiting/collected status; first discovery banner and short model pulse respect system reduced-motion preference. This is event-driven migration, not a continuous animal simulation. 
- 13/13 rule tests: previous 11 and six species deterministic unlock, dedupe, migration, v1→v2 save and invalid season rejection.
- Browser discovery: with legal seeded fully expanded v1 home, spring 4 discoveries, autumn 5, winter 6; season switch removes spring species from active visits, repeat does not duplicate collection. Reload preserves season and collection; challenge view doesn't pollute collection; guide shows 6 cards and known state. Desktop, portrait, landscape, forced 2.5D PASS.
- Visual inspection desktop and portrait guide, landscape and 2.5D screenshots retained as local test artifacts. Animal models are still small in world; guide enlarges original illustrated forms. 
- No external models, textures, music or paid random system. Physical-device/touch latency/long-session QA pending.

## Reproduce
npm ci; npm test; npm run build; python tests/discovery_browser.py; python tests/home_browser.py; python tests/challenge_browser.py; python tests/browser_smoke.py; python tests/home_benchmark.py. Playwright + Chromium (optional CHROMIUM_PATH).

## Final regression / performance
[Discovery](qa-dev.4-discovery.json), [home](qa-dev.4-home-results.json), [all 8 tutorials](qa-dev.4-challenges.json), [sandbox/render](qa-dev.4-results.json) all PASS, including disabled WebGL and save exceptions.
- Loaded 5-flower sandbox: 13,332 triangles, 41 draw calls; software WebGL low FPS desktop 28–37, portrait 51–60, landscape 35–60. 
- Fully expanded 59-object home in spring, 60 calls and 43,924 triangles (includes deer and other visitors):
| Device | High FPS | Low FPS |
|---|---:|---:|
| Desktop | 15–40 | 15–23 |
| Portrait | 21–47 | 17–60 |
| Landscape | 20–45 | 18–48 |
[Raw max occupancy](qa-dev.4-home-benchmark.json). Model additions increase draw calls by 8; continuous-render software desktop remains below target. This is an open issue, not accepted physical performance. Default game draws only on changes except short discovery pulse. Dev.5 should expose easy 2.5D and further low-quality optimization.

## Published smoke (2026-12-30)
Commit 333e3b18c86dc32c3e0f2aae4997fdbe3b90d868; [Actions run 52711188470](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52711188470), build/deploy success. Public forced 2.5D retained dev.3's home (3/15), opened 6-card guide and hints, planted third connected tree, discovered 蕨羽雀, collection 1/6; reload retained 4/15, visitor 1, guide 1/6. PASS.
