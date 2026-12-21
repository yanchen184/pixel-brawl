# crazygames-build Specification

## Purpose
定義 CrazyGames 版的建置方式、與網頁版的隔離、SDK 串接，以及只在 CrazyGames 版出現的街機模式。

## Requirements

### Requirement: Separate build mode
`npm run build:crazygames` SHALL 以 `vite build --mode crazygames --base ./` 輸出到 `dist-crazygames`（`package.json:12`）。只有這個 mode 會啟用 crazygames 外掛（`vite.config.ts:11`），把 `<html lang>` 改成 `en`、載入 CrazyGames SDK v3 和 `cg-bridge.js`（`vite.config.ts:19`）。

#### Scenario: Web build unchanged
- **WHEN** 執行 `npm run build`（預設 mode）
- **THEN** 輸出的 index.html 不含 `crazygames-sdk-v3.js`，`lang` 維持 `zh-Hant`

### Requirement: Runtime gating
`IS_CG` SHALL 只在 `import.meta.env.MODE === 'crazygames'` 時為 true（`src/platform/target.ts:2`）。所有 CrazyGames 專屬行為 SHALL 放在 `IS_CG` 判斷之後（`src/main.ts:68`、`src/main.ts:95`、`src/main.ts:115`、`src/main.ts:264`）。

#### Scenario: Online play on the web
- **WHEN** 網頁版載入
- **THEN** 線上對戰按鈕照常顯示，行為與未加入 CrazyGames 版前相同

### Requirement: SDK lifecycle
CrazyGames 版 SHALL 在載入美術前呼叫 SDK init 與 loadingStart，並依 SDK 回報的語言設定介面文字（`src/main.ts:69`），進入與離開對戰時呼叫 gameplayStart / gameplayStop（`src/main.ts:116`）。

#### Scenario: Gameplay events
- **WHEN** 一場街機對戰開始
- **THEN** SDK 收到 `gameplay start`

### Requirement: Online play hidden
CrazyGames 版 SHALL 隱藏 `#btn-online` 與 `#btn-title-online`（`src/main.ts:265`）。

#### Scenario: Title screen
- **WHEN** CrazyGames 版顯示標題畫面
- **THEN** 看不到線上對戰按鈕

### Requirement: Ad pause and mute
SDK 的靜音狀態或廣告播放中任一成立時，遊戲音效 SHALL 靜音（`src/main.ts:94`）。midgame 廣告 SHALL 與上一次至少間隔 3 分鐘（`src/cg/arcadeUi.ts:20`、`src/cg/arcadeUi.ts:265`）。

#### Scenario: Midgame ad
- **WHEN** 街機模式贏下一場並按下一場，且距上次 midgame 廣告已滿 3 分鐘
- **THEN** 播放廣告期間遊戲靜音，廣告結束後下一場開始

### Requirement: Arcade ladder and progress
街機模式 SHALL 由 6 場組成（`src/cg/arcade.ts:12`）。角色依等級解鎖（`src/cg/progress.ts:7`），必殺技依勝場數解鎖（`src/cg/progress.ts:10`），進度存在 localStorage 鍵 `pixel-brawl-cg-v1`（`src/cg/arcadeUi.ts:18`）。

#### Scenario: Locked character
- **WHEN** 新玩家（等級 1）開啟街機模式
- **THEN** 只能選 bram 與 suzu
