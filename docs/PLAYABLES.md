# YouTube Playables 候選構建

普通 GitHub Pages 版本不依賴平台 SDK，存檔在瀏覽器。獨立候選版在 `npm ci` 後執行 `npm run build:playables`，輸出 `dist-playables/`；打包該目錄內容（根目錄須有 index.html），再依開發者入口當時指示提交。候選版須由 YouTube 正式 SDK 啟動；不應在網頁版強行注入 SDK。

## 檢核

| 項目 | 目前狀態 |
|---|---|
| SDK 在遊戲程式前載入、firstFrameReady/gameReady | 構建與 mock 瀏覽器驗證 |
| loadData 完成後才 saveData；不使用 localStorage；無效資料不覆寫 | mock 驗證 |
| 平台語言 en/zh-Hant、平台靜音與暫停／恢復 | mock 驗證 |
| 相對資產路徑、單檔/初始下載預算、HTML5 | 兩套構建驗證；見 QA |
| 極端螢幕比例、觸控、滑鼠、Esc | Chrome 模擬；實機待驗收 |
| 無外部社群分享、廣告、付費、品牌外部連結 | 候選版隱藏分享，無外部行銷功能 |
| 英語 | 支援，中文可用；其他舊版語系未移植 |
| 官方 SDK、官方自動檢測、年齡評級、入口素材規格、平台審核 | 未連線正式環境、未送審 |

## 官方文件（2026-12-30 檢視）

- [Integration](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration)
- [Stability](https://developers.google.com/youtube/gaming/playables/certification/requirements_stability)
- [Design](https://developers.google.com/youtube/gaming/playables/certification/requirements_design)
- [Internationalization](https://developers.google.com/youtube/gaming/playables/certification/requirements_i18n_l10n)
- [SDK reference](https://developers.google.com/youtube/gaming/playables/reference/sdk)
- [Developer portal](https://developers.google.com/youtube/gaming/playables/developer_portal)

官方文件表示入口為私有預覽，需已受邀的頻道權限。此檢核並非官方認證；入口的實際素材尺寸、年齡評級及 SDK 測試應以提交當時規則為準。

## Beta.2 發布候選材料

- [候選資訊及縮圖](release-candidate/METADATA.md)、[已驗證 ZIP](release-candidate/sproutweave-2.0.0-beta.2-playables.zip)、[封包驗證報告](release-candidate/playables-package-report.json)。
- 重建：`npm ci && npm run package:playables`；使用 Python 標準庫驗證 ZIP 根目錄、SDK 順序、相對資產、MIT notice、檔案預算及解壓 byte-for-byte 一致性。候選 ZIP 固定時間戳，兩次產生 SHA-256 相同。
- 縮圖重製：先 npm run build，再執行 `CHROMIUM_PATH=/path/to/chromium python scripts/capture_playables_metadata.py`；原始 3D 遊戲場景、無遊戲介面或平台標誌。
- 未提交審核；入口網站需受邀頻道管理員權限，官方預覽及測試、IARC 年齡分級等需真正帳號與實際裝置。
