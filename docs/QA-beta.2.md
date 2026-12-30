# QA — 2.0-beta.2 Performance & device diagnostics

本次為 beta 品質深化，不是正式 2.0。相同原創島嶼、遊戲規則和存檔格式。

## 變更

- 相同幾何／材質型態的物件用 per-instance colors 合批；拾取仍按 instance ID 映射原格。
- 低畫質 WebGL 約 240,000 backing-buffer pixels，降低大畫面 CPU/GPU 像素工作量；CSS／觸控座標不變，高畫質解析度未降低。代價：桌機低畫質可能較模糊。
- 滿島診斷 `?bench&full` 驗證 59 格、兩階段擴建與五關獎勵資料合法，與正式玩家存檔隔離，不開放在 Playables 構建。WebGL 和 fallback 的 reset/season/reload 不讀寫 localStorage。
- 修正 hidden 按鈕受響應式 CSS 覆寫。

## 環境及方法

Linux Chromium/SwiftShader（軟體 WebGL），Playwright。高／低畫質各等待四秒預熱，再連續取得五筆約一秒窗口 FPS；高畫質 1280×800、直式 390×844／橫式 844×390，手機 DPR 2。不是實體裝置、非真實 GPU、非 Safari/Firefox/Edge 驗收。低畫質並非高畫質 60 FPS 達標。

## 回歸結果

| 項目 | 結果 |
|---|---|
| Node 規則、資料、像素預算及滿島 profile | 18/18 PASS |
| 八關三星、復原 | 32/32 PASS |
| 主島／圖鑑／UX 及每日每週 | 各 4 版面 PASS |
| 366 天 × 每日/每週 | 732 配置 PASS |
| 極端畫面比例及鍵盤命中 | 8 比例 + 3D/2.5D PASS |
| SDK mock | 成功、讀取失敗、SDK 未啟用三情境 PASS |
| 滿島診斷隔離 | 3D/2.5D PASS（不讀寫正常存檔，reload 回到 59/59） |
| 限速冷啟動 | 2.11/2.12/2.04 秒，模擬 3.2 Mbps/100 ms |
| 60 次建造/復原 | PASS |
| WebGL context loss、WebGL 禁用、自動降級 | PASS |
| 建置 | Pages / Playables PASS |


## 滿島 59 格（最終重跑）

| 模擬裝置 | 高畫質 FPS 五次 | 低畫質 FPS 五次 | 低畫質像素 |
|---|---|---|---|
| desktop | 15, 14, 15, 16, 16 | 45, 52, 50, 48, 52 | 239,553 |
| portrait | 23, 23, 25, 25, 24 | 60, 60, 60, 60, 60 | 237,327 |
| landscape | 20, 20, 23, 19, 21 | 60, 60, 60, 60, 60 | 237,327 |

高畫質 draw calls 54 → 39（約 -28%），高畫質 triangles 維持 43,924；低畫質 38 draw calls、13,060 triangles。所有低畫質五次讀數均超過 30 FPS，兩次獨立量測皆呈現改善。Beta.1 的測試預熱較短，FPS 不宜直接換算百分比。高畫質軟體 WebGL 仍未達標；本次不宣稱真實設備 FPS。Desktop 高低畫質及直式高畫質截圖均人工檢視，樹、花、湖及岩石顏色維持；低畫質細節模糊是取捨。

## 跨瀏覽器與壓力測試

- `tests/cross_browser.py`：Chromium WebGL 與 2.5D 兩情境 PASS（鍵盤建造、復原、語系、重新載入），Firefox 與 WebKit **NOT RUN**（本地缺少瀏覽器 binary）。Edge 與真實 Safari/iOS 另待驗收。
- `SOAK_SECONDS=30 CHROMIUM_PATH=/tmp/chromium python tests/soak_browser.py`：30.2 秒 PASS、37 回合實際滑鼠旋轉/縮放/重置鏡頭，滿島 59 格未改變，低畫質 42–54 FPS、無 page error；預設執行 900 秒，可供獨立長期回歸。此次不是 15 分鐘測試。
- 原始紀錄見 [滿島](qa-beta.2-home-benchmark.json)、[診斷隔離](qa-beta.2-diagnostic.json)、[跨瀏覽器](qa-beta.2-cross-browser.json)、[壓力測試](qa-beta.2-soak.json)，其餘原始資料為 docs/qa-beta.2-*.json。
- 正式實機與玩家門檻仍未完成，詳見 [RELEASE-CHECKLIST](RELEASE-CHECKLIST.md)。
