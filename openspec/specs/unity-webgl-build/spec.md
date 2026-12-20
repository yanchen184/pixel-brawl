# unity-webgl-build Specification

## Purpose
定義 `unity/` 下 Unity 6 試作的授權檢查、命令列 WebGL 建置、壓縮設定與部署 Worker 的回應標頭。此試作與 TS 版分開建置與部署。

## Requirements

### Requirement: License check
`unity/scripts/check-license.ps1` SHALL 以 batchmode 啟動 Unity 後結束，並以 Unity 的 exit code 結束自己（`unity/scripts/check-license.ps1:48`）；exit 198 SHALL 回報為未授權（`unity/scripts/check-license.ps1:40`）。

#### Scenario: No license
- **WHEN** 這台電腦沒有啟用 Unity 授權時執行 check-license.ps1
- **THEN** 輸出 `License: MISSING` 並以 198 結束

### Requirement: Command-line WebGL build
`PixelBrawl.EditorTools.BuildWebGL.CommandLine` SHALL 在場景不存在時先產生 `Assets/Scenes/Main.unity`（`unity/Assets/Editor/BuildWebGL.cs:26`），套用 WebGL 設定後輸出到 `unity/Build/WebGL`，並以 0（成功）或 1（失敗）結束編輯器（`unity/Assets/Editor/BuildWebGL.cs:36`）。

#### Scenario: Build exit code
- **WHEN** 建置失敗或丟出例外
- **THEN** 編輯器以 exit code 1 結束

### Requirement: Mobile-first WebGL settings
建置 SHALL 使用 Brotli 壓縮且關閉 decompression fallback（`unity/Assets/Editor/BuildWebGL.cs:43`），檔名使用內容雜湊（`unity/Assets/Editor/BuildWebGL.cs:45`），開啟 Strip Engine Code 並把 Managed Stripping 設為 High（`unity/Assets/Editor/BuildWebGL.cs:50`）。

#### Scenario: Compressed output
- **WHEN** 建置成功
- **THEN** `Build/WebGL/Build/` 內的 framework、data、wasm 皆為 `.br` 檔

### Requirement: Precompressed responses
部署 Worker 對 `.br` 檔 SHALL 回 `Content-Encoding: br`（`unity/deploy/worker.js:28`），`.wasm.br` SHALL 回 `Content-Type: application/wasm`（`unity/deploy/worker.js:7`），並 SHALL 原樣送出已壓縮的內容、不再壓縮一次（`unity/deploy/worker.js:33`）。

#### Scenario: Brotli framework file
- **WHEN** 瀏覽器要求 `/Build/<hash>.framework.js.br`
- **THEN** 回應帶 `Content-Encoding: br`、`Content-Type: application/javascript; charset=utf-8`，傳輸位元組等於磁碟上的壓縮檔大小

### Requirement: Placeholder player movement
佔位方塊 SHALL 以 A/D 或左右方向鍵左右移動（`unity/Assets/Scripts/PlayerController.cs:80`），以 Space、W、上方向鍵或 K 跳躍（`unity/Assets/Scripts/PlayerController.cs:86`）；離地後 0.08 秒內與落地前 0.1 秒內按跳 SHALL 仍能起跳（`unity/Assets/Scripts/PlayerController.cs:13`）。

#### Scenario: Jump buffer
- **WHEN** 方塊落地前 0.1 秒內按下跳
- **THEN** 方塊落地當下起跳

### Requirement: Arena framing
主鏡頭 SHALL 在任何寬高比下把整個場地（x -10～10、y -4～5，`unity/Assets/Scripts/CameraFit.cs:10`）放進畫面：正交大小取場地半高與「場地半寬 ÷ 畫面寬高比」的較大者（`unity/Assets/Scripts/CameraFit.cs:28`），鏡頭下緣對齊場地下緣（`unity/Assets/Scripts/CameraFit.cs:32`）。場景產生器 SHALL 把此元件掛在主鏡頭上（`unity/Assets/Editor/SceneBuilder.cs:76`）。

#### Scenario: Portrait phone
- **WHEN** 以 390×844 視窗開啟
- **THEN** 左右兩面牆都在畫面內，方塊右移到牆邊前都不會離開畫面
