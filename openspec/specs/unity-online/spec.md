# unity-online Specification

## Purpose
定義 Unity WebGL 版的大廳登入、relay 房與 lockstep 線上對戰：兩端各自執行 C# Sim，伺服器只轉送輸入、比對 hash、在斷線時改由電腦代打。

## Requirements

### Requirement: Lobby ticket for the Unity build
Unity 頁面 SHALL 從 `/api/relay/config` 取得大廳來源與遊戲 id（`worker/index.ts:64`），遊戲 id 為 `pixel-brawl-unity`（`src/net/relay.ts:8`）。建房前 SHALL 以大廳 SDK 取票（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:108`），伺服器 SHALL 驗票並使用一次性 jti 後才建立 relay 房（`worker/index.ts:44`）。Unity 部署 Worker SHALL 把 `/api/` 轉給 pixel-brawl Worker（`unity/deploy/worker.js:23`）。

#### Scenario: Not signed in
- **WHEN** 未登入大廳的玩家開啟線上面板
- **THEN** 面板顯示登入按鈕，按下後導向大廳登入頁並帶回原網址（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:159`）

### Requirement: Relay of per-tick inputs
relay 房 SHALL 每 tick 廣播一個 frame，內含兩個座位的輸入；客戶端單則 `in` 訊息最多帶 16 個輸入（`src/net/relay.ts:95`）。客戶端 SHALL 依序排入 frame 佇列，重連時以伺服器送來的完整輸入紀錄重建佇列（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:80`）。

#### Scenario: Reconnect rebuilds frames
- **WHEN** 客戶端斷線後重新連上同一房
- **THEN** 收到 `sync` 訊息，frame 佇列由紀錄重建，之後的 frame 接續排入

### Requirement: Lockstep with input delay
兩端 SHALL 以相同種子、角色與 frame 序列執行 C# Sim；預設輸入延遲為 3 個 frame（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:11`）。`FramePacer` SHALL 保留 delay 個 frame 不執行，佇列累積達 90 個 frame 時一次追到只剩 delay 個（`unity/Assets/Scripts/Game/FramePacer.cs:22`）。

#### Scenario: Far behind
- **WHEN** 佇列中有 90 個以上未執行的 frame
- **THEN** 同一個畫面幀內執行到只剩 delay 個 frame

### Requirement: Desync detection
每 60 tick（`unity/Assets/Scripts/Sim/LockstepMatch.cs:8`）客戶端 SHALL 回報 Sim hash（`unity/Assets/Scripts/Game/GameDirector.cs:181`）；伺服器比對兩座位同一 tick 的 hash，不同時累加 desync 次數並廣播（`worker/relay-do.ts:169`）。

#### Scenario: Hash mismatch
- **WHEN** 兩座位回報同一 tick 但 hash 不同
- **THEN** 房間 desync 次數加 1，兩端收到 `desync` 訊息

### Requirement: AI takeover after disconnect
座位斷線超過重連寬限時間後，伺服器 SHALL 把該座位標成電腦代打（`src/net/relay.ts:303`），frame 帶 `ai` 旗標，兩端以 AiBrain 為該座位產生輸入；玩家重新連上時 SHALL 取回座位（`src/net/relay.ts:190`）。伺服器 SHALL 關閉 6 秒沒有收到任何訊息的連線，並把該座位視為斷線（`worker/relay-do.ts:15`）；客戶端每 2 秒送一次 ping（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:7`）。

#### Scenario: Opponent does not return
- **WHEN** 對手斷線 15 秒未重連
- **THEN** 對手座位改由電腦操作，對手血條下顯示「電腦接手」標籤（`unity/Assets/WebGLTemplates/PixelBrawl/ui.js:55`）

#### Scenario: Opponent returns after takeover
- **WHEN** 電腦接手後對手重新連上
- **THEN** 對手取回座位，「電腦接手」標籤消失

#### Scenario: Tab closed without a close frame
- **WHEN** 對手關掉分頁，但伺服器沒收到 WebSocket 關閉通知
- **THEN** 6 秒後伺服器關閉該連線並開始計算 15 秒寬限

#### Scenario: Slow but live connection
- **WHEN** 連線有 100 ms 延遲與 2% 掉包，但每 2 秒仍送出 ping（`unity/Assets/WebGLTemplates/PixelBrawl/net.js:57`）
- **THEN** 每則訊息都更新最後收到時間（`worker/relay-do.ts:104`），連線不會被關閉，對戰打到 KO

### Requirement: Touch stick at rest
觸控版 SHALL 在左下角常駐顯示 112 CSS px 的靜止搖桿（`unity/Assets/WebGLTemplates/PixelBrawl/ui.css:60`），觸碰時改為不透明。視窗寬度 1200px 以上 SHALL 放大 HUD 名稱、血條與計時器（`unity/Assets/WebGLTemplates/PixelBrawl/ui.css:39`）。

#### Scenario: 390px phone
- **WHEN** 在 390px 寬的手機開始對戰
- **THEN** 未觸碰前左下角就看得到搖桿
