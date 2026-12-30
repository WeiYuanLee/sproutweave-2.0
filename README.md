# Sproutweave 2.0 — 生息世界

原創 HTML5 生態島嶼建造與復育遊戲（暫定副標：Living Islands）。

每一次復育，都讓自己的世界變得更有生命。

## 開發狀態

- 目前：2.0-dev.0 Foundation 已部署公開試玩（手機實機效能尚未驗證）。
- 下一階段：完成 Foundation 實機驗收，再決定進入 dev.1。
- [ROADMAP.md](ROADMAP.md)：產品方向、版本規劃、技術提案、QA 與新對話交接。
- [CHANGELOG.md](CHANGELOG.md)：版本紀錄。

## 1.x 穩定版

- [遊戲主頁](https://weiyuanlee.github.io/sproutweave/)
- [原專案](https://github.com/WeiYuanLee/sproutweave)

2.0 採獨立開發，不覆蓋舊專案、不自動遷移舊存檔。優先原創視覺、清楚的生態變化及跨裝置流暢操作；3D 技術須先通過原型驗證。

## 2.0-dev.0 — 試玩

- [公開試玩](https://weiyuanlee.github.io/sproutweave-2.0/) · [FPS 測試](https://weiyuanlee.github.io/sproutweave-2.0/?bench) · [2.5D 測試](https://weiyuanlee.github.io/sproutweave-2.0/?fallback)

- 安裝 Node.js 22.12+（或 24），執行 `npm ci`、`npm run dev`，開啟終端顯示的網址。
- Production：`npm run build`、`npm run preview`。已啟用 GitHub Pages Actions 部署。
- 點選樹木、野花、岩石，點空格放置；累積五次建造完成技術試玩目標。探索工具隱藏建造格。
- 拖曳旋轉，滑輪/雙指縮放，Shift 或右鍵拖曳平移；雙指移動平移；Esc 取消建造，支援復原/確認重開。
- 網址附 `?bench` 連續渲染效能量測；`?fallback` 強制 2.5D。無 WebGL 或 context loss 自動降級。
- [Foundation 測試報告](docs/QA-dev.0.md) · [架構說明](docs/ARCHITECTURE.md)

此版本無永久存檔、關卡、真實生態計分或音效；不是正式版。

