# QA 2.7-dev.2 觀察模式驗收設計（SW27-03）

## 入口與退出
- 主島常駐「生態觀察」入口可見可點；開啟後非 modal、不整頁遮島。
- Escape、返回按鈕、切換挑戰模式皆自動關閉；關閉後回正常主島畫面。
- 觀察中建造／拆除／undo 原流程可用，pan/zoom/重置正常，marker 與確認鈕不被遮。

## 場景（讀 observation-scenes.json）
- empty-home：顯示未成立原因與下一步建議，不畫假廊道。
- disconnected-same-kind：同類分散無連結，原因指出未相鄰不同棲地。
- three-kinds-connected：森林／草甸／濕地範圍、暖色廊道清楚，色盲可辨（色彩＋圖案）。
- wildlife-visit-layout：動物活動區標示與實際訪客位置一致。
- before/after-removal：拆除後連結消失、undo 復原，原因文案即時更新。

## 實圖與模式
- 320×568、390×844、844×390、960×270、1280×800 觀察前後 paired screenshot。
- HUD hit test：入口、退出、確認、marker 中心 elementFromPoint 正確。
- high／low／2.5D 各一次完整開關循環；reduced motion 靜態呈現。
- challenge 往返：觀察開啟時切挑戰自動關閉，回主島不殘留 overlay。
- 逐 case 寫 PASS/FAIL JSON，失敗先截圖。
