# game-rules Specification

## Purpose
定義像素格鬥的戰鬥規則：模擬時鐘、場地、攻防、MP 與招式、道具與勝負。規則實作在 `src/logic/`，純 TS、不碰 DOM，step 2 會在 Cloudflare Durable Object 重用。

## Requirements

### Requirement: Deterministic fixed-tick simulation
遊戲 SHALL 以固定 60 tick／秒推進（`src/logic/constants.ts:2`），`step(state, inputs)`（`src/logic/sim.ts:29`）SHALL 回傳新狀態且不修改傳入的狀態。所有隨機性 SHALL 來自存在狀態內的種子亂數（`src/logic/rng.ts:10`），邏輯層 MUST NOT 使用 `Math.random`。

#### Scenario: Same seed and inputs replay identically
- **WHEN** 兩局用相同種子與相同逐 tick 輸入各跑 N tick
- **THEN** 兩局的最終狀態完全相同（`tests/rules.test.ts:115`）

#### Scenario: Step does not mutate its input
- **WHEN** 對一個狀態呼叫 `step`
- **THEN** 原狀態物件內容不變（`tests/rules.test.ts:123`）

### Requirement: Stage with depth and scroll bounds
場地 SHALL 寬 960、景深 z 介於 0 到 70（`src/logic/constants.ts:4-7`），角色 SHALL 被限制在左右邊界內各留 22 的範圍（`src/logic/constants.ts:6`，每個場景都一樣，`src/logic/fighter.ts:373`）。畫面 SHALL 依存活角色的中點水平捲動。

#### Scenario: Fighter cannot leave the stage
- **WHEN** 角色持續往場地邊緣走
- **THEN** x 停在 22 與 938 之間，z 停在 0 與 70 之間

### Requirement: Melee hits and guarding
近戰判定 SHALL 只命中攻擊者面向前方、在招式距離內、景深差 11 以內（`src/logic/constants.ts:20`）的敵人。三段連擊的第三段 SHALL 擊倒對手。正面防禦 SHALL 只承受 15% 傷害（`src/logic/constants.ts:23`），背後受擊 SHALL 不算防禦。

#### Scenario: Hit from the front
- **WHEN** 敵人站在攻擊者前方攻擊距離內
- **THEN** 敵人扣掉該招的傷害（`tests/combat.test.ts:34`）

#### Scenario: Guard from the front only
- **WHEN** 防禦中的角色被正面打中
- **THEN** 只扣約 15% 傷害；從背後被打則扣全額（`tests/combat.test.ts:50-56`）

### Requirement: MP and specials
MP 上限 SHALL 為 100，每 tick 回 0.1（`src/logic/constants.ts:13-14`）。6 名角色各有前、上、下三招特殊招，每招 SHALL 花該招設定的 MP（14 到 50，`src/logic/data/characters.ts`），例如布拉姆的震地波 25、破岩上勾 35、落錘 30（`src/logic/data/characters.ts:63,69,74`）。MP 不足時招式 MUST NOT 發動、MP MUST NOT 扣除（`src/logic/fighter.ts:61-62`）。

#### Scenario: Wave spends MP
- **WHEN** 布拉姆在 MP ≥ 25 時輸入防→前→攻
- **THEN** 扣 25 MP 並產生一顆飛行道具（`tests/special.test.ts:42`）

#### Scenario: Not enough MP
- **WHEN** MP < 25 時輸入防→前→攻
- **THEN** 不產生飛行道具，MP 不變（`tests/special.test.ts:51`）

### Requirement: Friendly fire is off unless enabled
隊友傷害關閉時，近戰、飛行道具與丟出的道具 MUST NOT 傷害同隊角色；開啟時 SHALL 能傷害同隊角色（`src/logic/combat.ts:103`、`src/logic/combat.ts:258`、`src/logic/items.ts:38`）。隊友傷害 SHALL 只在 2v2 可開啟。

#### Scenario: Wave passes through a teammate
- **WHEN** 隊友傷害關閉，前招飛行道具飛經隊友再到敵人
- **THEN** 隊友 HP 不變，敵人受傷（`tests/rules.test.ts:36`）

#### Scenario: Friendly fire on
- **WHEN** 隊友傷害開啟，對貼身的隊友連打
- **THEN** 隊友受傷（`tests/rules.test.ts:30`）

### Requirement: Items drop and can be thrown
場上 SHALL 最多同時有 3 個道具（`src/logic/constants.ts:38`），每 300 到 540 tick 依種子亂數掉一個道具到有地板的位置（`src/logic/items.ts:95`）。道具 SHALL 有三類（`src/logic/data/items.ts:50`）：丟擲類的石塊與木箱，撿起後按攻擊丟出，造成 22／36 傷害並擊倒；武器類的木棍與短刀，拿著按攻擊揮擊，揮 8／6 次後壞掉，按下＋攻擊丟出；食物類的肉包，撿起即回 80 血。

#### Scenario: Pick up and throw
- **WHEN** 角色撿起道具後面向敵人按攻擊
- **THEN** 道具飛出並擊倒敵人（`tests/rules.test.ts:55`）

#### Scenario: Weapon breaks and food heals
- **WHEN** 武器揮完最後一次，或角色撿起肉包
- **THEN** 武器消失；肉包消失並回血（`tests/items.test.ts:60`、`tests/items.test.ts:75`）

### Requirement: Stages and hazards
對戰 SHALL 在三個場景之一進行（`src/logic/data/stages.ts:74`）：夕陽碼頭是兩側圍欄的平地；斷崖吊台中間斷開，只有週期 400 tick 來回的吊台能過（`src/logic/data/stages.ts:60`），掉下去 SHALL 扣 60 血、從高度 110 落回並無敵 90 tick（`src/logic/data/stages.ts:78-80`）；鑄鐵工廠有三個蒸氣孔，每 360 tick 先警示 70 tick 再噴 36 tick，噴發中站在上面 SHALL 扣 40 血並倒地，防禦擋不住（`src/logic/data/stages.ts:39`）。

#### Scenario: Ring-out on the cliff
- **WHEN** 角色走出斷崖邊緣
- **THEN** 扣血並在上方重生，期間無敵（`tests/stages.test.ts:27`）

#### Scenario: Active vent
- **WHEN** 角色站在噴發中的蒸氣孔上，即使在防禦
- **THEN** 受傷並倒地；警示階段不受傷（`tests/stages.test.ts:74`、`tests/stages.test.ts:84`）

### Requirement: Win condition
當只剩一隊有存活角色時，比賽 SHALL 結束並記錄勝隊；兩隊同時全滅 SHALL 判平手（`src/logic/sim.ts:14-23`）。結束後輸入 MUST 被忽略。

#### Scenario: 2v2 continues while each team has a fighter
- **WHEN** 2v2 中每隊各倒一人
- **THEN** 比賽繼續（`tests/rules.test.ts:82`）

#### Scenario: Last enemy knocked out
- **WHEN** 1v1 中敵人 HP 歸零
- **THEN** phase 變成 over，winner 為存活隊伍（`tests/rules.test.ts:72`）
