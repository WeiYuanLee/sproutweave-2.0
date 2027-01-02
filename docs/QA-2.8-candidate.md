# Sproutweave 2.8 候選 QA 記錄（dev/2.6-p2-ux）

記錄日期：2027-01-02。未合併 main、未正式發布、未送 SDK 審查。

## 已驗證據

- **A 三島（SW28-01）**：楓霞之境／星露夜島／流砂綠洲，`358f3b5` CI 53164376991 9/9、67 unit、三島 12/12、ABBA 6/6；卡圖 `bd06e58` CI 53176721399 9/9、三島 12/12＋卡 4/4。技術 gate 通過。
- **2.6-dev.3**：`3775f39` CI 53014118136 9/9、真 30 分鐘 full-79（31 samples，0 saveCalls/context losses/errors）。
- **2.7 候選**：`6aff1e9` CI 53128477406 9/9、62 unit、P2 15/15、ABBA 6/6、觀察模式 off/on/off PERF 9 samples RAF60 P50 16.7ms P95 16.7–16.8ms。技術候選封存。
- **U01–U03 自動結算／一鍵下一島**：`7985661` CI #40 53229239902 9/9、74 unit、P1 三類故障、P2 18/18、三島 12/12＋卡 4/4、guidance 五尺寸、ABBA 6/6；實圖 oasis 單一回主島、maple 真下一島、failure 標籤不遮重試。技術驗收 PASS。
- **H01–H04 歸來的候鳥（四功能場景）**：`1391876` CI #44 53250899342 core 真 PASS，4 個 H 場景實際執行成功，87/87 unit，8/9 job 綠；artifact 18447375056 home-results 10/10、12 張 H 真圖核實：草甸 1→2→3→2→3、320/390/844 真 hit、手機 WebGL 回訪、故障 latch／過時 retry 通過。#44 同 SHA attempt2 實際 9/9。`d1a5750` CI #45 53256875813 8/9（87/87、P1/P2、三島12＋卡4、ABBA 6/6 效能全過），唯一紅 core 存檔競態（普通 persist 與 critical 共用 sequence 使 dirty 無法清），後兩場景未驗。

## 待定

- **性能**：#44 compare-mobile 滿島高畫 ratio .897 一度低於 .90 門檻；同 SHA attempt2 9/9，#45 ABBA 6/6（living high .955、full79 high .976、low .973、fallback60）。不改門檻、不為 CI 降畫質。
- **H05 真人產品 gate**：未驗。
- **實機（iOS/Android）**：未驗。
- **官方 Playables SDK**：未驗。

整體 H gate 不提前勾選；以上未驗項目不得標記 pass。
