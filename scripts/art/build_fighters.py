"""Turns the Codex pose sheets in docs/art/raw/c-<char>-<sheet>.png into the fighter atlas.

Steps: remove the magenta background, cut poses by connected components, put each pose in
its grid cell, scale to the character's target height, align the feet to a shared anchor,
build a second colour variant, quantize everything to one palette and pack one atlas.

Output: public/art/fighters.png, public/art/fighters.json, public/art/palette.json.
Usage: python scripts/art/build_fighters.py [--preview DIR]
"""
from __future__ import annotations

import argparse
import colorsys
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "docs" / "art" / "raw"
OUT = ROOT / "public" / "art"

GRIDS = {"a": (4, 4), "b": (4, 4), "c": (4, 3), "d": (3, 2)}

# Animation name -> list of (sheet, cell index). Order matches the game's anim rows.
ANIMS: dict[str, list[tuple[str, int]]] = {
    "idle": [("a", 0), ("a", 1)],
    "walk": [("a", 2), ("a", 3), ("a", 4), ("a", 5)],
    "run": [("a", 6), ("a", 7), ("a", 8), ("a", 9)],
    "jump": [("a", 10), ("a", 11)],
    "guard": [("a", 12)],
    "hurt": [("a", 13), ("a", 14)],
    "fall": [("a", 15)],
    "punchA": [("b", 0), ("b", 1), ("b", 0)],
    "punchB": [("b", 2), ("b", 3), ("b", 2)],
    "kick": [("b", 4), ("b", 5), ("b", 4)],
    "dash": [("b", 6), ("b", 7)],
    "airKick": [("b", 8)],
    "down": [("b", 9)],
    "getup": [("b", 10), ("b", 11)],
    "pickup": [("d", 0)],
    "carry": [("d", 1)],
    "carryWalk": [("d", 2), ("d", 1), ("d", 3), ("d", 1)],
    "throw": [("d", 4), ("d", 5)],
    "spForward": [("c", 0), ("c", 1)],
    "spUp": [("c", 2), ("c", 3)],
    "spDown": [("c", 4), ("c", 5)],
    "victory": [("c", 6), ("c", 7)],
}
FPS = {"idle": 3, "walk": 8, "run": 12, "carryWalk": 8, "hurt": 0, "victory": 3}

CHARS = ["bram", "suzu", "eko", "gunda", "tink", "pell"]
# Standing height in atlas pixels (the game draws the atlas at half size).
ARMS_UP = 1.28
TARGET_H = {"bram": 76, "suzu": 70, "eko": 70, "gunda": 84, "tink": 62, "pell": 70}
# Hue shift (degrees) for the second colour variant.
VARIANT_SHIFT = {"bram": 150, "suzu": 120, "eko": 160, "gunda": 200, "tink": 140, "pell": 170}

PALETTE_SIZE = 64
OUTLINE = (0x1A, 0x12, 0x20)
MIN_AREA = 150


def background_mask(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lo = np.minimum(r, b)
    magenta = (lo > 120) & (g < lo * 0.62) & (np.abs(r - b) < 90)
    return magenta


def cut_cells(path: Path, cols: int, rows: int, mask=background_mask) -> dict[int, Image.Image]:
    im = Image.open(path).convert("RGB")
    rgb = np.asarray(im)
    fg = ~mask(rgb)
    fg = ndimage.binary_opening(fg, iterations=1)
    merged = ndimage.binary_dilation(fg, iterations=6)
    labels, n = ndimage.label(merged)
    h, w = fg.shape
    cells: dict[int, np.ndarray] = {}
    for i, sl in enumerate(ndimage.find_objects(labels), start=1):
        comp = (labels[sl] == i) & fg[sl]
        if comp.sum() < MIN_AREA:
            continue
        cy, cx = ndimage.center_of_mass(comp)
        cy += sl[0].start
        cx += sl[1].start
        cell = int(cy // (h / rows)) * cols + int(cx // (w / cols))
        full = cells.setdefault(cell, np.zeros_like(fg))
        full[sl] |= comp
    out: dict[int, Image.Image] = {}
    for cell, mask in cells.items():
        ys, xs = np.nonzero(mask)
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        rgba = np.dstack([rgb, (mask * 255).astype(np.uint8)])[box[1]:box[3], box[0]:box[2]]
        out[cell] = Image.fromarray(rgba, "RGBA")
    return out


def downscale(img: Image.Image, scale: float) -> Image.Image:
    w = max(1, round(img.width * scale))
    h = max(1, round(img.height * scale))
    small = img.convert("RGBa").resize((w, h), Image.Resampling.BOX).convert("RGBA")
    a = np.asarray(small).copy()
    a[..., 3] = np.where(a[..., 3] >= 110, 255, 0)
    return Image.fromarray(a, "RGBA")


def foot_x(img: Image.Image) -> float:
    alpha = np.asarray(img)[..., 3] > 0
    band = alpha[int(alpha.shape[0] * 0.75):]
    xs = np.nonzero(band)[1]
    return float(xs.mean()) if xs.size else img.width / 2


def is_skin(h: float, s: float, v: float) -> bool:
    return (h < 50 / 360 or h > 345 / 360) and 0.15 < s < 0.62 and v > 0.45


def shift_variant(img: Image.Image, degrees: int) -> Image.Image:
    a = np.asarray(img).copy()
    flat = a.reshape(-1, 4)
    cache: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    for idx in np.nonzero(flat[:, 3])[0]:
        key = tuple(int(c) for c in flat[idx, :3])
        if key not in cache:
            h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in key))
            if s < 0.28 or v < 0.18 or is_skin(h, s, v):
                cache[key] = key
            else:
                r, g, b = colorsys.hsv_to_rgb((h + degrees / 360) % 1, s, v)
                cache[key] = (round(r * 255), round(g * 255), round(b * 255))
        flat[idx, :3] = cache[key]
    return Image.fromarray(a, "RGBA")


