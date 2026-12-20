"""Counts #FF00FF pixels in every PNG under the given folders; exits 1 if any screenshot has one.

Usage: python unity/tools/scan_magenta.py <folder> [<folder> ...]
"""
import sys
from pathlib import Path

from PIL import Image

MAGENTA = (255, 0, 255)


def magenta_pixels(path: Path) -> int:
    with Image.open(path) as image:
        return sum(1 for px in image.convert("RGB").getdata() if px == MAGENTA)


def main(folders: list[str]) -> int:
    if not folders:
        print(__doc__)
        return 2
    files = sorted(p for folder in folders for p in Path(folder).rglob("*.png"))
    bad = 0
    for path in files:
        count = magenta_pixels(path)
        bad += count > 0
        print(f"{count:>8}  {path}")
    print(f"{len(files)} screenshots, {bad} with #FF00FF")
    return 1 if bad or not files else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
