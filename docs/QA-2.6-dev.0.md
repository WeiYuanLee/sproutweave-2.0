# 2.6-dev.0 — Original living art candidate · QA
日期：2026-12-31（台灣）。開發候選版，不等於正式發布或 Playables 送審。

## 版本與範圍
- 基準：2.5-dev.5 `43cdbe898a96ed55a830619511a81f2c085fccc9`。
- 配對渲染比較：`54790d14ac32c339dc46d205dd5f70a503304eed`（[比較 CI](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52897673487)，三個 compare 工作均 PASS）。
- 最終功能候選：`38e13c4d310a3053184ad426d0597109d2ecc1d2`（[最終回歸 CI](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52898134082)）。配對候選之後的正式程式差異只是在成長期間，若未擊中可見物件時，以成熟模型作短暫點選備援；不改繪製模型、解析度、材質、動畫或配對測試路徑。
- [動畫專項重驗 CI](https://github.com/WeiYuanLee/sproutweave-2.0/actions/runs/52897988239)：三種模式的島嶼畫面變化、成長、系統/設定減少動態，以及蝴蝶、鳥、蛙與移動定位均 PASS。
- 不修改生態計分、獎勵、關卡、遊戲規則、v8 profile schema 或既有 UI 導覽。

## 實作及驗收
- 高畫質：原創低多邊形、不規則樹冠與不同層次常綠樹；葉片、三朵較大的高畫質花叢；湖面較深色、岸邊仍保留淺色邊緣與流動高光；岸帶色階和波紋呼吸。沒有新增貼圖、粒子、投射陰影或高面數模型。
- 輕量 Lambert 光照代替 PBR，地形層數 9→7，較低面數樹冠/花朵；高畫質 backing-buffer 上限 620,000 pixels，低畫質仍 240,000；CSS 與觸控座標保持原分辨率。
- 植被按格相位搖曳、湖水亮紋與海岸漣漪、650ms 建造生長；蝶在花叢附近落下覓食，原鳥群飛行/青蛙跳躍維持。2.5D 靜態地形快取，環境動畫與生長有對應呈現。動畫純視覺、可停用；不假裝有新棲地計分。
- 第一輪發現系統 reduce 切換未即時復位；加入 loop 保險，確認 OS 及遊戲設定生效。第二輪發現截圖包含 UI 的變化造成誤判，改以島嶼中央區域截圖；專項重驗三模式實際變更像素均 0。另發現生長期間點選成熟樹冠位置誤判，修正為有實際物件命中優先、否則短暫使用成熟模型之 hit area；以原 beta_browser 點選回歸驗證。

## 可重現同條件配對效能
每個比較工作固定同一 runner、Chromium + SwiftShader、同 viewport/DPR、同存檔與攝影機，先基準後候選；16 物件場景（生態 119，4 訪客）與擴建 79 格滿島（生態 379，4 訪客），三個 1.15 秒取樣，中位數。3D 在 ?bench 強制每 RAF 繪製；2.5D 保留按需，RAF 與 Canvas2D clearRect 實際重畫分列。高畫質 backing-buffer 確實縮小，並非等像素 shader microbenchmark。門檻為每場景同 runner 中位數不少於基準 90%（容許短量測噪音），2.5D 另檢查重畫頻率。18/18 配對門檻通過。

| 裝置 | 16物件高 | 16物件低 | 16物件 2.5D RAF | 滿79高 | 滿79低 | 滿79 2.5D RAF |
|---|---:|---:|---:|---:|---:|---:|
| 390×844 直向 | 25→35 | 60→60 | 60→60 | 15→28 | 46→51 | 60→60 |
| 844×390 橫向 | 22→30 | 59→60 | 60→60 | 13→25 | 42→46 | 60→60 |
| 1280×800 桌機 | 11→16 | 30→32 | 60→60 | 7→15 | 23→25 | 60→60 |

以上為 FPS/RAF/s 中位數，非實機承諾。2.5D 實際重畫中位數（16物件 / 滿79）：直向 12.1→12.1 / 12.1→12.1；橫向 12.1→12.1 / 12.1→12.1；桌機 12.1→11.3 / 11.3→11.3。桌機 16物件的重畫下降 6.6%，仍在預先門檻內、RAF 不變；下一版以較長實機取樣調校節奏。第一輪不同 runner 桌機數值明顯不同，故不可將跨 runner FPS 當成相同條件。

| 幾何與解析度 | 2.5-dev.5 | 2.6-dev.0 |
|---|---:|---:|
| 高畫質 16物件三角形 | 13,548 | 10,014 |
| 高畫質 79格三角形 | 40,670 | 26,488 |
| 低畫質 79格三角形 | 14,650 | 15,354 |
| 手機高畫質 render pixels | 740,610 | 619,530 |
| 桌機高畫質 render pixels | 1,024,000 | 618,890 |
| 手機低畫質 render pixels | 237,327 | 237,327 |

低畫質三角形稍增（新增可見水紋、樹葉），但三環境配對 FPS 未降低。三角形高畫質滿島減少約 35%。

## 畫面比對證據
以下為實際 Chromium 畫面縮圖（左基準，右候選）。完整 18 組 PNG、原始 JSON 與 workflow log 見配對 CI artifacts。
- [手機直向（16物件）](qa/2.6-dev.0/portrait-living-high.jpg)
- [手機橫向（16物件）](qa/2.6-dev.0/landscape-living-high.jpg)
- [桌機（16物件）](qa/2.6-dev.0/desktop-living-high.jpg)
- [手機滿79格](qa/2.6-dev.0/portrait-full79-high.jpg)
- 原始取樣：[直向](qa/2.6-dev.0/portrait-samples.json)、[橫向](qa/2.6-dev.0/landscape-samples.json)、[桌機](qa/2.6-dev.0/desktop-samples.json)

## 回歸
| 回歸 | 結果 |
|---|---|
| 單元 | 29/29 PASS |
| Production + Playables build | PASS |
| Animation（art + wildlife；3 種模式） | PASS |
| Guidance（棲地提示、UX、主島管理） | PASS |
| Core（普通挑戰、旅程、群島、世界、主島、內容） | PASS |
| Extended（景觀與攝影、九種動物、平台模擬、圖鑑、beta 視窗與點選、診斷隔離） | PASS |
| Desktop-smoke（桌機、手機直/橫向、2.5D、操作、WebGL 降級） | PASS |
| v8 保存與重整、v6/v7 遷移、滿島診斷不寫入真實存檔 | PASS |
| 同條件 18 組效能 | PASS（配對測試渲染版本；後續僅點選修正） |

最終五組回歸工作的結論均 success。

## 重現
可由 GitHub Actions 手動執行 Reproduce 2.6 art QA。或在候選與基準分別執行 npm ci / npm run build，安裝 Python Playwright + Pillow 及 Chromium，從候選根目錄執行：
```bash
git worktree add --detach ../sproutweave-baseline 43cdbe898a96ed55a830619511a81f2c085fccc9
(cd ../sproutweave-baseline && npm ci && npm run build)
npm ci && npm test && npm run build && npm run build:playables
pip install playwright pillow
python -m playwright install chromium
python tests/art_compare.py portrait ../sproutweave-baseline/dist
python tests/art_compare.py landscape ../sproutweave-baseline/dist
python tests/art_compare.py desktop ../sproutweave-baseline/dist
python tests/art_browser.py
```

## 未驗證與下一步
- 未使用實體 iPhone Safari、Android GPU、真實桌機硬體 GPU 或 15 分鐘以上滿島連續互動量測；未量測耗電、溫度、背景恢復長跑；沒有宣稱 60 FPS 或正式 Playables 審核通過。
- 2.6-dev.1：實機手勢、滿島 frame-time/P95、長時測試，提升動物覓食與棲地辨識、湖岸自然過渡、樹花可讀性；優先滿島效能及長期視覺品質，不增加新經濟或關卡。
