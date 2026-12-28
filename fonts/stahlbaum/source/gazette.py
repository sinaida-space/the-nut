"""Builds Stahlbaum Gazette, the newspaper cut of the family, from Imbue.

The heaviest Imbue at its largest optical size is stretched sideways: stems grow
fat, hairlines stay thin, which is how a fat face of the nineteenth century is made.
Cyrillic is put together from the same parts in cyrillic.py.
Usage: python3 gazette.py . OUT_DIR   (needs fontTools and brotli)
"""
import sys, itertools, unicodedata
from array import array
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.fontBuilder import FontBuilder
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from fontTools.varLib.instancer import instantiateVariableFont
sys.path.insert(0, __file__.rsplit('/', 1)[0] if '/' in __file__ else '.')
from cyrillic import alphabet, be, left, move, grow as size, ends

SRC, OUT = sys.argv[1:3]
NAME, FILE, VERSION = 'Stahlbaum Gazette', 'StahlbaumGazette', '1.000'
WIDE, AIR = 1.42, 14  # horizontal stretch and the extra white on each side
UPM = 2000
imb = instantiateVariableFont(TTFont(f'{SRC}/Imbue-Variable.ttf'), {'opsz': 100, 'wght': 800})
cmap_in = imb.getBestCmap()

def contours(name):
    gs = imb.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[name].draw(pen); out = []; cur = None
    for op, a in pen.value:
        if op == 'moveTo': start = cur = a[0]; segs = []
        elif op == 'lineTo':
            if a[0] != cur: segs.append((cur, ((cur[0] + a[0][0]) / 2, (cur[1] + a[0][1]) / 2), a[0])); cur = a[0]
        elif op == 'qCurveTo':
            if a[-1] is None:
                offs = a[:-1]; start = cur = tuple((p + q) / 2 for p, q in zip(offs[-1], offs[0])); segs = []; a = (*offs, start)
            for c, p in decomposeQuadraticSegment(a): segs.append((cur, c, p)); cur = p
        elif op in ('closePath', 'endPath'):
            if cur != start: segs.append((cur, ((cur[0] + start[0]) / 2, (cur[1] + start[1]) / 2), start))
            out.append(segs)
    return out

def stroke(cs, y):
    """Width of the leftmost stroke at height y."""
    xs = []
    for c in cs:
        for a, m, b in c:
            p = a
            for i in range(1, 9):
                t = i / 8; q = tuple((1 - t) ** 2 * u + 2 * t * (1 - t) * v + t * t * w for u, v, w in zip(a, m, b))
                if (p[1] - y) * (q[1] - y) < 0: xs.append(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]))
                p = q
    xs.sort(); return xs[1] - xs[0]

glyph = lambda c: contours(cmap_in[ord(c)])
CAP, X = imb['OS/2'].sCapHeight, imb['OS/2'].sxHeight
low = lambda c: left(contours(cmap_in[0x138]) if c == 'K' else glyph(c.lower() if c in 'OCV' else c))

def cyrillic():
    """letter -> (contours, advance), before the stretch."""
    out = {}
    stem = stroke(glyph('I'), CAP / 2 + .7); hair = stem * .2
    caps = alphabet(lambda c: left(glyph(c)), CAP, stem, hair, contours(cmap_in[0x2D8]), True, {'У': left(glyph('Y'))})
    caps['У'] = left(glyph('Y'))
    for k, v in zip('АВЕЁКМНОРСТХІЇЅЈ', 'ABEËKMHOPCTXIÏSJ'): caps[k] = left(glyph(v))
    for k, cs in caps.items():
        cs = left(cs); out[k] = move(cs, 26), ends(cs)[2] + 56
    small_stem = stroke(glyph('l'), X / 2 + .7); ky = X / CAP
    I = glyph('I'); kx = small_stem / stroke(I, CAP / 2 + .7)
    make = lambda c: left(size(glyph('3'), .84, ky)) if c == '3' else low(c) if c in 'OCKV' else left(size(glyph(c), kx, ky))
    a = alphabet(make, X, small_stem, small_stem * .22, contours(cmap_in[0x2D8]), False, {'Н': make('H'), 'У': left(glyph('y'))})
    for k, v in (('В', 'B'), ('М', 'M'), ('Т', 'T')): a[k] = make(v)
    a['К'] = low('K'); a['Б'] = be(low('O'), X, small_stem, small_stem * .22)
    for k, cs in a.items():
        k = k.lower(); cs = left(cs); out[k] = move(cs, 30), ends(cs)[2] + 62
    for k, v in zip('аеёорсухіїѕј', 'aeëopcyxiïsj'): out[k] = glyph(v), imb['hmtx'][cmap_in[ord(v)]][0]
    return out

