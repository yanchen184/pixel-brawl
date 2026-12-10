"""Rebuilds docs/art/codex-prompts.md from docs/art/prompts/*.txt."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROMPTS = ROOT / "docs" / "art" / "prompts"
OUT = ROOT / "docs" / "art" / "codex-prompts.md"

HEADER = """# Codex 生圖 prompt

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

"""


def main() -> None:
    parts = [HEADER]
    for path in sorted(PROMPTS.glob("*.txt")):
        refs = path.with_suffix(".refs")
        parts.append(f"## {path.stem}\n\n")
        parts.append(f"原圖：`docs/art/raw/{path.stem}.png`\n\n")
        if refs.exists():
            parts.append("參考圖：" + "、".join(f"`{r}`" for r in refs.read_text(encoding="utf-8").split()) + "\n\n")
        parts.append("```text\n" + path.read_text(encoding="utf-8").strip() + "\n```\n\n")
    OUT.write_text("".join(parts), encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
