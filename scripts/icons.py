from PIL import Image, ImageDraw
import sys
out = sys.argv[1]
for size in (16, 32, 48, 128):
    S = size * 8
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 0.22, fill=(27, 28, 31, 255))
    r = S * 0.30; cx = cy = S / 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(232, 163, 61, 255))
    r2 = r * 0.86; ox, oy = cx + r * 0.42, cy - r * 0.36
    d.ellipse([ox - r2, oy - r2, ox + r2, oy + r2], fill=(27, 28, 31, 255))
    im.resize((size, size), Image.LANCZOS).save(f'{out}/{size}.png')