extra = cyrillic()
order = ['.notdef']; cmap = {}; glyphs = {}; metrics = {}; shapes = {}
wanted = [u for u in cmap_in if u < 0x250 or 0x2010 <= u < 0x2123] + [ord(c) for c in extra]
for u in sorted(set(wanted)):
    ch = chr(u)
    if unicodedata.category(ch) == 'Cc': continue
    cs, adv = extra[ch] if ch in extra else (contours(cmap_in[u]), imb['hmtx'][cmap_in[u]][0])
    cs = [[tuple((x * WIDE + AIR, y) for x, y in s) for s in c] for c in cs]
    adv = adv * WIDE + (2 * AIR if adv else 0)
    gn = f'u{u:04X}'; order.append(gn); cmap[u] = gn; shapes[ch] = cs, adv
    g = Glyph(); g.program = ttProgram.Program(); g.program.fromBytecode(b'')
    pts = [(round(x), round(y)) for c in cs for s in c for x, y in (s[0], s[1])]
    g.numberOfContours = len(cs); glyphs[gn] = g; metrics[gn] = (round(adv), min((x for x, _ in pts), default=0))
    if not cs: continue
    g.coordinates = GlyphCoordinates(pts)
    flags = [1, 0] * (len(pts) // 2); flags[0] |= 0x40; g.flags = array('B', flags)
    g.endPtsOfContours = [e - 1 for e in itertools.accumulate(2 * len(c) for c in cs)]

# Pairs: the white between two letters is compared with the white inside n.
def edge(ch, right):
    cs, adv = shapes[ch]; out = []
    for y in range(40, X, 40):
        xs = []
        for c in cs:
            for a, m, b in c:
                for p, q in ((a, m), (m, b)):
                    if (p[1] - y - .5) * (q[1] - y - .5) < 0: xs.append(p[0] + (y + .5 - p[1]) / (q[1] - p[1]) * (q[0] - p[0]))
        out.append(min(260, (adv - max(xs)) if right else min(xs)) if xs else 260)
    return out
def white(a, b):
    g = [p + q for p, q in zip(a, b)]; return sum(min(v, 230) for v in g) / len(g), min(g)
target = white(edge('n', True), edge('n', False))[0]; kern = []
low_latin, low_cyr = 'abcdefghijklmnopqrstuvwxyz', 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'
for small in (low_latin, low_cyr):
    for a in small + small.upper():
        ea = edge(a, True)
        for b in small:
            mean, near = white(ea, edge(b, False)); v = (target - mean) * (.85 if a.isupper() else .5); v = max(v, 34 - near) if v < 0 else min(v, 40)
            if abs(v) >= 8: kern.append((cmap[ord(a)], cmap[ord(b)], round(v)))

nd = Glyph(); nd.numberOfContours = 0; glyphs['.notdef'] = nd; metrics['.notdef'] = (600, 0)
fb = FontBuilder(imb['head'].unitsPerEm, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
hh = imb['hhea']; os2 = imb['OS/2']
fb.setupHorizontalHeader(ascent=hh.ascent, descent=hh.descent)
fb.setupNameTable({'familyName': NAME, 'styleName': 'Regular', 'uniqueFontIdentifier': f'{VERSION};{NAME}', 'fullName': NAME, 'psName': FILE + '-Regular', 'version': f'Version {VERSION}',
    'copyright': 'Copyright 2026 Sinaida Krivchenko. ' + imb['name'].getDebugName(0) + '.',
    'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org', 'licenseInfoURL': 'https://openfontlicense.org'})
fb.setupOS2(sTypoAscender=os2.sTypoAscender, sTypoDescender=os2.sTypoDescender, sTypoLineGap=0, usWinAscent=os2.usWinAscent, usWinDescent=os2.usWinDescent, sxHeight=X, sCapHeight=CAP, usWeightClass=800, fsType=0); fb.setupPost()
addOpenTypeFeaturesFromString(fb.font, 'languagesystem DFLT dflt; languagesystem latn dflt; feature kern {\n' + '\n'.join(f'pos {a} {b} {v};' for a, b, v in kern) + '\n} kern;')
fb.save(f'{OUT}/{FILE}-{VERSION}.ttf'); fb.font.flavor = 'woff2'; fb.save(f'{OUT}/{FILE}-{VERSION}.woff2'); print(len(order), 'glyphs', len(kern), 'pairs')
