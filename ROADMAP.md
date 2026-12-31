# Sproutweave 2.0 — 生息世界 / Living Islands
> 開發交接與 Roadmap｜2026-12-30｜繁體中文｜此文件是新對話的主要背景，不需要沿用舊對話。

## 01 專案狀態與邊界

- 1.x 舊專案：WeiYuanLee/sproutweave；穩定版 v0.20.1；主頁 https://weiyuanlee.github.io/sproutweave/ ；獨立版本 https://weiyuanlee.github.io/sproutweave/v0.20/?v=2001 。
- 主頁升級 commit：7fa8b1cdba5f735a1417af01c60def5c127479c1；保留全部歷史版本目錄，v0.20.1 源檔及 assets 與主頁一致。
- 2.0 獨立 Repository：https://github.com/WeiYuanLee/sproutweave-2.0（已建立；初期僅交接文件，現已依下方里程碑完成開發候選版）。
- 2.0 不在舊 repo 直接覆蓋，不自動遷移舊存檔。舊遊戲是策劃與原創規則參考，可選擇性移植，不複製舊 UI 架構。
- 此文件保留初始規格提案與決策背景，實作進度見第 09–18 節及以下。品牌副標暫定 Living Islands／生息世界，不代表商標已完成檢索。

## 02 為什麼改版
1.x 已經有 60 關挑戰、每日挑戰、自由建造、六語系、物件鄰接與生態組合、天氣、成長、廊道、島嶼收藏及群島地圖。問題不是功能數量，而是玩家完成關卡後缺少持續成長、收藏與歸屬感；生態變化常只是數字及文字，場景仍是規則的等距棋盤。
同類休閒遊戲常以統一風格的世界、探索與長期收藏強化玩家歸屬感；本專案尚未驗證相關 3D 技術與效能。僅借鑑通用產品理念，不複製其遊戲、人物、素材、地圖、UI、文字、音樂或程式。

## 03 產品核心
**每一次復育，都讓自己的世界變得更有生命。**
- 主島：永久存檔、自然地形、可自由建造；玩家的成果可保存、欣賞與分享。
- 挑戰：短時段的生態策略關卡仍是核心，不再是只追求三星；獎勵為新物種、景觀或棲地能力，回饋主島。
- 生態：森林、濕地、海岸等棲地由放置位置與環境條件形成；玩家看得見植物成長、動物來訪及生態變化。
- 收藏：可逐步發現生物，圖鑑展示具體條件與缺少項目；稀有不靠付費抽卡。
- 目標循環：探索目標 → 策略復育 → 可見的生態變化 → 解鎖收藏/地景 → 改善永久主島 → 下一個目標。
- 緩慢養成與短時挑戰並行；先不做多人、聊天、商城、付費、強制等待、登入或後端。未來依市場與驗證決定。

## 04 美術與 UX 原則
- 原創 Stylized 3D / Cozy 生態世界；溫和、圓潤、有一致光源和陰影，辨識度來自自然環境而不是模仿他作。
- 非方形海岸、沙灘、植被群落、可連續的湖水；遊戲規則可保留格子/鄰接座標，但平常隱藏格線，建造模式才顯示。
- 生態改善必須看得見：鄰接樹木形成森林群落、相連水格形成自然水域、蝴蝶/鳥/鹿出現；依實際規則變化，不做虛假提示。
- 島嶼是主視覺；桌機和手機合理利用畫面。底部工具列、目標條件可直接看見、次要資訊才用 hint。少文字、少 emoji；統一線條圖示、可讀標籤、清晰觸控區。
- 清楚的預覽與分數拆解、下一回合工具預告、物件高亮與點選正確性；不要因漂亮而妨礙操作。
- 保留鍵盤/觸控、Esc 取消、復原一步、重開確認、彈窗避免 Space/Enter 誤觸；最後一回合允許復原再結算。
- 效能優先：60 FPS 為目標，不承諾所有裝置；設低階品質模式與可用的替代呈現、減少動態、暫停背景動畫、可讀的載入/失敗狀態。不能以 3D 之名犧牲操作順暢度。

