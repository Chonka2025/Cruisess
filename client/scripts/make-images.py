from PIL import Image, ImageDraw, ImageFilter
import os

OUT = r'd:\Cruises\river-cruises\client\public\images'
os.makedirs(OUT, exist_ok=True)

PALETTES = {
    'hero-volga': ((8, 32, 52), (32, 86, 112), (240, 201, 138), (11, 43, 66)),
    'ship-pushkin': ((13, 42, 63), (46, 104, 127), (243, 196, 129), (12, 48, 70)),
    'ship-surikov': ((18, 48, 58), (58, 122, 126), (238, 206, 158), (14, 58, 64)),
    'ship-korotkov': ((17, 36, 66), (66, 100, 140), (234, 196, 153), (16, 44, 76)),
    'ship-budenny': ((26, 45, 56), (76, 114, 122), (246, 205, 142), (22, 54, 64)),
    'ship-october': ((22, 38, 54), (58, 96, 118), (232, 190, 140), (18, 46, 64)),
}

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def make(name, top, mid, sun, water, w=1400, h=760):
    img = Image.new('RGB', (w, h), top)
    d = ImageDraw.Draw(img, 'RGBA')
    for y in range(int(h * 0.62)):
        t = y / (h * 0.62)
        d.line([(0, y), (w, y)], fill=lerp(top, mid, t) + (255,))
    # sun glow
    cx, cy = int(w * 0.72), int(h * 0.26)
    for r, alpha in [(210, 18), (150, 24), (95, 32), (52, 48)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=sun + (alpha,))
    d.ellipse([cx - 40, cy - 40, cx + 40, cy + 40], fill=(255, 238, 205, 235))
    # distant hills
    d.polygon([(0, h * 0.52), (w * 0.14, h * 0.40), (w * 0.28, h * 0.51),
               (w * 0.44, h * 0.34), (w * 0.58, h * 0.50), (w * 0.73, h * 0.41),
               (w, h * 0.52), (w, h * 0.63), (0, h * 0.63)],
              fill=(18, 48, 63, 190))
    d.polygon([(0, h * 0.58), (w * 0.20, h * 0.47), (w * 0.36, h * 0.57),
               (w * 0.55, h * 0.44), (w * 0.74, h * 0.56), (w, h * 0.48),
               (w, h * 0.67), (0, h * 0.67)],
              fill=(28, 66, 77, 210))
    # water
    d.rectangle([0, int(h * 0.60), w, h], fill=water + (255,))
    for y in range(int(h * 0.61), h, 7):
        t = (y - h * 0.60) / (h * 0.40)
        d.line([(0, y), (w, y)], fill=lerp(water, (90, 140, 158), t) + (255,))
    # sun reflection
    for i in range(24):
        y = int(h * 0.62) + i * 7
        half = 24 + i * 6
        alpha = max(8, 90 - i * 3)
        d.line([(cx - half, y), (cx + half, y)], fill=(255, 224, 178, alpha))
    # boat silhouette
    bx, by = int(w * 0.44), int(h * 0.60)
    d.polygon([(bx - 150, by), (bx + 150, by), (bx + 115, by + 32), (bx - 112, by + 32)],
              fill=(8, 24, 37, 245))
    d.rectangle([bx - 96, by - 46, bx + 90, by], fill=(10, 30, 45, 245))
    d.rectangle([bx - 66, by - 72, bx + 48, by - 46], fill=(12, 34, 50, 245))
    for i in range(6):
        x = bx - 88 + i * 30
        d.rectangle([x, by - 38, x + 18, by - 15], fill=(255, 214, 150, 160))
    # foreground reeds
    for i in range(26):
        x = i * (w // 25) + 10
        d.line([(x, h), (x + 6, h - 70 - (i % 5) * 16)], fill=(9, 30, 38, 150), width=3)
    # subtle vignette
    vignette = Image.new('L', (w, h), 0)
    vd = ImageDraw.Draw(vignette)
    vd.rectangle([0, 0, w, h], fill=60)
    vd.ellipse([-w * 0.2, -h * 0.3, w * 1.2, h * 1.3], fill=0)
    vignette = vignette.filter(ImageFilter.GaussianBlur(120))
    black = Image.new('RGB', (w, h), (4, 16, 27))
    img = Image.composite(img, black, Image.eval(vignette, lambda v: 255 - v // 2))
    img.save(os.path.join(OUT, f'{name}.jpg'), quality=86, optimize=True)
    print('saved', name)

for name, palette in PALETTES.items():
    make(name, *palette)
