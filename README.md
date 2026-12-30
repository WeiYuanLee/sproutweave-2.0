# Sproutweave 2.0 — 生息世界

原創 HTML5 生態島嶼建造與復育遊戲（暫定副標：Living Islands）。

每一次復育，都讓自己的世界變得更有生命。

## 開發狀態

- 目前：2.0-dev.4 Discoveries，季節動物及生息圖鑑（手機實機效能尚未驗證）。
- 下一階段：dev.5 UX & Content；逐版自動驗收，實機驗收列入 beta。
- [ROADMAP.md](ROADMAP.md)：產品方向、版本規劃、技術提案、QA 與新對話交接。
- [CHANGELOG.md](CHANGELOG.md)：版本紀錄。

## 1.x 穩定版

- [遊戲主頁](https://weiyuanlee.github.io/sproutweave/)
- [原專案](https://github.com/WeiYuanLee/sproutweave)

2.0 採獨立開發，不覆蓋舊專案、不自動遷移舊存檔。優先原創視覺、清楚的生態變化及跨裝置流暢操作；3D 技術須先通過原型驗證。

## 2.0-dev.4 — 試玩

- [公開試玩](https://weiyuanlee.github.io/sproutweave-2.0/) · [FPS 測試](https://weiyuanlee.github.io/sproutweave-2.0/?bench) · [2.5D 測試](https://weiyuanlee.github.io/sproutweave-2.0/?fallback)

- 安裝 Node.js 22.12+（或 24），執行 `npm ci`、`npm run dev`，開啟終端顯示的網址。
- Production：`npm run build`、`npm run preview`。已啟用 GitHub Pages Actions 部署。
- 點選樹木、野花、岩石、湖泊，點空格預覽，再點同格或確認放置；挑戰依序提供工具，連通樹木、花草與水域形成棲地，依生態分數與條件取得三星。最後一回合仍可復原。網址加 `?sandbox` 保留 dev.1 的自由試玩模式。探索工具隱藏建造格。
- 拖曳旋轉，滑輪/雙指縮放，Shift 或右鍵拖曳平移；雙指移動平移；Esc 取消建造，支援復原/確認重開。
- 網址附 `?bench` 連續渲染效能量測；`?fallback` 強制 2.5D。無 WebGL 或 context loss 自動降級。
- [Discoveries 測試報告](docs/QA-dev.4.md) · [Home Island 測試報告](docs/QA-dev.3.md) · [Restoration Loop 測試報告](docs/QA-dev.2.md) · [Living Terrain 測試報告](docs/QA-dev.1.md) · [Foundation 測試報告](docs/QA-dev.0.md) · [架構說明](docs/ARCHITECTURE.md)

- 完成挑戰後領取種子；首次挑戰解鎖岩石、第三關解鎖湖泊。返回主島自由建造/移除、擴建（2、3 顆種子），自動儲存於本裝置瀏覽器。可用 `?home` 直接進入主島。
- 主島、最佳星數/領獎和圖鑑資料分開；重複完成不重複領獎；尚未領取的挑戰回合不持久化。

- 主島的春夏秋冬可自由切換。打造符合條件的棲地，六種生物會造訪／遷移，圖鑑永久記錄，沒有隨機抽卡或付費。
- v1 存檔自動遷移至 v2，保存季節與圖鑑。

此版本尚無每日/每週挑戰、完整設定及音效；不是正式版。
