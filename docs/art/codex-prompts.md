# Codex 生圖 prompt

所有美術原圖都由 `scripts/art/gen.sh <name> [參考圖...]` 呼叫 `codex exec` 的 image_gen 產生，
原始輸出在 `docs/art/raw/<name>.png`，後處理腳本在 `scripts/art/`。
每段 prompt 前面 gen.sh 會再加一句「只准用 image_gen 生一張圖，不准寫程式」。

## 風格規範（由 00-style-target 定案）

| 項目 | 規範 |
|------|------|
| 目標稿 | `docs/art/style-target.png`（1440×810） |
| 像素解析度 | 遊戲畫布 960×540 art px（世界座標 480×270 的 2 倍），角色站姿約 72 art px 高 |
| 輪廓線 | 1 art px 深梅色 `#1a1220`，角色、道具、機關都有；遠景不描線 |
| 光源 | 左上暖色夕陽主光，右下冷紫陰影，每種材質 2～3 階 |
| 調色盤 | 黃昏紫 `#2b1d3f` `#57305a`、珊瑚橘 `#a24f5e` `#e9875a` `#f6c376`、木頭棕 `#7a4f35` `#5b3826`、港口藍 `#1d2f4a` `#243a5a`，加角色主色；後處理統一量化到 `public/art/palette.json` |
| 原創 | 角色、場景、介面都是本作原創，prompt 不引用任何現有遊戲 |

## 00-style-target

原圖：`docs/art/raw/00-style-target.png`

```text
Create a 16:9 landscape image (it will be shown at 1440x810): an in-game screenshot of an ORIGINAL 2.5D side-view pixel-art beat-em-up brawler called "Pixel Brawl". This is the style target that every later asset must match.

Art rules (follow exactly):
- Crisp pixel art with a clear chunky pixel grid, every pixel the same size (one art pixel = about 3 screen pixels). No blur, no anti-aliasing, no painterly gradients, no 3D render look.
- Every character and prop has a 1-pixel dark plum outline (#1a1220).
- Single warm key light from the upper left (sunset), cool purple shadows on the lower right side of every form, 2-3 shading steps per material.
- Limited palette of about 32 colors: dusk purples (#2b1d3f, #57305a), sunset coral and orange (#a24f5e, #e9875a, #f6c376), warm wood browns (#7a4f35, #5b3826), deep harbor blue (#1d2f4a, #243a5a), plus character accent colors.

Scene: "Sunset Pier" stage. A wide wooden boardwalk floor seen from a slight 3/4 top-down angle fills the lower 40% of the frame (planks run left-right, the floor has visible depth). Behind it: a harbor with silhouetted cranes, warehouses with lit windows, calm sea reflecting the orange sun, sky in banded purple-to-orange. A few wooden railing posts and a coiled rope in the near foreground at the bottom edge.

Fighters on the boardwalk (all original designs, about 1/4 of the screen height each, side view, chunky proportions about 3 heads tall):
1. A stocky stone-fisted brawler with tan skin, short dark hair, yellow headband, orange sleeveless vest, navy pants and big rock-like gauntlets, throwing a heavy punch to the right.
2. An agile young woman with a long dark purple ponytail, teal short jacket, white pants, pink scarf and a small brass wind-chime charm, recoiling from the punch with a white hit spark between them.
3. In the background lane, a big iron-armed wrestler (dark brown skin, red sleeveless top, grey pants, steel arm bracers) and a small tinkerer with orange-red hair, teal goggles, mustard overalls carrying a wooden crate overhead.
A small stone and a steamed bun item lie on the planks. Soft dark oval shadows under everyone.

HUD: thin rounded dark translucent panels in the top-left and top-right corners, each with a short name, a green health bar and a blue magic bar; two small round icon buttons (pause, sound) at top center. No other text, no logos, no watermark.
```

## c-bram-a

