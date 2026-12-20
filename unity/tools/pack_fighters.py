"""Packs the fighters used by the Unity slice from the TS atlas into Assets/Art/Fighters.

Usage: python unity/tools/pack_fighters.py
Reads public/art/fighters.{png,json}; writes fighters.png (RGBA) and fighters.json
(rects in Unity's bottom-left texture space plus pivot in pixels).
For looping animations the anchor is moved so the head's horizontal centre is the same in every frame.
"""
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "unity/Assets/Art/Fighters"
SHEETS = ["bram-0", "bram-1", "suzu-0", "suzu-1"]
ANIMS = ["idle", "walk", "run", "jump", "punchA", "punchB", "kick", "airKick", "hurt", "fall", "down", "getup", "victory"]
HEAD_LOCKED = {"idle", "walk", "run"}
HEAD_ROWS = 6
ATLAS_WIDTH = 512
PAD = 1


def head_x(img, f):
    crop = img.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
    alpha = crop.getchannel("A").load()
    w, h = crop.size
    top = next(y for y in range(h) if any(alpha[x, y] for x in range(w)))
    xs = [x for y in range(top, min(h, top + HEAD_ROWS)) for x in range(w) if alpha[x, y]]
    return sum(xs) / len(xs)


def main():
    data = json.loads((ROOT / "public/art/fighters.json").read_text(encoding="utf-8"))
    src = Image.open(ROOT / "public/art/fighters.png").convert("RGBA")
    frames = data["frames"]

    anchors = {}
    for sheet in SHEETS:
        for anim in ANIMS:
            idxs = data["sheets"][sheet][anim]
            if anim in HEAD_LOCKED:
                heads = {i: head_x(src, frames[i]) for i in idxs}
                mean = sum(heads[i] - frames[i]["ax"] for i in idxs) / len(idxs)
                for i in idxs:
                    anchors[(sheet, i)] = round(heads[i] - mean)
            else:
                for i in idxs:
                    anchors[(sheet, i)] = frames[i]["ax"]

    unique = sorted({i for sheet in SHEETS for anim in ANIMS for i in data["sheets"][sheet][anim]},
                    key=lambda i: -frames[i]["h"])
    placed, x, y, shelf = {}, PAD, PAD, 0
    for i in unique:
        f = frames[i]
        if x + f["w"] + PAD > ATLAS_WIDTH:
            x, y, shelf = PAD, y + shelf + PAD, 0
        placed[i] = (x, y)
        x += f["w"] + PAD
        shelf = max(shelf, f["h"])
    height = 1 << (y + shelf + PAD - 1).bit_length()
    atlas = Image.new("RGBA", (ATLAS_WIDTH, height), (0, 0, 0, 0))
    for i, (px, py) in placed.items():
        f = frames[i]
        atlas.paste(src.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"])), (px, py))

    out = {"clips": []}
    for sheet in SHEETS:
        for anim in ANIMS:
            cells = []
            for i in data["sheets"][sheet][anim]:
                f = frames[i]
                px, py = placed[i]
                cells.append({
                    "x": px, "y": height - py - f["h"], "w": f["w"], "h": f["h"],
                    "pivotX": anchors[(sheet, i)], "pivotY": f["h"] - f["ay"],
                })
            out["clips"].append({"sheet": sheet, "anim": anim, "fps": data["fps"].get(anim, 0), "frames": cells})

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_DIR / "fighters.png", optimize=True)
    (OUT_DIR / "fighters.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(f"atlas {ATLAS_WIDTH}x{height}, {len(unique)} frames")


if __name__ == "__main__":
    main()
