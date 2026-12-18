"""Draws the app icon + splash source images into assets/ (used by @capacitor/assets)
and the in-app logo into www/img/. Run: python scripts/make_icons.py"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOP, BOT = (138, 74, 26), (84, 40, 10)        # warm leather brown
PAGE, PAGE_SHADE = (251, 246, 236), (233, 220, 196)
AMBER = (240, 181, 106)
LINE = (196, 170, 130)

def gradient(size):
    img = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / (size - 1)
        d.line([(0, y), (size, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(TOP, BOT)))
    return img

def mark(size, scale=1.0):
    """Transparent layer: an open Bible with a small cross above it."""
    S = size * 4
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = S / 2
    u = S * scale  # unit
    w, h = u * 0.30, u * 0.34          # one page
    top = c - h * 0.22
    spine_y = top + h * 0.10
    shadow = (40, 18, 4, 90)
    off = u * 0.018
    for side in (-1, 1):
        # page: outer edge higher at the top corners, curving down toward the spine
        outer = c + side * w
        poly = [(c, spine_y), (c + side * w * 0.5, top - h * 0.02), (outer, top + h * 0.02),
                (outer, top + h), (c + side * w * 0.5, top + h - h * 0.05), (c, top + h + h * 0.06)]
        d.polygon([(x, y + off) for x, y in poly], fill=shadow)
        d.polygon(poly, fill=PAGE + (255,))
        # text lines
        for i in range(5):
            y = top + h * (0.24 + i * 0.13)
            x0, x1 = c + side * w * 0.16, c + side * w * 0.82
            d.line([(min(x0, x1), y), (max(x0, x1), y)], fill=LINE + (255,), width=max(2, int(u * 0.012)))
    # spine shading
    d.line([(c, spine_y), (c, top + h + h * 0.06)], fill=PAGE_SHADE + (255,), width=max(3, int(u * 0.014)))
    # cross above the book
    cw, ch = u * 0.035, u * 0.20
    cy = top - u * 0.15
    d.rounded_rectangle([c - cw / 2, cy - ch / 2, c + cw / 2, cy + ch / 2], radius=cw * 0.3, fill=AMBER + (255,))
    d.rounded_rectangle([c - ch * 0.33, cy - ch * 0.22 - cw / 2, c + ch * 0.33, cy - ch * 0.22 + cw / 2], radius=cw * 0.3, fill=AMBER + (255,))
    # ribbon bookmark
    rx = c + w * 0.55
    d.polygon([(rx, top + h - h * 0.05), (rx + u * 0.04, top + h - h * 0.05), (rx + u * 0.04, top + h + u * 0.09),
               (rx + u * 0.02, top + h + u * 0.07), (rx, top + h + u * 0.09)], fill=AMBER + (255,))
    return img.resize((size, size), Image.LANCZOS)

def save(img, *parts):
    p = os.path.join(ROOT, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p)
    print('wrote', os.path.relpath(p, ROOT))

full = gradient(1024).convert('RGBA')
full.alpha_composite(mark(1024))
save(full.convert('RGB'), 'assets', 'icon-only.png')
save(gradient(1024), 'assets', 'icon-background.png')
save(mark(1024, scale=0.68), 'assets', 'icon-foreground.png')

for name, bg in (('splash.png', (251, 246, 236)), ('splash-dark.png', (20, 17, 14))):
    sp = Image.new('RGBA', (2732, 2732), bg + (255,))
    logo = full.resize((620, 620), Image.LANCZOS)
    m = Image.new('L', (620, 620), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, 619, 619], radius=150, fill=255)
    sp.paste(logo, ((2732 - 620) // 2, (2732 - 620) // 2), m)
    save(sp.convert('RGB'), 'assets', name)

logo = full.resize((384, 384), Image.LANCZOS)
m = Image.new('L', (384, 384), 0)
ImageDraw.Draw(m).rounded_rectangle([0, 0, 383, 383], radius=96, fill=255)
logo.putalpha(m)
save(logo, 'www', 'img', 'logo.png')