原圖：`docs/art/raw/c-bram-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a stocky stone-fisted dock porter: tan skin, short spiky dark brown hair, yellow headband with trailing tails, orange sleeveless vest over a white undershirt, yellow cloth belt, wide navy pants, dark brown boots, and big grey rock-like gauntlets on both fists.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-bram-b

原圖：`docs/art/raw/c-bram-b.png`

參考圖：`docs/art/raw/c-bram-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a stocky stone-fisted dock porter: tan skin, short spiky dark brown hair, yellow headband with trailing tails, orange sleeveless vest over a white undershirt, yellow cloth belt, wide navy pants, dark brown boots, and big grey rock-like gauntlets on both fists.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-bram-c

原圖：`docs/art/raw/c-bram-c.png`

參考圖：`docs/art/raw/c-bram-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a stocky stone-fisted dock porter: tan skin, short spiky dark brown hair, yellow headband with trailing tails, orange sleeveless vest over a white undershirt, yellow cloth belt, wide navy pants, dark brown boots, and big grey rock-like gauntlets on both fists.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Ground Wave: kneels and slams both rock fists into the ground
2. special 1 release: Ground Wave: kneels and slams both rock fists into the ground
3. special 2 wind-up: Rock Uppercut: leaps upward with a rising uppercut
4. special 2 peak: Rock Uppercut: leaps upward with a rising uppercut
5. special 3 wind-up: Hammer Drop: raises both fists high then smashes them down in front
6. special 3 impact: Hammer Drop: raises both fists high then smashes them down in front
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-bram-d

原圖：`docs/art/raw/c-bram-d.png`

參考圖：`docs/art/raw/c-bram-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a stocky stone-fisted dock porter: tan skin, short spiky dark brown hair, yellow headband with trailing tails, orange sleeveless vest over a white undershirt, yellow cloth belt, wide navy pants, dark brown boots, and big grey rock-like gauntlets on both fists.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## c-eko-a

原圖：`docs/art/raw/c-eko-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a lighthouse-watch archer: light skin, brown hair tied in a short ponytail, yellow headband, green hooded tunic with a brown leather belt and quiver of arrows on the back, brown pants, tall brown boots, holding a small wooden short bow.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-eko-b

原圖：`docs/art/raw/c-eko-b.png`

參考圖：`docs/art/raw/c-eko-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a lighthouse-watch archer: light skin, brown hair tied in a short ponytail, yellow headband, green hooded tunic with a brown leather belt and quiver of arrows on the back, brown pants, tall brown boots, holding a small wooden short bow.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-eko-c

原圖：`docs/art/raw/c-eko-c.png`

參考圖：`docs/art/raw/c-eko-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a lighthouse-watch archer: light skin, brown hair tied in a short ponytail, yellow headband, green hooded tunic with a brown leather belt and quiver of arrows on the back, brown pants, tall brown boots, holding a small wooden short bow.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Rapid Arrow: draws the bow fully then releases an arrow
2. special 1 release: Rapid Arrow: draws the bow fully then releases an arrow
3. special 2 wind-up: Back-flip Kick: kicks upward while flipping backward
4. special 2 peak: Back-flip Kick: kicks upward while flipping backward
5. special 3 wind-up: Thunder Orb: holds the bow up and conjures a crackling orb
6. special 3 impact: Thunder Orb: holds the bow up and conjures a crackling orb
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-eko-d

原圖：`docs/art/raw/c-eko-d.png`

參考圖：`docs/art/raw/c-eko-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a lighthouse-watch archer: light skin, brown hair tied in a short ponytail, yellow headband, green hooded tunic with a brown leather belt and quiver of arrows on the back, brown pants, tall brown boots, holding a small wooden short bow.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## c-gunda-a

原圖：`docs/art/raw/c-gunda-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a huge boiler-room wrestler: dark brown skin, shaved head with a short black beard, red sleeveless top, thick grey pants, black boots, and heavy steel bracers covering both forearms.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-gunda-b

原圖：`docs/art/raw/c-gunda-b.png`

參考圖：`docs/art/raw/c-gunda-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a huge boiler-room wrestler: dark brown skin, shaved head with a short black beard, red sleeveless top, thick grey pants, black boots, and heavy steel bracers covering both forearms.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-gunda-c

原圖：`docs/art/raw/c-gunda-c.png`

