# game-rules Specification

## Purpose
定義像素格鬥的戰鬥規則：模擬時鐘、場地、攻防、MP 與招式、道具與勝負。規則實作在 `src/logic/`，純 TS、不碰 DOM，step 2 會在 Cloudflare Durable Object 重用。

## Requirements

### Requirement: Deterministic fixed-tick simulation
遊戲 SHALL 以固定 60 tick／秒推進（`src/logic/constants.ts:2`），`step(state, inputs)`（`src/logic/sim.ts:28`）SHALL 回傳新狀態且不修改傳入的狀態。所有隨機性 SHALL 來自存在狀態內的種子亂數（`src/logic/rng.ts:10`），邏輯層 MUST NOT 使用 `Math.random`。

#### Scenario: Same seed and inputs replay identically
- **WHEN** 兩局用相同種子與相同逐 tick 輸入各跑 N tick
- **THEN** 兩局的最終狀態完全相同（`tests/rules.test.ts:105`）

#### Scenario: Step does not mutate its input
- **WHEN** 對一個狀態呼叫 `step`
- **THEN** 原狀態物件內容不變（`tests/rules.test.ts:113`）

### Requirement: Stage with depth and scroll bounds
場地 SHALL 寬 960、景深 z 介於 0 到 70（`src/logic/constants.ts:4-7`），角色 SHALL 被限制在左右邊界內各留 14 的範圍。畫面 SHALL 依存活角色的中點水平捲動。

#### Scenario: Fighter cannot leave the stage
- **WHEN** 角色持續往場地邊緣走
- **THEN** x 停在 14 與 946 之間，z 停在 0 與 70 之間

### Requirement: Melee hits and guarding
近戰判定 SHALL 只命中攻擊者面向前方、在招式距離內、景深差 11 以內（`src/logic/constants.ts:20`）的敵人。三段連擊的第三段 SHALL 擊倒對手。正面防禦 SHALL 只承受 15% 傷害（`src/logic/combat.ts:106`），背後受擊 SHALL 不算防禦。

#### Scenario: Hit from the front
- **WHEN** 敵人站在攻擊者前方攻擊距離內
- **THEN** 敵人扣掉該招的傷害（`tests/combat.test.ts:34`）

#### Scenario: Guard from the front only
- **WHEN** 防禦中的角色被正面打中
- **THEN** 只扣約 15% 傷害；從背後被打則扣全額（`tests/combat.test.ts:50-56`）

### Requirement: MP and specials
MP 上限 SHALL 為 100，每 tick 回 0.1（`src/logic/constants.ts:13-14`）。氣功波（防→前→攻）SHALL 花 25 MP，上升攻擊（防→上→攻）SHALL 花 35 MP（`src/logic/characters.ts:92,103,126,137`）。MP 不足時招式 MUST NOT 發動、MP MUST NOT 扣除（`src/logic/fighter.ts:58-60`）。

#### Scenario: Wave spends MP
- **WHEN** MP ≥ 25 時輸入防→前→攻
- **THEN** 扣 25 MP 並產生一顆飛行道具（`tests/special.test.ts:37`）

#### Scenario: Not enough MP
- **WHEN** MP < 25 時輸入防→前→攻
- **THEN** 不產生飛行道具，MP 不變（`tests/special.test.ts:46`）

### Requirement: No friendly fire
近戰、氣功波與丟出的道具 MUST NOT 傷害同隊角色（`src/logic/combat.ts:145,167`、`src/logic/items.ts:36`）。

#### Scenario: Wave passes through a teammate
- **WHEN** 氣功波飛經隊友再到敵人
- **THEN** 隊友 HP 不變，敵人受傷（`tests/rules.test.ts:26`）

### Requirement: Items drop and can be thrown
場上 SHALL 最多同時有 2 個道具（`src/logic/constants.ts:38`），每 300 到 540 tick 依種子亂數從天上掉一個石頭或木箱（`src/logic/items.ts:71`）。角色站在道具旁按攻擊 SHALL 撿起，拿著時再按攻擊 SHALL 丟出；命中敵人造成石頭 22、木箱 36 傷害並擊倒（`src/logic/constants.ts:45`）。

#### Scenario: Pick up and throw
- **WHEN** 角色撿起道具後面向敵人按攻擊
- **THEN** 道具飛出並擊倒敵人（`tests/rules.test.ts:45`）

### Requirement: Win condition
當只剩一隊有存活角色時，比賽 SHALL 結束並記錄勝隊；兩隊同時全滅 SHALL 判平手（`src/logic/sim.ts:13-22`）。結束後輸入 MUST 被忽略。

#### Scenario: 2v2 continues while each team has a fighter
- **WHEN** 2v2 中每隊各倒一人
- **THEN** 比賽繼續（`tests/rules.test.ts:72`）

#### Scenario: Last enemy knocked out
- **WHEN** 1v1 中敵人 HP 歸零
- **THEN** phase 變成 over，winner 為存活隊伍（`tests/rules.test.ts:62`）
