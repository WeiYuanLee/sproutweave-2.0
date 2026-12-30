# Sproutweave 2.1-dev.1 — Living Ecosystems QA

開發候選版，基準 2.0-beta.2。測試環境 Linux Chromium + SwiftShader、Playwright，手機採 viewport/DPR/touch 模擬，不是實體裝置。2.0 正式發布門檻維持不變。

## Scope

- 主島三種時段、三種天氣，四季與植物外觀；依樹／水鄰接決定成長外觀。既有挑戰仍是日間晴天。
- 保留 59 格合法地形、自然海岸及地面起伏，連通水域水紋、沿海裝飾水流；不增加可阻擋建造的高山、不做真實水文或時間驅動生長。
- v4 schema 自動遷移 v1–v3、非法值拒絕、儲存錯誤不覆寫；診斷島不觸碰正式存檔。
- 無外部素材，無廣告或付費、無上架送審或新增授權。

## Regression matrix

| Test | Result |
|---|---|
| Rules / migration / rotating challenges | 19/19 PASS |
| World controls: desktop, portrait, landscape, fallback | 4/4 PASS (time, weather, season, reload, challenge isolation) |
| Challenge full eight levels × four modes | 4/4 PASS, 32 three-star solves |
| Home / reward / undo / corrupt save / quota | 6/6 PASS |
| Discovery, collection, season | 4/4 PASS |
| Rotating challenge, locale and settings | 4/4 PASS |
| SDK mock and missing platform | 3/3 PASS |
| Responsive, keyboard, occlusion, cold start, 60 build/undo | 14/14 PASS |
| Render smoke | 4/4 PASS |
| Diagnostic island storage isolation | 2/2 PASS |

Screenshots inspected: mobile portrait, world controls and weather overlay; full island renders examined separately. Results JSON beside this document.

## Performance and limitations


59 cells, 5 readings after warmup:

| Simulated device | High FPS range | Low FPS range | Low backing pixels |
|---|---:|---:|---:|
| Desktop | 15–18 | 46–52 | 239553 |
| Portrait | 24–28 | 60–60 | 237327 |
| Landscape | 21–24 | 60–60 | 237327 |

High/low draw calls 43/41 and triangles 38,572/12,552 in this dense test. Low tier remains the recommended choice for slower mobile GPUs. This is software-rendered local Chromium, not a physical phone or sustained thermal test. Compared with beta.2, low draws increase by 3 because of water/plant visuals, triangles decrease. FPS is illustrative, not hardware certification.

The portrait information panel occupies space over the island; collapse it to see the full view. New environment styles were adjusted after this daytime full-regression/benchmark (night mist palette, fallback dusk/night tint and night text contrast), followed by a fresh world-controls run and both production builds. Other regressions were not rerun after these purely visual changes.

Still pending: real iOS/Android, player first-time usability, 15-minute full sustained run and current platform official acceptance. Previous beta.2 cross-engine results are not automatically inherited by 2.1. The 2.1 build is a development candidate.