## 05 技術提案（待 prototype 驗證）
- Web-first；Three.js/WebGL 為 3D 候選，TypeScript + Vite；畫面框架依需求評估，可先 vanilla TS/DOM。先用原創幾何原型，確認後才建立一套低多邊形模型／glTF 資產。
- 系統分層：純遊戲規則與確定性 PRNG、場景/渲染、輸入、UI、儲存、音效、i18n；渲染不改變分數/規則，單元測試可無 DOM 執行。
- 資料：穩定 ID、版本化 JSON、可驗證的存檔、原子化建造/復原交易；隔離 1.x 舊存檔。自由主島、挑戰、圖鑑與解鎖獎勵分資料模型，重複領獎具冪等性。
- 渲染：instancing/合批、快取地形、LOD、限制粒子與陰影、解析度上限、自適應畫質；按需載入原創資產。避免以繁重後處理或巨量貼圖換精緻。
- 跨平台：GitHub Pages 靜態部署，無需帳號；手機 portrait/landscape、desktop、WebGL unavailable/context lost、visibilitychange、音效 mute/觸控、localStorage 錯誤、重整。
- SEO/官方 Playables SDK 的要求在上架前依當時官方文件驗證；早期不承諾通過 YouTube Playables。
- 資產建立來源/授權清冊；不得抓取或重製他作素材、地圖、音樂或其他內容。

## 06 Roadmap（每版完成可玩 milestone，不一次做大量功能）

| Milestone | 目標 | 交付與驗收 |
| --- | --- | --- |
| 2.0-dev.0 / Foundation | 新 repo、原型、技術風險 | README、Roadmap、架構/測試、GitHub Pages 預覽；原創單島 3D 場景、建造格、鏡頭縮放/拖曳、選取高亮；測 WebGL、手機效能與無 3D fallback。未達標則先評估 2.5D，而非硬上 3D。 |
| 2.0-dev.1 / Living Terrain | 有自然生命力的地形 | 自然海岸、草地、湖與森林群落；樹/花/湖/岩石等基本物件統一風格；清楚預覽與確認，湖泊辨識與鏡頭遮擋不誤選。 |
| 2.0-dev.2 / Restoration Loop | 讓生態被看見、可學習 | 鄰接/連通/動物/成長，至少 3 個棲地與明顯可見狀態；分數/條件拆解、工具預告、復原與 Esc；先做 6–10 關教學挑戰並可三星彩通。 |
| 2.0-dev.3 / Home Island | 永久主島及獎勵循環 | 主島存檔、擴建、自由布置、挑戰獎勵解鎖，重複完成不重複獎勵；收藏與挑戰不互相污染，重整可恢復。 |
| 2.0-dev.4 / Discoveries | 探索、圖鑑、動物 | 原創動物、棲地需求、訪客/遷移、發現動態與圖鑑；稀有度與季節有可學習條件，沒解鎖有明確線索；不靠大量物件堆疊。 |
| 2.0-dev.5 / UX & Content | 產品化體驗 | 首屏 5 秒能理解與開始，清楚教學、設定與靜音；關卡與主島動線、成就、每日/每週挑戰、語系、貢獻與縮圖；逐步移植舊版經驗，是否移植全部 60 關須經測試決策。 |
| 2.0-beta → 2.0 | 品質與發布 | 實機回歸、存檔/版本、無效操作回饋、效能、資產與授權、跨裝置驗證、GitHub Pages、上架規範檢核；以玩家玩測而非功能數量決定發布。 |

