# 2.6-dev.3 原創自然美術與長時穩定性候選 QA

基準：P2 驗收 b2ea830（CI 52990250163 9/9）。分支 dev/2.6-p2-ux，未合併 main、未發布、未送審、不改 1.0。

## 範圍
1. 樹冠非純球輪廓/高度變化、固定 seed 偏移；草甸花叢變化；水岸蘆草依連通邊界。只改視覺資產，不新增規則/工具/物種；合批與材質共用不變，低畫質不堆模型或陰影。
2. 鳥/蝴蝶/青蛙沿用既有 state/routes（覓食下降、拍翅、跳躍、歇息），定位 ring 不變；不新增種或計分。前後同場景 PNG 由 compare/p2 artifact 提供（直橫/桌機/滿79/high/low/fallback）。
3. 長測 `tests/longrun_browser.py`：30 分鐘滿 79，每分鐘 RAF、frame P50/P95、heap、drawCalls/tri/pixels、errors、saveCalls=0，含 pan/zoom、季節、前後景恢復，0/15/30 分鐘截圖。可重現命令：`SW_LONG_RUN=1 python tests/longrun_browser.py`（或 art_browser 同 env）。CI runner 時間限制不跑長測；本輪未在 CI 執行 30 分鐘，列未驗，不假裝實機。
4. ABBA gate >=.90 保留（對 P1 基準）；實體 iOS/Android GPU、熱量、真實 SDK/真人仍為 release gate。
