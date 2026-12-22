#!/usr/bin/env python3
"""Contact sheet: python3 tools/sheet.py out.png [--cols=2] [--width=800] a.png b.png ..."""
import sys
from PIL import Image, ImageDraw

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opts = dict(a[2:].split("=") for a in sys.argv[1:] if a.startswith("--"))
out, files = args[0], args[1:]
cols, width = int(opts.get("cols", 2)), int(opts.get("width", 800))
tiles = []
for name in files:
    image = Image.open(name).convert("RGB")
    image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    ImageDraw.Draw(image).text((8, 6), name.split("/")[-1], fill=(255, 255, 255))
    tiles.append(image)
height = max(t.height for t in tiles)
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new("RGB", (cols * width, rows * height))
for i, tile in enumerate(tiles):
    sheet.paste(tile, ((i % cols) * width, (i // cols) * height))
sheet.save(out)
