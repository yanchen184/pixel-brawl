"""Turns the Codex prop and item sheets into one small atlas.

docs/art/raw/props.png is a 2x3 grid (lift, rope coil, cold vent, hot vent, steam puff, steam
column); docs/art/raw/items.png is a 4x3 grid (five items, seven projectiles). Each object is
cut by connected components, scaled to fit its world-size box, quantized to the shared palette
and packed.

Output: public/art/props.png and public/art/props.json.
Usage: python scripts/art/build_props.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image

from build_fighters import cut_cells, downscale, pack, quantize
from build_stages import ART_SCALE, OUT, RAW, load_palette

def flat_magenta(rgb: np.ndarray) -> np.ndarray:
    """Only the near-pure key colour: the orb and petals are purple and pink themselves."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    return (np.minimum(r, b) > 225) & (g < 60) & (np.abs(r - b) < 40)


# name -> (sheet, cols, rows, cell, max world width, max world height)
OBJECTS: dict[str, tuple[str, int, int, int, int, int]] = {
    "lift": ("props", 2, 3, 0, 80, 30),
    "coil": ("props", 2, 3, 1, 20, 20),
    "ventCold": ("props", 2, 3, 2, 60, 30),
    "ventHot": ("props", 2, 3, 3, 60, 30),
    "steamPuff": ("props", 2, 3, 4, 26, 20),
    "steamColumn": ("props", 2, 3, 5, 30, 56),
    "rock": ("items", 4, 3, 0, 12, 10),
    "crate": ("items", 4, 3, 1, 15, 15),
    "stick": ("items", 4, 3, 2, 20, 7),
    "knife": ("items", 4, 3, 3, 16, 6),
    "bun": ("items", 4, 3, 4, 13, 10),
    "shock": ("items", 4, 3, 5, 10, 10),
    "disc": ("items", 4, 3, 6, 11, 11),
    "arrow": ("items", 4, 3, 7, 14, 5),
    "orb": ("items", 4, 3, 8, 11, 11),
    "mouse": ("items", 4, 3, 9, 11, 8),
    "mine": ("items", 4, 3, 10, 10, 6),
    "petal": ("items", 4, 3, 11, 11, 11),
}


def drop_rope_rows(img: Image.Image) -> Image.Image:
    """Cuts thin rows off the top (the lift's ropes) so only the platform is left."""
    alpha = np.asarray(img)[..., 3] > 0
    widths = alpha.sum(axis=1)
    solid = np.nonzero(widths >= img.width * 0.5)[0]
    return img.crop((0, int(solid[0]), img.width, img.height)) if solid.size else img


def main() -> None:
    palette = load_palette()
    sheets: dict[tuple[str, int, int], dict[int, Image.Image]] = {}
    names: list[str] = []
    frames: list[Image.Image] = []
    for name, (sheet, cols, rows, cell, mw, mh) in OBJECTS.items():
        key = (sheet, cols, rows)
        if key not in sheets:
            sheets[key] = cut_cells(RAW / f"{sheet}.png", cols, rows, flat_magenta)
        cells = sheets[key]
        if cell not in cells:
            raise SystemExit(f"{name}: nothing found in {sheet} cell {cell}")
        img = cells[cell]
        if name == "lift":
            img = drop_rope_rows(img)
        k = min(mw * ART_SCALE / img.width, mh * ART_SCALE / img.height)
        frames.append(quantize(downscale(img, k), palette))
        names.append(name)
    pos, height = pack(frames, width=256)
    atlas = Image.new("RGBA", (256, height))
    meta: dict[str, dict[str, int]] = {}
    for name, f, (x, y) in zip(names, frames, pos):
        atlas.alpha_composite(f, (x, y))
        meta[name] = {"x": x, "y": y, "w": f.width, "h": f.height}
        print(f"{name}: {f.size}")
    atlas.save(OUT / "props.png", optimize=True)
    (OUT / "props.json").write_text(json.dumps({"scale": 1 / ART_SCALE, "frames": meta}, indent=1) + "\n")


if __name__ == "__main__":
    main()
