#!/usr/bin/env python3
"""Remove a baked neutral checkerboard connected to the image border.

This is intentionally conservative: only bright, near-neutral pixels reachable
from an edge become transparent. It preserves enclosed glass and highlights.
"""
from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--minimum-neutral", type=int, default=176,
                        help="lowest RGB channel treated as baked neutral background")
    args = parser.parse_args()
    image = Image.open(args.source).convert("RGBA")
    width, height = image.size
    pixels = image.load()
    seen = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def neutral(x: int, y: int) -> bool:
        red, green, blue, _ = pixels[x, y]
        return min(red, green, blue) >= args.minimum_neutral and max(red, green, blue) - min(red, green, blue) <= 18

    for x in range(width):
        if neutral(x, 0): queue.append((x, 0))
        if neutral(x, height - 1): queue.append((x, height - 1))
    for y in range(height):
        if neutral(0, y): queue.append((0, y))
        if neutral(width - 1, y): queue.append((width - 1, y))

    while queue:
        x, y = queue.popleft()
        index = y * width + x
        if seen[index] or not neutral(x, y):
            continue
        seen[index] = 1
        pixels[x, y] = (*pixels[x, y][:3], 0)
        if x: queue.append((x - 1, y))
        if x + 1 < width: queue.append((x + 1, y))
        if y: queue.append((x, y - 1))
        if y + 1 < height: queue.append((x, y + 1))

    args.output.parent.mkdir(parents=True, exist_ok=True)
    image.save(args.output, optimize=True)


if __name__ == "__main__":
    main()