參考圖：`docs/art/raw/c-gunda-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a huge boiler-room wrestler: dark brown skin, shaved head with a short black beard, red sleeveless top, thick grey pants, black boots, and heavy steel bracers covering both forearms.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Tackle Grab: lunges forward with both arms open to grab
2. special 1 release: Tackle Grab: lunges forward with both arms open to grab
3. special 2 wind-up: Sky Slam: jumps upward hugging an invisible opponent overhead
4. special 2 peak: Sky Slam: jumps upward hugging an invisible opponent overhead
5. special 3 wind-up: Quake Stomp: lifts one knee high and stomps the ground
6. special 3 impact: Quake Stomp: lifts one knee high and stomps the ground
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-gunda-d

原圖：`docs/art/raw/c-gunda-d.png`

參考圖：`docs/art/raw/c-gunda-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a huge boiler-room wrestler: dark brown skin, shaved head with a short black beard, red sleeveless top, thick grey pants, black boots, and heavy steel bracers covering both forearms.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## c-pell-a

原圖：`docs/art/raw/c-pell-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a greenhouse herbalist girl: light skin, long leaf-green ponytail with a small leaf hair clip, pink short-sleeved top, beige pants, green sash with a little herb pouch, light brown shoes, small leaves trailing from her sleeves.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-pell-b

原圖：`docs/art/raw/c-pell-b.png`

參考圖：`docs/art/raw/c-pell-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a greenhouse herbalist girl: light skin, long leaf-green ponytail with a small leaf hair clip, pink short-sleeved top, beige pants, green sash with a little herb pouch, light brown shoes, small leaves trailing from her sleeves.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-pell-c

原圖：`docs/art/raw/c-pell-c.png`

參考圖：`docs/art/raw/c-pell-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a greenhouse herbalist girl: light skin, long leaf-green ponytail with a small leaf hair clip, pink short-sleeved top, beige pants, green sash with a little herb pouch, light brown shoes, small leaves trailing from her sleeves.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Petal Dart: flicks a spinning flower petal forward
2. special 1 release: Petal Dart: flicks a spinning flower petal forward
3. special 2 wind-up: Vine Whirl: spins with a green vine whip sweeping upward
4. special 2 peak: Vine Whirl: spins with a green vine whip sweeping upward
5. special 3 wind-up: Sprout Heal: kneels with hands on the ground, glowing green sprouts rising
6. special 3 impact: Sprout Heal: kneels with hands on the ground, glowing green sprouts rising
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-pell-d

原圖：`docs/art/raw/c-pell-d.png`

參考圖：`docs/art/raw/c-pell-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a greenhouse herbalist girl: light skin, long leaf-green ponytail with a small leaf hair clip, pink short-sleeved top, beige pants, green sash with a little herb pouch, light brown shoes, small leaves trailing from her sleeves.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## c-suzu-a

原圖：`docs/art/raw/c-suzu-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is an agile rooftop runner girl: fair skin, very long dark purple high ponytail, teal cropped jacket, white baggy pants with teal stripe, pink scarf with long trailing ends, pink-and-black sneakers, fingerless dark gloves and a small brass wind-chime charm on her belt.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-suzu-b

原圖：`docs/art/raw/c-suzu-b.png`

參考圖：`docs/art/raw/c-suzu-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is an agile rooftop runner girl: fair skin, very long dark purple high ponytail, teal cropped jacket, white baggy pants with teal stripe, pink scarf with long trailing ends, pink-and-black sneakers, fingerless dark gloves and a small brass wind-chime charm on her belt.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-suzu-c

原圖：`docs/art/raw/c-suzu-c.png`

參考圖：`docs/art/raw/c-suzu-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is an agile rooftop runner girl: fair skin, very long dark purple high ponytail, teal cropped jacket, white baggy pants with teal stripe, pink scarf with long trailing ends, pink-and-black sneakers, fingerless dark gloves and a small brass wind-chime charm on her belt.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Star Wheel: whips her arm forward throwing a star-shaped blade
2. special 1 release: Star Wheel: whips her arm forward throwing a star-shaped blade
3. special 2 wind-up: Whirl Kick: spinning rising kick
4. special 2 peak: Whirl Kick: spinning rising kick
5. special 3 wind-up: Slide Kick: low sliding kick along the ground
6. special 3 impact: Slide Kick: low sliding kick along the ground
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-suzu-d

原圖：`docs/art/raw/c-suzu-d.png`

參考圖：`docs/art/raw/c-suzu-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is an agile rooftop runner girl: fair skin, very long dark purple high ponytail, teal cropped jacket, white baggy pants with teal stripe, pink scarf with long trailing ends, pink-and-black sneakers, fingerless dark gloves and a small brass wind-chime charm on her belt.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## c-tink-a

