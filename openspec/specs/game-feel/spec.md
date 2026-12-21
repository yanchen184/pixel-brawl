# game-feel Specification

## Purpose
定義打擊手感與畫面比例：hit-stop、擊退與擊飛、起身無敵、受擊白閃、畫面震動、打擊特效與字、鏡頭縮放、對戰節奏、電腦難度與特殊招提示的數值。

## Requirements

### Requirement: Deterministic hit-stop
命中時攻擊方與被打方 SHALL 依打擊重量同時停格：防禦 3、輕擊 4、道具 6、重擊 7、特殊招 8 tick（`src/logic/constants.ts:52`）。停格 SHALL 在 `step` 內計算，不讀時鐘、不用 `Math.random`，線上房間與單機同一輸入 MUST 得到同一結果。

#### Scenario: Strong hit freezes longer than a light hit
- **WHEN** 同一招分別以輕擊與重擊命中
- **THEN** 重擊的停格 tick 數大於輕擊，且介於 3 到 8（`tests/feel.test.ts:36`）

#### Scenario: Online room stays in sync
- **WHEN** 伺服器房間與客戶端預測用同一串輸入跑過含停格的命中
- **THEN** 兩邊狀態相同（`tests/feel.test.ts:132`）

### Requirement: Knockback, launch and getup invulnerability
輕擊 SHALL 只把對手推開（每招 `push`，約 1.2 到 2.2 px/tick）；重擊、道具 SHALL 以 `FALL_VX` 2.4、`FALL_VY` 2.8 擊倒；特殊招 SHALL 乘 1.25、擊倒致死乘 1.4、空中追打乘 0.75（`src/logic/constants.ts:59`）。起身後 SHALL 無敵 30 tick（`src/logic/constants.ts:30`）。

#### Scenario: Finisher launches farther than a strong hit
- **WHEN** 同一重擊分別在一般血量與致死血量命中
- **THEN** 致死那次飛得更高更遠（`tests/feel.test.ts:85`）

#### Scenario: No hit during getup invulnerability
- **WHEN** 角色剛起身 30 tick 內被攻擊
- **THEN** 不受傷害（`tests/feel.test.ts:111`）

### Requirement: Hit flash, sparks and words
被打方在停格期間 SHALL 畫成純白剪影（`src/render/renderer.ts:205`）。命中 SHALL 播 PixelFX 亮色火花並浮出傷害數字，重擊浮出「SMASH!」、特殊招發動時浮出「SPECIAL!」、擊倒致死浮出「KO!」；被防住 SHALL 改播格擋特效並浮出「GUARD」（`src/render/renderer.ts:60`）。字 SHALL 帶深色描邊，0.7 秒內上浮淡出，同時最多 12 個（`src/render/popups.ts:4`）。

#### Scenario: Hit screenshot on the dark stage
- **WHEN** 對戰中有人被打中
- **THEN** 截圖看得到白閃、火花與數字（`docs/screenshots/feel/after-desktop-hit.png`）

### Requirement: Screen shake
畫面震動 SHALL 只在繪製層位移，不改遊戲狀態。強度（螢幕像素）：重擊 4、道具 3、落地 3、特殊招 6、KO 8，輕擊不震，每幀衰減為 0.85 倍（`src/render/renderer.ts:17`）。系統 `prefers-reduced-motion` 或選單「震動：減弱」SHALL 把強度乘 0.3 並把重特效換成輕量版，設定存在 localStorage（`src/app/settings.ts`）。

#### Scenario: Reduced shake setting
- **WHEN** 選單把震動切到「減弱」
- **THEN** 重擊的震動強度為 4 × 0.3

### Requirement: Phone vibration
支援 `navigator.vibrate` 的裝置上，玩家 1 被重擊時 SHALL 震 25ms、被特殊招擊中 40ms、被 KO 70ms，同一 tick 取最長者，其他事件不震（`src/app/haptics.ts:4`）。只有本機玩家的對戰會震；減少動態時 SHALL 不震（`src/main.ts:253`）。

