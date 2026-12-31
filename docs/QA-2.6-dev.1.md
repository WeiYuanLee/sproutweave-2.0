# 2.6-dev.1 P1 quality candidate QA
Baseline: 77ab0d9146151c5842d96fa9ca05f488aa1194c7.
## Reproduction
Test-only commit e1f693f665f15a76735ca8f0e6730f74b3a786d7, [CI run 52913321674](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52913321674) deliberately failed: both wrong gold hints, stale raw overwrite, quota falsely credited claim. 
## Candidate
Local 37/37 Node tests and both production/Playables builds passed. Browser CI pending; no real device or real Playables account tested. No score, v8 schema or renderer change. 
## Contract and limitations
Critical actions commit detached snapshots; busy overlay blocks interactions, pause autosave cannot write stale state. Failed transactions retain the level and may be repeated. Local storage compares exact raw contents and uses Web Locks when present; compare-only fallback is not a guaranteed atomic CAS on older browsers. Cloud SDK acknowledgement is awaited; no cross-device compare-and-swap API was established. Corrupt/future local data can be exported and confirmed reset; inaccessible storage cannot be safely reset, and cloud protected data is copyable when load returned raw bytes but is not overwritten. Generic guidance outside the two independent-habitat objectives retains existing heuristics. 
P2, real handset, long-run performance, and formal release remain pending.

## Iterations (failures retained, not reported as passes)
- [Run 52913950162](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52913950162): animation and desktop smoke passed; full gate failed. Home manager closed on expansion failure due to an inherited click listener; old synchronous assertions did not wait for acknowledgement. Removed unconditional close and retained all assertions with explicit waits.
- [Run 52914331184](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914331184): quota rollback/retry passed; cross-tab conflict notice intercepted placement and local reload occurred before asynchronous autosave. Moved notice into mission card, added visible pending status and waited for durability before reload in regression.
- Same run paired portrait software rendering: living high 32→25 FPS (FAIL 0.781); living low 56→56, 2.5D 60→60, full79 high 21→21, low 37→37, 2.5D 60→60. No rendering/geometry changes; repeat paired benchmark, do not treat software rendering as handset results.
- [Run 52914666245 P1 job](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914666245/job/163820151167): specialized UI test PASSED local quota claim/next/expedition/expand, both independent habitat targets (including legal non-gold failure and undo), stale real-tab rejection, corrupt/future original download and confirmed reset, mocked cloud delayed acknowledgement/reject/retry/duplicate/pause plus all critical paths. [Screenshots](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52914666245/artifacts/18307859235).