## 07 QA 驗收與待辦
- P0（任何版本）：空白鍵/Enter 不會誤跳關；前景物件/透明區域命中符合視圖；遮擋湖泊有清楚標記；復原完整還原回合、分數、物件條件、事件/工具序列；Esc 可取消。
- P1（納入 2.0 設計）：首屏一句話玩法/教學/靜音/一鍵進入；桌機利用空間；預覽分數明細；工具預告；破紀錄對照、三星顯示分數。
- P2：首次術語定義、每日難度、無效點擊回饋/鍵盤游標、拖曳與說明一致、基礎分/事件說明、圖鑑自適應與劇透一致、地圖縮放不裁切、橫幅不重疊、音量/教學重播/重置確認/減少動態。
- 舊版 v0.20.1：自動化 60 關三星解、56 每日配置、六語系、保存/重載回歸；瀏覽器實測 undo/Esc/restart；實機 iPhone 觸控/FPS 與複雜樹冠湖泊遮擋未完整實測。P1/P2 尚未全部修。
- 2.0 每階段 DoD：可玩預覽、Git commit、測試與測試矩陣、明確記錄未驗證/限制、實際截圖或可操作 demo；未達主要驗收不繼續加內容。
- 建議實機測試設備：iPhone（iOS Safari）；至少一台 Android Chrome、桌機 Chrome。測冷啟動、載入、持續建造、場景切換、操作延遲、FPS、背景暫停、省電/低畫質；記錄量測環境，區分軟體測試與實機。
- 先建立效能基線，再制定資產/記憶體/初始下載的預算。可用 60 FPS 理想、30 FPS 低階品質目標，不能宣稱已達成，需實測。

## 08 新對話啟動指令（複製以下段落）
我正在開發原創 HTML5 遊戲 Sproutweave 2.0（暫稱生息世界／Living Islands）。請將此 Roadmap 當成唯一主要交接背景，不沿用舊對話上下文。舊版已封存為 v0.20.1（WeiYuanLee/sproutweave，主頁已更新），新專案使用獨立 Repo WeiYuanLee/sproutweave-2.0；先確認它是否存在且你有權限，不能誤寫舊 Repo。不要仿製其他遊戲素材或介面。先做 2.0-dev.0 技術驗證：原創且現代的 3D 生態島、鏡頭、放置、命中判定、手機與 WebGL fallback，先以實機流暢為優先；完成後提供可操作預覽、測試結果、風險及 commit。不要一次實作全部 Roadmap，不要只堆疊功能；每版必須明顯提升玩家體驗。若需做取捨，優先保留效能、清楚的玩法及原創風格。以繁體中文協作，持續更新 README/Roadmap/CHANGELOG 作為新 conversation 的交接來源。

## 09 Foundation 實作進度 — 2026-12-30

- dev.0 已實作：Three.js + Vite / ESM JavaScript、原創幾何島嶼、三種建造物、五次建造技術目標、透過射線選取 3D 前景、工具/格線顯示、鏡頭、復原與重開、畫質切換、2.5D fallback。
- 純規則 3 項測試與 Chromium desktop/mobile portrait/landscape/fallback 自動化通過；另測 WebGL 禁用與失去 context。
- 合批後場景（五次野花建造）27 draw calls、14,464 triangles；軟體 WebGL 效能不足以代表手機實機。詳細數據見 [QA](docs/QA-dev.0.md)。
- Foundation 尚未完成最終驗收：實機 iOS Safari 與 Android Chrome FPS / 多指操作、前景遮擋完整矩陣。GitHub Pages 已上線，線上 2.5D smoke test 通過。依使用者最新指示逐版進行；實機驗收未通過前不發布正式版。
- 不回寫 1.x，不設專案開源授權。原型採 JavaScript 以縮小工具鏈；待 dev.1 視規模導入 TypeScript。


- 公開試玩：https://weiyuanlee.github.io/sproutweave-2.0/ ；[部署紀錄](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52675261384) 已確認 Build / Deploy 成功（attempt 2）。

## 10 Living Terrain 實作進度 — 2026-12-30

- dev.1：程序化海岸、高低地、初始森林與湖泊、相連湖面、預覽/確認及高亮；保留復原與 fallback。
- 5/5 單元測試、四種瀏覽器版面及禁用 WebGL 自動降級通過；見 [QA](docs/QA-dev.1.md)。
- 依使用者指示逐版實作並交付，實機與玩家驗收保留至 beta，未冒稱通過。桌機軟體 WebGL 載入後 23–29 FPS，仍須優化。
- 下一階段：dev.2 生態復育、六至十關教學、分數與三星。

