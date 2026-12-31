# 2.6-dev.1 P1 quality candidate QA
Baseline: 77ab0d9146151c5842d96fa9ca05f488aa1194c7.
## Reproduction
Test-only commit e1f693f665f15a76735ca8f0e6730f74b3a786d7, [CI run 52913321674](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52913321674) deliberately failed: both wrong gold hints, stale raw overwrite, quota falsely credited claim. 
## Candidate
Local 37/37 Node tests and both production/Playables builds passed. Browser CI pending; no real device or real Playables account tested. No score, v8 schema or renderer change. 
## Contract and limitations
Critical actions commit detached snapshots; busy overlay blocks interactions, pause autosave cannot write stale state. Failed transactions retain the level and may be repeated. Local storage compares exact raw contents and uses Web Locks when present; compare-only fallback is not a guaranteed atomic CAS on older browsers. Cloud SDK acknowledgement is awaited; no cross-device compare-and-swap API was established. Corrupt/future local data can be exported and confirmed reset; inaccessible storage cannot be safely reset, and cloud protected data is copyable when load returned raw bytes but is not overwritten. Generic guidance outside the two independent-habitat objectives retains existing heuristics. 
P2, real handset, long-run performance, and formal release remain pending.
