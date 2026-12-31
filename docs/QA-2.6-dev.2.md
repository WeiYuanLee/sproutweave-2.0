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
- 本地結果：Node 單元 37/37 PASS；production build PASS（本地沙盒瀏覽器無法連測試伺服器，瀏覽器實測以 CI artifact 為準）。
- 未驗證：真實 SDK 雲端、實體手機（iOS Safari／Android Chrome）、長時間／P95 滿島效能、真人玩家首屏理解。模擬 Chromium／SwiftShader 結果不宣稱為實機驗收。

## 截圖

CI artifact `qa-p2`（各尺寸 first／preview／complete／leave-confirm／home／wildlife／guide、鍵盤、滿島 WebGL／2.5D）與 `p2-before-after`（基準版與候選版相同場景並列擷取）。

## CI 證據（保留失敗歷史）

- 第 1 輪 `52932709228`：compare 兩組 PASS、7/7 功能 regression FAIL（未領獎確認擋住舊測試導覽、巢狀 dialog、版面攔截等）。
- 第 5 輪 `52944076176`（bc08d5d）：6/9。
- 第 6 輪 `52954363945`（209d120）：8/9，extended beta 首點 click-through 直接確認。
- 第 7 輪 `52956792205`（e04cde5）：extended diagnostic 管理面板攔截、p2 fake pointer setPointerCapture 錯誤、compare-mobile full79 low median 37→30 ratio .811（drawCalls 41/41、triangles 15354/15354、pixels 相同）。
- 第 8 輪 `52959945510`（368a7af）：**9/9 PASS**；P2 15/15 cases（8 尺寸矩陣＋3 旅程＋960×270 gesture＋keyboard＋滿島）；ABBA portrait full79 low 60→60 RAF/s（SwiftShader 軟體渲染），6 場景 gate 全過。Artifacts：qa-p2 18328660263、p2-before-after 18327522597、p2-mobile-compare 18328261849，已經人工實看截圖。
- 視覺收尾（本輪）：320×568 任務卡遮島中央、960×270 確認鈕遮預覽格。修正：小直向／短高度 HUD 緊湊分區、預設鏡頭 framing 依 viewport 偏移、確認鈕移至工具區右側、短高度教學靠左；p2 新增任務卡不遮中央三格與確認鈕不遮預覽格的實際座標斷言。結果待本輪 CI 回填。
- 第 9 輪 `52964234916`（9f8e6e6）：9/9 PASS、P2 15/15、效能 gate 全過；qa-p2 18330106602 人工實看發現 320×568 完成畫面三棵樹仍被任務卡遮住、確認鈕與鏡頭鈕重疊，960×270 toast／動物標籤疊 nav。收尾修正：極小直向全寬矮任務條、framing 依 header/mission/bottom 實際 rect 計算（resize/route 更新、玩家 pan/zoom 不覆蓋、pending 不跳鏡頭）、確認／鏡頭／toast 固定分區、測試改測樹冠 propScreen 與 HUD rect 重疊。結果待本輪 CI 與截圖實看。
- 第 10 輪 `52972693130`（2587f61）：8/9，P2 僅 compact markerOverMission。
- 第 11 輪 `52981386023`（a5bc944）：8/9，P2 僅 portrait/fallback 390×844 placeOverCamera（確認列右側定位未涵蓋高直向）；320 ring／樹冠／容量 2/15 已改善。修正：確認列左側定位獨立為 max-width:430 直向不限高；短橫向 toast 右側預留 camera 56px；測試逐 case 寫 PASS/FAIL 與 rect、pending 時驗 place 中心命中、960 toast 與 camera 不疊。9/9 且無可操作性阻礙即結束 P2。

## 正式驗收

- b2ea830 / CI `52990250163`：9/9 PASS；qa-p2 18339708040 15/15 PASS，320/390 直向、844/960 橫向、桌機、兩種滿島 PNG 人工實看通過。ABBA 18340311791 全 6 場景 gate PASS：living high 32.5→32、low 56.5→56、full79 high 21→21、low 37→37、2.5D 皆 60→60（SwiftShader 軟體渲染）。**P2 候選通過**，未合併 main、未發布。
