# unity-combat Specification

## Purpose
定義 `unity/` 試作的 1 對 1 對電腦戰：純 C# 的固定時間步戰鬥模擬、電腦 AI、鍵盤與手機觸控操作、打擊回饋與結算重賽。模擬與繪圖分離，供之後接線上同步。

## Requirements

### Requirement: Deterministic input-driven simulation
`PixelBrawl.Sim` 命名空間 SHALL 不引用 UnityEngine：每個 tick 只吃雙方的 `FighterInput`（`unity/Assets/Scripts/Sim/MatchSim.cs:60`），不讀 `Time.deltaTime`、不用 Unity 物理決定命中與位置；命中以攻擊框與受擊框重疊判定（`unity/Assets/Scripts/Sim/MatchSim.cs:108`）。亂數 SHALL 使用可設種子的 xorshift32（`unity/Assets/Scripts/Sim/SimRandom.cs:12`）。輸入 SHALL 可打包成 1 byte（`unity/Assets/Scripts/Sim/FighterInput.cs:28`）。

#### Scenario: Same seed, same match
- **WHEN** 把一場比賽每個 tick 打包後的雙方輸入，餵給新的 MatchSim 重播（`unity/tools/simreport/run.sh replay`）
- **THEN** 每個 tick 的階段、打擊停頓、雙方位置、速度、血量與動作都和原比賽相同

### Requirement: Fixed 60 Hz stepping
`GameDirector` SHALL 以累加器每 1/60 秒呼叫一次模擬（`unity/Assets/Scripts/Game/GameDirector.cs:145`），單幀最多補 0.25 秒（`unity/Assets/Scripts/Game/GameDirector.cs:13`）。打擊停頓期間玩家的按鍵 SHALL 保留到停頓結束後第一個 tick（`unity/Assets/Scripts/Game/GameDirector.cs:164`）。

#### Scenario: Press during hitstop
- **WHEN** 玩家在打擊停頓中按下攻擊
- **THEN** 停頓結束後的第一個 tick 收到這次攻擊

### Requirement: Hit feedback
命中 SHALL 造成打擊停頓：輕擊 4 tick（67 ms）、重擊 6 tick（100 ms）（`unity/Assets/Scripts/Sim/SimConstants.cs:28`），並依招式推開或擊倒受擊者（`unity/Assets/Scripts/Sim/Fighter.cs:270`）。畫面 SHALL 讓受擊者閃白 6 tick（`unity/Assets/Scripts/View/FighterView.cs:10`）並依輕擊、重擊、KO 震動鏡頭（`unity/Assets/Scripts/Game/GameDirector.cs:207`）。

#### Scenario: Strong hit
- **WHEN** 重擊命中
- **THEN** 模擬停 6 tick，受擊者閃白，鏡頭震動 0.15 單位

### Requirement: KO, result and rematch
任一方血量歸零 SHALL 進入 KO（`unity/Assets/Scripts/Sim/MatchSim.cs:167`），敗者倒地後進入 Over（`unity/Assets/Scripts/Sim/MatchSim.cs:178`）並送出 `pb-result` 事件（`unity/Assets/Scripts/Game/GameDirector.cs:193`）。結算畫面 SHALL 顯示「你贏了！」或「你輸了」與「再來一場」「換角色」；再來一場 SHALL 以同樣角色與難度回到倒數（`unity/Assets/Scripts/Game/GameDirector.cs:89`）。

#### Scenario: Rematch
- **WHEN** KO 後按「再來一場」
- **THEN** 雙方血量回滿，比賽回到倒數

### Requirement: Computer opponent
AI SHALL 有簡單與普通兩種難度（`unity/Assets/Scripts/Sim/AiBrain.cs:18`），會接近、攻擊、閃避（後退、後跳或跳過對手）；被逼到牆角時 SHALL 優先跳過對手或出手（`unity/Assets/Scripts/Sim/AiBrain.cs:102`）。AI 只透過 `Think` 回傳 `FighterInput`（`unity/Assets/Scripts/Sim/AiBrain.cs:58`），與玩家走同一條輸入路徑。

#### Scenario: Cornered AI
- **WHEN** AI 背貼牆、對手在攻擊距離內
- **THEN** AI 在 0.3 秒內跳過對手、出手或離開牆角（`unity/tools/simreport/run.sh` 統計）

### Requirement: Keyboard and touch controls
鍵盤 SHALL 以 A/D 或左右鍵移動、K/Space/W/上鍵跳、J/Z 攻擊（`unity/Assets/Scripts/Game/LocalInput.cs:14`）。觸控裝置 SHALL 在左半邊顯示虛擬搖桿，未觸碰時停在左下角、觸碰時移到手指下（`unity/Assets/WebGLTemplates/PixelBrawl/ui.js:136`），右側顯示 76 px 攻擊鈕與 64 px 跳鈕（`unity/Assets/WebGLTemplates/PixelBrawl/ui.css:64`），每個手指以 pointerId 分開追蹤，搖桿與按鈕可同時按。

#### Scenario: Move and attack together
- **WHEN** 一指壓住搖桿往右、另一指點攻擊
- **THEN** 角色邊往右邊出拳

### Requirement: Pixel art rendering
角色圖集與場景圖 SHALL 以 Point 濾鏡、不壓縮匯入（`unity/Assets/Editor/ArtImporter.cs:22`），主鏡頭 SHALL 掛 Pixel Perfect Camera（`unity/Assets/Editor/SceneBuilder.cs:85`），橫向畫面啟用；直立畫面 SHALL 停用 Pixel Perfect Camera（`unity/Assets/Scripts/View/CameraRig.cs:104`），改依兩名角色距離縮放鏡頭，可視半寬最小 2.2 單位、正交尺寸最大 6 單位（`unity/Assets/Scripts/View/CameraRig.cs:91`）。

#### Scenario: Sharp pixels on phone
- **WHEN** 以 390×844、DPR 3 開啟
- **THEN** 角色邊緣是硬邊方塊，沒有模糊或壓縮色塊

#### Scenario: Fighters fill a portrait phone
- **WHEN** 以 390×844 直立開啟並開打
- **THEN** 角色身高至少佔畫面高度 18%
