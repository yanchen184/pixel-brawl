# match-modes Specification

## Purpose
定義 1v1 與 2v2 兩種對戰模式、P2 的參加方式、空位由電腦補上的規則、電腦角色的行為，以及一隊全滅後的結算與再來一局流程。

## Requirements

### Requirement: Modes and AI fill
選單 SHALL 提供 1v1 與 2v2。P2 可設為不參加、對手或隊友（隊友只在 2v2 可選）。所有沒有玩家的位置 SHALL 由電腦補上（`src/app/roster.ts`）。

#### Scenario: 2v2 with P2 as teammate
- **WHEN** 選 2v2、P2 設為隊友
- **THEN** 黃隊是 P1 與 P2，藍隊兩位都是電腦（`tests/app.test.ts`）

#### Scenario: 1v1 without P2
- **WHEN** 選 1v1、P2 不參加
- **THEN** 對手由電腦操作另一個角色（`tests/app.test.ts`）

### Requirement: AI behaviour
電腦 SHALL 鎖定最近的存活敵人並接近、對齊景深後攻擊，MP 足夠時 SHALL 有機率使用特殊招，HP 低時 SHALL 拉開距離，且 MUST NOT 長時間站著不動（`src/logic/ai.ts:116`）。

#### Scenario: AI never idles
- **WHEN** 電腦對戰跑一段時間
- **THEN** 電腦角色持續移動或出招（`tests/rules.test.ts:149`）

#### Scenario: AI uses specials
- **WHEN** 電腦對戰跑一段時間
- **THEN** 至少有一名電腦花過 MP 發動特殊招（`tests/rules.test.ts:159`）

### Requirement: Result and rematch
一隊全滅後 SHALL 顯示結算畫面，標示勝隊或平手，並提供「再來一局」與「回主選單」。再來一局 SHALL 以同樣設定、種子加一重新開打。

#### Scenario: 1v1 played to a result
- **WHEN** 1v1 打到一隊全滅
- **THEN** 顯示結算，按再來一局進入新的一局（`e2e/match.spec.ts`）

#### Scenario: 2v2 played to a result
- **WHEN** 2v2 打到一隊全滅
- **THEN** 顯示結算，可回主選單（`e2e/match.spec.ts`）
