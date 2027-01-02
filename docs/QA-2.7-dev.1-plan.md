# SW27-02 / 2.7-dev.1 動物日常循環 — 瀏覽器驗收設計（內容組）

Fixture：`tests/fixtures/wildlife-cycle-scenes.json`，6 場景已用真實 `observe()` 驗算 expectedKinds 全中（鳥=3 連樹、蝶=3 連花、蛙=2 連水+鄰花、鹿=春季森林+濕地）。

## 入口與不變量（避免重演前輪）
- 入口 `?home`（普通主島）／`?home&fallback`；診斷滿島用 `?bench&full&expanded`，兩者分開。
- `snapshot.mode` 是 `WebGL`／`2.5D`，`snapshot.inHome` 分開斷言，絕不混用。
- Fixture profile 只在 SAVE_KEY 不存在時注入一次（reload 不覆寫）；真 click（tap＋pending 斷言＋locator `#place` click），不用 JS DOM click、不用 force click。
- 每次放置／拆除／undo 後等 async 存檔 pending/dirty/busy 全 false、issue null 才 reload。
- 分數、種子、v8、出現條件不因循環改變；拆除棲地後該種消失（無假訪客），undo／重建後回來。

## 每種完整循環案例（3–5 關鍵幀＋snapshot state/座標/posture/時間）
1. 鳥 fernfin（bird-forest）：roam 飛近真樹 → rest 停枝 → feed 覓食低頭 → roam 飛離；夜間停枝不巡遊。幀間 wing 與座標變化、posture 對應。
2. 蝶 amberwing（butterfly-meadow）：roam → feed 停花取蜜（wing 收攏）→ rest → roam；夜間停花。
3. 蛙 dewleaf（frog-wetland）：岸邊 rest → 跳躍 roam（高度峰值）→ 落水/岸 rest；不穿岩。
4. 鹿 mossfawn（deer-forest-wetland，春季）：森林 roam → 走到可達水岸 → feed 低頭飲水 → 回森林 rest；deer-no-water-access 場景（岩擋路）只森林休息、不穿池/岩/懸空，移岩後才飲水。
5. all-four-home：四種同島各自循環、marker 跟實際 position、定位 ring 正確。

## 模式矩陣
- 高畫質 WebGL、low、2.5D fallback 各跑 all-four 至少一循環；low 採樣仍可辨 state/posture；2.5D 同姿態。
- Reduced motion：靜態真實姿態（rest），座標不漂移、無假動畫。
- 拆除／復原：逐場景拆 keystone → 該種消失 → undo → 回來；reload 後循環續行。
- 舊 SW27-01 兩 renderer links 案例保留 PASS；wildlife_browser 真 12 幀移動/拍翼/frog hop 斷言不降。

## 證據
每種 3–5 PNG 關鍵幀＋JSON（frame、kind、state、posture、座標、mode、inHome、links），截圖前置於 assert，逐 case PASS/FAIL 與失敗 stage，單一失敗不跳過其他 renderer。
