# QA report — Sproutweave 2.0-dev.0 Foundation
2026-12-30 | Prototype | **Automated functional PASS; real-device acceptance pending**

## Environment
Node 24.24.0; Vite 7.2.2; Three.js 0.188.0; Python Playwright; Chromium 158 headless (Sparticuz binary), SwiftShader software WebGL, Linux cloud VM (AMD EPYC 9V74). Mobile is browser viewport + touch emulation, not physical iPhone/Android. Built production bundle served on loopback HTTP.

## Functional test matrix
| Check | Desktop 1280×800 DPR 1 | Mobile 390×844 DPR 2 | Landscape 844×390 DPR 2 | Forced 2.5D |
| --- | --- | --- | --- | --- |
| Load, correct render mode, no uncaught page errors | PASS | PASS | PASS | PASS |
| Five flower placements, exact selected cells, occupied cell rejected, goal | PASS | PASS | PASS | PASS |
| Undo, zoom buttons, reset camera | PASS | PASS | PASS | PASS |
| Drag orbit / shift pan (desktop), simulated two-finger pinch (mobile) | PASS | PASS | PASS | PASS |
| Low quality switch | PASS | PASS | PASS | N/A |
| Restart confirmation, Space/Enter no unintended action, cancel, reset, Esc | PASS | PASS | PASS | PASS |
| WebGL context loss switches to fallback | PASS | PASS | PASS | N/A |

Separate disabled-WebGL browser launches without query override and places object in 2.5D: PASS.
Pure rule tests: 3/3 PASS (valid terrain, atomic placement rejection, goal/undo/reset). Production Vite build PASS. Browser screenshots inspected in all four layouts.

## Benchmark — continuous render with ?bench
Three one-second samples after warm-up; range (not a guaranteed average). High quality with initial five props versus five extra flower groups. Low quality measured after undo (four extra groups). 2.5D reports requestAnimationFrame callback rate, not continuous render throughput.
| Device profile | Initial high FPS | Five added high FPS | Four added low FPS |
| --- | --- | --- | --- |
| Desktop | 31–34 | 27–31 | 26–33 |
| Mobile portrait | 51–60 | 31–44 | 41–60 |
| Mobile landscape | 42–56 | 34–46 | 38–60 |
| 2.5D fallback | 60 RAF/s | 60 RAF/s | N/A |

Initial prototype draw calls increased 129→274 during five extra flower placements. Instancing and smaller petal geometry reduced draw calls to 26→27 and loaded triangle count to 14,464 (from 44,440 before optimization, counts depend on camera/frustum). Initial production JS ~557 KB minified/~142 KB gzip; Vite warns about >500 KB chunk. No textures/model downloads. Default gameplay renders when dirty, benchmark continues drawing; real 60 FPS not proven. Desktop software rendering is below target and low quality is not consistently above 30 FPS.

## Known limitations / next gate
- Device testing REQUIRED: actual iOS Safari, Android Chrome, desktop GPU Chrome; measure touch latency, cold start, FPS while rotating/pinching, thermal/battery, long session and max occupancy. No claim of actual mobile frame rate.
- Simple geometry: not final art; terrain is flat, only contour bands and stylized props; no natural lake/forest grouping, shadows are stylized contact discs not dynamic shadow maps.
- Actual frontmost 3D selection uses raycast and object instance IDs; 2.5D uses approximate projected bounds. More dense canopy / edge / transparent hit cases need manual QA; no lake yet.
- No persistent state, challenge scoring, ecology simulation, music, accounts, or official YouTube Playables SDK. Goal is purely a build-count demo; rock counts as a construction too.
- No permanent main island or final UX; mobile landscape and smaller widths need continued tuning.
- Pages deployment verified (see online smoke test below); physical-device testing is still outstanding.
- Foundation remains gated by real-device tests. Do not start dev.1 without review.

## Reproduce
```sh
npm ci
npm test
npm run build
python -m pip install playwright
python -m playwright install chromium
python tests/browser_smoke.py
# optionally CHROMIUM_PATH=/path/to/chromium python tests/browser_smoke.py
```

Browser test produces local screenshots and results.json. Raw final run: [qa-dev.0-results.json](qa-dev.0-results.json).


## Online deployment smoke test — 2026-12-30

- [Public preview](https://weiyuanlee.github.io/sproutweave-2.0/) · [Benchmark](https://weiyuanlee.github.io/sproutweave-2.0/?bench) · [Forced fallback](https://weiyuanlee.github.io/sproutweave-2.0/?fallback).
- [Actions run 52675261384](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52675261384), attempt 2: build PASS, deploy PASS, commit e75c6d65359da3725439a4279bafc59e0b7649c3.
- Cloud Chrome loaded the public game in automatic 2.5D mode. Five flower placements reached 5/5 and completion; undo returned to 4/5; restart confirmation reset to 0/5. PASS. This browser did not exercise WebGL rendering on the public site; previous local software-WebGL test results remain distinct.

## Real-device acceptance checklist

Run the benchmark URL on iPhone Safari and Android Chrome. Record device, OS, browser, render mode, viewport and quality.
1. Cold load: island and controls render, no blank/blocked UI; note approximate seconds.
2. Choose each prop, build five times, confirm occupied cells reject placement and undo changes progress 5→4.
3. Rotate, pinch zoom, two-finger pan; confirm no accidental object placement. Repeat in landscape.
4. Record FPS range after warm-up while idle and while moving camera; repeat high/low quality after at least five placements. Report 2.5D RAF separately, not GPU FPS.
5. Inspect dense tree canopies at several angles; touching a visible prop should select that prop rather than place behind it; empty visible cells should place correctly.
6. Background/reopen the browser; confirm usable game and no stuck gestures. Restart confirmation and cancel.
7. Screenshot or report any clipping, unexpected mode, stutter, or mis-pick. Target 60 FPS ideal, 30 FPS low-quality floor; do not advance dev.1 until major acceptance checks reviewed.
