# online-sync Specification

## Purpose
定義線上對戰的權威伺服器模擬、快照與差量廣播、客戶端預測與插值、伺服器事件驅動的特效，以及 WebSocket 訊息驗證與限流。

## Requirements

### Requirement: Authoritative server simulation
Durable Object SHALL 以 60Hz 執行與客戶端相同的 `step(state, inputs)`，客戶端狀態只作為預測與顯示。每 3 tick（`src/net/protocol.ts:21`）廣播一次：新連線或需要重同步的連線收到完整快照，其他連線收到差量；每 60 tick（`src/net/protocol.ts:17`）至少一次完整快照。

#### Scenario: Same result on server and client
- **WHEN** 伺服器與客戶端以相同種子與輸入序列各自模擬
- **THEN** 兩邊最終狀態相同（`tests/net/sync.test.ts`）

#### Scenario: Every character and stage stays in lockstep
- **WHEN** 6 名角色 × 3 個場景的 2v2、斷崖吊台的生存戰、鑄鐵工廠開隊友傷害的 2v2，各自以伺服器、預測器與差量解碼器同時跑
- **THEN** 每個廣播點的預測狀態與解碼狀態都等於伺服器狀態，且過程中出現特殊招（前、上、下三種）、飛行道具、道具生成、撿取、命中、場景機關與掉落事件（`tests/net/content-sync.test.ts`）

### Requirement: Client prediction and interpolation
客戶端 SHALL 立即套用自己的輸入預測本機角色，收到伺服器確認（ack）後從權威狀態重播未確認輸入；其他角色 SHALL 以插值顯示，修正量以平滑偏移收斂。設計目標是 50–150ms 延遲下仍可操作（`src/online/onlineMatch.ts`）。

#### Scenario: Prediction reconciles with ack
- **WHEN** 伺服器回傳 ack 與權威狀態
- **THEN** 客戶端丟棄已確認輸入，重播其餘輸入

### Requirement: Effects come from server events
打擊、特殊招、飛行道具、場景機關、掉落、道具生成等特效 SHALL 只由伺服器廣播的事件（ev）觸發，客戶端預測 MUST NOT 自行播放特效，避免重播時出現兩次。

#### Scenario: One hit, one effect
- **WHEN** 伺服器回報一次命中事件
- **THEN** 每個客戶端各播放一次該特效

### Requirement: Message validation and rate limiting
每則 WebSocket 訊息 SHALL 為字串且不超過 1024 字元（`src/net/protocol.ts:20`），並經 `parseClientMessage` 依 schema 驗證（`src/net/protocol.ts:101`）；一則訊息最多 16 個輸入（`src/net/protocol.ts:19`）。每條連線 SHALL 以 token bucket 限流（容量 60、每秒 40，`src/net/protocol.ts:169`），違規超過 40 次（`src/net/protocol.ts:172`）SHALL 以關閉碼 4002 斷線。連線 5 秒內未送 hello（`src/net/protocol.ts:16`）SHALL 被關閉。

#### Scenario: Malformed message is rejected
- **WHEN** 客戶端送出欄位型別錯誤或超長的訊息
- **THEN** 伺服器丟棄訊息並計一次違規（`tests/net/protocol.test.ts`）
