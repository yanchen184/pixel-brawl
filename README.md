# 像素格鬥 pixel-brawl

原創 2.5D 像素亂鬥：1v1／2v2，電腦補空位，鍵盤同機雙人或手機觸控。線上版 https://brawl.yanchen.app/

單機：鍵盤／觸控 → `src/app`（輸入、選單、HUD）→ `src/logic` 純 TS 模擬（60Hz、種子亂數）→ `src/render` + `src/effects`（Canvas 2D、PixelFX）

線上：瀏覽器 ⇄ WebSocket ⇄ Cloudflare Worker（`worker/`）→ 每房一個 Durable Object 跑同一套 `src/logic` → 快照／差量 + 事件廣播回各瀏覽器

## 安裝與開發

1. `git clone https://github.com/yanchen184/pixel-brawl.git && cd pixel-brawl`
2. `npm install`
3. `npm run dev`，開 http://localhost:5173/

## 操作

| 動作 | P1 | P2 | 觸控 |
|------|----|----|------|
| 移動 | W A S D | 方向鍵 | 左下搖桿 |
| 跑步 | 左或右連按兩下 | 同左 | 搖桿左右快推兩下 |
| 攻擊（連按三段） | J | 1 | 攻 |
| 跳 | K | 2 | 跳 |
| 防禦 | L | 3 | 防 |
| 暫停 | Esc | — | 上方 II 按鈕 |

| 招式 | 輸入 | MP |
|------|------|----|
| 衝撞 | 跑步中按攻擊 | 0 |
| 撿起／丟出道具 | 站在道具旁按攻擊；拿著再按攻擊丟出 | 0 |
| 布拉姆・震地波／小鈴・星輪斬 | 防 → 前 → 攻 | 25 |
| 布拉姆・破岩上勾／小鈴・旋風踢 | 防 → 上 → 攻 | 35 |

## 打擊手感

| 項目 | 數值 | 位置 |
|------|------|------|
| hit-stop（攻擊方與被打方同停） | 防禦 3／輕擊 4／道具 6／重擊 7／特殊招 8 tick | `src/logic/constants.ts:52` |
| 擊退 | 輕擊只推開，每招 1.2～2.2 px/tick | `src/logic/characters.ts` |
| 擊飛 | 基準 vx 2.4、vy 2.8；特殊招 ×1.25、致死 ×1.4、空中追打 ×0.75 | `src/logic/constants.ts:59` |
| 起身無敵 | 30 tick | `src/logic/constants.ts:30` |
| 受擊白閃 | 停格期間整隻畫白 | `src/render/renderer.ts:205` |
| 畫面震動（只動繪製層） | 重擊 4、道具 3、落地 3、特殊招 6、KO 8 px，每幀 ×0.85 | `src/render/renderer.ts:17` |
| 減弱震動 | `prefers-reduced-motion` 或選單「震動：減弱」→ ×0.3，重特效換輕量版 | `src/app/settings.ts` |
| 打擊字 | 傷害數字、SMASH!、SPECIAL!、KO!、GUARD；0.7 秒上浮淡出，最多 12 個 | `src/render/popups.ts` |
| 鏡頭 | 跟隨存活角色，縮放 1.2～1.8，角色最高約佔畫面 1/4；上方 22% 留給 HUD；背景兩層視差 | `src/render/camera.ts` |
| 節奏 | 血量布拉姆 480、小鈴 400；普通電腦對打 1v1 中位數 60～90 秒 | `tests/feel.test.ts` |
| 電腦難度 | 簡單／普通／困難，防禦反應率 0.15／0.4／0.65 | `src/logic/ai.ts:29` |
| 音效 | Web Audio 即時合成（命中、重擊、格擋、特殊招、KO、撿道具），對戰上方 🔊 鈕靜音，記在 localStorage | `src/app/sound.ts` |
| 觸控「必」鍵 | 放開 50 ms → 同時按住防＋方向＋攻 120 ms；搖桿左右為氣功波，置中或上推為上升攻擊 | `src/app/touch.ts:6` |

截圖：`docs/screenshots/feel/`（`before-*` 改版前、`after-*` 改版後，桌機 1440×810 與手機橫向 844×390）。

![打擊與白閃](docs/screenshots/feel/after-desktop-hit.png)

17 秒 1v1 錄影（1440×810，AI 對 AI）：[docs/screenshots/feel/feel-demo-1v1.webm](docs/screenshots/feel/feel-demo-1v1.webm)

## 線上對戰

1. 選單按「線上對戰（需登入）」，沒登入會導到 game.yanchen.app 大廳登入，登入後回到原畫面。單機不用登入。
2. 「建立房間」取得 10 碼房號，按「複製連結」把 `https://brawl.yanchen.app/?room=<房號>` 傳給朋友；朋友開連結或輸入房號加入。
3. 房內每人選角色與隊伍，房主選 1v1／2v2 後按開始，空位由電腦補上。
4. 斷線 15 秒內重連回到同一名角色，超過由電腦接手。
5. 結束後房主按「再來一場」回到同一個房間。

