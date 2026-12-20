# 像素格鬥 Unity 切片

Unity 6（6000.3.4f1）重做 pixel-brawl 的試作，目標是手機瀏覽器能玩的 WebGL。現有 TS 版（repo 根目錄、brawl.yanchen.app）不受影響。

`Assets/Editor/BuildWebGL.cs`（命令列建置）→ `Build/WebGL`（Brotli）→ `deploy/`（Cloudflare Worker 補 `Content-Encoding: br`）→ https://brawl-unity.yanchen.app/

![1440 寬：方塊右移後](docs/images/webgl-1440.png)

## 狀態（第一回合，2026-12-20）

| 項目 | 狀態 |
|------|------|
| Unity 授權 | Personal，`check-license.ps1` exit 0 |
| WebGL 建置 | `build-webgl.ps1` exit 0，約 2～3.5 分鐘 |
| 部署 | https://brawl-unity.yanchen.app/ |
| 方塊移動 | 1440、390 寬都驗過：按住 → 右移、Space 跳起（`measure-webgl.mjs` 比對截圖中方塊位置） |
| 手機觸控操作 | 沒有，只有鍵盤（第二回合） |

## 安裝

1. 在 Unity Hub 登入並啟用 Personal 授權。
2. 確認授權：`powershell -File unity/scripts/check-license.ps1`，exit 0 才往下。
3. 建置：`powershell -File unity/scripts/build-webgl.ps1`。場景不存在時會先產生 `Assets/Scenes/Main.unity`；改了 `SceneBuilder.cs` 要刪掉舊場景或用選單 Pixel Brawl/Rebuild Main Scene 重產。
4. 部署：repo 根目錄 `npm ci` 後跑 `powershell -File unity/scripts/deploy-webgl.ps1`。
5. 量測：`node unity/scripts/measure-webgl.mjs https://brawl-unity.yanchen.app/ <截圖資料夾>`。

## 東西放哪

| 路徑 | 內容 |
|------|------|
| `Assets/Scripts/PlayerController.cs` | 佔位方塊：左右移動（A/D、←/→）、跳（Space/W/↑/K），含 coyote time、跳躍緩衝、放開截短跳 |
| `Assets/Scripts/CameraFit.cs` | 依畫面寬高比調整正交鏡頭，整個場地（x ±10、y -4～5）都在畫面內，地板貼底 |
| `Assets/Editor/SceneBuilder.cs` | 用程式產生 `Main.unity`（鏡頭、地板、兩側牆、方塊）；選單 Pixel Brawl/Rebuild Main Scene |
| `Assets/Editor/BuildWebGL.cs` | `-executeMethod PixelBrawl.EditorTools.BuildWebGL.CommandLine`，套 WebGL 設定後輸出到 `Build/WebGL` |
| `Assets/WebGLTemplates/PixelBrawl/` | 全視窗 canvas、進度條、devicePixelRatio 上限 2、無外部字型 |
| `scripts/check-license.ps1` | 回報授權，exit code 等於 Unity 的 exit code |
| `scripts/build-webgl.ps1` | 一鍵建置，印出輸出檔大小；log 在 `Logs/build-webgl.log` |
| `scripts/deploy-webgl.ps1` | 複製 `Build/WebGL` 到 `deploy/public` 後 `wrangler deploy` |
| `scripts/measure-webgl.mjs` | Playwright：4G 節流載入、記錄每個請求的傳輸量與標頭、到可操作的秒數、1440／390 截圖、驗方塊移動 |
| `deploy/worker.js`、`deploy/wrangler.toml` | Worker `pixel-brawl-unity`，網域 brawl-unity.yanchen.app |

## WebGL 設定

| 設定 | 值 | 位置 |
|------|----|------|
| 渲染管線 | Built-in（不裝 URP） | `Packages/manifest.json` |
| 輸入 | 舊 Input Manager（不裝 Input System 套件） | `ProjectSettings/ProjectSettings.asset` `activeInputHandler: 0` |
| 套件 | 只有 imgui、jsonserialize、physics2d、ui、uielements 模組 | `Packages/manifest.json` |
| 壓縮 | Brotli，decompression fallback 關 | `BuildWebGL.ApplyWebGLSettings` |
| 檔名 | 內容雜湊（可長快取） | 同上 |
| Strip Engine Code | 開 | 同上 |
| Managed Stripping | High | 同上 |
| IL2CPP 程式碼產生 | OptimizeSize | 同上 |
| 例外支援 | None | 同上 |
| 字型 | 不放 CJK 字型 | — |

`.br` 檔由 Worker 加上 `Content-Encoding: br`、正確的 `Content-Type`（`.wasm` → `application/wasm`）與一年 immutable 快取，並用 `encodeBody: "manual"` 原樣送出。Cloudflare 單檔上限 25 MiB；若建置後有檔超過，改開 decompression fallback。

## 量測（2026-12-20，https://brawl-unity.yanchen.app/）

建置輸出：

| 檔案 | 磁碟（壓縮後） | 解壓後 |
|------|---------------:|-------:|
| `*.wasm.br` | 2,827.6 KiB | 11,137.4 KiB |
| `*.data.br` | 624.9 KiB | 2,939.9 KiB |
| `*.framework.js.br` | 66.4 KiB | 354.0 KiB |
| `*.loader.js` | 26.3 KiB | 26.3 KiB |
| `index.html` | 3.0 KiB | 3.0 KiB |
| 合計 | 3,548.3 KiB | 14,460.6 KiB |

最大單檔 2.8 MiB，低於 Cloudflare 25 MiB 上限，decompression fallback 維持關閉。

正式站回應（Chromium 實際收到）：

| 請求 | 傳輸量 | Content-Encoding | Content-Type |
|------|-------:|------------------|--------------|
| `/` | 1.9 KiB | zstd（Cloudflare 自動壓縮） | text/html |
| `loader.js` | 9.9 KiB | zstd（Cloudflare 自動壓縮） | text/javascript |
| `framework.js.br` | 67.0 KiB | br | application/javascript; charset=utf-8 |
| `data.br` | 625.4 KiB | br | application/octet-stream |
| `wasm.br` | 2,828.5 KiB | br | application/wasm |
| 合計 | 3,532.8 KiB | | |

`.br` 檔的 `Cache-Control` 是 `public, max-age=31536000, immutable`，傳輸量等於磁碟上的壓縮檔，沒有二次壓縮。

4G 節流載入（Playwright Chromium、headless SwiftShader，CDP `Network.emulateNetworkConditions`：150 ms RTT、下行 1.6 Mbps、上行 750 Kbps，停用快取；從導航開始到 `createUnityInstance` resolve）：

| 視窗 | 到可操作 | 方塊位置（截圖像素） |
|------|---------:|----------------------|
| 1440×900 | 19.2 s | 起點 x 720 → 按 → 0.7 s 後 x 1063 → Space 後 y 791 → 600 |
| 390×844（DPR 3） | 18.2 s | 起點 x 584 → 按 → 後 x 863 → Space 後 y 2442 → 2289 |

時間幾乎全花在下載 3.5 MiB（1.6 Mbps 下約 18 s）。

![390 寬：跳躍中](docs/images/webgl-390.png)
