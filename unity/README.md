# 像素格鬥 Unity 切片

Unity 6（6000.3.4f1）重做 pixel-brawl 的試作，目標是手機瀏覽器能玩的 WebGL。現有 TS 版（repo 根目錄、brawl.yanchen.app）不受影響。

`Assets/Editor/BuildWebGL.cs`（命令列建置）→ `Build/WebGL`（Brotli）→ `deploy/`（Cloudflare Worker 補 `Content-Encoding: br`）→ https://brawl-unity.yanchen.app/

![1440 寬：出拳命中，對手閃白](docs/images/fight-1440.png)

## 狀態（第二回合，2026-12-20）

| 項目 | 狀態 |
|------|------|
| 角色 | 岩拳 布拉姆、風鈴 小鈴（TS 版 sprite）：待機、跑、跳、拳、踢、受擊、倒地 |
| 操作 | 鍵盤；手機左半邊虛擬搖桿、右下攻擊（76 px）與跳（64 px），可同時按 |
| 戰鬥 | 判定框、HP、擊退、停頓 4／6 tick、受擊閃白、輕微震畫面、KO 結算與再戰 |
| 電腦對手 | 簡單、普通兩級：靠近、出招、閃避，被逼到牆角會脫身 |
| 線上對戰 | 沒有（第三回合） |
| 部署 | https://brawl-unity.yanchen.app/ |

## 操作

| 動作 | 鍵盤 | 觸控 |
|------|------|------|
| 左右移動 | ←／→ 或 A／D | 左半邊拖曳搖桿 |
| 跳 | K、Space、W、↑ | 右下「跳」鈕 |
| 攻擊（連按出連段） | J、Z | 右下「攻擊」鈕 |
| 跳躍攻擊 | 空中按攻擊 | 空中按「攻擊」鈕 |

## 安裝

1. 在 Unity Hub 登入並啟用 Personal 授權。
2. 確認授權：`powershell -File unity/scripts/check-license.ps1`，exit 0 才往下。
3. 建置：`powershell -File unity/scripts/build-webgl.ps1`。每次建置前 `SceneBuilder.RebuildMainScene()` 會重產 `Assets/Scenes/Main.unity`。
4. 部署：repo 根目錄 `npm ci` 後跑 `powershell -File unity/scripts/deploy-webgl.ps1`。
5. 量測載入：`node unity/scripts/measure-webgl.mjs https://brawl-unity.yanchen.app/ <截圖資料夾>`。
6. 打一場到 KO（1440 鍵盤、390 觸控，含截圖與錄影）：`node unity/scripts/fight-webgl.mjs https://brawl-unity.yanchen.app/ <輸出資料夾> normal`。
7. 不開 Unity 驗戰鬥邏輯：`bash unity/tools/simreport/run.sh`（電腦對電腦統計）、`bash unity/tools/simreport/run.sh replay`（只用輸入重播 20 場，逐 tick 比對狀態）。

## 東西放哪

| 路徑 | 內容 |
|------|------|
| `Assets/Scripts/Sim/` | 戰鬥邏輯，不引用 UnityEngine：60 Hz 固定 tick，每 tick 只吃雙方 `FighterInput`（1 byte），亂數用 `SimRandom`（xorshift32，可設種子） |
| `Assets/Scripts/Sim/MatchSim.cs` | 倒數、對打、判定、停頓、KO、結算 |
| `Assets/Scripts/Sim/Fighter.cs` | 移動、跳、連段、受擊、擊退、倒地 |
| `Assets/Scripts/Sim/AiBrain.cs` | 電腦對手（簡單／普通），只輸出 `FighterInput` |
| `Assets/Scripts/Sim/Roster.cs`、`MoveDef.cs`、`SimConstants.cs` | 角色數值、招式判定框、常數 |
| `Assets/Scripts/View/` | 依模擬狀態畫角色動畫、受擊閃白、火花、鏡頭與震畫面；`CameraRig.cs` 橫向用 Pixel Perfect Camera，直立改依雙方距離縮放 |
| `Assets/Scripts/Game/GameDirector.cs` | 以累加器推進固定 tick、接本機輸入與電腦、再戰 |
| `Assets/Scripts/Game/LocalInput.cs`、`WebBridge.cs` | 鍵盤與網頁觸控輸入；狀態回傳給網頁 |
| `Assets/Plugins/WebGL/PixelBrawl.jslib` | C# 與網頁 UI 之間的呼叫 |
| `Assets/WebGLTemplates/PixelBrawl/` | 選單、血條、觸控搖桿與按鈕、結算畫面（`index.html`、`ui.css`、`ui.js`） |
| `Assets/Art/` | 角色圖集與碼頭背景；`Assets/Editor/ArtImporter.cs` 設 Point filter、不壓縮 |
| `Assets/Editor/SceneBuilder.cs` | 用程式產生 `Main.unity`（Pixel Perfect Camera、背景、角色） |
| `Assets/Editor/BuildWebGL.cs` | `-executeMethod PixelBrawl.EditorTools.BuildWebGL.CommandLine`，套 WebGL 設定後輸出到 `Build/WebGL` |
| `tools/pack_fighters.py` | 從 TS 版 `public/art/fighters.{png,json}` 打包兩名角色到 `Assets/Art/Fighters` |
| `tools/inspect_frames.py` | 列每格的頭、腳相對錨點的偏移，檢查晃頭與滑步 |
| `tools/simreport/` | 用 Unity 內附的 dotnet 編譯 `Sim/` 跑統計與重播 |
| `scripts/check-license.ps1` | 回報授權，exit code 等於 Unity 的 exit code |
| `scripts/build-webgl.ps1` | 一鍵建置，印出輸出檔大小；log 在 `Logs/build-webgl.log` |
| `scripts/deploy-webgl.ps1` | 複製 `Build/WebGL` 到 `deploy/public` 後 `wrangler deploy` |
| `scripts/measure-webgl.mjs` | Playwright：4G 節流載入、每個請求的傳輸量與標頭、到可操作秒數 |
| `scripts/fight-webgl.mjs` | Playwright：1440 鍵盤、390 觸控各打電腦到 KO，存開場／命中／KO／再戰截圖與錄影；`fight.json` 的 `bodyScreen` 是角色身高佔畫面高度的比例 |
| `scripts/online-webgl.mjs` | Playwright：兩個分頁線上對戰；情境 `match`、`reconnect`、`takeover`、`takeback`（斷線→「電腦接手」標籤→回來後標籤消失，再打到 KO 比對 hash） |
| `tools/scan_magenta.py` | 數資料夾內每張 PNG 的 #FF00FF 像素，有就 exit 1 |
| `deploy/worker.js`、`deploy/wrangler.toml` | Worker `pixel-brawl-unity`，網域 brawl-unity.yanchen.app |

