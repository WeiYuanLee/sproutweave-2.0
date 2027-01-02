# 2.6-dev.3 原創自然美術與長時穩定性候選 QA

基準：P2 驗收 b2ea830（CI 52990250163 9/9）。分支 dev/2.6-p2-ux，未合併 main、未發布、未送審、不改 1.0。

## 範圍
1. 樹冠非純球輪廓/高度變化、固定 seed 偏移；草甸花叢變化；水岸蘆草依連通邊界。只改視覺資產，不新增規則/工具/物種；合批與材質共用不變，低畫質不堆模型或陰影。
2. 鳥/蝴蝶/青蛙沿用既有 state/routes（覓食下降、拍翅、跳躍、歇息），定位 ring 不變；不新增種或計分。前後同場景 PNG 由 compare/p2 artifact 提供（直橫/桌機/滿79/high/low/fallback）。
3. 長測 `tests/longrun_browser.py`：30 分鐘滿 79，每分鐘 RAF、frame P50/P95、heap、drawCalls/tri/pixels、errors、saveCalls=0，含 pan/zoom、季節、前後景恢復，0/15/30 分鐘截圖。可重現命令：`SW_LONG_RUN=1 python tests/longrun_browser.py`（或 art_browser 同 env）。CI runner 時間限制不跑長測；本輪未在 CI 執行 30 分鐘，列未驗，不假裝實機。
4. ABBA gate >=.90 保留（對 P1 基準）；實體 iOS/Android GPU、熱量、真實 SDK/真人仍為 release gate。

## 第 1 輪結果與補齊

- 32c3827 / CI 52999201266：9/9 PASS，qa-p2 18343639188 15/15，ABBA 18344900026 6/6（living high 32→31、draw 33→34、tris 10014→10086；full79 high 21→20、45 draws、tris 26488→26548；low 56→55.5／36→36；2.5D 60→60；pixel budget 未變）。人工對比：樹冠仍偏圓球列、水岸方格、草甸棋盤、2.5D 前後近同、無動物連續幀證據。
- 補齊：扁展／層疊兩種真正剪影、草甸群落密疏與偏移、2.5D 同 seed 輪廓、訪客放大辨識、art_browser 4 連續幀＋metadata、longrun 修正（zoom_click、dsf=2、sentinel get+set、contextlost、模式檢查、P50/P95 去首 delta）並於 CI animation job 自動跑完整 30 分鐘（SW_SKIP_LONG 可跳過本地）。
- 第 2 輪 b42eb8a / 53006845787：8/9，animation 因 art_browser base 未宣告失敗、長測未進入；qa-p2 18347660793 15/15、ABBA 18346677674 六場景全綠，樹冠/fallback 可辨改善保留。修正 frames fixture 改滿79隔離場景＋behavior＋位置變化斷言，longrun mode 常數 WebGL/2.5D、sentinel 原 get、季節/背景首分鐘循環。
- 第 3 輪 cc35376 / 53009965423：8/9；qa-animation 18348467600 四幀驗收通過（鳥 fernfin、蝶 amberwing、蛙 dewleaf rest→roam、鹿 mossfawn）。長測 minute0 成功（79 objects、20 RAF/s、P50 50ms、P95 83.4ms、draw46、tris26906、pixels619530、saveCalls0、contextLost0），唯一失敗為測試 defineProperty hidden 不可重定義；修為 configurable getter＋__swTestHidden 切換＋clock 停/復斷言＋sentinel 嚴格等於真字串。
