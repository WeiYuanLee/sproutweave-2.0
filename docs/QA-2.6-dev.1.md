# 2.6-dev.1 P1 quality candidate QA
Baseline: 77ab0d9146151c5842d96fa9ca05f488aa1194c7.
## Reproduction
Test-only commit e1f693f665f15a76735ca8f0e6730f74b3a786d7, [CI run 52913321674](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52913321674) deliberately failed: both wrong gold hints, stale raw overwrite, quota falsely credited claim. 
## Candidate
Local 37/37 Node tests and both production/Playables builds passed. Final candidate browser CI passed (see below); no real device or real Playables account tested. No score, v8 schema or renderer change. 
## Contract and limitations
Critical actions commit detached snapshots; busy overlay blocks interactions, pause autosave cannot write stale state. Failed transactions retain the level and may be repeated. Local storage compares exact raw contents and uses Web Locks when present; compare-only fallback is not a guaranteed atomic CAS on older browsers. Cloud SDK acknowledgement is awaited; no cross-device compare-and-swap API was established. Corrupt/future local data can be exported and confirmed reset; inaccessible storage cannot be safely reset, and cloud protected data is copyable when load returned raw bytes but is not overwritten. Generic guidance outside the two independent-habitat objectives retains existing heuristics. 
P2, real handset, long-run performance, and formal release remain pending.

## Iterations (failures retained, not reported as passes)
- [Run 52913950162](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52913950162): animation and desktop smoke passed; full gate failed. Home manager closed on expansion failure due to an inherited click listener; old synchronous assertions did not wait for acknowledgement. Removed unconditional close and retained all assertions with explicit waits.
- [Run 52914331184](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914331184): quota rollback/retry passed; cross-tab conflict notice intercepted placement and local reload occurred before asynchronous autosave. Moved notice into mission card, added visible pending status and waited for durability before reload in regression.
- Same run paired portrait software rendering: living high 32→25 FPS (FAIL 0.781); living low 56→56, 2.5D 60→60, full79 high 21→21, low 37→37, 2.5D 60→60. No rendering/geometry changes; repeat paired benchmark, do not treat software rendering as handset results.
- [Run 52914666245 P1 job](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914666245/job/163820151167): specialized UI test PASSED local quota claim/next/expedition/expand, both independent habitat targets (including legal non-gold failure and undo), stale real-tab rejection, corrupt/future original download and confirmed reset, mocked cloud delayed acknowledgement/reject/retry/duplicate/pause plus all critical paths. [Screenshots](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914666245/artifacts/18307859235).
- Run 52914666245 second benchmark living high 42→33 (0.786); full79 high 28→28, low 50→49; other scenes remained 60 FPS. Functional core still failed the old immediate reload assertion.
- [Run 52914897696](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914897696) commit a11f7fb48d8233310f38178396dbaaddeab126ac: all six functional groups (including quality-p1), 37 unit cases and both builds passed. Benchmark living high 43→35 (0.814, failed), living low/2.5D 60→60; full79 high 28→28, low 50→50 and fallback 60→60. Balanced high scenario A/B/B/A remeasurement retains the 90% comparison threshold and logs individual samples, render pixels, draw calls and triangles.


## Final release-candidate gate — PASS (development only)
Production code commit a11f7fb48d8233310f38178396dbaaddeab126ac; final QA commit f7b1954e8e818a53c4b9739de094e3caec31914d.
[Final CI 52915916870](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52915916870): seven jobs passed — animation, guidance, core, extended, desktop-smoke, quality-p1, compare-mobile. Node 37/37; production and Playables builds. Full functional browser checks include portrait, landscape, desktop, compact and fallback as covered by existing scripts; simulated Chromium/SwiftShader, not physical devices.

| Portrait scenario | 2.6-dev.0 | 2.6-dev.1 | Ratio |
|---|---:|---:|---:|
| Living high (pooled 12 samples/version) | 32 | 32.5 | 1.016 |
| Living high (first run each fresh browser) | 33 | 32 | 0.970 |
| Living low | 56 | 56 | 1.000 |
| Living 2.5D RAF/s | 60 | 60 | 1.000 |
| Full 79 high | 21 | 21 | 1.000 |
| Full 79 low | 37 | 37 | 1.000 |
| Full 79 2.5D RAF/s | 60 | 60 | 1.000 |

[Raw samples, CPU metrics, images and comparison](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52915916870/artifacts/18309662413). Balanced A/B/B/A then fresh browser B/A/A/B, same viewport 390×844 DPR2, same 16/79-object fixtures, same warm-up and sample windows. The first block candidate had 24/24/25 FPS while baseline first samples were 33/33/26, but second candidate had 33/33/33; in the reversed fresh-browser block the first-run median was 32 candidate versus 33 baseline. Both the pooled and fresh-browser first-run gates are ≥0.90. Previous A/B and A/B/B/A failures remain material variability evidence; not a claim that every run is faster. Render pixels (619530 high), draw calls (living 33/full79 45), triangles (living 10014/full79 26488) match exactly; no rendering changes. Candidate save state clean during each sampled session, CPU task/script/layout metrics captured. 2.5D actual Canvas clears passed the original comparison gate. Do not compare absolute FPS across runners; software renderer varies. Physical iOS/Android, real Playables SDK/account, old browsers without Web Locks atomic concurrency, and long-run/battery remain unverified. The actual cloud service has no verified cross-device CAS; local corrupt/future reset only. No formal release or submission authorized.

Next: 2.6-dev.2 P2 UI and onboarding; maintain P1 failure injection, 320×568 and landscape acceptance. Then long-session visual/performance acceptance before considering 2.7.