原圖：`docs/art/raw/c-tink-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a small clockwork-workshop apprentice girl: light skin, messy orange-red short pigtails, teal goggles pushed up on the forehead, white t-shirt, mustard-yellow overalls with a tool pouch, brown boots, holding a big steel wrench.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. idle stance, fists up, breathing in
2. idle stance, breathing out (body 1 pixel lower)
3. walk cycle frame 1: left leg forward
4. walk cycle frame 2: legs passing
5. walk cycle frame 3: right leg forward
6. walk cycle frame 4: legs passing
7. run cycle frame 1: leaning forward, long stride
8. run cycle frame 2: airborne mid-stride
9. run cycle frame 3: other leg long stride
10. run cycle frame 4: airborne mid-stride
11. jump rising: knees tucked, arms up
12. jump falling: legs extended down
13. guard: arms crossed in front of the face, braced
14. hurt: head snapped back, flinching
15. hurt hard: bent over from a body blow
16. knocked flying: body horizontal in mid-air, limbs flailing
```

## c-tink-b

原圖：`docs/art/raw/c-tink-b.png`

參考圖：`docs/art/raw/c-tink-a.png`

```text
Create one pixel-art sprite sheet image (4x4 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a small clockwork-workshop apprentice girl: light skin, messy orange-red short pigtails, teal goggles pushed up on the forehead, white t-shirt, mustard-yellow overalls with a tool pouch, brown boots, holding a big steel wrench.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 4 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. first punch wind-up
2. first punch extended (quick jab)
3. second punch wind-up
4. second punch extended (straight with other arm)
5. finishing strike wind-up
6. finishing strike fully extended (strongest hit)
7. running attack wind-up, leaning forward
8. running attack lunging forward, body low
9. jump kick in mid-air, leg extended forward
10. lying flat on the back on the ground
11. getting up: sitting up on one knee
12. getting up: almost standing
13. bending down to pick something up
14. holding a wooden crate overhead with both hands
15. throwing: arms swinging back with crate
16. throwing: arms forward after releasing (empty hands)
```

## c-tink-c

原圖：`docs/art/raw/c-tink-c.png`

參考圖：`docs/art/raw/c-tink-a.png`

```text
Create one pixel-art sprite sheet image (4x3 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a small clockwork-workshop apprentice girl: light skin, messy orange-red short pigtails, teal goggles pushed up on the forehead, white t-shirt, mustard-yellow overalls with a tool pouch, brown boots, holding a big steel wrench.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 4 columns and 3 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

Poses in order:
1. special 1 wind-up: Wind-up Mouse: crouches and releases a tiny clockwork mouse forward
2. special 1 release: Wind-up Mouse: crouches and releases a tiny clockwork mouse forward
3. special 2 wind-up: Spring Jump: springs upward from springs on her boot soles, wrench raised
4. special 2 peak: Spring Jump: springs upward from springs on her boot soles, wrench raised
5. special 3 wind-up: Gear Mine: kneels and plants a gear-shaped mine in front
6. special 3 impact: Gear Mine: kneels and plants a gear-shaped mine in front
7. victory pose 1: fist raised high, triumphant
8. victory pose 2: proud stance, grinning
9. walking while holding a wooden crate overhead (left leg forward)
10. walking while holding a wooden crate overhead (right leg forward)
11. charging power: crouched, fists clenched
12. dizzy: wobbling with eyes closed
```

## c-tink-d

原圖：`docs/art/raw/c-tink-d.png`

參考圖：`docs/art/raw/c-tink-a.png`

