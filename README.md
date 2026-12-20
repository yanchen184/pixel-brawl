# 像素格鬥 pixel-brawl

原創 2.5D 像素亂鬥：6 名角色、3 個場景、1v1／2v2／生存戰，電腦補空位，鍵盤同機雙人或手機觸控。線上版 https://brawl.yanchen.app/

![標題畫面](docs/screenshots/art/desktop-title.png)

單機：鍵盤／觸控 → `src/app`（輸入、選單、HUD）→ `src/logic` 純 TS 模擬（60Hz、種子亂數）→ `src/render` + `src/effects`（Canvas 2D、PixelFX）

線上：瀏覽器 ⇄ WebSocket ⇄ Cloudflare Worker（`worker/`）→ 每房一個 Durable Object 跑同一套 `src/logic` → 快照／差量 + 事件廣播回各瀏覽器

Unity 6 重做試作在 [`unity/`](unity/README.md)，與此 TS 版分開建置與部署。

## 安裝與開發

1. `git clone https://github.com/yanchen184/pixel-brawl-game.git && cd pixel-brawl`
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
| 特殊招（每名角色三招，見下表） | 防 → 前／上／下 → 攻 | 14～50 |

## 角色

| 角色 | 血量 | 防→前→攻 | 防→上→攻 | 防→下→攻 |
|------|------|----------|----------|----------|
| 岩拳 布拉姆 | 450 | 震地波（25）：沿地面前進的震波 | 破岩上勾（35）：把人打上天 | 落錘（30）：出手慢但很痛 |
| 風鈴 小鈴 | 430 | 星輪斬（25）：高速飛行的星形刃 | 旋風踢（35）：出招快的上踢 | 滑步踢（20）：貼地滑行穿過腳下 |
| 回音 艾可 | 435 | 連珠箭（14）：快速一箭 | 後躍踢（25）：踢開貼身對手再後翻 | 落雷球（35）：緩慢但沉重的雷球 |
| 鐵臂 頓達 | 465 | 擒抱摔（30）：擋不住的摔技 | 升天摔（40）：抓起跳高再砸下 | 震地踏（25）：前後的人都會倒 |
| 齒輪 叮可 | 420 | 發條鼠（20）：貼地跑、撞到就炸 | 彈簧跳（30）：把自己彈上天頂人 | 齒輪地雷（25）：半秒後啟動，踩到就倒 |
| 青芽 佩兒 | 400 | 花瓣鏢（20）：旋轉花瓣 | 藤鞭旋（30）：旋身上揚 | 綠芽療癒（50）：替自己和附近隊友回血 |

數值在 `src/logic/data/characters.ts`。括號內為 MP。

## 場景、道具、模式

| 場景 | 規則 |
|------|------|
| 夕陽碼頭（預設） | 平地，兩側圍欄 |
| 斷崖吊台 | 中間斷開，只有來回擺渡的吊台能過；掉下去扣 60 血，從上方落回並無敵 90 tick |
| 鑄鐵工廠 | 三個蒸氣孔輪流噴發，亮紅燈 70 tick 後噴 36 tick，碰到扣 40 血 |

| 道具 | 用法 |
|------|------|
| 石塊、木箱 | 撿起丟出（22／36 傷害） |
| 木棍、短刀 | 拿著揮擊（8／6 次後壞掉），也能丟 |
| 肉包 | 撿起回 80 血 |

| 模式 | 規則 |
|------|------|
| 1v1 | 一對一 |
| 2v2 | 兩隊各兩人；選單或房主可開「隊友傷害」 |
| 生存戰 | 四人各自為隊，最後站著的人獲勝 |

場景、道具數值在 `src/logic/data/stages.ts`、`src/logic/data/items.ts`。截圖與錄影在 `docs/screenshots/content/`：

![斷崖吊台生存戰](docs/screenshots/content/match-20s-frame.png)

