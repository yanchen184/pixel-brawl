"""Prints per-frame head/foot offsets relative to each frame's anchor for the packed fighters."""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SHEETS = sys.argv[1:] or ["bram-0", "suzu-0"]
ANIMS = ["idle", "walk", "run", "jump", "punchA", "punchB", "kick", "airKick", "hurt", "fall", "down", "getup", "victory"]
HEAD_ROWS = 6


def head_and_feet(img, f):
    crop = img.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
    alpha = crop.getchannel("A").load()
    w, h = crop.size
    rows = [[x for x in range(w) if alpha[x, y] > 0] for y in range(h)]
    top = next(y for y in range(h) if rows[y])
    head = [x for y in range(top, min(h, top + HEAD_ROWS)) for x in rows[y]]
    bottom = max(y for y in range(h) if rows[y])
    feet = rows[bottom]
    return (sum(head) / len(head) - f["ax"], top - f["ay"], min(feet) - f["ax"], max(feet) - f["ax"], bottom - f["ay"])


def main():
    data = json.loads((ROOT / "public/art/fighters.json").read_text(encoding="utf-8"))
    img = Image.open(ROOT / "public/art/fighters.png").convert("RGBA")
    for sheet in SHEETS:
        print(f"== {sheet}")
        for anim in ANIMS:
            cells = []
            for idx in data["sheets"][sheet][anim]:
                hx, hy, fl, fr, fb = head_and_feet(img, data["frames"][idx])
                cells.append(f"#{idx} head({hx:+.1f},{hy:+d}) feet[{fl:+d}..{fr:+d}] y{fb:+d}")
            print(f"  {anim:8s} " + " | ".join(cells))


if __name__ == "__main__":
    main()