```text
Create one pixel-art sprite sheet image (3x2 grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.
The character is a small clockwork-workshop apprentice girl: light skin, messy orange-red short pigtails, teal goggles pushed up on the forehead, white t-shirt, mustard-yellow overalls with a tool pouch, brown boots, holding a big steel wrench.
The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.

Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: 3 columns and 2 rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell.

IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately.

Poses in order:
1. crouching low, reaching down to the floor with both EMPTY open hands
2. standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head
3. walking with both arms raised straight overhead, EMPTY open palms (left leg forward)
4. walking with both arms raised straight overhead, EMPTY open palms (right leg forward)
5. throw wind-up: both EMPTY hands pulled back behind the head, leaning back
6. throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward
```

## items

原圖：`docs/art/raw/items.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create one pixel-art item sheet image for an ORIGINAL 2.5D side-view pixel-art brawler, in the style of the attached reference. Strict grid of 4 columns x 3 rows, each object centred in its own cell with generous empty space, objects never touch, all drawn as chunky readable icons.
Row 1: 1. a grey fist-sized stone, 2. a small wooden crate with cross planks, 3. a wooden fighting staff lying horizontally, 4. a short knife lying horizontally with brown handle on the left and silver blade pointing right.
Row 2: 5. a white steamed bun with a pleated top, 6. a small round golden electric energy ball with sparks, 7. a spinning pale cyan wind disc (flat ring), 8. a thin arrow flying right with white fletching.
Row 3: 9. a round purple glowing magic orb, 10. a small clockwork wind-up toy mouse facing right with a key on its back, 11. a flat round red-lit landmine, 12. a pink cherry blossom petal swirl.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Every object has a 1-pixel dark plum outline (#1a1220).
- Everything that is not part of the described object is ONE flat solid magenta colour (#ff00ff). No gradients in the background, no shadows on the magenta, no frames.
```

## portraits

原圖：`docs/art/raw/portraits.png`

參考圖：`docs/art/raw/c-bram-a.png`、`docs/art/raw/c-tink-a.png`、`docs/art/raw/c-gunda-a.png`、`docs/art/raw/c-suzu-a.png`、`docs/art/raw/c-pell-a.png`、`docs/art/raw/c-eko-a.png`

```text
Create one pixel-art image: a 3x2 grid of six character portraits (head and shoulders, facing slightly right) for an ORIGINAL 2.5D beat-em-up game's character-select screen. Use the six attached reference sprite sheets for each character's look, outfit and colors; keep them recognisably the same characters.
Order (left to right, top row then bottom row):
1. Bram - stocky dock porter, tan skin, spiky dark brown hair, yellow headband, orange vest over white undershirt, grey rock gauntlet raised near the face.
2. Tink - small workshop apprentice girl, orange-red short pigtails, teal goggles on forehead, mustard-yellow overalls, steel wrench on shoulder.
3. Gunda - huge wrestler, dark brown skin, shaved head, short black beard, red sleeveless top, steel bracers.
4. Suzu - rooftop runner girl, very long dark purple high ponytail, teal cropped jacket, pink scarf.
5. Pell - greenhouse herbalist girl, long leaf-green ponytail with leaf clip, pink top, green sash.
6. Eko - lighthouse archer, brown short ponytail, yellow headband, green hooded tunic, bow over shoulder.
Art rules (follow exactly):
- Crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no gradients, no 3D look.
- 1-pixel dark plum outline (#1a1220). Warm key light from upper left, cool purple shading lower right, 2-3 shading steps per material.
- Each portrait sits in its own equal cell, centered, bust cut off at the same chest height at the bottom edge of the cell, heads at the same size and height.
- Background of the whole image is ONE flat solid magenta (#ff00ff). No frames, no borders, no text, no names, no numbers, no grid lines.
- Confident, friendly expressions. Original designs; do not imitate any existing game.
```

## props

