# Beta.2 — Cross-engine & release candidate QA

Date: 2026-12-30. Same game source as Beta.2, additional QA and release materials.

## Browser engines

| Engine | Desktop keyboard default / forced fallback | Portrait touch default / forced fallback |
|---|---|---|
| Chromium 158.0.8127.0 Linux | WebGL PASS / 2.5D PASS | WebGL PASS / 2.5D PASS |
| Firefox 153.0 Linux | 2.5D PASS / 2.5D PASS | 2.5D PASS / 2.5D PASS |
| WebKit 26.5 Linux | WebGL PASS / 2.5D PASS | WebGL PASS / 2.5D PASS |

12/12 automated scenarios passed: build/confirm, undo, keyboard or touchscreen tap, language setting, closing modal via Escape, reload and language persistence, no page error. [Raw results](qa-beta.2-cross-engine-expanded.json).

- Actual Linux Playwright engines. Firefox's default renderer automatically fell back to 2.5D; Firefox native WebGL is **not verified**. WebKit's headless WPE browser works after skipping the general GTK host library validation (GTK4/Graphene not present); it is not macOS Safari nor an iPhone.
- Reproduction: install Python Playwright, appropriate browsers and native dependencies, run npm run build; then CHROMIUM_PATH=/path/to/chromium python tests/cross_browser.py. BROWSER_ENGINES permits an explicit subset. In this Linux headless-only environment, PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 was used after the installed WPE engine was available.
- Device GPU, real Safari/Edge/mobile browser and multi-touch hardware are not verified by these results.

## Playables release candidate

| Test | Result |
|---|---|
| ZIP root index.html and SDK before module code | PASS |
| relative HTML dependencies resolve | PASS |
| Three.js MIT notice included | PASS |
| seven files, 651,519 uncompressed bytes; largest 366,564 bytes | PASS (under local budget) |
| reproducible ZIP; 176,295 bytes, two identical SHA-256 | PASS |
| ZIP CRC integrity; every byte matches original build | PASS |
| 3 original actual-scene images, 16:9 / 1:1 / 9:16 | captured and visually inspected |
| official SDK / Test Suite, IARC, portal submission | NOT RUN |

Package and metadata: [Release candidate](release-candidate/METADATA.md). This material is not official Playables certification or a formal 2.0 release.

## 15-minute soak attempt

Interrupted when the execution environment ended. Browser progress log reached **800 completed camera/zoom/reset cycles at 666 seconds**, but no final 900-second assertions or report were emitted. Status: INCOMPLETE, not PASS. The previous 30-second PASS is still valid. Other local automation ran concurrently, so do not interpret the intermediate FPS as an isolated benchmark.
