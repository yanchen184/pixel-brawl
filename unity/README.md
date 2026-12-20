# 像素格鬥 Unity 切片

Unity 6（6000.3.4f1）重做 pixel-brawl 的試作，目標是手機瀏覽器能玩的 WebGL。現有 TS 版（repo 根目錄、brawl.yanchen.app）不受影響。

`Assets/Editor/BuildWebGL.cs`（命令列建置）→ `Build/WebGL`（Brotli）→ `deploy/`（Cloudflare Worker 補 `Content-Encoding: br`）→ https://brawl-unity.yanchen.app/

## 狀態（第一回合）

| 項目 | 狀態 |
|------|------|
| Unity 授權 | 未啟用：`check-license.ps1` 回 exit 198（`No valid Unity Editor license found`），2026-12-20 |
| 專案骨架、場景產生器、建置入口 | 已寫；C# 用 Unity 自帶 Roslyn 對 6000.3.4f1 的 DLL 編譯通過，未在編輯器內跑過 |
| Worker 的 br 標頭 | 本機 `wrangler dev` 用假 `.br` 檔驗過（見下） |
| WebGL 建置、部署、大小與載入時間 | 未做：要授權 |

## 安裝

1. 尊上本人在 Unity Hub 登入，啟用 Personal 授權。
2. 確認授權：`powershell -File unity/scripts/check-license.ps1`，exit 0 才往下。
3. 建置：`powershell -File unity/scripts/build-webgl.ps1`。第一次會產生 `Assets/Scenes/Main.unity` 與 `Assets/Art/Square.png`，連同 `.meta` 一起 commit。
4. 部署：repo 根目錄 `npm ci` 後跑 `powershell -File unity/scripts/deploy-webgl.ps1`。

## 東西放哪

| 路徑 | 內容 |
|------|------|
| `Assets/Scripts/PlayerController.cs` | 佔位方塊：左右移動（A/D、←/→）、跳（Space/W/↑/K），含 coyote time、跳躍緩衝、放開截短跳 |
| `Assets/Editor/SceneBuilder.cs` | 用程式產生 `Main.unity`（鏡頭、地板、兩側牆、方塊）；選單 Pixel Brawl/Rebuild Main Scene |
| `Assets/Editor/BuildWebGL.cs` | `-executeMethod PixelBrawl.EditorTools.BuildWebGL.CommandLine`，套 WebGL 設定後輸出到 `Build/WebGL` |
| `Assets/WebGLTemplates/PixelBrawl/` | 全視窗 canvas、進度條、devicePixelRatio 上限 2、無外部字型 |
| `scripts/check-license.ps1` | 回報授權，exit code 等於 Unity 的 exit code |
| `scripts/build-webgl.ps1` | 一鍵建置，印出輸出檔大小；log 在 `Logs/build-webgl.log` |
| `scripts/deploy-webgl.ps1` | 複製 `Build/WebGL` 到 `deploy/public` 後 `wrangler deploy` |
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

## 驗證紀錄

本機 `wrangler dev`，假檔 `test.framework.js.br`（49 B）、`test.wasm.br`（12 B）：

| 檢查 | 結果 |
|------|------|
| `.js.br` 回應標頭 | `Content-Encoding: br`、`Content-Type: application/javascript; charset=utf-8`、`Cache-Control: public, max-age=31536000, immutable` |
| 傳輸位元組 | 49 B，等於磁碟上的壓縮檔，沒有二次壓縮 |
| `.wasm.br` 回應標頭 | `Content-Encoding: br`、`Content-Type: application/wasm` |
| Chromium 載入 | JS 解壓後執行、`WebAssembly.instantiateStreaming` 成功 |

建置後要補的量測：各檔大小、實際傳輸總量、4G 節流下到可操作的秒數、正式站回應標頭，以及 1440／390 寬截圖。
