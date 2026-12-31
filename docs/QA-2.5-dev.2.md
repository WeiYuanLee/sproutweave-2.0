# 2.5-dev.2 QA — Mobile-first UX

候選 commit `51dbacf79b1e272c6c2c36569bdae1ad038790a9`。針對使用者 iPhone 截圖的任務面板遮擋、導覽、操作工具與技術資訊進行改版。存檔維持 v8，規則、獎勵與 3D 模型未變；1.x 未動。

## 測試證據

- [第一輪完整回歸](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52876192518)：新 UX 五種版面、八關、家園、生物、群島、環境、SDK 模擬、雙語、圖鑑、八種極端比例與鍵盤/60 次建造復原通過；橫向診斷的 telemetry 擋住鏡頭按鈕，整輪標記 FAIL，未部署。[第一輪截圖及 JSON](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52876192518/artifacts/18293358362)。
- [修正後驗證](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52877152621)：唯一下游程式變更為 CSS（telemetry pointer-events:none 與橫向定位），重新驗證 UX、季節旅程、鏡頭/觸控/復原/重開、診斷及兩種滿載測試，所有步驟通過。[截圖及 JSON](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52877152621/artifacts/18293561712)（保留 7 天）。
- 兩輪合計確認 24/24 Node 單元測試、62 組有結果的瀏覽器功能回歸（含 5 組 UX，另外兩個鍵盤/遮擋情境亦由腳本斷言），未聲稱第二輪重跑全部腳本。Production/Playables 建置成功。

| 版面 | 初始任務卡高度 | 佔 viewport 高度 | UX 檢核 |
|---|---:|---:|---|
| Desktop 1280×800 | 124 CSS px | 15.5% | PASS |
| 手機直向 390×844 | 109 | 12.9% | PASS |
| 手機橫向 844×390 | 108 | 27.7% | PASS |
| 窄螢幕 320×746，2.5D | 109 | 14.6% | PASS |
| 手機 390×844，2.5D | 109 | 12.9% | PASS |

UX 實際 Playwright 操作：花開小徑 3 個建造目標皆可點、只顯示探索/野花及復原、預設收合詳細分數、四個遊戲入口、領獎、主島管理、鏡頭控制、設定及無 JS error。主島工具保留完整可解鎖清單。

## 效能（Linux SwiftShader，五次連續渲染取樣）

| 格數 | 高桌面 | 高直向 | 高橫向 | 低桌面 | 低直向 | 低橫向 |
|---|---:|---:|---:|---:|---:|---:|
| 59 | 11–12 | 16–17 | 15 | 33–34 | 50–51 | 47–48 |
| 79 | 11 | 16–17 | 15 | 32 | 45–47 | 44–45 |

79 格 45 draw calls / 40,348 triangles，低畫質均達 30 FPS；高品質軟體渲染不達標，跨 runner 不直接比較。2.5D 79 格暖機後 60 RAF/s。實體 iPhone/Android 未驗收，最新版跨引擎、15 分鐘 soak、真人玩家與平台認證仍待。CI 產生新舊功能截圖，並非實機觀感認證。現階段保留程序化原創工具圖示與島嶼模型；美術升級留待 2.6。
