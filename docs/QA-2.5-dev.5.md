# 2.5-dev.5 — 主島管理 QA

## 問題與修正

玩家提供實體 iPhone 截圖：主島管理全部項目被壓進單列，中文文字逐字換行；無法理解用途或擴建條件。原因是通用 dialog div flex 規則把原本的主島容器及子欄位壓成橫排。以 scoped CSS 與語意區塊重構，避免影響其他 dialog。

- 擴建、生態觀察、景觀與紀錄三區，關閉按鈕可在捲動後使用。
- 第 3/4 階段的 1/4 顆種子狀態：顯示差 3 顆、取得途徑、停用擴建，用 CTA 開啟普通挑戰清單；普通挑戰全部領完改開群島。
- 可負擔擴建時維持原交易；未修改計分、種子經濟、3D renderer、v8 存檔格式。
- 手機 390×844 / 320×640 / 844×390，桌機 1280×800，另驗證 320×640 英文；控制最小 44×44 CSS px，無水平溢位，窄屏允許垂直捲動。

## 測試結果

- Node 單元：28/28 PASS。
- Vite production 及 Playables build：PASS。
- 新增 home_manager_browser：7/7 PASS（五種視窗/語系、一般挑戰與群島導流、可負擔擴建）。
- 瀏覽器回歸：四組全部 PASS。animation (home_manager + wildlife), guidance (guidance + ux), core (challenge, journey, content, expedition, world, home, smoke), extended (homestead, behavior, platform, discovery, beta, diagnostic)。
- [GitHub Actions 候選版測試與截圖](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52889870627)（commit 0f1979ba268761155f1d2908a32a6c40700ade3c）。
- 人工檢視自動化截圖：繁中 390px（與回報相同 3/4 階段、1/4 種子）、320px 英文。短視窗需垂直滑動，關閉固定。
- CI 為 Playwright Chromium 模擬視窗，並非實體 iPhone Safari。browser_smoke 軟體渲染負載：手機 WebGL 18/18/18 FPS、低畫質 20/46/47 FPS、2.5D 60/60/60 FPS；draw calls 30、三角形 13,732（與 dev.4 相同），不宣稱實體裝置效能驗收。正式發布門檻不變。