原圖：`docs/art/raw/props.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create one pixel-art prop sheet image for an ORIGINAL 2.5D side-view pixel-art brawler, in the style of the attached reference. 2 columns x 3 rows grid, each object centred in its cell with generous empty space, objects never touch.
1. A suspended wooden lift platform: a long flat rectangular plank platform seen from a slight 3/4 top-down angle (wide, about 4 times wider than tall), iron brackets at both ends, two ropes going straight up from each end out of the cell.
2. A thick coil of rope with an iron hook.
3. A rectangular iron floor grate (steam vent) seen from a slight 3/4 top-down angle, about 3 times wider than tall, dark iron bars, cold and dark.
4. The SAME floor grate, but glowing hot: red-orange light shining up between the bars, amber warning lights blinking at both ends.
5. A puff of white and pale peach steam cloud, chunky pixel shapes.
6. A tall puff of steam rising in a column, white to pale orange.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Every object has a 1-pixel dark plum outline (#1a1220).
- Everything that is not part of the described object is ONE flat solid magenta colour (#ff00ff). No gradients in the background, no shadows on the magenta, no frames.
```

## s-cliff-far

原圖：`docs/art/raw/s-cliff-far.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the FAR background layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Storm Cliffs". Straight side view.
Content: a stormy night sky in horizontal pixel bands of dark navy and slate blue (#141a2e, #1f2a44, #2f3f5c, #4d6079), heavy layered pixel clouds, a pale moon half hidden by clouds, two or three jagged pixel lightning bolts in the distance. Far blue-grey mountain peaks along a line at 55% height. Below that, the bottom 45% is a deep misty canyon: layers of fog in dark blue, fading into near black (#0b0f1c) at the very bottom, with faint distant rock spires. The left and right edges should look similar so the strip can repeat.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- The whole image is one continuous opaque landscape painting that reaches every edge.
```

## s-cliff-floor

原圖：`docs/art/raw/s-cliff-floor.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the near rock LEDGE floor of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Storm Cliffs", seen from a slight 3/4 top-down angle like the attached reference.
Content: the top 45% of the image is flat solid magenta (#ff00ff). The bottom 55% is a wide flat stone cliff top that reaches the left and right edges: cracked grey stone slabs (#5f5a52, #4b4741, highlights #7d776c), small pebbles and tufts of grass, a thin bright top edge. The bottom 15% is the rough dark rock face of the cliff dropping away (#3a3631) with jagged lower edge. The texture must tile horizontally (left and right edges match). No objects on the ledge.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything above the ledge is ONE flat solid magenta colour (#ff00ff).
```

## s-cliff-mid

原圖：`docs/art/raw/s-cliff-mid.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the MIDDLE parallax layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Storm Cliffs". Straight side view.
Content: one long continuous row of tall jagged rock cliffs and stone pillars spanning the ENTIRE width from edge to edge, in cool grey-blue stone (#26324a, #34445f, #5f5a52) with mossy ledges, a few wooden scaffold towers with hanging lanterns and a broken rope bridge between two pillars. The cliffs rise from the bottom edge of the image (they continue down out of frame) up to between 30% and 60% of the image height. Above the cliffs is magenta.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything that is not part of the described object is ONE flat solid magenta colour (#ff00ff). No gradients in the background, no shadows on the magenta, no frames.
```

## s-foundry-far

原圖：`docs/art/raw/s-foundry-far.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the FAR background layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Iron Foundry". Straight side view, the inside of a huge old factory hall.
Content: a dark hall in deep maroon and soot brown bands (#1a0f12, #2a1418, #3d1b1c, #5a2620), tall arched brick windows glowing faintly orange, huge furnace mouths with bright orange-yellow molten glow (#ff8a3d, #ff9b54), smoke stacks, hanging chains, drifting sparks. The floor line of the hall is at 62% of the image height; the bottom 38% is dark soot-brown floor fading to near black. The left and right edges should look similar so the strip can repeat.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- The whole image is one continuous opaque landscape painting that reaches every edge.
```

## s-foundry-floor

原圖：`docs/art/raw/s-foundry-floor.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the near FLOOR of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Iron Foundry", seen from a slight 3/4 top-down angle like the attached reference.
Content: the top 45% of the image is flat solid magenta (#ff00ff). The bottom 55% is a wide riveted steel plate factory floor that reaches the left and right edges: grey-violet steel plates (#4a4650, #3a3640, highlights #6a6672) with rivets, diamond tread pattern patches, a few oil stains and a thin yellow-black hazard stripe along the top edge. The bottom 15% is the dark front edge of the floor (#211c24). The texture must tile horizontally (left and right edges match). No objects on the floor.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything above the floor is ONE flat solid magenta colour (#ff00ff).
```

