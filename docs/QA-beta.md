# QA — Sproutweave 2.0-beta (2026-12-30)

## 環境

Node.js `npm test`；Vite production build，Chromium + Playwright，Linux 軟體 WebGL（SwiftShader），桌機 1280×800，手機直式 390×844／橫式 844×390，觸控模擬 DPR 2，2.5D fallback。並非實體手機 GPU、Safari 或正式 YouTube 平台。FPS 為連續渲染基線，而非按需渲染的耗電實測。

## 自動化結果

| 驗收 | 結果 |
|---|---|
| 純規則（含存檔、遷移、SDK adapter） | 16/16 PASS |
| 八關教學、三星、復原 | 32 次通關（4 版面 × 8），全部 PASS |
| 每日/每週確定性 | 366 日 × 2，可達三星，PASS |
| 主島存檔、領獎冪等、擴建、移除、復原 | 4 版面 PASS |
| 六種生物、季節、圖鑑、重載 | 4 版面 PASS |
| 教學、語系、每日/每週、成就、設定、分享 | 4 版面 PASS |
| 270×960 至 960×270 八種比例（2.5D） | 8/8 PASS；建造、旋轉版面、存留狀態及設定對話框 Esc |
| 前景樹冠、鍵盤移動、Enter 預覽/建造、Esc | WebGL / 2.5D PASS |
| 限速冷啟動，3.2 Mbps / 100ms、禁用 cache | 桌機 WebGL 2.12s，手機 WebGL 2.12s，手機 fallback 2.01s（模擬本地 HTTP） |
| 60 次建造/復原 | PASS；GC 後 Chromium 粗略 heap 約 10 MB 前後相同，非長期記憶體驗收 |
| Playables SDK mock | 成功、讀取失敗、非平台環境三情境 PASS：雲端存檔次序、不使用 localStorage、靜音、暫停、恢復、語言及避免覆寫 |
| 生產建置 | Pages 與 Playables 皆 PASS，最大 JS 366,564 bytes（約 358 KiB），合計 JS 約 630 KB 未壓縮 |

原始資料：[`qa-beta-results.json`](qa-beta-results.json)、[`qa-beta-responsive.json`](qa-beta-responsive.json)、[`qa-beta-platform.json`](qa-beta-platform.json)、[`qa-beta-challenges.json`](qa-beta-challenges.json)、[`qa-beta-home.json`](qa-beta-home.json)、[`qa-beta-discovery.json`](qa-beta-discovery.json)、[`qa-beta-content.json`](qa-beta-content.json)、[`qa-beta-home-benchmark.json`](qa-beta-home-benchmark.json)。

重現：`npm ci && npm test && npm run build && npm run build:playables`；安裝 Python Playwright 與 Chromium 後依序執行 tests/ 下各 .py（可用 CHROMIUM_PATH 指定執行檔）。

## 未完成及決策

- 真實 iPhone Safari、Android Chrome、桌機硬體、Firefox/Edge/WebKit、長時間操作、遊戲新玩家首次理解及可玩性尚待實測。
- 目前八關、繁中/英文，未盲目移植舊版 60 關或全部六語系。
- 低畫質與 2.5D 可手動選用，WebGL 啟動/失去 context 時自動 fallback；不保證所有 GPU 30/60 FPS。
- Playables SDK mock 非平台認證，未送審，也未發布正式 2.0。資產為原創程序化圖形、程序化操作音效；Three.js MIT notice 隨建置。專案開源授權未擅自設定。
- 實機及玩家驗收以 [正式發布清單](RELEASE-CHECKLIST.md) 為準。

## 軟體 WebGL 滿島效能（59 格全部占用，單獨重跑）

| 模擬裝置 | 高畫質 FPS 三次 | 低畫質 FPS 三次 |
|---|---|---|
| desktop | 40, 15, 17 | 14, 15, 36 |
| portrait | 47, 23, 21 | 17, 34, 60 |
| landscape | 42, 19, 24 | 16, 33, 60 |

滿島高畫質 54 draw calls／43,924 triangles。30 FPS 下限並未穩定達標；2.5D 基礎情境 60 RAF/s（不是 GPU 實機 FPS）。實機測量前不發布正式版。基礎 smoke 包含 WebGL 禁用、建造、復原及畫質切換；詳見原始 JSON。
