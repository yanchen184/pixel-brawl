# lobby-login Specification

## Purpose
定義線上對戰透過 game.yanchen.app 大廳登入：客戶端用大廳 SDK 取得票證，伺服器驗證 ES256 JWT 票證並以其中的帳號與暱稱作為身分。

## Requirements

### Requirement: Online play requires a lobby login
進入線上對戰時，客戶端 SHALL 從 `/api/config` 取得大廳網址，載入 `${lobbyOrigin}/sdk/yc-game-auth.js`（`src/online/lobby.ts`）。未登入時 SHALL 顯示登入連結，登入後 SHALL 回到同一個房號或線上入口。

#### Scenario: Signed-out player sees login
- **WHEN** 未登入的使用者開啟 `?online=1`
- **THEN** 畫面顯示登入按鈕，連結帶有回到 `online=1` 的 returnTo（`e2e/online.spec.ts`）

### Requirement: Server-verified tickets
建房（`POST /api/rooms`）與 WebSocket hello SHALL 帶大廳票證。伺服器 SHALL 驗證：alg 為 ES256 且 kid 對到 `${LOBBY_ORIGIN}/.well-known/jwks.json` 的 P-256 金鑰（`worker/ticket.ts:98`）、iss 等於 LOBBY_ORIGIN、aud 包含 `pixel-brawl`（`worker/ticket.ts:7`）、未過期。身分與暱稱 MUST 只取自票證的 sub 與 name，客戶端送的其他身分欄位 MUST 被忽略。

#### Scenario: Forged or expired ticket
- **WHEN** 票證簽章不符、iss 或 aud 錯誤、或已過期
- **THEN** 伺服器回 401 或以關閉碼 4001 斷線（`tests/net/ticket.test.ts`）

### Requirement: One-time ticket ids
每張票證的 jti SHALL 只能使用一次，已用過的 jti 記錄到票證過期為止（`worker/ticket.ts:132`）。

#### Scenario: Replayed ticket
- **WHEN** 同一張票證第二次送到 `POST /api/rooms`
- **THEN** 伺服器回 401「票證已經用過」

### Requirement: Lobby nicknames are displayed safely
暱稱 SHALL 經 `displayName` 清理並截到 20 字（`worker/ticket.ts:56`、`src/net/protocol.ts:21`），客戶端 SHALL 以 textContent 顯示，MUST NOT 以 HTML 插入。

#### Scenario: Nickname in HUD
- **WHEN** 對戰開始
- **THEN** HUD 卡片顯示各玩家的大廳暱稱，AI 顯示 CPU
