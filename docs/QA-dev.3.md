# QA — 2.0-dev.3 Home Island
2026-12-30 | **Automated functional validation / physical device acceptance pending**

## Functional
- 11/11 pure rule tests: includes all dev.2 tests, idempotent claims, challenge and home isolation, valid expansion/locked cells, save schema/invalid version, malformed save and quota failures. 
- Home browser suite on Chromium software WebGL desktop 1280×800, mobile touch 390×844, landscape 844×390 and forced 2.5D: actual clicks/taps, three-star completion, claim twice, rock unlock, navigation, place and reload, lake unlock, expansion with two seeds, placement in expanded cell, undo, removal and restored object after reload. 
- Malformed stored JSON: original preserved and in-memory play remains possible; quota write failure shown.
- All 8 challenges still solvable at 3 stars in all four profiles; dev.1 sandbox regression kept.
- Screenshots reviewed. Main island has the same terrain silhouette with more buildable tiles on expansion (not a larger terrain mesh); initial 15 buildable cells, then 35, then full island. In portrait mission card can partly obscure far coastline; player can pan.
- Persistence is local to browser/origin, no sync/account. Home objects, expansion, claimed challenge IDs and best stars persist. Undo stack and unclaimed in-progress challenge are session-local. Collection storage reserved for dev.4. Reset keeps rewards and expansion.
- Physical iOS/Android performance, browser storage eviction, player acceptance unavailable. No claim hardware FPS.

## Reproduce
npm ci; npm test; npm run build; python tests/home_browser.py; python tests/challenge_browser.py; python tests/browser_smoke.py; python tests/home_benchmark.py (Playwright + Chromium, optional CHROMIUM_PATH; execute benchmark without concurrent tests).

## Fully expanded stress test (59 occupied cells)
Legal v1 save seeded with five earned rewards and both expansions; clustered trees, blooms, lakes and rocks. Software WebGL continuous render, three samples. Low-quality mode now reduces vegetation, removes lake glints and rim tufts, caps DPR; no gameplay effect.
| Profile | High FPS | Low FPS |
|---|---:|---:|
| Desktop | 15–38 | 14–26 |
| Portrait touch emulation | 22–45 | 24–51 |
| Landscape touch emulation | 19–45 | 21–42 |
High-quality 52 draw calls, 43,556 triangles. Previous no-LOD full island low-quality samples desktop 13–19, portrait 20–35, landscape 18–30. LOD improved some samples but the 30 FPS floor is still not consistently met under software rendering. Treat as open performance issue, not pass. Default game renders on demand; 2.5D compatible path available. Physical GPU/thermal testing remains beta requirement. [Raw result](qa-dev.3-home-benchmark.json)

## Final regression results
- [Home and save exceptions](qa-dev.3-home-results.json): 6/6 profiles/cases PASS.
- [Challenge regression](qa-dev.3-challenges.json): 32/32 solved with 3 stars; undo/Escape PASS.
- [Sandbox and renderer regression](qa-dev.3-results.json): all four profiles + disabled WebGL PASS; 5 flowers loaded 13,332 triangles. Low quality samples desktop 30–38 FPS, portrait 44–60, landscape 30–60. Full island results above remain the more demanding test. 
- All final tests ran sequentially after LOD revision; production build PASS. JS chunk >500 KB warning remains.

## Published smoke (2026-12-30)
Commit 29f5c39d480d56b1f5245710f8d2e7382c1e502d; [Actions run 52710091625](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52710091625), build/deploy success. Public Pages forced 2.5D: opened home (2/15), built tree (3/15), autosave indicator, reload retained 3/15 and 9 score. PASS. Public hardware WebGL unverified.
