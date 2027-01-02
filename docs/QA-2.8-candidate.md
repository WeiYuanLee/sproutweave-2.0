# Sproutweave 2.8 候選 QA 記錄（dev/2.6-p2-ux）

記錄日期：2027-01-02。封存驗收當時未合併 main、未正式發布、未送 SDK 審查。18:06 Lence 同意將此技術候選更新至現有 GitHub Pages 供真人試玩，18:07 釐清往後由園寶決定通過驗收的網頁試玩更新；不等同完整產品 gate 或 YouTube 送審。

## 已驗證據

- **A 三島（SW28-01）**：楓霞之境／星露夜島／流砂綠洲，`358f3b5` CI 53164376991 9/9、67 unit、三島 12/12、ABBA 6/6；卡圖 `bd06e58` CI 53176721399 9/9、三島 12/12＋卡 4/4。技術 gate 通過。
- **2.6-dev.3**：`3775f39` CI 53014118136 9/9、真 30 分鐘 full-79（31 samples，0 saveCalls/context losses/errors）。
- **2.7 候選**：`6aff1e9` CI 53128477406 9/9、62 unit、P2 15/15、ABBA 6/6、觀察模式 off/on/off PERF 9 samples RAF60 P50 16.7ms P95 16.7–16.8ms。技術候選封存。
- **U01–U03 自動結算／一鍵下一島**：`7985661` CI #40 53229239902 9/9、74 unit、P1 三類故障、P2 18/18、三島 12/12＋卡 4/4、guidance 五尺寸、ABBA 6/6；實圖 oasis 單一回主島、maple 真下一島、failure 標籤不遮重試。技術驗收 PASS。
- **H01–H04 歸來的候鳥（四功能場景）**：`1391876` CI #44 53250899342 core 真 PASS，4 個 H 場景實際執行成功，87/87 unit，8/9 job 綠；artifact 18447375056 home-results 10/10、12 張 H 真圖核實：草甸 1→2→3→2→3、320/390/844 真 hit、手機 WebGL 回訪、故障 latch／過時 retry 通過。#44 同 SHA attempt2 實際 9/9。`d1a5750` CI #45 53256875813 8/9（87/87、P1/P2、三島12＋卡4、ABBA 6/6 效能全過），唯一紅 core 存檔競態（普通 persist 與 critical 共用 sequence 使 dirty 無法清），後兩場景未驗。

- **H01–H04 最終技術候選（封存）**：`4648f22ea4ad5d2b602d81e45d04ee25d003dbab` / CI #46 `53262927867`：9/9 jobs、87/87 unit、P1 三類故障、P2 18/18、三島 12/12＋卡 4/4、ABBA 6/6。Core `164945818285`、artifact `18450254692` 實際下載核驗 home-results 11/11（含五個 H 場景）及 14 張 H 真圖；真存檔競態修正 `pending=false, dirty=false, busy=false, issue=failed`、returned reject attempts=2，普通春季已落盤，保留失敗 latch、顯式 retry 一次與重載。手機 390 雙通知實測交疊 0、兩張可讀；normal-motion 2.5D 的真 `fernfin` 行為 frame cell=1,1（草甸），並保留 reduced-motion 靜態等效。H01–H04 技術驗收通過，停止新功能擴張。

## 待定

- **性能**：#44 compare-mobile 滿島高畫 ratio .897 一度低於 .90 門檻；同 SHA attempt2 9/9，#45 ABBA 6/6（living high .955、full79 high .976、low .973、fallback60）。不改門檻、不為 CI 降畫質。#46 最終 ABBA 6/6：living high 32→30.5 (.953)、low 55→52.5 (.955)、full79 high 21→20 (.952)、low 37.5→37 (.987)，兩 fallback 60→60。軟體模擬效能通過，非實機數據。
- **H05 真人產品 gate**：未驗。
- **實機（iOS/Android）**：未驗。
- **官方 Playables SDK**：未驗。

H01～H04 技術完成不代表 H05 產品門檻、實機或官方 SDK 驗收完成；以上未驗項目不得標記 pass。封存文件版 37a6ff7 / CI #47 53266044180 9/9。已獲 Lence 同意更新現有網頁以供無攻略試玩；不改動已驗程式，不代表完整產品 gate 或 YouTube 送審。
