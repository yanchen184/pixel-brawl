# online-rooms Specification

## Purpose
定義線上房間的建立、加入、房號格式、座位、模式、場景與友傷規則、開局、AI 補位、斷線重連與再戰流程。房間狀態機在 `src/net/room.ts`，每個房間是一個 Durable Object（`worker/room-do.ts`）。

## Requirements

### Requirement: Unguessable room codes
房號 SHALL 是 10 碼，字元取自 `0123456789ABCDEFGHJKMNPQRSTVWXYZ`（`src/net/protocol.ts:22`、`src/net/protocol.ts:24`），以 `crypto.getRandomValues` 產生（`src/net/protocol.ts:175`）。格式不符的房號 MUST 在進入 Durable Object 前被拒絕。建房 SHALL 需要有效的大廳票證。

#### Scenario: Room code format
- **WHEN** 已登入玩家按「建立房間」
- **THEN** 取得符合 `^[0-9A-HJKMNP-TV-Z]{10}$` 的房號，網址變成 `?room=<房號>`（`e2e/online.spec.ts`）

### Requirement: Up to four players with mode, character and team
一個房間 SHALL 最多 4 名玩家（`src/net/protocol.ts:12`）。在 lobby 階段，房主 SHALL 能切換 1v1、2v2 或生存戰（`src/net/room.ts:126`），每位玩家 SHALL 能從 6 名角色中選角色並選隊伍（`src/net/room.ts:115`）。生存戰 SHALL 有 4 隊、每隊 1 人；2v2 有 2 隊、每隊 2 人；1v1 有 2 隊、每隊 1 人（`src/net/room.ts:48`、`src/net/room.ts:50`）。隊伍滿員時 MUST 以 `team-full` 拒絕換隊；切換模式時玩家 SHALL 重新分配到有空位的隊伍，人數超過新模式容量時 MUST 以 `too-many-players` 拒絕。房間面板 SHALL 顯示大廳暱稱。

#### Scenario: Survival has four single-seat teams
- **WHEN** 房主把模式切成生存戰，第 2 名玩家選已有人的隊伍
- **THEN** 房間面板出現 4 個隊伍欄，換隊被拒絕（`tests/net/content-sync.test.ts`）

#### Scenario: Guest picks team and character
- **WHEN** 訪客以房號加入並選擇 suzu、隊伍 2
- **THEN** 房主畫面的隊伍欄出現訪客暱稱，房間共有 2 名玩家

### Requirement: Host sets stage and friendly fire
在 lobby 階段，只有房主 SHALL 能以 `rules` 訊息設定場景（pier、cliff、foundry 或 random）與隊友傷害（`src/net/room.ts:139`、`src/net/protocol.ts:66`）；非房主或非 lobby 階段的 `rules` MUST 被拒絕。所有玩家的房間面板 SHALL 同步顯示房主的選擇，非房主的選項 SHALL 為停用狀態。隊友傷害選項 SHALL 只在 2v2 顯示，且只在 2v2 生效。選 random 時，開局 SHALL 以種子決定場景（`src/net/room.ts:146`），所有玩家拿到同一個場景。

#### Scenario: Guest sees the host's rules
- **WHEN** 房主選 2v2、開隊友傷害，再切到生存戰並選鑄鐵工廠
- **THEN** 訪客畫面依序看到隊友傷害勾選、隊友傷害欄隱藏、鑄鐵工廠被選取且其他場景停用；開局後雙方的對戰都在鑄鐵工廠、模式為生存戰、隊友傷害關閉（`e2e/online.spec.ts:95`）

#### Scenario: Only the host sets rules
- **WHEN** 非房主送出 `rules`
- **THEN** 伺服器回 `not-host`，房間規則不變（`tests/net/content-sync.test.ts`）

### Requirement: Host starts and AI fills empty seats
只有房主 SHALL 能開局（`src/net/room.ts:163`）。開局時空座位 SHALL 由 AI 補上，所有玩家同時進入對戰畫面。

#### Scenario: 2v2 with two humans
- **WHEN** 2 名玩家在 2v2 房間由房主開局
- **THEN** 對戰有 4 名角色，2 名由 AI 控制，非房主看不到開始鍵

### Requirement: Rejoin within the grace period
玩家斷線後 15 秒內（`src/net/protocol.ts:14`）重新連線 SHALL 回到同一名角色；超過 15 秒 SHALL 由 AI 接手（`src/net/room.ts:204`）。同一帳號開第二個連線時 SHALL 以關閉碼 4000 踢掉舊連線。

#### Scenario: Disconnect and reconnect mid-match
- **WHEN** 對戰中訪客連線中斷後自動重連
- **THEN** 連線狀態回到 open，控制的角色編號不變（`e2e/online.spec.ts`）

### Requirement: Result and rematch in the same room
比賽結束 SHALL 進入 result 階段並顯示勝負。只有房主 SHALL 能按「再來一場」（`src/net/room.ts:177`），之後房間回到 lobby 階段，玩家留在房內。

#### Scenario: Host starts a rematch
- **WHEN** 結果畫面房主按再來一場
- **THEN** 兩名玩家都回到 lobby 階段，玩家數維持 2

### Requirement: Single-player stays offline
單機模式 MUST NOT 需要登入或連線伺服器。

#### Scenario: Single-player without login
- **WHEN** 未登入的使用者從選單直接開始對戰
- **THEN** 對戰正常進行到結果（`e2e/match.spec.ts`）
