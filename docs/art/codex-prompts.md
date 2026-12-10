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

