# What is stencilled in the hangar: python3 -I tools/hull.py <black.ttf> <num.ttf> <out dir> <assets/ui>. door.png: the blast door (for blender/hangar.py). pad.webp: the turntable the machine stands on. no.webp: twelve numbers, 4 x 3
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as N
blk, num, OUT, UI = sys.argv[1:5]; rng = np.random.default_rng(8); f = lambda p, s: ImageFont.truetype(p, s)
def worn(im, k=1.): a = np.asarray(im).copy().astype(float); h, w = a.shape[:2]; n = N.gaussian_filter(rng.normal(size=(h, w)), (1., 5)); n /= n.std(); m = N.gaussian_filter(rng.normal(size=(h, w)), 38); m /= m.std(); a[..., 3] *= np.clip(1.1 - k * np.clip(n - 1.5 + m * .6, 0, 1.3), .12, 1); return Image.fromarray(a.astype('uint8'))
Y, O, WH, BK = (255, 190, 20, 255), (232, 54, 28, 255), (238, 241, 244, 255), (16, 22, 30, 255)
def chev(D, x0, y0, x1, y1, s, a=Y, b=BK):
    D.rectangle((x0, y0, x1, y1), fill=a); h = y1 - y0
    for x in range(int(x0 - h), int(x1), s * 2): D.polygon([(max(x0, min(x1, q)), y) for q, y in ((x, y1), (x + h, y0), (x + h + s, y0), (x + s, y1))], fill=b)
# the door: 2400 x 1040 for 600 x 260
im = Image.new('RGBA', (2400, 1040)); D = ImageDraw.Draw(im); chev(D, 0, 0, 2400, 54, 60); chev(D, 0, 986, 2400, 1040, 60); D.rectangle((0, 150, 2400, 190), fill=O); D.rectangle((0, 204, 2400, 214), fill=O)
D.text((1426, 720), '整備中　注意', font=f(blk, 68), fill=Y); D.rectangle((1426, 812, 1840, 820), fill=WH); D.text((1426, 830), 'KEEP CLEAR OF DOOR', font=f(num, 52), fill=WH)
for x in (640,):
    for y in (780,): D.ellipse((x - 26, y - 26, x + 26, y + 26), outline=WH, width=7); D.line((x - 44, y, x + 44, y), fill=WH, width=6); D.line((x, y - 44, x, y + 44), fill=WH, width=6)
worn(im).save(f'{OUT}/door.png')
# the turntable, seen from above
n = 1024; im = Image.new('RGBA', (n * 2, n * 2)); D = ImageDraw.Draw(im); c = n; ring = lambda r, w, col: D.ellipse((c - r, c - r, c + r, c + r), outline=col, width=w)
ring(1010, 14, WH); ring(960, 92, Y)
for i in range(72):
    a = i * math.tau / 72; b = a + math.tau / 144; P = [(c + r * math.cos(t), c + r * math.sin(t)) for r, t in ((962, a + .05), (962, b + .05), (866, b), (866, a))]; D.polygon(P, fill=BK)
ring(850, 8, WH); ring(560, 10, O); ring(536, 4, WH)
for i in (0, 1, 3, 4, 5, 6, 7): a = i * math.tau / 8; D.line((c + 600 * math.cos(a), c + 600 * math.sin(a), c + 820 * math.cos(a), c + 820 * math.sin(a)), fill=WH, width=10)
for i, t in enumerate(('左足', '右足')): D.rectangle((c - 330 + i * 380, c - 200, c - 50 + i * 380, c + 230), outline=Y, width=12); D.text((c - 270 + i * 380, c + 244), t, font=f(blk, 78), fill=Y)
t = Image.new('RGBA', (430, 170)); ImageDraw.Draw(t).text((10, 0), '發進台', font=f(blk, 136), fill=WH); t = t.resize((470, 236), Image.LANCZOS); im.alpha_composite(t, (c - 235, c + 586)); worn(im, 1.2).resize((n, n), Image.LANCZOS).save(f'{UI}/pad.webp', quality=80, alpha_quality=80, method=6)
im = Image.new('L', (1024, 768)); D = ImageDraw.Draw(im)
for i in range(12): F = f(num, 236); t = f'{i + 1:02d}'; b = F.getbbox(t); D.text((i % 4 * 256 + 128 - (b[0] + b[2]) / 2, i // 4 * 256 + 128 - (b[1] + b[3]) / 2), t, font=F, fill=255, stroke_width=3)
D.rectangle((0, 0, 0, 0)); a = np.asarray(im, float); 
for x in range(4): a[:, x * 256 + 122:x * 256 + 128] *= 1
q = N.gaussian_filter(rng.normal(size=a.shape), (1, 4)); q /= q.std(); Image.fromarray((a * np.clip(1.15 - np.clip(q - 1.5, 0, 1), .2, 1)).clip(0, 255).astype('uint8')).save(f'{UI}/no.webp', quality=78, method=6)