| 項目 | 規則 |
|------|------|
| 人數 | 每房最多 4 人 |
| 身分 | 伺服器驗證大廳 ES256 票證（JWKS、jti 只能用一次），暱稱取自票證 |
| 房號 | 10 碼亂數，字元集 `0123456789ABCDEFGHJKMNPQRSTVWXYZ` |
| 同步 | 伺服器權威 60Hz，每 3 tick 廣播；客戶端預測自己、插值他人 |
| 防護 | 訊息 schema 驗證、每連線限流（容量 60、每秒 40），違規過多以 4002 斷線 |

## 部署

| 項目 | 位置 |
|------|------|
| Worker 與靜態資產 | `wrangler.toml`（`name = "pixel-brawl"`，自訂網域 brawl.yanchen.app） |
| Durable Object | `ROOMS`（房間）、`LEDGER`（已用過的 jti），SQLite 儲存，免費方案可用 |
| 變數 | `LOBBY_ORIGIN`（大廳網址）、`SPEED`（每 1/60 秒跑幾 tick，正式為 1） |

1. `npx wrangler login`
2. `npm run deploy`
3. `curl -s https://brawl.yanchen.app/version.txt` 對照 `git rev-parse HEAD`

## 指令

| 指令 | 做什麼 |
|------|--------|
| `npm test` | Vitest 單元測試（碰撞、傷害、招式辨識、MP、無友傷、勝負、決定性、選單與參數） |
| `npx playwright install chromium` | 第一次跑 E2E 前安裝瀏覽器 |
| `npm run test:e2e` | Playwright：單機 1v1、2v2 打到結算；線上雙人 2v2（含斷線重連、再戰）。會自動啟動 `e2e/fake-lobby.mjs`（假大廳，port 4319）與 `wrangler dev`（port 4317）。截圖存到 `docs/screenshots/step1/`、`docs/screenshots/step2/` |
| `node e2e/prod-match.mjs` | 正式環境驗收：在 game.yanchen.app 註冊兩個測試帳號，從大廳卡片點進 brawl.yanchen.app，兩人線上 2v2（電腦補兩席，含斷線重連）打到結算。截圖存成 `docs/screenshots/step2/prod-*.png`，帳號欄位已遮罩 |
| `npm run build` | 型別檢查 + 產出 `dist/` |
| `npm run deploy` | build → `dist/version.txt` 寫入目前 commit sha → `wrangler deploy` 到 brawl.yanchen.app |

## 測試用網址參數

| 參數 | 作用 |
|------|------|
| `test=1` | 開放 `window.__brawl.screen()`／`state()`／`online()`／`drop()` |
| `online=1` | 直接開線上入口 |
| `room=<房號>` | 直接加入該房間 |
| `speed=1..16` | 每 1/60 秒跑幾個 tick |
| `auto=1` | P1 也交給電腦 |
| `start=1&mode=1v1\|2v2` | 跳過選單直接開打 |
| `seed=<整數>` | 固定亂數種子 |

## 東西放哪

| 路徑 | 內容 |
|------|------|
| `src/logic/` | 遊戲規則：`step(state, inputs)`、角色數值、AI、道具、種子亂數。不碰 DOM、不用 `Math.random` |
| `src/effects/` | 可重用特效層（PixelFX 包裝），支援 `prefers-reduced-motion` |
| `src/render/` | 程序產生的像素 sprite sheet、場景、鏡頭、繪製 |
| `src/app/` | 鍵盤、觸控、選單、HUD、對戰迴圈、結算文字 |
| `src/net/` | 線上協定、訊息驗證、房間狀態機、快照差量（伺服器與客戶端共用） |
| `src/online/` | 大廳登入、WebSocket 連線、預測、房間面板 |
| `worker/` | Worker 路由、票證驗證、房間 Durable Object |
| `tests/` | Vitest |
| `e2e/` | Playwright |
| `openspec/specs/` | 遊戲規則、操作、打擊手感、線上房間、同步、大廳登入規格 |
| `wrangler.toml` | Cloudflare Worker、Durable Object 與靜態資產設定（自訂網域，`workers_dev = false`） |

## 換美術

`src/render/sprites.ts` 的 `SPRITE_SOURCES` 以 `角色-配色`（例如 `bram-0`）為 key 填入 PNG 路徑，即可取代程序產生的 sheet。PNG 需符合 `MANIFEST`：每格 32×40、腳底錨點 (16, 38)，列順序照 `src/render/poses.ts` 的 `ANIMS`，每列最多 4 格。

## 授權

MIT。第三方授權見 [THIRD_PARTY.md](THIRD_PARTY.md)。
