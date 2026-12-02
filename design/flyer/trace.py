"""Re-trace the flyer artwork (tree, title, stars, band, logo) into vector paths.

Only needed if the artwork changes; the result is checked in as art.svgfrag.
Needs potrace (brew install potrace) and Pillow. Run: python3 trace.py
"""
import sys, subprocess, re, os, tempfile
from PIL import Image, ImageChops
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, 'source')
out = here
tmp = tempfile.mkdtemp()
UP = 4

def up(im):
    return im.resize((im.width*UP, im.height*UP), Image.LANCZOS)

def trace(mask_img, name, fill, place):
    """mask_img: L image, 255 = ink. place: (x, y, w, h) in pt."""
    bmp = mask_img.point(lambda v: 0 if v >= 128 else 255).convert('1')  # potrace: black = foreground
    p = f'{tmp}/{name}.pbm'; bmp.save(p)
    svg = subprocess.run(['potrace', p, '-s', '-o', '-', '-t', '4', '-a', '1.1', '-O', '0.3'],
                         capture_output=True, text=True, check=True).stdout
    w, h = bmp.size
    g = re.search(r'<g transform="([^"]+)"[^>]*>(.*?)</g>', svg, re.S)
    x, y, pw, ph = place
    # potrace output is in pt at 72dpi of the bitmap (1px = 1pt); scale to placement
    sx, sy = pw / w, ph / h
    return f'<g transform="translate({x},{y}) scale({sx:.6f},{sy:.6f})"><g transform="{g.group(1)}" fill="{fill}" stroke="none">{g.group(2)}</g></g>'

parts = []
# Tree (separation tint, 0 = full ink)
tree = up(Image.open(f'{src}/img-000.png').convert('L'))
ink = ImageChops.invert(tree)  # 255 = full ink
place_tree = (-1.036, 0.25, 148.5, 459.0)
parts.append(trace(ink.point(lambda v: 255 if v > 60 else 0), 'tree', '#77787b', place_tree))
parts.append(trace(ink.point(lambda v: 255 if v > 170 else 0), 'tree_dark', '#3d3b3c', place_tree))

# Masked layer: title, stars, band, frame
tint = up(Image.open(f'{src}/img-001.png').convert('L'))
alpha = up(Image.open(f'{src}/img-002.png').convert('L'))
place_m = (-5.0, -5.0, 360.75, 468.75)
def layer(lo):  # opaque AND darker than lo
    a = alpha.point(lambda v: 255 if v >= 128 else 0)
    t = tint.point(lambda v: 255 if v < lo else 0)
    return ImageChops.multiply(a, t)
# Band: fill the misregistered white hole behind the logo; a centered white oval is drawn instead.
from PIL import ImageDraw
band = layer(222)
white = ImageChops.multiply(alpha.point(lambda v: 255 if v >= 128 else 0), tint.point(lambda v: 255 if v >= 222 else 0))
k = alpha.width / 360.75
box = Image.new('L', alpha.size, 0)
ImageDraw.Draw(box).rectangle([(165+5)*k, (285+5)*k, (356+5)*k, (405+5)*k], fill=255)
band = ImageChops.lighter(band, ImageChops.multiply(white, box))
from PIL import ImageFilter
band = band.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7))
parts.append(trace(band, 'band', '#bcbec0', place_m))
parts.append(trace(layer(165), 'gray', '#8e8f91', place_m))
parts.append(trace(layer(97), 'mid', '#353334', place_m))
parts.append(trace(layer(26), 'black', '#231f20', place_m))

parts.append('<ellipse cx="262.44" cy="344.61" rx="83.4" ry="48.6" fill="#fff"/>')
# Logo (flat dark color through soft mask)
la = up(Image.open(f'{src}/img-004.png').convert('L'))
parts.append(trace(la, 'logo', '#231f20', (177.413, 293.972, 170.25, 100.5)))

open(f'{out}/art.svgfrag', 'w').write('\n'.join(parts))
print('ok', sum(len(p) for p in parts))