#### Scenario: Only player 1 heavy hits buzz
- **WHEN** 同一 tick 的事件是玩家 1 被輕擊，或玩家 2 被重擊
- **THEN** 不震；玩家 1 被重擊時震 25ms（`tests/retention.test.ts:100`）

### Requirement: Camera framing
鏡頭 SHALL 跟隨所有存活角色，縮放介於整個場地寬（480 / 960 = 0.5 倍）到 1.8 倍，最近時角色約佔畫面高度 1/4（`src/render/camera.ts:5-7`）。畫面上方 22% SHALL 留給 HUD。每一幀，每個存活且沒掉進斷崖（y ≥ 0）的角色，從腳下影子再往下 6、到頭頂名牌再往上 6、左右各 22 的範圍 MUST 全在畫面內且在 HUD 帶之下（`src/render/camera.ts:19-21`、`src/render/camera.ts:89`）；鏡頭平滑移動後若會漏掉角色，SHALL 直接拉遠或平移補上。被擊倒的角色與正在掉落的角色不在此限。鏡頭比場景圖寬或高時，場景圖 SHALL 從底邊放大補滿畫面（`src/render/stage.ts:29`）。

#### Scenario: Four fighters at both ends in 2v2
- **WHEN** 2v2 四人分站場地左右兩端、前後兩排
- **THEN** 四人的範圍都在鏡頭內（`tests/camera.test.ts`）

#### Scenario: Survival with enemies spread out
- **WHEN** 生存戰四人分散在左右兩端與中間；以及電腦對電腦 2v2、生存戰各跑一整場逐幀檢查
- **THEN** 每一幀所有角色的範圍都在鏡頭內（`tests/camera.test.ts`），瀏覽器實跑 2v2 與生存戰每 0.1 秒檢查一次，漏掉次數為 0（`e2e/camera.spec.ts`，截圖 `docs/screenshots/fix-camera/after-{desktop,mobile}-{2v2,survival}-spread.png`；cliff、foundry 的生存戰另有 `after-desktop-survival-spread-{cliff,foundry}.png`）

#### Scenario: Desktop 1440×810 and phone 844×390
- **WHEN** 以兩種視窗開 1v1
- **THEN** 角色高度佔畫面 17% 到 27%，頭頂在 HUD 卡片下緣之下，頁面無水平捲動（`e2e/feel.spec.ts`）

### Requirement: Match pace and AI difficulty
角色血量為 400 到 465（布拉姆 450、小鈴 430、艾可 435、頓達 465、叮可 420、佩兒 400，`src/logic/data/characters.ts:46`、`src/logic/data/characters.ts:274`）。電腦對電腦時每名角色在所有場景的勝率 SHALL 介於 35% 到 65%（`tests/balance.test.ts:9`）。普通難度電腦對電腦 1v1 SHALL 中位數 60 到 90 秒。電腦 SHALL 有簡單、普通、困難三級，差在被攻擊時的防禦反應率（0.15／0.4／0.65）、連擊上限與等待率（`src/logic/ai.ts:39-41`）；選單選的難度 SHALL 套用到所有電腦。血少的電腦只在敵人 120 px 內才後撤，2v2 中對手站著不動時比賽 MUST 會結束。

#### Scenario: 1v1 pace
- **WHEN** 21 個種子各跑一場普通難度電腦對電腦 1v1
- **THEN** 時間中位數介於 60 到 90 秒（`tests/feel.test.ts`）

#### Scenario: 2v2 with idle humans ends
- **WHEN** 2v2 兩隊各一個不動的人類與一個普通電腦，跑 30 個種子
- **THEN** 每場都在 180 秒內分出勝負（`tests/feel.test.ts`）

### Requirement: Hit sounds and mute
命中、重擊、格擋、特殊招、KO、撿道具 SHALL 以 Web Audio 即時合成短音效（不載音檔），只在玩家操作的對戰中播放，選單背景示範戰不出聲。瀏覽器在第一次點擊或按鍵後才開聲音。對戰畫面上方 SHALL 有靜音鈕，狀態存在 localStorage（`src/app/sound.ts`）。

#### Scenario: Mute persists
- **WHEN** 對戰中按靜音鈕後重新整理頁面
- **THEN** 靜音鈕仍為按下狀態（`e2e/feel.spec.ts`）