## 11 Restoration Loop 實作進度 — 2026-12-30

- dev.2：8 關教學挑戰、三種可見棲地與三類訪客、森林成長、分數明細與預覽、固定工具序列及三星彩通。
- 純規則 8/8 通過，32 個瀏覽器挑戰通關情境（8 關 × 4 版面）；詳見 [QA](docs/QA-dev.2.md)。
- 下一階段：dev.3 主島永久存檔與獎勵。實體手機及玩家驗收仍列 beta 門檻。

## 12 Home Island 實作進度 — 2026-12-30

- dev.3：永久主島、版本化資料、兩次擴建、建造與移除、種子獎勵與工具解鎖、重複領取防護。
- 主島資料、已領挑戰/最佳星數及收藏識別碼分開；主島重整回復、挑戰回合尚不持久化。
- 見 [QA](docs/QA-dev.3.md)。下一階段：dev.4 動物探索及圖鑑。

## 13 Discoveries 實作進度 — 2026-12-30

- dev.4：六種原創生物及生息圖鑑、可主動切換四季，罕見生物以棲地和季節決定造訪。
- 發現動畫與遷移、永久收藏、v1→v2 存檔遷移；圖鑑由主島觀察觸發，挑戰分離。
- 見 [QA](docs/QA-dev.4.md)。下一階段：dev.5 教學、設定、成就、每日/每週及分享。

## 14 UX & Content 實作進度 — 2026-12-30

- dev.5：中英文、操作教學、靜音及減少動態、畫質與 2.5D 手動切換、每日/每週與六項成就、PNG 縮圖分享、貢獻與授權。
- 先保留八關原創新核心，舊版 60 關與另四語系不直接移植，待玩家測試決策。
- 366 天每日/每週配置 732 次三星驗證；見 [QA](docs/QA-dev.5.md)。
- 進入 beta 品質階段；正式發布仍有實機、玩家及上架規範門檻。

## 15 Beta 品質與發布候選 — 2026-12-30

- dev.0 至 dev.5 逐版交付；beta 完成回歸、極端版面、鍵盤操作、效能優化、資產/授權盤點、Playables SDK 模擬及獨立打包。
- 參見 [QA-beta](docs/QA-beta.md)、[Playables 規範檢核](docs/PLAYABLES.md) 與 [正式發布門檻](docs/RELEASE-CHECKLIST.md)。
- 正式 2.0：尚待實體 iOS/Android 及桌機硬體效能、跨瀏覽器、玩家首次體驗及持續操作驗收；YouTube 上架另外需開發者入口、正式 SDK 測試及平台審核。
- 每階段 commit 保留可重現建置（checkout 對應 commit 後 npm ci / npm run build）；Pages 只展示目前最新版本。

## 16 Beta.2 品質深化

