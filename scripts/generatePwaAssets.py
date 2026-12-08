#!/usr/bin/env python3
"""Generate PWA icons, maskable icons, Apple touch icons, and iOS splash screens
from frontend/public/ITU LOGO.png.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "frontend" / "public"
LOGO_PATH = PUBLIC_DIR / "ITU LOGO.png"
ICONS_DIR = PUBLIC_DIR / "icons"
SPLASH_DIR = PUBLIC_DIR / "splash"

NAVY_BG = (14, 42, 78)  # #0E2A4E
NAVY_CENTER = (22, 62, 112)
SAFFRON = (255, 153, 51)
WHITE = (255, 255, 255)
GREEN = (19, 136, 8)

STANDARD_SIZES = [72, 96, 128, 144, 152, 192, 384, 512]
MASKABLE_SIZES = [192, 512]
APPLE_ICON_SIZES = [120, 152, 167, 180]

IOS_SPLASH_SPECS = [
    (750, 1334),
    (828, 1792),
    (1125, 2436),
    (1170, 2532),
    (1179, 2556),
    (1206, 2622),
    (1242, 2688),
    (1290, 2796),
    (1320, 2868),
    (1536, 2048),
    (1668, 2388),
    (2048, 2732),
]


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/System/Library/Fonts/Helvetica.ttc",
        ]
        if bold
        else [
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/System/Library/Fonts/Helvetica.ttc",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def create_radial_bg(width: int, height: int) -> Image.Image:
    """Create a sleek #0E2A4E background with a subtle center glow."""
    bg = Image.new("RGB", (width, height), NAVY_BG)
    # Build small radial gradient and upscale smoothly
    gw, gh = 160, max(160, int(160 * height / width))
    grad = Image.new("RGB", (gw, gh), NAVY_BG)
    cx, cy = gw / 2, gh * 0.45
    max_r = (gw ** 2 + gh ** 2) ** 0.5 * 0.55
    px = grad.load()
    for y in range(gh):
        for x in range(gw):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            t = max(0.0, 1.0 - d / max_r) ** 2.2
            r = int(NAVY_BG[0] + (NAVY_CENTER[0] - NAVY_BG[0]) * t)
            g = int(NAVY_BG[1] + (NAVY_CENTER[1] - NAVY_BG[1]) * t)
            b = int(NAVY_BG[2] + (NAVY_CENTER[2] - NAVY_BG[2]) * t)
            px[x, y] = (r, g, b)
    return grad.resize((width, height), Image.Resampling.BICUBIC)


def generate_standard_icons(logo: Image.Image) -> None:
    for size in STANDARD_SIZES:
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        inner = max(1, round(size * 0.92))
        resized = logo.resize((inner, inner), Image.Resampling.LANCZOS)
        offset = (size - inner) // 2
        canvas.paste(resized, (offset, offset), resized)
        canvas.save(ICONS_DIR / f"icon-{size}x{size}.png", format="PNG", optimize=True)


def generate_maskable_icons(logo: Image.Image) -> None:
    for size in MASKABLE_SIZES:
        canvas = create_radial_bg(size, size).convert("RGBA")
        # 68% safe-zone inner logo keeps entire circular emblem inside W3C maskable safe area
        inner = max(1, round(size * 0.68))
        resized = logo.resize((inner, inner), Image.Resampling.LANCZOS)
        offset = (size - inner) // 2
        canvas.paste(resized, (offset, offset), resized)
        canvas.convert("RGB").save(
            ICONS_DIR / f"icon-maskable-{size}x{size}.png", format="PNG", optimize=True
        )


def generate_apple_icons(logo: Image.Image) -> None:
    for size in APPLE_ICON_SIZES:
        canvas = create_radial_bg(size, size).convert("RGBA")
        inner = max(1, round(size * 0.80))
        resized = logo.resize((inner, inner), Image.Resampling.LANCZOS)
        offset = (size - inner) // 2
        canvas.paste(resized, (offset, offset), resized)
        canvas.convert("RGB").save(
            ICONS_DIR / f"apple-touch-icon-{size}x{size}.png", format="PNG", optimize=True
        )


def generate_splash_screens(logo: Image.Image) -> None:
    for width, height in IOS_SPLASH_SPECS:
        canvas = create_radial_bg(width, height).convert("RGBA")
        min_dim = min(width, height)

        logo_size = round(min_dim * 0.34)
        resized = logo.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
        logo_x = (width - logo_size) // 2
        logo_y = int(height * 0.42 - logo_size / 2)

        # Soft white halo ring behind logo for crispness on navy
        draw = ImageDraw.Draw(canvas)
        pad = max(6, round(logo_size * 0.035))
        draw.ellipse(
            [logo_x - pad, logo_y - pad, logo_x + logo_size + pad, logo_y + logo_size + pad],
            fill=(255, 255, 255, 24),
        )
        canvas.paste(resized, (logo_x, logo_y), resized)

        # Title & tagline
        title_font = load_font(max(24, round(min_dim * 0.048)), bold=True)
        sub_font = load_font(max(16, round(min_dim * 0.028)), bold=False)

        title = "INDIAN TAEKWONDO UNION"
        subtitle = "Official Martial Arts Portal"

        title_bbox = draw.textbbox((0, 0), title, font=title_font)
        title_w = title_bbox[2] - title_bbox[0]
        title_y = logo_y + logo_size + round(min_dim * 0.06)
        draw.text(
            ((width - title_w) // 2, title_y),
            title,
            font=title_font,
            fill=(255, 255, 255, 255),
        )

        # Tricolor accent divider
        bar_w = round(min_dim * 0.28)
        bar_h = max(4, round(min_dim * 0.006))
        bar_x = (width - bar_w) // 2
        bar_y = title_y + (title_bbox[3] - title_bbox[1]) + round(min_dim * 0.028)
        seg_w = bar_w // 3
        draw.rectangle([bar_x, bar_y, bar_x + seg_w, bar_y + bar_h], fill=SAFFRON + (255,))
        draw.rectangle([bar_x + seg_w, bar_y, bar_x + seg_w * 2, bar_y + bar_h], fill=WHITE + (255,))
        draw.rectangle([bar_x + seg_w * 2, bar_y, bar_x + bar_w, bar_y + bar_h], fill=GREEN + (255,))

        sub_bbox = draw.textbbox((0, 0), subtitle, font=sub_font)
        sub_w = sub_bbox[2] - sub_bbox[0]
        sub_y = bar_y + bar_h + round(min_dim * 0.024)
        draw.text(
            ((width - sub_w) // 2, sub_y),
            subtitle,
            font=sub_font,
            fill=(210, 227, 251, 230),
        )

        canvas.convert("RGB").save(
            SPLASH_DIR / f"apple-splash-{width}-{height}.png", format="PNG", optimize=True
        )


def main() -> None:
    if not LOGO_PATH.exists():
        raise FileNotFoundError(f"Missing logo at {LOGO_PATH}")

    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    SPLASH_DIR.mkdir(parents=True, exist_ok=True)

    logo = Image.open(LOGO_PATH).convert("RGBA")
    generate_standard_icons(logo)
    generate_maskable_icons(logo)
    generate_apple_icons(logo)
    generate_splash_screens(logo)

    print(f"Generated {len(list(ICONS_DIR.glob('*.png')))} icons in {ICONS_DIR}")
    print(f"Generated {len(list(SPLASH_DIR.glob('*.png')))} splash screens in {SPLASH_DIR}")


if __name__ == "__main__":
    main()
