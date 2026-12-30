# QA — 2.0-dev.5 UX & Content
2026-12-30 | **Automated functional validation / physical device + player acceptance pending**

## Scope
- Daily/weekly deterministic mirrored tutorial configurations (UTC daily midnight, Monday weekly); weekly uses the later four tutorial designs. Records separate from home rewards, best stars only, up to 60 records per kind. No new seeds from rotating content.
- 6 derived achievements; tutorial replay; settings zh-Hant/en, sound, reduced motion, high/low/2.5D.
- Sound is short procedural non-musical feedback; default muted. No continuous music/asset downloads. Browser toggle tested; audible level requires real-device review.
- Local 1200×800 PNG thumbnail export; no network share/post. Credits and MIT license notice.
- Schema v3 migrates v1/v2; settings and challenge records saved locally. 8 new core tutorials remain; old 60 and other four old locales not migrated pending playtest.

## Tests
- 15/15 pure Node tests: 366 days × daily/weekly, 732 configurations deterministically solvable for 3 stars, repeats cannot farm seeds; achievements, settings, save migration, locale.
- Actual pointer taps in desktop, portrait, landscape, fallback: daily+weekly both 3 stars (rotate camera if frontmost canopy covers a target), independent records, repeat claim, achievement display, English/Chinese settings persistence, tutorial, 2.5D switch and reload, PNG export PASS. Visual inspection includes landscape/portrait UI, achievements and PNG (not blank).
- Prior discovery, home, tutorial and sandbox regression suites execute against same build.
- Browser viewport emulation and software WebGL, no physical devices. First-screen five-second understanding and long-term fun require human player test; not claimed.
- English and Traditional Chinese current locales; no independent native-speaker review. No official Playables SDK integration yet.

## Reproduce
npm ci; npm test; npm run build; python tests/content_browser.py; python tests/discovery_browser.py; python tests/home_browser.py; python tests/challenge_browser.py; python tests/browser_smoke.py; python tests/home_benchmark.py. Python Playwright + Chromium, optional CHROMIUM_PATH.

## Performance / regression
[Content tests](qa-dev.5-content.json): four profiles PASS; after adding collapsible panel and best-stars display, retested both features and 3D↔2.5D on supported browser. [Discovery](qa-dev.5-discovery.json), [home](qa-dev.5-home-results.json), [tutorial](qa-dev.5-challenges.json), [sandbox](qa-dev.5-results.json) PASS in full regression. Final small UI-only improvements retested content/tutorial/home. 
Full 59-object software WebGL benchmark before final UI-only refinements: 60 draw calls, 43,924 triangles. Desktop high 14–39 FPS, low 13–32; portrait high 23–44, low 19–51; landscape high 20–42, low 18–56. [Raw benchmark](qa-dev.5-home-benchmark.json). Performance still below desired floor in parts; users may now explicitly choose 2.5D. Final build ~621 KB JS minified, ~165 KB gzip, Vite warning remains.

## Published smoke (2026-12-30)
Commit 96d5cf6147c63ad74906b9717c6e4a83ff9664af; [Actions run 52712753696](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52712753696), build/deploy success. Public forced 2.5D retained 4/15 home and 1/6 collection; settings opened; English and Traditional Chinese switching confirmed. Public hardware WebGL unverified.