def build_palette(frames: list[Image.Image]) -> list[tuple[int, int, int]]:
    pixels = [np.asarray(f)[..., :3][np.asarray(f)[..., 3] > 0] for f in frames]
    allpx = np.concatenate(pixels)
    strip = Image.fromarray(allpx.reshape(1, -1, 3), "RGB")
    q = strip.quantize(colors=PALETTE_SIZE - 1, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = q.getpalette()[: (PALETTE_SIZE - 1) * 3]
    colors = [tuple(pal[i:i + 3]) for i in range(0, len(pal), 3)]
    colors = [c for c in colors if sum(abs(x - y) for x, y in zip(c, OUTLINE)) > 30]
    return [OUTLINE] + colors


def quantize(img: Image.Image, palette: list[tuple[int, int, int]]) -> Image.Image:
    a = np.asarray(img).copy()
    pal = np.array(palette, dtype=int)
    mask = a[..., 3] > 0
    px = a[..., :3][mask].astype(int)
    d = ((px[:, None, :] - pal[None, :, :]) ** 2).sum(axis=2)
    a[..., :3][mask] = pal[d.argmin(axis=1)].astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def pack(frames: list[Image.Image], width: int = 1024) -> tuple[list[tuple[int, int]], int]:
    order = sorted(range(len(frames)), key=lambda i: -frames[i].height)
    pos: list[tuple[int, int]] = [(0, 0)] * len(frames)
    x = y = shelf = 0
    for i in order:
        f = frames[i]
        if x + f.width > width:
            x, y, shelf = 0, y + shelf + 1, 0
        pos[i] = (x, y)
        x += f.width + 1
        shelf = max(shelf, f.height)
    return pos, y + shelf


def load_char(char: str) -> dict[tuple[str, int], Image.Image] | None:
    cells: dict[tuple[str, int], Image.Image] = {}
    for sheet, (cols, rows) in GRIDS.items():
        path = RAW / f"c-{char}-{sheet}.png"
        if not path.exists():
            return None
        for cell, img in cut_cells(path, cols, rows).items():
            cells[(sheet, cell)] = img
    needed = {ref for refs in ANIMS.values() for ref in refs}
    missing = needed - cells.keys()
    if missing:
        raise SystemExit(f"{char}: poses not found in cells {sorted(missing)}")
    return cells


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", type=Path, help="also write an upscaled contact sheet per character here")
    ap.add_argument("--only", nargs="*", help="characters to build (default: all)")
    args = ap.parse_args()

    chars = args.only or CHARS
    # (char, variant, ref) -> (image, anchor x, anchor y)
    poses: dict[tuple[str, int, tuple[str, int]], tuple[Image.Image, int, int]] = {}
    for char in chars:
        cells = load_char(char)
        if cells is None:
            raise SystemExit(f"{char}: raw sheets missing")
        scale = TARGET_H[char] / cells[("a", 0)].height
        # Sheet d is drawn larger; its arms-overhead stand (d1) is scaled to ARMS_UP x standing height.
        scale_d = TARGET_H[char] * ARMS_UP / cells[("d", 1)].height
        for ref in sorted({r for refs in ANIMS.values() for r in refs}):
            small = downscale(cells[ref], scale_d if ref[0] == "d" else scale)
            ax, ay = round(foot_x(small)), small.height
            poses[(char, 0, ref)] = (small, ax, ay)
            poses[(char, 1, ref)] = (shift_variant(small, VARIANT_SHIFT[char]), ax, ay)

    keys = list(poses)
    palette = build_palette([poses[k][0] for k in keys])
    images = [quantize(poses[k][0], palette) for k in keys]
    pos, height = pack(images)

    atlas = Image.new("RGBA", (1024, height), (0, 0, 0, 0))
    for img, p in zip(images, pos):
        atlas.paste(img, p)
    OUT.mkdir(parents=True, exist_ok=True)
    indexed = atlas.quantize(colors=len(palette) + 1, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    indexed.save(OUT / "fighters.png", optimize=True)

    frame_index = {k: i for i, k in enumerate(keys)}
    frames = [
        {"x": p[0], "y": p[1], "w": img.width, "h": img.height, "ax": poses[k][1], "ay": poses[k][2]}
        for k, img, p in zip(keys, images, pos)
    ]
    sheets = {
        f"{char}-{v}": {name: [frame_index[(char, v, ref)] for ref in refs] for name, refs in ANIMS.items()}
        for char in chars
        for v in (0, 1)
    }
    manifest = {"scale": 0.5, "fps": FPS, "frames": frames, "sheets": sheets}
    (OUT / "fighters.json").write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
    (OUT / "palette.json").write_text(
        json.dumps(["#%02x%02x%02x" % c for c in palette], indent=0), encoding="utf-8"
    )
    print(f"atlas 1024x{height}, {len(frames)} frames, palette {len(palette)}")

    if args.preview:
        args.preview.mkdir(parents=True, exist_ok=True)
        for char in chars:
            for v in (0, 1):
                cell_w, cell_h = 120, 110
                names = list(ANIMS)
                sheet = Image.new("RGBA", (cell_w * 4, cell_h * len(names)), (60, 70, 90, 255))
                for row, name in enumerate(names):
                    for col, fi in enumerate(sheets[f"{char}-{v}"][name][:4]):
                        f = frames[fi]
                        img = images[fi]
                        sheet.alpha_composite(img, (col * cell_w + 60 - f["ax"], row * cell_h + 100 - f["ay"]))
                sheet = sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.NEAREST)
                sheet.save(args.preview / f"{char}-{v}.png")


if __name__ == "__main__":
    main()