## WebGL 設定

| 設定 | 值 | 位置 |
|------|----|------|
| 渲染管線 | Built-in（不裝 URP） | `Packages/manifest.json` |
| 輸入 | 舊 Input Manager（不裝 Input System 套件） | `ProjectSettings/ProjectSettings.asset` `activeInputHandler: 0` |
| 套件 | 2D Pixel Perfect 5.1.1；模組只有 imgui、jsonserialize、ui、uielements（不含 physics2d） | `Packages/manifest.json` |
| 壓縮 | Brotli，decompression fallback 關 | `BuildWebGL.ApplyWebGLSettings` |
| 檔名 | 內容雜湊（可長快取） | 同上 |
| Strip Engine Code | 開 | 同上 |
| Managed Stripping | High | 同上 |
| IL2CPP 程式碼產生 | OptimizeSize | 同上 |
| 例外支援 | None | 同上 |
| 字型 | 不放 CJK 字型 | — |

`.br` 檔由 Worker 加上 `Content-Encoding: br`、正確的 `Content-Type`（`.wasm` → `application/wasm`）與一年 immutable 快取，並用 `encodeBody: "manual"` 原樣送出。Cloudflare 單檔上限 25 MiB；若建置後有檔超過，改開 decompression fallback。

## 量測（2026-12-20，https://brawl-unity.yanchen.app/）

正式站回應（Chromium 實際收到，第二回合）：

| 請求 | 傳輸量 | Content-Encoding |
|------|-------:|------------------|
| `/`、`ui.css`、`ui.js`、`loader.js` | 17.1 KiB | zstd（Cloudflare 自動壓縮） |
| `portraits/*.png` | 44.7 KiB | — |
| `framework.js.br` | 67.1 KiB | br |
| `data.br` | 1,163.3 KiB | br |
| `wasm.br` | 2,661.5 KiB | br |
| 合計 | 3,953.7 KiB | |

4G 節流載入（Playwright Chromium、headless SwiftShader，CDP `Network.emulateNetworkConditions`：150 ms RTT、下行 1.6 Mbps、上行 750 Kbps，停用快取；從導航開始到 `createUnityInstance` resolve）：

| 視窗 | 第一回合（方塊） | 第二回合（角色＋戰鬥） |
|------|----------------:|----------------------:|
| 傳輸量 | 3,532.8 KiB | 3,953.7 KiB（+420.9 KiB，上限 8 MiB） |
| 1440×900 到可操作 | 19.2 s | 20.4 s |
| 390×844（DPR 3）到可操作 | 18.2 s | 20.3 s |

HUD 與直立畫面修正後（2026-12-20，同一 4G 節流）：傳輸量 3,754.5 KiB，1440×900 與 390×844 皆 19.3 s 到可操作。

直立畫面角色身高佔畫面高度（`fight-webgl.mjs` 的 `bodyScreen`，普通難度一場）：

| 視窗 | 修正前 | 修正後（最小／中位） |
|------|-------:|--------------------:|
| 390×844 | 8.5% | 18.8%／19.1% |
| 1440×900 | 16% | 16%（不變） |

增加的量主要在 `data.br`（角色圖集與背景，625 → 1,163 KiB）；`wasm.br` 從 2,828 降到 2,661 KiB。時間幾乎全花在下載。

對打（`fight-webgl.mjs`，普通難度）：

| 視窗 | 操作 | 結果 | 時間 | 命中數 |
|------|------|------|-----:|-------:|
| 1440×900 | 鍵盤 | 勝（布拉姆 216/450，小鈴 0/430） | 42.8 s | 48 |
| 390×844 | 觸控，最多同時 2 指 | 敗（布拉姆 0/450，小鈴 287/430） | 47.9 s | 45 |

兩邊按「再戰」後都回到倒數、HP 重置為 450／430，console 無錯誤。

![390 寬：KO 結算](docs/images/fight-390-ko.png)
