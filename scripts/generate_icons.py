#!/usr/bin/env python3
"""Generate crisp PNG and multi-size Windows ICO assets using Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)


def make_gradient_mask(size, top_color, bottom_color):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(top_color[0] + (bottom_color[0] - top_color[0]) * t)
        g = int(top_color[1] + (bottom_color[1] - top_color[1]) * t)
        b = int(top_color[2] + (bottom_color[2] - top_color[2]) * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))
    return img


def render_app_icon(target_size=512):
    scale = 4
    s = target_size * scale

    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Outer dark rounded squircle with subtle rim highlight
    pad = int(s * 0.05)
    radius = int(s * 0.22)
    outer_mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(outer_mask).rounded_rectangle(
        [pad, pad, s - pad, s - pad], radius=radius, fill=255
    )
    outer_grad = make_gradient_mask(s, (34, 34, 38), (14, 14, 17))
    canvas.paste(outer_grad, (0, 0), outer_mask)

    draw = ImageDraw.Draw(canvas)
    stroke_w = max(2, int(s * 0.012))
    draw.rounded_rectangle(
        [pad, pad, s - pad, s - pad],
        radius=radius,
        outline=(255, 255, 255, 36),
        width=stroke_w,
    )

    # Inner red rounded play-screen badge
    bx0, by0 = int(s * 0.15), int(s * 0.26)
    bx1, by1 = int(s * 0.85), int(s * 0.74)
    b_radius = int(s * 0.125)
    badge_mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(badge_mask).rounded_rectangle(
        [bx0, by0, bx1, by1], radius=b_radius, fill=255
    )
    red_grad = make_gradient_mask(s, (255, 42, 42), (196, 0, 0))
    canvas.paste(red_grad, (0, 0), badge_mask)

    # Crisp white play triangle
    tri = [
        (int(s * 0.42), int(s * 0.375)),
        (int(s * 0.645), int(s * 0.50)),
        (int(s * 0.42), int(s * 0.625)),
    ]
    draw.polygon(tri, fill=(255, 255, 255, 255))

    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def render_tray_icon(target_size=32):
    scale = 8
    s = target_size * scale
    canvas = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    bx0, by0 = int(s * 0.04), int(s * 0.16)
    bx1, by1 = int(s * 0.96), int(s * 0.84)
    draw.rounded_rectangle(
        [bx0, by0, bx1, by1],
        radius=int(s * 0.20),
        fill=(235, 24, 24, 255),
    )

    tri = [
        (int(s * 0.39), int(s * 0.31)),
        (int(s * 0.69), int(s * 0.50)),
        (int(s * 0.39), int(s * 0.69)),
    ]
    draw.polygon(tri, fill=(255, 255, 255, 255))

    return canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)


def main():
    icon_512 = render_app_icon(512)
    icon_256 = render_app_icon(256)
    tray_32 = render_tray_icon(32)

    icon_512.save(ASSETS / "icon.png", format="PNG")
    tray_32.save(ASSETS / "tray-icon.png", format="PNG")

    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    icon_256.save(ASSETS / "icon.ico", format="ICO", sizes=ico_sizes)

    print("Generated icons:")
    for name in ("icon.png", "icon.ico", "tray-icon.png"):
        p = ASSETS / name
        print(f"  - {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
