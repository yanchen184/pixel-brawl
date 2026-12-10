# 像素格鬥 pixel-brawl

原創 2.5D 像素亂鬥：1v1／2v2，電腦補空位，鍵盤同機雙人或手機觸控。線上版 https://brawl.yanchen.app/

鍵盤／觸控 → `src/app`（輸入、選單、HUD）→ `src/logic` 純 TS 模擬（60Hz、種子亂數）→ `src/render` + `src/effects`（Canvas 2D、PixelFX）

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

## 指令

| 指令 | 做什麼 |
|------|--------|
| `npm test` | Vitest 單元測試（碰撞、傷害、招式辨識、MP、無友傷、勝負、決定性、選單與參數） |
| `npx playwright install chromium` | 第一次跑 E2E 前安裝瀏覽器 |
| `npm run test:e2e` | Playwright：1v1、2v2 打到結算，桌機 1440 與手機橫向截圖存到 `docs/screenshots/step1/` |
| `npm run build` | 型別檢查 + 產出 `dist/` |
| `npm run deploy` | build → `dist/version.txt` 寫入目前 commit sha → `wrangler deploy` 到 brawl.yanchen.app |

## 測試用網址參數

| 參數 | 作用 |
|------|------|
| `test=1` | 開放 `window.__brawl.screen()`／`state()` |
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
| `tests/` | Vitest |
| `e2e/` | Playwright |
| `openspec/specs/` | 遊戲規則與操作規格 |
| `wrangler.toml` | Cloudflare Worker 靜態資產設定（自訂網域，`workers_dev = false`） |

## 換美術

`src/render/sprites.ts` 的 `SPRITE_SOURCES` 以 `角色-配色`（例如 `bram-0`）為 key 填入 PNG 路徑，即可取代程序產生的 sheet。PNG 需符合 `MANIFEST`：每格 32×40、腳底錨點 (16, 38)，列順序照 `src/render/poses.ts` 的 `ANIMS`，每列最多 4 格。

## 授權

MIT。第三方授權見 [THIRD_PARTY.md](THIRD_PARTY.md)。
