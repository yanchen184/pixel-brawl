# online-rooms Specification

## Purpose
定義線上房間的建立、加入、房號格式、座位與模式選擇、開局、AI 補位、斷線重連與再戰流程。房間狀態機在 `src/net/room.ts`，每個房間是一個 Durable Object（`worker/room-do.ts`）。

## Requirements

### Requirement: Unguessable room codes
房號 SHALL 是 10 碼，字元取自 `0123456789ABCDEFGHJKMNPQRSTVWXYZ`（`src/net/protocol.ts:17`、`src/net/protocol.ts:19`），以 `crypto.getRandomValues` 產生（`src/net/protocol.ts:156`）。格式不符的房號 MUST 在進入 Durable Object 前被拒絕。建房 SHALL 需要有效的大廳票證。

#### Scenario: Room code format
- **WHEN** 已登入玩家按「建立房間」
- **THEN** 取得符合 `^[0-9A-HJKMNP-TV-Z]{10}$` 的房號，網址變成 `?room=<房號>`（`e2e/online.spec.ts`）

### Requirement: Up to four players with mode, character and team
一個房間 SHALL 最多 4 名玩家（`src/net/protocol.ts:7`）。在 lobby 階段，房主 SHALL 能切換 1v1 或 2v2（`src/net/room.ts:120`），每位玩家 SHALL 能選角色與隊伍（`src/net/room.ts:110`）；隊伍滿員時 MUST 拒絕換隊。房間面板 SHALL 顯示大廳暱稱。

#### Scenario: Guest picks team and character
- **WHEN** 訪客以房號加入並選擇 suzu、隊伍 2
- **THEN** 房主畫面的隊伍欄出現訪客暱稱，房間共有 2 名玩家

### Requirement: Host starts and AI fills empty seats
只有房主 SHALL 能開局（`src/net/room.ts:145`）。開局時空座位 SHALL 由 AI 補上，所有玩家同時進入對戰畫面。

#### Scenario: 2v2 with two humans
- **WHEN** 2 名玩家在 2v2 房間由房主開局
- **THEN** 對戰有 4 名角色，2 名由 AI 控制，非房主看不到開始鍵

### Requirement: Rejoin within the grace period
玩家斷線後 15 秒內（`src/net/protocol.ts:9`）重新連線 SHALL 回到同一名角色；超過 15 秒 SHALL 由 AI 接手（`src/net/room.ts:195`）。同一帳號開第二個連線時 SHALL 以關閉碼 4000 踢掉舊連線。

#### Scenario: Disconnect and reconnect mid-match
- **WHEN** 對戰中訪客連線中斷後自動重連
- **THEN** 連線狀態回到 open，控制的角色編號不變（`e2e/online.spec.ts`）

### Requirement: Result and rematch in the same room
比賽結束 SHALL 進入 result 階段並顯示勝負。只有房主 SHALL 能按「再來一場」（`src/net/room.ts:159`），之後房間回到 lobby 階段，玩家留在房內。

#### Scenario: Host starts a rematch
- **WHEN** 結果畫面房主按再來一場
- **THEN** 兩名玩家都回到 lobby 階段，玩家數維持 2

### Requirement: Single-player stays offline
單機模式 MUST NOT 需要登入或連線伺服器。

#### Scenario: Single-player without login
- **WHEN** 未登入的使用者從選單直接開始對戰
- **THEN** 對戰正常進行到結果（`e2e/match.spec.ts`）
