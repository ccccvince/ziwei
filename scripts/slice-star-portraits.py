#!/usr/bin/env python3
"""Split the supplied four-pose Ziwei star sheets into web-ready portraits."""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw


STAR_SHEETS = {
    "tianji": "002bf6ac-8399-45c0-9309-347c27b49b0f.png",
    "wuqu": "49b88c43-02f1-4b1c-90e5-3851b28653ac.png",
    "tiantong": "486b0f5a-cf6c-4975-9820-a0ef79dd7261.png",
    "ziwei": "636e1769-7402-4859-9a4a-d538ece30782.png",
    "tianfu": "740eb174-946f-4466-bf4a-258c5d398d7f.png",
    "taiyin": "04849e59-80f3-413d-9c7d-4654e6322359.png",
    "lianzhen": "b2fb9e1b-50bb-4f10-8cfc-051d4336c799.png",
    "taiyang": "bb3a867d-9150-442b-9bdf-8035b54f0471.png",
    "pojun": "d33f281b-6b32-44f4-946d-0080c1ab5ba0.png",
    "tianliang": "dcb5eeda-4484-4361-8bd7-c113fc2d5f08.png",
    "tanlang": "f1b25b24-b053-4e19-be3e-752ceffac89c.png",
    "jumen": "f24246ca-b6c2-4d54-81d3-aaefed0ed168.png",
    "tianxiang": "fceb3580-ba92-4d46-95c3-0ed8411eb01a.png",
    "qisha": "fec3e09c-e022-47df-9eda-d1c5d61bd1cb.png",
}

# The sheets use the same visual order: energetic, confident, neutral, subdued.
POSES = {
    "miao": (0, 0),
    "wang": (1, 0),
    "ping": (0, 1),
    "xian": (1, 1),
}


def remove_sheet_title(image: Image.Image) -> None:
    """Remove the centered title band shared by the supplied sheets."""
    width, height = image.size
    alpha = image.getchannel("A")
    ImageDraw.Draw(alpha).rectangle(
        (
            round(width * 0.285),
            0,
            round(width * 0.725),
            round(height * 0.19),
        ),
        fill=0,
    )
    image.putalpha(alpha)


def remove_neutral_background(image: Image.Image) -> None:
    """Turn an AI-rendered neutral checkerboard into true transparency."""
    width, height = image.size
    pixels = image.load()
    alpha = image.getchannel("A")
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def is_background(x: int, y: int) -> bool:
        red, green, blue, _ = pixels[x, y]
        return min(red, green, blue) >= 198 and max(red, green, blue) - min(red, green, blue) <= 28

    for x in range(width):
        for y in (0, height - 1):
            if is_background(x, y):
                queue.append((x, y))
    for y in range(height):
        for x in (0, width - 1):
            if is_background(x, y):
                queue.append((x, y))

    while queue:
        x, y = queue.popleft()
        index = y * width + x
        if visited[index] or not is_background(x, y):
            continue
        visited[index] = 1
        alpha_pixels[x, y] = 0
        if x > 0:
            queue.append((x - 1, y))
        if x + 1 < width:
            queue.append((x + 1, y))
        if y > 0:
            queue.append((x, y - 1))
        if y + 1 < height:
            queue.append((x, y + 1))

    image.putalpha(alpha)


def normalize_portrait(crop: Image.Image, size: int = 512) -> Image.Image:
    alpha_box = crop.getchannel("A").getbbox()
    if not alpha_box:
        raise ValueError("portrait crop is empty")
    crop = crop.crop(alpha_box)
    inner = int(size * 0.89)
    scale = min(inner / crop.width, inner / crop.height)
    resized = crop.resize(
        (max(1, round(crop.width * scale)), max(1, round(crop.height * scale))),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - resized.width) // 2
    y = size - resized.height - int(size * 0.035)
    canvas.alpha_composite(resized, (x, y))
    return canvas


