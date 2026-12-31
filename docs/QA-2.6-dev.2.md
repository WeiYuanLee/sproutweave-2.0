# 2.6-dev.2 P2 操作可讀性候選 QA

基準：main `f08288ea6f109ee2f36dd30f8af7a5793fdb6ea5`（2.6-dev.1）。分支：`dev/2.6-p2-ux`。不改 v8 存檔結構、計分、種子經濟、2.6 美術與渲染效能路徑；未合併 main、未正式發布、未 YouTube 送審。

## 實作範圍

1. 常駐兩段放置提示：底部 `① 點空白格預覽<工具> → ② 再點同格或按「確認放置」`，pending 時高亮 ②；觸控再點同格、確認鈕、鍵盤 Enter 三種確認一致。
2. 目標／星數分離：任務卡顯示「目標：…」、「達成目標即可領獎／✓ 目標達成」、「生態分 X · 三星門檻 Y 分」；剩餘工具移出收合區常駐顯示。
3. 領獎動線：領獎走 P1 `critical()` 交易，存檔確認後直接返回主島並聚焦主島管理；未領獎從一般挑戰清單、群島、旅程或頂部導覽離開時一致跳出確認（領獎後離開／不領獎離開／留下來），Escape 等同留下來並還原焦點；已領同星數重玩不誤攔。
4. 主島動物／圖鑑：任務卡直接入口、動物清單顯示物種名與定位、圖鑑 visiting 物種可定位；圖鑑與動物面板明示只記錄主島觀察，挑戰／群島／旅程訪客不收藏；主島探索模式可點動物。
5. Dialog：巢狀面板（圖鑑、成就、教學、旅程、存檔管理、景觀）以堆疊方式開啟，關閉／Escape 回到來源面板並還原焦點；季節／時段／天氣調整不關閉主島管理；所有 dialog 關閉鈕 sticky、具 `aria-labelledby`；canvas 焦點外框可見。
6. 響應式：新增 320×568 驗收；四尺寸（320×568、390×844、844×390、1280×800）× WebGL／2.5D（fallback 390×844、320×568）、觸控與鍵盤。

## 測試

- 新增 `tests/p2_browser.py`：真實 UI 操作（點格座標取自 `sproutDebug.cellScreen`，無 debug mutation），涵蓋上述六項、未領獎三條離開路徑、滿島 `?bench&full&expanded` WebGL／2.5D 截圖；`--shots-only` 模式對基準版擷取相同首屏／主島／滿島畫面供 before/after 對照。
- 既有測試因「領獎直接回主島、巢狀 dialog 回來源」的新行為同步更新操作順序（ux、content、expedition、home、journey、behavior、discovery、quality_p1、ui_helpers），斷言內容不減弱；P1 故障注入（quota、mock cloud 延遲／reject／retry、跨分頁、損壞檔、獨立棲地 gold hint）保留在 quality-p1 suite。
- CI：新增 `.github/workflows/p2-qa.yml`，push `dev/2.6-p2-ux` 觸發 animation／guidance／core／extended／desktop-smoke／quality-p1／p2 七組回歸，另有 compare-shots job 以 `f08288e` 為 baseline 產出 before/after 截圖 artifact。
- 本地結果：Node 單元 37/37 PASS；production build PASS（本地沙盒瀏覽器無法連測試伺服器，瀏覽器實測以 CI artifact 為準，結果待 CI 回填）。
- 未驗證：真實 SDK 雲端、實體手機（iOS Safari／Android Chrome）、長時間／P95 滿島效能、真人玩家首屏理解。模擬 Chromium／SwiftShader 結果不宣稱為實機驗收。

## 截圖

CI artifact `qa-p2`（各尺寸 first／preview／complete／leave-confirm／home／wildlife／guide、鍵盤、滿島 WebGL／2.5D）與 `p2-before-after`（基準版與候選版相同場景並列擷取）。
