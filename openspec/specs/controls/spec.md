# controls Specification

## Purpose
定義鍵盤與觸控操作的按鍵配置、跑步與連擊的輸入時間窗、特殊招式的序列辨識規則，以及畫面上的操作說明與招式表。

## Requirements

### Requirement: Keyboard layout
P1 SHALL 用 W A S D 移動、J 攻擊、K 跳、L 防禦；P2 SHALL 用方向鍵移動、1 攻擊、2 跳、3 防禦（主鍵盤或數字鍵盤皆可）（`src/app/keyboard.ts`）。視窗失焦時 SHALL 清空按住的鍵。

#### Scenario: Two players on one keyboard
- **WHEN** P1 按住 D、P2 按住左方向鍵
- **THEN** P1 往右走、P2 往左走，互不干擾

### Requirement: Run, charge and combo
同方向在 14 tick 內按兩下 SHALL 進入跑步（`src/logic/constants.ts:11`）；跑步中按攻擊 SHALL 發動衝撞；連按攻擊 SHALL 打出三段連擊。

#### Scenario: Double tap to run
- **WHEN** 14 tick 內連按兩次右
- **THEN** 角色以跑速前進

### Requirement: Special input recognition
防→方向→攻 的序列 SHALL 在 26 tick 內完成（`src/logic/constants.ts:17`、`src/logic/input.ts:27`）。方向為左或右時 SHALL 發動朝該方向的前招；方向為上時 SHALL 發動上招；方向為下時 SHALL 發動下招。三招的內容由角色決定（`src/logic/data/characters.ts`）。太慢、順序錯或中間插入其他鍵 MUST NOT 被辨識。

#### Scenario: Wave toward the pressed side
- **WHEN** 依序按防、左、攻
- **THEN** 辨識為朝左的前招（`tests/special.test.ts:12`）

#### Scenario: Down special
- **WHEN** 依序按防、下、攻
- **THEN** 辨識為下招，面向不變（`tests/special.test.ts:21`）

#### Scenario: Broken sequence is rejected
- **WHEN** 序列超過 26 tick 或順序錯誤
- **THEN** 不辨識為招式（`tests/special.test.ts:21`）

### Requirement: Touch controls in both orientations
觸控裝置在對戰畫面 SHALL 顯示左下搖桿與右下攻、跳、防三顆按鈕，每個可點元件 SHALL 至少 44px。觸控判定：CrazyGames 版看 SDK 回報的裝置類型不是 desktop，其他版本看 `(pointer: coarse)`（`src/main.ts:304`）。直向時 SHALL 不擋畫面：HUD 與戰鬥畫面在上半，搖桿與按鈕在下半，按鈕至少 56px（`src/style.css:1284`）。

#### Scenario: Mobile portrait 390×844
- **WHEN** 以 390×844 觸控裝置開始對戰
- **THEN** 畫布底緣在畫面上半、搖桿與按鈕在下半且 ≥ 56px，HUD 卡片、畫布與按鈕互不重疊，頁面無水平捲動，能打到結算（`e2e/portrait.spec.ts:18`）

#### Scenario: Four HUD cards in portrait
- **WHEN** 以 390×844 觸控裝置開始 2v2
- **THEN** 四張 HUD 卡片都在 0–390px 內且互不重疊（`e2e/portrait.spec.ts:98`）

#### Scenario: Mobile landscape 844×390
- **WHEN** 以 844×390 觸控裝置開始對戰
- **THEN** 搖桿與攻擊鍵可見，所有按鈕與搖桿 ≥ 44px，頁面無水平捲動（`e2e/screens.spec.ts`）

### Requirement: On-screen help and move list
選單與暫停畫面 SHALL 提供「操作與招式」面板，鍵盤與觸控說明分開列出，招式表 SHALL 列出兩角色的特殊招名稱、輸入與 MP 消耗（`src/app/menu.ts`）。

#### Scenario: Open help from the menu
- **WHEN** 在選單按「操作與招式」
- **THEN** 顯示鍵盤表、觸控說明與招式表
