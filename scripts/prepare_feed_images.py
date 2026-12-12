"""Generate smaller WebP previews for CORE's homepage and Explore."""

from pathlib import Path
import re

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
PREVIEWS = ROOT / "assets/images/previews"
WIDTHS = (320, 768)
SIZES = (
    "(max-width: 735px) calc(100vw - 40px), "
    "(max-width: 927px) calc((100vw - 76px) / 2), "
    "(max-width: 1300px) 45vw, 640px"
)


def make_responsive(match):
    tag = match.group()
    source_match = re.search(r'\bsrc="(assets/images/[^"]+)"', tag)
    if not source_match:
        raise ValueError(f"Expected a local story image in {tag}")

    path = ROOT / source_match[1]
    if path.suffix.lower() == ".svg":
        return tag

    candidates = []
    with Image.open(path) as original:
        image = ImageOps.exif_transpose(original)
        for width in WIDTHS:
            if width >= image.width:
                continue
            size = (width, round(image.height * width / image.width))
            target = PREVIEWS / f"{path.stem}-{width}.webp"
            image.resize(size, Image.Resampling.LANCZOS).save(
                target, "WEBP", quality=72, method=6
            )
            candidates.append(f"{target.relative_to(ROOT).as_posix()} {width}w")
        candidates.append(f"{source_match[1]} {image.width}w")

    tag = re.sub(r'\s(?:srcset|sizes)="[^"]*"', "", tag)
    sizes = f"auto, {SIZES}" if 'loading="lazy"' in tag else SIZES
    return tag[:-1] + f' srcset="{", ".join(candidates)}" sizes="{sizes}">'


def main():
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    html = INDEX.read_bytes().decode("utf-8")
    updated, count = re.subn(r'<img\b[^>]*\bclass="tile-image"[^>]*>', make_responsive, html)
    if not count:
        raise ValueError("No story images found in index.html")
    INDEX.write_bytes(updated.encode("utf-8"))
    print(f"Prepared responsive previews for {count} story images.")


if __name__ == "__main__":
    main()