- 合批色彩、低畫質渲染像素預算；滿島測試使用同一組合法 59 格資料。
- [診斷測試島](https://weiyuanlee.github.io/sproutweave-2.0/?bench&full) 不讀寫玩家存檔，方便實體裝置驗收。
- 完整回歸與量測見 [QA-beta.2](docs/QA-beta.2.md)。正式 2.0 保持待實機、跨瀏覽器、玩家驗收。

## 17 Beta.2 跨引擎及發布候選補充

- Linux Chromium、Firefox、WebKit 各四項鍵盤／觸控、預設／fallback 煙霧測試，12/12 PASS；Firefox 此環境自動降為 2.5D。
- Playables ZIP、封包可重現驗證及實際遊戲場景三種縮圖已備妥，見 [QA](docs/QA-beta.2-cross-platform.md) 與 [候選素材](docs/release-candidate/METADATA.md)。
- 實體手機、瀏覽器硬體、新玩家及 Playables 官方入口才是正式發布驗收，不以 Linux 模擬代替。

## 18 2.1–2.5 Development roadmap (approved)

These milestones are development candidates; physical-device, real-player and official platform gates remain independent. Implement and test sequentially.

| Version | Scope | Playable acceptance |
|---|---|---|
| 2.1 Living Ecosystems | Natural terrain/water, procedural plant diversity and growth, day/night/weather | Visible world change and a responsive interactive island in both render modes; stable legacy saves |
| 2.2 Island Exploration | Distinct biomes, restoration missions, persistent expedition rewards | Explore and restore multiple islands, one-time rewards safely transfer to home |
| 2.3 Living Stories | Wildlife behavior, habitats, seasonal and rare discoveries | Species are visibly observable, collectible and discoverable with transparent conditions |
| 2.4 Dream Homestead | Expand home, decorations, terrain design, photography | Free design with own progress, undo/reload, original scene export |
| 2.5 Long-term Journey | Daily/weekly, seasonal events, longer achievements and extensible content | Predictable rotation and rewards with persistent records; no ads or purchase integration |

Each version: original playable build, rules and browser/mobile/fallback tests, visual/performance checks, QA/README/CHANGELOG and Pages deployment verification.

### 2.1-dev.1 implementation

- 主島季節、日夜和天候視覺、植物三種外觀及棲地驅動成長、水域連通水紋與沿海裝飾水流；沿用自然海岸與高低地勢。
- 保留既有合法建造格、挑戰計分與存檔，v4 遷移；非即時生長、水文或高山地貌模擬，後續可擴展。
- [QA-2.1-dev.1](docs/QA-2.1-dev.1.md)。正式發布門檻仍保留。

### 2.2-dev.1 implementation

- 五座原創生態島：熱帶環礁、森林、濕地、雪地、火山；復育任務與生態目標各有變化，程序化地圖預覽及 3D/2.5D 差異化視覺地貌。
- 各島一次性種子回饋永久主島，最佳星數保存；v5 遷移；與原關卡、輪替紀錄及主島隔離。
- 共享格位地形高度以確保一致命中、暫無跨島持久建造；[QA](docs/QA-2.2-dev.1.md)。

### 2.3-dev.1 implementation

- 主島九種生物，具可視化相鄰棲地移動、覓食與休息，三種珍稀生物以日夜／天氣／季節觸發，圖鑑顯示首次觀察環境。
- v6 遷移相容，保留舊六種基礎收藏成就，依低畫質和減少動態設定控制動畫；挑戰計分維持原規則。
- 行為為可重現的短路徑及循環狀態，不宣稱完整動物 AI 生態模擬。[QA](docs/QA-2.3-dev.1.md)。

### 2.4-dev.1 implementation

- 第三次永久擴建至 79 個可建造格；原 59 格挑戰與診斷島不變，主島新地形及鏡頭適配。
- 四種景觀物件、原創 3D/2.5D 造型、景觀復原／保存且不增加生態分數；第一次擴建解鎖景觀。
- 攝影模式將操作介面隱藏，可旋轉／縮放後輸出本機 PNG。v7 相容；新 79 格滿載診斷。地坪是裝飾性地貌，不提供任意高度或跨水橋模擬。[QA](docs/QA-2.4-dev.1.md)。


### 2.5-dev.1 implementation

- 每日、每週與 UTC 季度活動，四個原創季節關卡及四季印章；面板顯示下次更新、當期最佳星數及永久累計完成數。
- v8 保存規則以區間壓縮完成期間，重複結算和近期星數清理不增加累計或種子；只移轉舊檔保留的紀錄。
- 新增六項長期成就及進度；內容以資料表擴充；本機裝置時間而非伺服器賽季，不含廣告、付費、帳號、打卡懲罰。
- [QA](docs/QA-2.5-dev.1.md)。2.1–2.5 核心開發候選依序完成；後續以實體手機、真實玩家與正式發行檢核為優先，舊 60 關及更多語系是否移植仍待評估。Playables 官方審核及新候選正式封包驗收另行進行。

### 2.5-dev.2 Mobile-first UI/UX

使用者實體 iPhone 截圖發現任務面板遮住島嶼、導覽與建造混雜。重構獨立遊戲導覽、精簡任務卡、關卡選擇及主島管理、情境式工具列、技術資訊移至診斷；保留 v8 存檔和既有功能。見 [QA](docs/QA-2.5-dev.2.md)。

### 2.5-dev.3 Habitat guidance

根據玩家海岸岩石及每週訪客挑戰的回饋，加入來源分頁狀態、有效建造格提示、預覽目標、動物棲地説明與定位。不變更原關卡及存檔。[QA](docs/QA-2.5-dev.3.md) 三組 CI 回歸通過。

### 2.5-dev.4 Living wildlife animation

玩家回饋蝴蝶到訪後沒有可見飛行。各模式啟用程序化飛行及拍翅，青蛙在湖泊跳躍，動物定位跟隨實際姿態；維持原規則及減少動態。[QA](docs/QA-2.5-dev.4.md) 四組 CI 通過。

### 2.5-dev.5 Home island manager

玩家實機畫面指出主島管理文字直排、用途不明。改為擴建、生態觀察、景觀與紀錄三區；種子缺額、取得方式、前往挑戰或群島的入口，保留 v8 存檔與生態規則。[QA](docs/QA-2.5-dev.5.md)。

### 2.6-dev.0 原創 3D 美術升級

建立固定 2.5-dev.5 基準。植被、湖面、海岸、生態行為與放置成長回饋，使用原創程序化幾何、合批、輕量光照、2.5D 地形快取；同條件直/橫向、桌機、高低畫質、2.5D、滿島前後比較。[QA](docs/QA-2.6-dev.0.md)。

### 2.6-dev.1 品質優先（P1）
以 77ab0d9 為基準，先重現存檔假成功、雙棲地錯誤引導、跨分頁覆寫。候選版須通過完整回歸及故障注入；保留 v8、計分與美術。[QA](docs/QA-2.6-dev.1.md)。

### 2.6-dev.2 P2 操作可讀性（候選分支 dev/2.6-p2-ux，待驗收）
常駐兩段放置提示、任務達成與三星門檻分離、領獎後回主島、未領獎離開一致處理、圖鑑/動物入口及季節返回來源、dialog 關閉及焦點、320×568 與橫向驗證。實作：常駐兩段放置提示、目標／三星門檻分離與剩餘工具常駐、領獎直接回主島、未領獎離開一致確認、主島動物／圖鑑直接入口與定位、巢狀 dialog 回來源／sticky／aria／焦點、320×568 驗收。見 [QA](docs/QA-2.6-dev.2.md)。第 8 輪 9/9 PASS，視覺收尾通過後才進 2.6-dev.3。完成後續美術驗收及長時間效能；P2 不阻塞 P1。
驗收：320×568、390×844、844×390、1280×800，WebGL 與 2.5D；鍵盤及觸控兩段放置、任務/三星分開、未領獎離開/返回/取消、主島與旅程圖鑑來源、dialog Escape 及焦點還原。所有 P1 故障注入繼續作為回歸。美術只深化既有資產，另跑 30 分鐘滿島耗用、前後幀率及減少動態；實機與真人試玩不可用模擬代替。

### 後續美術驗收與生態可讀性

先做真實 iPhone Safari/Android GPU 與 15 分鐘滿島互動取樣；依比較圖打磨樹冠、湖岸過渡、動物在棲地內覓食與定位辨識，增加濕地與森林環境的直觀差異；不新增新經濟/關卡。依實測改善低階裝置，維持 v8、回歸及既定效能門檻。

後續提案（尚未實作）：2.7 生態深化（候選提案：主島森林／草甸／濕地互鄰形成可視共生連結，依既有規則推導，不另加分或更動 v8；品質門檻通過後再開工）、2.8 島嶼與內容、2.9 遊戲平衡與效能、3.0-beta 跨平台/真人玩家/長時間驗收。正式發布及 Playables 送審仍遵循原門檻。

## 未來方向（Lence 定，現在不實作）

- 3.0 後：人與動物共生、更多物種。
- 4.0 後：野外生活與露營事件、選擇接納動物／不打擾、分支故事導向不同結果、機會或裝飾物。
- 2.7：共生連結（下一階段，dev.3 通過後）。
