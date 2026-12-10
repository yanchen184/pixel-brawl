"""Turns the Codex stage paintings in docs/art/raw/s-<stage>-<layer>.png into parallax layers.

Each stage has three layers:
  far   - opaque sky painting, cropped to the layer size (bottom aligned).
  mid   - magenta-keyed skyline, scaled to a target height and mirror-tiled along a base line.
  floor - magenta-keyed floor band, scaled to cover the walkable floor and mirror-tiled.
          On stages with gaps (cliff) the floor is only kept inside the floor spans.

All layers are quantized to public/art/palette.json, the palette the fighters use.
Layers are stored at ART_SCALE times world size and drawn at world size.

Output: public/art/stages/<stage>-<layer>.png and public/art/stages.json.
Usage: python scripts/art/build_stages.py [--preview DIR]
"""
from __future__ import annotations

import argparse
import json
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

from build_fighters import background_mask, quantize

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "docs" / "art" / "raw"
OUT = ROOT / "public" / "art"

# Mirrors src/render/view.ts and src/logic/data/stages.ts.
VIEW_W, VIEW_H = 480, 270
STAGE_WIDTH = 960
FLOOR_TOP = 168
ART_SCALE = 2


@dataclass(frozen=True)
class StageSpec:
    far_factor: float
    mid_factor: float
    mid_height: int  # world px from the base line to the tallest structure
    mid_base: int  # world y of the skyline's base line
    floor_spans: tuple[tuple[int, int], ...] = ((0, STAGE_WIDTH),)
    floor_top: int = FLOOR_TOP - 4  # world y where the floor band starts


STAGES: dict[str, StageSpec] = {
    "pier": StageSpec(far_factor=0.25, mid_factor=0.55, mid_height=96, mid_base=164),
    "cliff": StageSpec(
        far_factor=0.2, mid_factor=0.5, mid_height=110, mid_base=176,
        floor_spans=((40, 400), (560, 920)),
    ),
    "foundry": StageSpec(far_factor=0.2, mid_factor=0.5, mid_height=110, mid_base=164),
}


def layer_width(factor: float) -> int:
    return math.ceil(VIEW_W + (STAGE_WIDTH - VIEW_W) * factor)


def load_palette() -> list[tuple[int, int, int]]:
    hexes = json.loads((OUT / "palette.json").read_text())
    return [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in hexes]


def keyed(path: Path) -> Image.Image:
    """RGBA with the magenta background removed and cropped to the remaining content."""
    rgb = np.asarray(Image.open(path).convert("RGB"))
    fg = ~background_mask(rgb)
    fg = ndimage.binary_opening(fg, iterations=1)
    ys, xs = np.nonzero(fg)
    box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    rgba = np.dstack([rgb, (fg * 255).astype(np.uint8)])[box[1]:box[3], box[0]:box[2]]
    return Image.fromarray(rgba, "RGBA")


def resize(img: Image.Image, w: int, h: int) -> Image.Image:
    """Box-filtered resize that keeps hard alpha edges."""
    small = img.convert("RGBa").resize((w, h), Image.Resampling.BOX).convert("RGBA")
    a = np.asarray(small).copy()
    a[..., 3] = np.where(a[..., 3] >= 110, 255, 0)
    return Image.fromarray(a, "RGBA")


def mirror_tile(tile: Image.Image, width: int) -> Image.Image:
    """Repeats a tile across `width`, flipping every other copy so the seams match."""
    out = Image.new("RGBA", (width, tile.height))
    flipped = tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    for i, x in enumerate(range(0, width, tile.width)):
        out.paste(flipped if i % 2 else tile, (x, 0))
    return out


def build_far(stage: str, spec: StageSpec) -> Image.Image:
    src = Image.open(RAW / f"s-{stage}-far.png").convert("RGBA")
    w, h = layer_width(spec.far_factor) * ART_SCALE, VIEW_H * ART_SCALE
    k = max(w / src.width, h / src.height)
    big = src.resize((round(src.width * k), round(src.height * k)), Image.Resampling.BOX)
    left = (big.width - w) // 2
    return big.crop((left, big.height - h, left + w, big.height))


def build_mid(stage: str, spec: StageSpec) -> Image.Image:
    src = keyed(RAW / f"s-{stage}-mid.png")
    k = spec.mid_height * ART_SCALE / src.height
    tile = resize(src, round(src.width * k), spec.mid_height * ART_SCALE)
    w = layer_width(spec.mid_factor) * ART_SCALE
    out = Image.new("RGBA", (w, VIEW_H * ART_SCALE))
    out.alpha_composite(mirror_tile(tile, w), (0, (spec.mid_base - spec.mid_height) * ART_SCALE))
    return out


def build_floor(stage: str, spec: StageSpec) -> Image.Image:
    src = keyed(RAW / f"s-{stage}-floor.png")
    band_h = (VIEW_H - spec.floor_top) * ART_SCALE
    k = band_h / src.height
    tile = resize(src, round(src.width * k), band_h)
    row = mirror_tile(tile, STAGE_WIDTH * ART_SCALE)
    out = Image.new("RGBA", (STAGE_WIDTH * ART_SCALE, VIEW_H * ART_SCALE))
    for a, b in spec.floor_spans:
        piece = row.crop((a * ART_SCALE, 0, b * ART_SCALE, band_h))
        out.alpha_composite(piece, (a * ART_SCALE, spec.floor_top * ART_SCALE))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", type=Path, help="also write a flattened preview per stage here")
    ap.add_argument("--only", nargs="*", help="stages to build (default: all)")
    args = ap.parse_args()

    palette = load_palette()
    (OUT / "stages").mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "stages.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for stage in args.only or STAGES:
        spec = STAGES[stage]
        layers = [
            ("far", spec.far_factor, build_far(stage, spec)),
            ("mid", spec.mid_factor, build_mid(stage, spec)),
            ("floor", 1.0, build_floor(stage, spec)),
        ]
        entries = []
        for name, factor, img in layers:
            img = quantize(img, palette)
            # Store only the rows that hold pixels; `y` says where they start.
            bbox = img.getbbox() or (0, 0, 1, 1)
            top = bbox[1] - bbox[1] % ART_SCALE
            img = img.crop((0, top, img.width, img.height))
            file = f"stages/{stage}-{name}.png"
            img.save(OUT / file, optimize=True)
            entries.append({"src": f"/art/{file}", "factor": factor, "y": top // ART_SCALE})
            print(f"{file}: {img.size}")
        manifest[stage] = {"scale": 1 / ART_SCALE, "layers": entries}
        if args.preview:
            args.preview.mkdir(parents=True, exist_ok=True)
            flat = Image.new("RGBA", (STAGE_WIDTH * ART_SCALE, VIEW_H * ART_SCALE), (18, 12, 28, 255))
            for e in entries:
                img = Image.open(OUT / e["src"].removeprefix("/art/")).convert("RGBA")
                flat.alpha_composite(img, (0, e["y"] * ART_SCALE))
            flat.save(args.preview / f"{stage}.png")
    manifest_path.write_text(json.dumps(manifest, indent=1) + "\n")


if __name__ == "__main__":
    main()
