# QA — 2.0-dev.2 Restoration Loop
2026-12-30 | **Functional validation; real-device acceptance remains pending**

## Gameplay
Eight original fixed-inventory tutorial challenges, deterministic four-neighbor connections, forest (3 connected trees), meadow (3 connected flowers), wetland (2 connected waters plus adjacent flower), coast rock bonuses. Visitors are derived from actual habitat conditions, not random or paid. Score = base + connection + habitat + visitors. Preview shows the resulting score and breakdown without committing. Every challenge has a verified 3-star placement sequence; 1 star indicates attempts with the habitat objective unmet, 2 meets objective, 3 additionally meets score. Player may undo the final turn before moving on.
 
## Environment & automated tests
Production build; Node 24, Chromium headless software WebGL (SwiftShader); desktop and simulated touch, not real devices. No external asset downloads. 
- Unit tests 8/8: valid terrain, atomic input, undo/reset, lake group, terrain deterministic, all 8 solutions and full undo, habitat/visitor condition, tool inventory/preview.
- Browser challenge: actual coordinate clicks or touch, confirmation, final stars, undo and Escape in each of 8 challenges per profile (32 scenarios), all pass. No uncaught page errors.
- Regression suite: retained dev.1 sandbox, five builds, lake merge/undo, orbit/zoom, restart safety, WebGL context loss and disabled-WebGL fallback. 
- Visual inspection: 3D and fallback screenshot contact sheet, level 8 after completion, forest, flowers, wetland and miniature visitors visible. Models remain very small and static; dynamic animal migration and field guide belong to dev.4. 
- No real-device FPS claim; no save/profile yet (dev.3).

## Reproduce
`npm ci; npm test; npm run build`
`python tests/browser_smoke.py` and `python tests/challenge_browser.py` with Python Playwright + Chromium (optional CHROMIUM_PATH).
Raw [challenge results](qa-dev.2-challenges.json) and [regression results](qa-dev.2-results.json).

## Performance regression — final isolated run
Reduced terrain subdivisions (96×12 to 72×9) and tiny petal mesh resolution. Loaded sandbox triangle count 13,556 vs dev.1 20,420 (~34% lower), draw calls 37→41 (includes habitat visitors). Continuous rendering with 3 one-second samples, five extra flowers, low quality after undo:
| Profile | Initial high FPS | Loaded high FPS | Low FPS |
|---|---:|---:|---:|
| Desktop | 26–54 | 27–30 | 31–33 |
| Portrait | 48–60 | 39–42 | 47–60 |
| Landscape | 41–53 | 38–43 | 30–60 |
| Fallback | 60 RAF/s | 60 RAF/s | N/A |
All four regression profiles and separate disabled-WebGL launch passed. Continuous rendering is a stress test, default gameplay remains render-on-demand. Initial bundle ~592 KB minified (~154 KB gzip); Vite warning remains. No 60 FPS hardware guarantee.

## Published smoke (2026-12-30)
Commit fa591600407d8f23cf320ee762f15869a569eb6f; [Actions run 52708534116](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52708534116), build/deploy success. Public Pages Chrome forced 2.5D displayed dev.2, preview scores 0→2→7→28, placed 3 adjacent trees, showed forest 1/1, 28/28 points and ★★★. PASS. Public WebGL and hardware testing remain pending.