## s-foundry-mid

原圖：`docs/art/raw/s-foundry-mid.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the MIDDLE parallax layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Iron Foundry". Straight side view.
Content: one long continuous row of industrial machinery spanning the ENTIRE width from edge to edge: big riveted iron boilers, pipes and valves, a crucible pouring a thin stream of molten metal, gear wheels, catwalk railings, pressure gauges, in dark iron grey and rust (#2b1a1c, #4a4650, #6a6672, #974c30) with orange glow from the left. The bottom of every machine stands on one perfectly straight horizontal line at 75% of the image height; below that line is magenta. The top quarter is mostly magenta except pipes and chimneys.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything that is not part of the described object is ONE flat solid magenta colour (#ff00ff). No gradients in the background, no shadows on the magenta, no frames.
```

## s-pier-far

原圖：`docs/art/raw/s-pier-far.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the FAR background layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Sunset Pier". Straight side view, no floor in the foreground.
Content: a sky in horizontal pixel bands from deep dusk purple at the top (#2b1d3f, #57305a) through coral (#a24f5e) and orange (#e9875a) to pale gold (#f6c376) near the horizon, a few long flat pixel clouds, a large setting sun on the right half resting on the horizon. The horizon line sits at 62% of the image height. Below it, calm deep harbor water (#1d2f4a, #243a5a) fills the bottom 38% with short orange sun-reflection streaks. Along the horizon, very distant low silhouettes of hills and a lighthouse in muted purple. The left and right edges should look similar so the strip can repeat.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- The whole image is one continuous opaque landscape painting that reaches every edge.
```

## s-pier-floor

原圖：`docs/art/raw/s-pier-floor.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the near FLOOR of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Sunset Pier", seen from a slight 3/4 top-down angle like the attached reference.
Content: the top 45% of the image is flat solid magenta (#ff00ff). The bottom 55% is a wide wooden boardwalk deck that reaches the left and right edges: planks run left to right (#7a4f35, #5b3826, highlights #8f6243), with staggered plank seams, nail dots and a few knots, a thin bright top edge where the deck meets the background. The bottom 15% is the dark front beam of the pier and deep harbor water under it with wooden piles. The deck texture must tile horizontally (left and right edges match). No railing, no objects on the deck.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything above the deck is ONE flat solid magenta colour (#ff00ff).
```

## s-pier-mid

原圖：`docs/art/raw/s-pier-mid.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a wide 3:2 landscape image: the MIDDLE parallax layer of an ORIGINAL 2.5D side-view pixel-art brawler stage called "Sunset Pier". Straight side view.
Content: one long continuous row of harbor buildings spanning the ENTIRE width from the left edge to the right edge: three tall dock cranes, warehouses with rows of warm lit windows, stacked shipping containers, water towers, a small boat at a jetty. All in dusk-purple silhouettes (#33263f, #2a1f38, #4c3869) lit with orange rim light from the left. The bottom of every structure stands on one perfectly straight horizontal line at 75% of the image height; below that line is magenta. The top quarter is mostly magenta except crane tops.

Art rules (follow exactly):
- Match the attached style reference image: crisp chunky pixel art, every art pixel the same size, no blur, no anti-aliasing, no smooth gradients, no 3D render look. Banded flat colours only.
- Warm key light from the upper left, cool purple shadows on the lower right, 2-3 shading steps per material.
- No characters, no people, no animals, no text, no numbers, no logos, no HUD, no watermark.
- Everything that is not part of the described object is ONE flat solid magenta colour (#ff00ff). No gradients in the background, no shadows on the magenta, no frames.
```

## ui-cover

原圖：`docs/art/raw/ui-cover.png`

參考圖：`docs/art/raw/00-style-target.png`、`docs/art/raw/portraits.png`

