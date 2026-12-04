#!/usr/bin/env python3
"""Build the Zhouyi image cards and compact reference data used by the site.

The illustrated pages come from the user-supplied PDF. Classical text and the
King Wen ordering are read from okcd00/ZhouyiSimulator (Apache-2.0).
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import pdfplumber
from PIL import Image


NAME_TRANSLATION = str.maketrans(
    "爲為訟師風澤離謙隨蠱臨觀賁剝復無頤過恆遯壯晉損漸歸兌渙節濟",
    "为为讼师风泽离谦随蛊临观贲剥复无颐过恒遁壮晋损渐归兑涣节济",
)


def simplified(value: str) -> str:
    return value.translate(NAME_TRANSLATION)


def compact_lines(value: str) -> list[str]:
    return [re.sub(r"\s+", " ", line).strip() for line in value.splitlines() if line.strip()]


def pdf_sections(text: str) -> dict[str, object]:
    lines = compact_lines(text)
    if lines and re.search(r"第.+页共六十四页$", lines[-1]):
        lines.pop()
    picture_index = next((i for i, line in enumerate(lines) if line.startswith("圖中") or line.startswith("图中")), -1)
    lesson_index = next((i for i, line in enumerate(lines) if "之課" in line and "之象" in line), -1)
    explanation_index = next((i for i, line in enumerate(lines) if "卦圖象解" in line or "卦图象解" in line), -1)

    story = lines[1:picture_index] if picture_index > 0 else []
    if any("此卦" in line for line in story):
        story = story[next(i for i, line in enumerate(story) if "此卦" in line) :]
    scene_start = picture_index + 1 if picture_index >= 0 else 1
    scene_end = lesson_index if lesson_index >= 0 else explanation_index
    picture_tail = re.sub(r"^圖中[：:]?", "", lines[picture_index]).strip() if picture_index >= 0 else ""
    scene = ([picture_tail] if picture_tail else []) + (lines[scene_start:scene_end] if scene_end >= scene_start else [])
    lesson = lines[lesson_index] if lesson_index >= 0 else ""
    overview_start = lesson_index + 1 if lesson_index >= 0 else scene_end
    overview_end = explanation_index if explanation_index >= 0 else len(lines)
    overview = lines[overview_start:overview_end] if overview_start >= 0 else []
    explanation = lines[explanation_index + 1 :] if explanation_index >= 0 else []
    return {
        "story": "".join(story)[:500],
        "scene": "".join(scene)[:700],
        "lesson": lesson[:180],
        "overview": "".join(overview)[:1800],
        "imageExplanation": explanation[:12],
    }


def parse_reference(path: Path) -> tuple[str, list[str], str]:
    lines = compact_lines(path.read_text(encoding="utf-8"))
    judgment = lines[0] if lines else ""
    line_pattern = re.compile(r"^(初[六九]|[六九][二三四五]|上[六九])")
    line_texts = [line for line in lines if line_pattern.match(line)][:6]
    special = next((line for line in lines if re.match(r"^用[六九]", line)), "")
    return judgment, line_texts, special


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", required=True, type=Path)
    parser.add_argument("--references", required=True, type=Path)
    parser.add_argument("--images", default=Path("public/zhouyi/hexagrams"), type=Path)
    parser.add_argument("--data", default=Path("lib/zhouyi/hexagrams.generated.json"), type=Path)
    args = parser.parse_args()

    reference_files = sorted(path for path in args.references.iterdir() if re.match(r"^\d{2}_", path.name))
    if len(reference_files) != 64:
        raise ValueError(f"Expected 64 reference files, found {len(reference_files)}")

    args.images.mkdir(parents=True, exist_ok=True)
    args.data.parent.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, object]] = []

    with pdfplumber.open(args.pdf) as document:
        if len(document.pages) != 64:
            raise ValueError(f"Expected 64 PDF pages, found {len(document.pages)}")

        for index, (page, reference_path) in enumerate(zip(document.pages, reference_files), start=1):
            parts = reference_path.name.split("_")
            number = int(parts[0])
            if number != index:
                raise ValueError(f"Reference order mismatch at {reference_path.name}")

            short_name = simplified(parts[2])
            full_name = simplified(parts[3])
            orientation = simplified(parts[4])
            match = re.match(r"(.+)上(.+)下$", orientation)
            if match:
                upper, lower = match.groups()
            elif number == 8:  # The upstream filename uses the typo “坎上下坤”.
                upper, lower = "坎", "坤"
            else:
                raise ValueError(f"Cannot parse orientation: {orientation}")

            judgment, line_texts, special_line = parse_reference(reference_path)
            sections = pdf_sections(page.extract_text() or "")

            rendered = page.to_image(resolution=105, antialias=True).original.convert("RGB")
            width, height = rendered.size
            scale = width / float(page.width)
            main_image = max(page.images, key=lambda item: (item["x1"] - item["x0"]) * (item["bottom"] - item["top"]))
            crop_bottom = min(height, round((main_image["bottom"] + 5) * scale))
            cropped = rendered.crop((round(35 * scale), round(12 * scale), width - round(35 * scale), crop_bottom))
            if cropped.width > 760:
                ratio = 760 / cropped.width
                cropped = cropped.resize((760, round(cropped.height * ratio)), Image.Resampling.LANCZOS)
            image_name = f"{number:02d}.webp"
            cropped.save(args.images / image_name, "WEBP", quality=82, method=6)

            entries.append(
                {
                    "number": number,
                    "name": short_name,
                    "fullName": full_name,
                    "upper": upper,
                    "lower": lower,
                    "judgment": judgment,
                    "lineTexts": line_texts,
                    "specialLine": special_line,
                    "image": f"/zhouyi/hexagrams/{image_name}",
                    **sections,
                }
            )

    args.data.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Built {len(entries)} hexagrams and {len(list(args.images.glob('*.webp')))} images")


if __name__ == "__main__":
    main()
