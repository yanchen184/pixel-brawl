"""Turns the Codex title art in docs/art/raw/ui-*.png into the game's title screen assets and the lobby cover.

  ui-title.png -> public/art/ui/title.png  (title screen background, TITLE_SIZE)
  ui-logo.png  -> public/art/ui/logo.png   (magenta-keyed logo, LOGO_WIDTH wide)
  ui-cover.png -> <cover-out>              (lobby card COVER_SIZE; the lobby prints the name itself)

Every image is quantized to public/art/palette.json.
Usage: python scripts/art/build_ui.py [--cover-out PATH]
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from build_stages import keyed, load_palette, resize

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "docs" / "art" / "raw"
OUT = ROOT / "public" / "art" / "ui"

TITLE_SIZE = (640, 360)
LOGO_WIDTH = 640
COVER_SIZE = (960, 640)
CHUNK = 65536
LOGO_MEDIAN = 9


def quantize(img: Image.Image, palette: list[tuple[int, int, int]]) -> Image.Image:
    """Nearest palette colour per opaque pixel, in chunks so large images fit in memory."""
    a = np.asarray(img.convert("RGBA")).copy()
    pal = np.array(palette, dtype=np.int32)
    mask = a[..., 3] > 0
    px = a[..., :3][mask].astype(np.int32)
    idx = np.empty(len(px), dtype=np.int64)
    for start in range(0, len(px), CHUNK):
        part = px[start:start + CHUNK]
        idx[start:start + CHUNK] = ((part[:, None, :] - pal[None, :, :]) ** 2).sum(axis=2).argmin(axis=1)
    a[..., :3][mask] = pal[idx].astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def cover_crop(img: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Centre crop to the target aspect ratio, then box-resize."""
    w, h = size
    scale = max(w / img.width, h / img.height)
    cw, ch = round(w / scale), round(h / scale)
    left, top = (img.width - cw) // 2, (img.height - ch) // 2
    return img.crop((left, top, left + cw, top + ch)).resize(size, Image.Resampling.BOX)


def build_logo(palette, width: int) -> Image.Image:
    logo = keyed(RAW / "ui-logo.png")
    # The painted colour bands carry texture noise that quantizes into speckle; smooth it at full size.
    rgb = logo.convert("RGB").filter(ImageFilter.MedianFilter(LOGO_MEDIAN))
    logo = Image.merge("RGBA", (*rgb.split(), logo.getchannel("A")))
    height = round(logo.height * width / logo.width)
    return quantize(resize(logo, width, height), palette)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cover-out", type=Path, help="where to write the lobby cover PNG")
    args = ap.parse_args()

    palette = load_palette()
    OUT.mkdir(parents=True, exist_ok=True)

    title = quantize(cover_crop(Image.open(RAW / "ui-title.png").convert("RGB"), TITLE_SIZE), palette)
    title.convert("RGB").save(OUT / "title.png", optimize=True)
    print(f"ui/title.png: {title.size}")

    logo = build_logo(palette, LOGO_WIDTH)
    logo.save(OUT / "logo.png", optimize=True)
    print(f"ui/logo.png: {logo.size}")

    if args.cover_out:
        cover = quantize(cover_crop(Image.open(RAW / "ui-cover.png").convert("RGB"), COVER_SIZE), palette)
        args.cover_out.parent.mkdir(parents=True, exist_ok=True)
        cover.convert("RGB").save(args.cover_out, optimize=True)
        print(f"{args.cover_out}: {cover.size}")


if __name__ == "__main__":
    main()
