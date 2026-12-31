# Sproutweave 2.0 — 生息世界

原創 HTML5 生態島嶼建造與復育遊戲（暫定副標：Living Islands）。

每一次復育，都讓自己的世界變得更有生命。

## 開發狀態

- 目前開發候選：2.6-dev.1 品質修正（以 2.6-dev.0 為基準；[最終候選 CI](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52915916870) 通過）；2.0 正式發布的實機、玩家驗收仍未完成。
- 2.1–2.5 核心開發里程碑完成；後續實機、玩家及正式發布另遵守 [發布門檻](docs/RELEASE-CHECKLIST.md)。
- [ROADMAP.md](ROADMAP.md)：產品方向、版本規劃、技術提案、QA 與新對話交接。
- [CHANGELOG.md](CHANGELOG.md)：版本紀錄。
- [TODO.md](TODO.md)：2.6–5.0 逐項可執行待辦、驗收門檻與跨 Agent 交接（新接手者必讀）。

## 1.x 穩定版

- [遊戲主頁](https://weiyuanlee.github.io/sproutweave/)
- [原專案](https://github.com/WeiYuanLee/sproutweave)

2.0 採獨立開發，不覆蓋舊專案、不自動遷移舊存檔。優先原創視覺、清楚的生態變化及跨裝置流暢操作；3D 技術須先通過原型驗證。

## 2.6-dev.1 — 試玩（候選）

- [公開試玩](https://weiyuanlee.github.io/sproutweave-2.0/) · [FPS 測試](https://weiyuanlee.github.io/sproutweave-2.0/?bench) · [2.5D 測試](https://weiyuanlee.github.io/sproutweave-2.0/?fallback)

- 安裝 Node.js 22.12+（或 24），執行 `npm ci`、`npm run dev`，開啟終端顯示的網址。
- Production：`npm run build`、`npm run preview`。已啟用 GitHub Pages Actions 部署。
- 點選樹木、野花、岩石、湖泊，點空格預覽，再點同格或確認放置；挑戰依序提供工具，連通樹木、花草與水域形成棲地，依生態分數與條件取得三星。最後一回合仍可復原。網址加 `?sandbox` 保留 dev.1 的自由試玩模式。探索工具隱藏建造格。
- 領獎、成績、下一關與擴建須等待存檔成功；失敗可留在原畫面重試。存檔管理可備份原始及本次資料、重新載入；損壞或未知版本本機資料可確認重置。跨分頁拒絕過期寫入。霧蕨古林與蘆鏡濕地金格驗證剩餘工具能否完成獨立棲地。
- 挑戰中的金色建造格提供海岸與相鄰棲地提示；預覽同時顯示目標與分數變化。動物清單說明林鳥、蝴蝶與青蛙的條件，可直接定位。旅程及群島挑戰保留所屬分頁。
- 原創低多邊形植被、分層樹冠、花葉、海岸明暗、湖面高光、水紋、樹木搖曳與建造生長；採輕量光照及合批，2.5D 保有相應動畫與靜態地形快取。支援減少動態。
- 所有島嶼的蝴蝶拍翅繞飛，鳥類巡飛，青蛙在連通湖泊跳躍；動物定位跟隨實際動畫位置，支援減少動態。
- 拖曳旋轉，滑輪/雙指縮放，Shift 或右鍵拖曳平移；雙指移動平移；Esc 取消建造，支援復原/確認重開。
- 網址附 `?bench` 連續渲染效能量測；`?fallback` 強制 2.5D。無 WebGL 或 context loss 自動降級。
- [2.6-dev.1 測試報告](docs/QA-2.6-dev.1.md) · [2.6-dev.0 測試報告](docs/QA-2.6-dev.0.md) · [2.5-dev.5 測試報告](docs/QA-2.5-dev.5.md) · [2.5-dev.4 測試報告](docs/QA-2.5-dev.4.md) · [2.5-dev.3 測試報告](docs/QA-2.5-dev.3.md) · [Beta.2 測試報告](docs/QA-beta.2.md) · [Beta 初始測試報告](docs/QA-beta.md) · [Playables 候選版](docs/PLAYABLES.md) · [UX & Content 測試報告](docs/QA-dev.5.md) · [Discoveries 測試報告](docs/QA-dev.4.md) · [Home Island 測試報告](docs/QA-dev.3.md) · [Restoration Loop 測試報告](docs/QA-dev.2.md) · [Living Terrain 測試報告](docs/QA-dev.1.md) · [Foundation 測試報告](docs/QA-dev.0.md) · [架構說明](docs/ARCHITECTURE.md)

- 主島管理依擴建、生態觀察、景觀與紀錄分區；可自由養成，沒有必須完成的任務。種子進度顯示持有/需求與差額，直接前往尚有獎勵的一般挑戰或群島。
- 完成挑戰後領取種子；首次挑戰解鎖岩石、第三關解鎖湖泊。返回主島自由建造/移除、擴建（2、3、4 顆種子），自動儲存於本裝置瀏覽器。可用 `?home` 直接進入主島。
- 主島、最佳星數/領獎和圖鑑資料分開；重複完成不重複領獎；尚未領取的挑戰回合不持久化。

- 主島的春夏秋冬可自由切換。打造符合條件的棲地，九種生物會造訪／遷移，圖鑑永久記錄，沒有隨機抽卡或付費。
- v1–v7 存檔自動遷移至 v8，保存季節、圖鑑、設定、挑戰紀錄。

- 每日、每週挑戰依 UTC 日期/週（每週一）決定配置及鏡像，獨立最佳星數、不產生多餘種子。
- 設定支援繁中/英文、短促操作音效（預設靜音）、減少動態、3D 高/低及 2.5D 切換，另有教學重播及十二項成就。
- 分享島嶼會下載 1200×800 PNG；無自動社群發布或網路傳輸。

主島可切換日間／黃昏／夜晚與晴天／細雨／薄霧，四季樹冠、花色、樹種外形及棲地成長外觀會變化；連通水域有水紋，沿海湖可形成裝飾性水流。挑戰規則不受環境影響。詳見 [2.1 QA](docs/QA-2.1-dev.1.md)。

群島探索：主島「群島」或挑戰「群島探索」可選日珊環礁、霧蕨古林、蘆鏡濕地、雪苔高地及赤曜火山島；各自復育任務，首次達標領取 1 顆種子。各島星數永久記錄；每日／每週、原八關及主島資料皆獨立。詳見 [2.2 QA](docs/QA-2.2-dev.1.md)。

生物觀察：主島依相鄰棲地出現移動、覓食、休息狀態，圖鑑會顯示當下行為以及首次觀察的季節、時段、天氣。三種新增珍稀生物需在細雨／秋季黃昏／冬季夜晚符合棲地條件才出現；減少動態可停用生物位置動畫。詳見 [2.3 QA](docs/QA-2.3-dev.1.md)。

夢想家園：第三次擴建（4 顆種子）由 59 格增至 79 格；第一次擴建解鎖石板小徑、木棧道、觀景亭、花園地坪。裝飾占格但不計生態分數。攝影模式可隱藏建造介面並本機輸出 1200×800 PNG，保持現有鏡頭。`?bench&full&expanded` 為不觸碰玩家存檔的 79 格效能島。詳見 [2.4 QA](docs/QA-2.4-dev.1.md)。

長期旅程：主島「旅程」、挑戰「旅程」或設定可開啟活動面板；每日、每週一、季度首日 UTC 00:00 更新。四種原創季節活動、四季印章與永久不重複累計，無須登入或連續打卡。近期最佳星數每種類保留 60 筆；已完成時段永久以區間記錄，舊檔僅轉入仍保留的成績。活動不增加種子，時間以裝置 UTC 為準，沒有伺服器防作弊。詳見 [2.5 QA](docs/QA-2.5-dev.1.md)。

手機優先介面：頂部主島／挑戰／群島／旅程導覽，精簡任務卡、展開分數細節、挑戰只顯示目前可用工具、主島管理獨立面板。設定內可調畫質與重開；技術計量僅在效能診斷 URL 顯示。存檔格式仍為 v8。詳見 [2.5-dev.2 QA](docs/QA-2.5-dev.2.md)。

舊版 60 關與另外四語系仍未移植：先驗證八關新核心及中英文，避免大量未測內容。非正式版。

- 鍵盤：聚焦遊戲場景後 WASD 移動游標、Enter 預覽／確認、Esc 取消；不攔截標準按鈕與對話框。
- Playables 獨立候選建置：`npm run build:playables`，輸出 `dist-playables/`；SDK 模擬驗證通過不代表 YouTube 正式認證。普通 Pages 版本無 SDK。

- [滿島效能測試](https://weiyuanlee.github.io/sproutweave-2.0/?bench&full)：59 格獨立測試島，畫質可切換，任何操作均不讀寫真實存檔。FPS 顯示為連續渲染測試；等待畫質切換後約 4 秒再讀數。

- [Playables ZIP 與上架資料候選](docs/release-candidate/METADATA.md)；可用 npm run package:playables 重建，尚非官方認證。

- [跨引擎與發布候選 QA](docs/QA-beta.2-cross-platform.md)：Chromium/Firefox/WebKit Linux 12/12 模擬通過，Firefox 自動 fallback；實機尚待。