### Requirement: Special move hint and touch button
選單 SHALL 顯示所選角色三招特殊招的名稱與輸入（防 → 前／上／下 → 攻）。輸入成功時 SHALL 浮出「SPECIAL!」並震動 6。觸控 SHALL 有「必」鍵：按下時先放開所有鍵 50 ms，再同時按住防、方向（搖桿推左或右為該方向的前招，下推為下招，置中或上推為上招，`src/app/touch.ts:12`）、攻 120 ms（`src/app/touch.ts:6`），邏輯 SHALL 把同一 tick 的防＋方向＋攻辨識為特殊招。

#### Scenario: One-tick special from the touch button
- **WHEN** 同一 tick 按下防＋右＋攻
- **THEN** 發出朝右的前招；防＋上＋攻為上招；防＋下＋攻為下招（`tests/feel.test.ts`）

### Requirement: Codex stage, prop and effect art
每個場景 SHALL 由 `public/art/stages.json` 的遠、中、地面三層圖組成，factor 由遠到近遞增、最後一層為 1，載入時驗證（`src/render/art.ts:82`）；第 f 層畫在鏡頭位移 × (1 − f) 的位置做視差（`src/render/stage.ts:36`）。懸崖渡船與工廠蒸氣口 SHALL 畫 `public/art/props.png` 的 `lift`、`ventCold`／`ventHot` 圖格（`src/render/stage.ts:83`、`src/render/stage.ts:93`），道具與飛行物 SHALL 畫同一張圖集的圖格，不用色塊（`src/render/renderer.ts:302`、`src/render/renderer.ts:306`）。PixelFX 特效顏色 SHALL 全部取自 `public/art/palette.json` 的 53 色（`src/effects/catalog.ts:34`）。

#### Scenario: Every stage renders its layers in a fight
- **WHEN** 分別在 pier、cliff、foundry 開一場 2v2
- **THEN** 畫面有三層場景圖，沒有載入失敗的請求（`e2e/art.spec.ts`，截圖 `docs/screenshots/art/desktop-fight-cliff.png`）

#### Scenario: Effect colours stay inside the palette
- **WHEN** 檢查 `EFFECT_COLORS`
- **THEN** 每個顏色都在 `public/art/palette.json` 內（`tests/art.test.ts`）

### Requirement: Title screen and menu art
開啟遊戲 SHALL 先進標題畫面（`src/main.ts:87`），背景是 `public/art/ui/title.png`（`src/style.css:926`），上方是 `public/art/ui/logo.png` 標誌；兩張圖由 `scripts/art/build_ui.py` 從 Codex 原圖量化到 `public/art/palette.json` 的 53 色。「開始遊戲」進選單（`src/main.ts:158`），「線上對戰」開線上入口（`src/main.ts:159`），選單的返回鈕回標題（`src/main.ts:160`）。網址帶 `start`、`room` 或 `online` 時 SHALL 跳過標題（`src/main.ts:221`）。選角按鈕 SHALL 顯示角色頭像（`src/app/menu.ts:54`），角色名字 SHALL 單行完整顯示、不換行也不以刪節號截斷（`src/style.css:1050`）。

#### Scenario: Title to fight on desktop and landscape phone
- **WHEN** 在 1440×810 與 844×390 觸控視窗開首頁，按「開始遊戲」、選 2v2 開打，再以 1v1 電腦對打到結算
- **THEN** 標題背景與標誌圖載入成功、「開始遊戲」高度至少 44px、頁面沒有橫向捲動、選角有 12 張頭像、返回鈕回得到標題，且沒有任何回應碼 ≥ 400（`e2e/ui-art.spec.ts`，截圖 `docs/screenshots/art/{desktop,mobile}-{title,select,fight,result}.png`）

#### Scenario: Names fit on phones
- **WHEN** 在 844×390、640×360、390×844、360×780 打開 2v2 選單（兩個選角區都顯示）
- **THEN** 12 個角色名字都只有一行且沒有被截斷（`e2e/camera.spec.ts`，截圖 `docs/screenshots/fix-camera/after-phone-*-menu.png`）
