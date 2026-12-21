"""Builds the three CrazyGames covers from the game's title art and logo.

Usage (from the repo root): python crazygames/pixel-brawl/make_covers.py
Output: crazygames/pixel-brawl/covers/cover-{1920x1080,800x1200,800x800}.png
"""
from pathlib import Path

from PIL import Image

ART = Path("public/art/ui")
OUT = Path("crazygames/pixel-brawl/covers")
# Crop box (x, y, w, h) in the 640x360 title art, logo width as a share of the cover width, logo top.
SPECS = {
    (1920, 1080): ((0, 0, 640, 360), 0.46, 0.08),
    (800, 1200): ((380, 0, 240, 360), 0.9, 0.05),
    (800, 800): ((280, 0, 360, 360), 0.86, 0.05),
}


def cover(size: tuple[int, int], crop: tuple[int, int, int, int], logo_share: float, logo_top: float) -> Image.Image:
    art = Image.open(ART / "title.png").convert("RGBA")
    logo = Image.open(ART / "logo.png").convert("RGBA")
    x, y, w, h = crop
    out = art.crop((x, y, x + w, y + h)).resize(size, Image.NEAREST)
    lw = int(size[0] * logo_share)
    scaled = logo.resize((lw, int(logo.height * lw / logo.width)), Image.NEAREST)
    left = 40 if size[0] > size[1] * 1.5 else (size[0] - lw) // 2
    out.alpha_composite(scaled, (left, int(size[1] * logo_top)))
    return out.convert("RGB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for size, (crop, share, top) in SPECS.items():
        path = OUT / f"cover-{size[0]}x{size[1]}.png"
        cover(size, crop, share, top).save(path, optimize=True)
        print(path, Image.open(path).size, f"{path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