20 秒生存戰錄影（斷崖吊台，佩兒，AI 對 AI，1280×720）：[docs/screenshots/content/match-20s.mp4](docs/screenshots/content/match-20s.mp4)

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
| 鏡頭 | 跟隨存活角色，縮放 0.5～1.8，2v2、生存模式也框住每個存活角色（含頭與名牌）；上方 22% 留給 HUD；背景兩層視差，縮小時鋪滿畫面 | `src/render/camera.ts` |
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
3. 房內每人選角色與隊伍；房主選模式（1v1／2v2／生存戰）、場景（三選一或隨機）與 2v2 的隊友傷害，按開始，空位由電腦補上。隨機場景在開打時由種子決定，所有人拿到同一個。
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
| `npm test` | Vitest 單元測試（碰撞、傷害、招式辨識、MP、友傷開關、場景機關、道具、勝負、決定性、選單與參數；`tests/net/content-sync.test.ts` 用 6 角色 × 3 場景、生存戰、2v2 友傷跑伺服器與客戶端逐 tick 比對） |
| `npx playwright install chromium` | 第一次跑 E2E 前安裝瀏覽器 |
| `npm run test:e2e` | Playwright：單機 1v1、2v2 打到結算；線上雙人 2v2（含斷線重連、再戰）與線上生存戰（鑄鐵工廠）。會自動啟動 `e2e/fake-lobby.mjs`（假大廳，port 4319）與 `wrangler dev`（port 4317）。截圖存到 `docs/screenshots/step1/`、`docs/screenshots/step2/`、`docs/screenshots/content/`、`docs/screenshots/art/` |
| `node e2e/prod-match.mjs` | 正式環境驗收：在 game.yanchen.app 註冊兩個測試帳號，從大廳卡片點進 brawl.yanchen.app，兩人線上 2v2（電腦補兩席，含斷線重連）打到結算。截圖存成 `docs/screenshots/step2/prod-*.png`，帳號欄位已遮罩 |
| `node e2e/record-match.mjs` | 先 `npm run build && npm run preview`，錄 20 秒電腦對戰影片到 `docs/screenshots/content/match-20s.webm`（`BASE_URL` 改網址、`OUT` 改目錄、`MODE=1v1\|2v2\|survival` 改模式，預設 survival）。美術展示片：`BASE_URL=http://localhost:4317 OUT=docs/screenshots/art MODE=1v1 node e2e/record-match.mjs` |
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
| `start=1&mode=1v1\|2v2\|survival` | 跳過標題與選單直接開打 |
| `stage=pier\|cliff\|foundry\|random` | 預選場景 |
| `char=bram\|suzu\|eko\|gunda\|tink\|pell` | 預選 P1 角色 |
| `seed=<整數>` | 固定亂數種子 |

## 東西放哪

| 路徑 | 內容 |
|------|------|
| `src/logic/` | 遊戲規則：`step(state, inputs)`、角色數值、AI、道具、種子亂數。不碰 DOM、不用 `Math.random` |
| `src/effects/` | 可重用特效層（PixelFX 包裝），支援 `prefers-reduced-motion` |
| `src/render/` | 載入 Codex 美術圖集、視差場景、鏡頭、繪製 |
| `src/app/` | 鍵盤、觸控、選單、HUD、對戰迴圈、結算文字 |
| `src/net/` | 線上協定、訊息驗證、房間狀態機、快照差量（伺服器與客戶端共用） |
| `src/online/` | 大廳登入、WebSocket 連線、預測、房間面板 |
| `worker/` | Worker 路由、票證驗證、房間 Durable Object |
| `tests/` | Vitest |
| `e2e/` | Playwright |
| `openspec/specs/` | 遊戲規則、操作、打擊手感、線上房間、同步、大廳登入規格 |
| `wrangler.toml` | Cloudflare Worker、Durable Object 與靜態資產設定（自訂網域，`workers_dev = false`） |

## 美術

全部美術由 Codex image_gen 產生，後處理量化到 `public/art/palette.json` 的 53 色。提示詞彙整在 `docs/art/codex-prompts.md`，原圖在 `docs/art/raw/`。

| 東西 | 產生 | 建置 | 輸出 |
|------|------|------|------|
| 角色 sprite、頭像 | `scripts/art/gen.sh <name>` | `python scripts/art/build_fighters.py` | `public/art/fighters.png`、`fighters.json`、`portraits/` |
| 場景三層（遠／中／地面） | `scripts/art/gen.sh s-<stage>-far\|mid\|floor` | `python scripts/art/build_stages.py` | `public/art/stages/`、`stages.json` |
| 渡船、蒸氣口、道具、飛行物 | `scripts/art/gen.sh props`、`items` | `python scripts/art/build_props.py` | `public/art/props.png`、`props.json` |
| 標題背景、標誌、大廳卡片封面 | `scripts/art/gen.sh ui-title`、`ui-logo`、`ui-cover` | `python scripts/art/build_ui.py`（`--cover-out <路徑>` 另產 960×640 封面） | `public/art/ui/title.png`、`logo.png`；封面放 game-lobby 的 `assets/pixel-brawl.png` |

改完提示詞跑 `python scripts/art/collect_prompts.py` 更新 `docs/art/codex-prompts.md`。新舊對照：`docs/screenshots/art/before-after.png`。20 秒對戰影片：`docs/screenshots/art/match-20s.webm`。

![before/after](docs/screenshots/art/before-after.png)

## 授權

MIT。第三方授權見 [THIRD_PARTY.md](THIRD_PARTY.md)。