```text
Create a 3:2 landscape image (shown at 960x640): the GAME CARD COVER ART for an ORIGINAL 2.5D pixel-art brawler. Match the attached style target and character reference exactly (same pixel size, palette, outline and lighting).

Art rules (follow exactly):
- Crisp pixel art, chunky uniform pixel grid. No blur, no anti-aliasing, no painterly gradients, no 3D look.
- 1-pixel dark plum outline (#1a1220) on every character and prop. Warm sunset key light from the upper left, cool purple shadows lower right.
- Palette: dusk purples (#2b1d3f, #57305a), sunset coral and orange (#a24f5e, #e9875a, #f6c376), wood browns (#7a4f35, #5b3826), harbor blues (#1d2f4a, #243a5a).

Composition: an action moment on the sunset harbor boardwalk. In the center, the stocky stone-gauntlet brawler (yellow headband, orange vest) and the agile purple-ponytail girl (teal jacket, pink scarf) clash mid-air, his rock fist meeting her flying kick, with a big white-and-gold pixel impact burst between them. Behind them, the big iron-armed wrestler charges in from the right and the small orange-haired tinkerer throws a wooden crate from the left. A steamed bun and a stone fly through the air. Sunset sky and cranes in the background. The top 30% of the image is mostly sky so a title can sit there.

No text, no letters, no logo, no UI, no watermark.
```

## ui-logo

原圖：`docs/art/raw/ui-logo.png`

參考圖：`docs/art/raw/00-style-target.png`

```text
Create a 3:1 wide landscape image: an ORIGINAL pixel-art game LOGO that reads exactly "PIXEL BRAWL" (two words, in that spelling, all capitals, on one line). Match the pixel style of the attached style target.

Logo rules (follow exactly):
- Chunky bold pixel letters with a uniform pixel grid, no anti-aliasing, no blur.
- Letter fill: vertical gradient in 3 hard pixel steps from warm gold (#f6c376) at the top to orange (#e9875a) to coral (#a24f5e) at the bottom.
- A 2-pixel dark plum outline (#1a1220) around every letter, plus a 4-pixel deep purple (#2b1d3f) drop extrusion toward the lower right.
- A small white pixel spark burst behind the letter "B", and a thin orange speed-line streak under the words.
- The letters must be clearly legible and spelled exactly P-I-X-E-L B-R-A-W-L.

Background: perfectly flat pure magenta (#ff00ff) everywhere around the logo, with no shadows, no gradient and no texture, so it can be keyed out. The logo fills about 85% of the width and is centered. No other text, no watermark.
```

## ui-title

原圖：`docs/art/raw/ui-title.png`

參考圖：`docs/art/raw/00-style-target.png`、`docs/art/raw/portraits.png`

```text
Create a 16:9 landscape image (shown at 1440x810): the TITLE SCREEN BACKGROUND for an ORIGINAL 2.5D pixel-art brawler. It must match the attached style target exactly (same pixel size, palette, outline and lighting).

Art rules (follow exactly):
- Crisp pixel art, chunky uniform pixel grid (one art pixel = about 3 screen pixels). No blur, no anti-aliasing, no painterly gradients, no 3D look.
- Characters have a 1-pixel dark plum outline (#1a1220). Single warm sunset key light from the upper left, cool purple shadows lower right, 2-3 shading steps per material.
- Palette: dusk purples (#2b1d3f, #57305a), sunset coral and orange (#a24f5e, #e9875a, #f6c376), wood browns (#7a4f35, #5b3826), harbor blues (#1d2f4a, #243a5a).

Composition: a dramatic low-angle view of the wooden harbor pier at sunset. A huge setting sun and banded purple-to-orange sky fill the upper half; silhouetted cranes and warehouses on the horizon. The six original fighters from the attached reference stand together in a heroic group on the boardwalk in the lower right half, facing slightly left: the stone-gauntlet brawler with yellow headband in front, the purple-ponytail girl with teal jacket, the big iron-armed wrestler, the small orange-haired tinkerer with goggles, plus two more fighters in matching style. The LEFT 45% of the image is calm open sky and sea with no characters and no detail clutter, because a logo and menu will be placed there. Darker vignette at the bottom edge.

No text, no letters, no logo, no UI, no watermark.
```

