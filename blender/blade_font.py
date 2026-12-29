"""the title face: Reggae One (OFL), cut down to the characters the game writes, with the Taiwanese shapes it lacks.  python3 blade_font.py <fontsource package dir> <out.woff2>"""
import re, glob, sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.fontBuilder import FontBuilder
D, OUT = sys.argv[1], sys.argv[2]; R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
t = ''.join(open(f, encoding='utf8').read() for f in glob.glob(R + '/js/*.js')); t = re.sub(r'/\*.*?\*/', '', t, flags=re.S); t = re.sub(r'(?m)(^|\s)//.*$', '', t)
need = {c for c in t if ord(c) > 0x2e7f} | set(map(chr, range(32, 127)))
SAME = dict(zip('擊綠每步說腳溫黑錄增寬橫', '撃緑毎歩説脚温黒録増寛横'))
have = {}
for f in glob.glob(D + '/files/*-400-normal.woff2'):
    F = TTFont(f); gs = F.getGlyphSet(); cm = F.getBestCmap()
    for c, n in cm.items(): have.setdefault(chr(c), (gs, n, F))
def parts(c):
    gs, n, F = have[c]; p = DecomposingRecordingPen(gs); gs[n].draw(p); C, k = [], []
    for op, a in p.value:
        k.append((op, a))
        if op in ('closePath', 'endPath'): C.append(k); k = []
    return C, gs[n].width
G, W, cmap = {}, {}, {}
def put(ch, C, w):
    n = 'u%04X' % ord(ch); pen = TTGlyphPen(None)
    for c in C:
        for op, a in c: getattr(pen, op)(*a)
    G[n] = pen.glyph(); W[n] = w; cmap[ord(ch)] = n
for c in sorted(need):
    s = c if c in have else SAME.get(c)
    if s: put(c, *parts(s))
F0 = have['巨'][2]; up = F0['head'].unitsPerEm
fb = FontBuilder(up, isTTF=True); order = ['.notdef'] + list(G); G['.notdef'] = TTGlyphPen(None).glyph(); W['.notdef'] = up // 2
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(G); fb.setupHorizontalMetrics({n: (W[n], getattr(G[n], 'xMin', 0) or 0) for n in order}); h = F0['hhea']; fb.setupHorizontalHeader(ascent=h.ascent, descent=h.descent); fb.setupNameTable({'familyName': 'Blade', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=h.ascent, sTypoDescender=h.descent, usWinAscent=h.ascent, usWinDescent=-h.descent); fb.setupPost(); fb.font.flavor = 'woff2'; fb.save(OUT)
print(len(G), 'glyphs', os.path.getsize(OUT), 'missing', ''.join(sorted(c for c in need if ord(c) > 0x3400 and ord(c) not in cmap)))
