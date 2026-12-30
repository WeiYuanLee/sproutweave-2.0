# Changelog

## 2.0-dev.1 — Living Terrain (2026-12-30)

- 程序化高低地、自然海岸、草地、森林群落、相連湖泊水面與湖岸。
- 新增湖泊工具與初始湖泊、森林視覺，兩段式放置預覽/確認、選取高亮、Esc、復原。
- 3D 與 2.5D 共用地形與物件規則；WebGL 合批。
- 5/5 單元測試及桌機、手機模擬、fallback 瀏覽器測試通過；軟體 WebGL 仍有 FPS 限制，實機驗收延至 beta。

## 2.0-dev.0 — Foundation (2026-12-30)

- 新增可玩 3D 島嶼原型、樹木/野花/岩石、五次建造試玩、建造格與高亮。
- 桌機滑鼠、手機觸控、旋轉/縮放/平移、復原、Esc、重開確認。
- Three.js instancing、解析度上限、按需渲染、`?bench` FPS 基線、Canvas 2.5D fallback。
- 新增 Node 純規則單元測試、Playwright 瀏覽器 smoke test、QA 與架構文件。
- 軟體渲染測試通過；Pages 首次部署失敗後由使用者修正設定，attempt 2 成功；線上 2.5D 建造、復原、重開通過。手機實機效能仍待最終驗證。

## 2026-12-30 — Project initialization

- 建立獨立 Sproutweave 2.0 Repository，與原專案隔離。
- 建立 README、ROADMAP 與 CHANGELOG，整理產品方向、里程碑與 QA 驗收。
- 下一階段：2.0-dev.0 Foundation。
- 目前僅文件，尚未實作遊戲、配置 GitHub Pages 或驗證 3D 效能。