def isolate_prepared_poses(sheet: Image.Image) -> dict[tuple[int, int], Image.Image]:
    """Group disconnected artwork by its nearest 2x2 pose center."""
    width, height = sheet.size
    alpha = sheet.getchannel("A")
    alpha_pixels = alpha.load()
    visited = bytearray(width * height)
    centers = {
        (0, 0): (width * 0.26, height * 0.27),
        (1, 0): (width * 0.74, height * 0.27),
        (0, 1): (width * 0.26, height * 0.75),
        (1, 1): (width * 0.74, height * 0.75),
    }
    masks = {position: Image.new("L", sheet.size, 0) for position in centers}
    mask_pixels = {position: mask.load() for position, mask in masks.items()}

    for y in range(height):
        for x in range(width):
            index = y * width + x
            if visited[index] or alpha_pixels[x, y] <= 8:
                continue
            queue: deque[tuple[int, int]] = deque([(x, y)])
            visited[index] = 1
            component: list[tuple[int, int]] = []
            sum_x = 0
            sum_y = 0

            while queue:
                px, py = queue.popleft()
                component.append((px, py))
                sum_x += px
                sum_y += py
                for nx, ny in ((px - 1, py), (px + 1, py), (px, py - 1), (px, py + 1)):
                    if nx < 0 or nx >= width or ny < 0 or ny >= height:
                        continue
                    neighbor_index = ny * width + nx
                    if visited[neighbor_index] or alpha_pixels[nx, ny] <= 8:
                        continue
                    visited[neighbor_index] = 1
                    queue.append((nx, ny))

            if len(component) < 12:
                continue
            center_x = sum_x / len(component)
            center_y = sum_y / len(component)
            position = min(
                centers,
                key=lambda item: (center_x - centers[item][0]) ** 2 + (center_y - centers[item][1]) ** 2,
            )
            target = mask_pixels[position]
            for px, py in component:
                target[px, py] = alpha_pixels[px, py]

    portraits: dict[tuple[int, int], Image.Image] = {}
    for position, mask in masks.items():
        portrait = sheet.copy()
        portrait.putalpha(mask)
        portraits[position] = portrait
    return portraits


def split_sheet(source: Path, output_dir: Path, slug: str, prepared: bool) -> None:
    sheet = Image.open(source).convert("RGBA")
    if prepared:
        if sheet.getchannel("A").getextrema()[0] == 255:
            remove_neutral_background(sheet)
    else:
        remove_sheet_title(sheet)
    width, height = sheet.size
    split_x = width // 2
    split_y = height // 2
    if prepared:
        isolated = isolate_prepared_poses(sheet)
    else:
        top_bottom = round(height * 0.53)
        bottom_top = round(height * 0.55)
        right_left = round(width * 0.54)
        bottom_right_left = round(width * 0.52)
        boxes = {
            (0, 0): (0, 0, split_x, top_bottom),
            (1, 0): (right_left, 0, width, top_bottom),
            (0, 1): (0, bottom_top, split_x, height),
            (1, 1): (bottom_right_left, bottom_top, width, height),
    }
    rendered: dict[str, Image.Image] = {}
    for suffix, position in POSES.items():
        source_portrait = isolated[position] if prepared else sheet.crop(boxes[position])
        rendered[suffix] = normalize_portrait(source_portrait)
        rendered[suffix].save(output_dir / f"{slug}_{suffix}.png", optimize=True)

    # Neutral aliases keep every brightness value resolvable without broken images.
    rendered["wang"].save(output_dir / f"{slug}.png", optimize=True)
    rendered["wang"].save(output_dir / f"{slug}_li.png", optimize=True)
    rendered["ping"].save(output_dir / f"{slug}_de.png", optimize=True)
    rendered["xian"].save(output_dir / f"{slug}_bu.png", optimize=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source_dir", type=Path)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--prepared", action="store_true", help="Read clean <star>.png sheets")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    for slug, filename in STAR_SHEETS.items():
        source = args.source_dir / (f"{slug}.png" if args.prepared else filename)
        if not source.exists():
            raise FileNotFoundError(source)
        split_sheet(source, args.output_dir, slug, prepared=args.prepared)


if __name__ == "__main__":
    main()
