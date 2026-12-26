"""Builds Stahlbaum, the display face of The Nut, from two open fonts.

Capitals and figures start from Bigelow Rules, small letters from Imbue. Every
outline is cut into short curves, evened in colour and given a second, midnight
drawing with the same points, so that one axis bends the letters.
Cyrillic is put together from the same parts in cyrillic.py.
Usage: python3 build.py . OUT_DIR   (needs fontTools and brotli)
"""
import math, sys, unicodedata, itertools
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from array import array
sys.path.insert(0, __file__.rsplit('/', 1)[0] if '/' in __file__ else '.')
from cyrillic import alphabet, be, signs, left, grow as size, move, ends
SRC, OUT = sys.argv[1:3]
# A changed font needs a new file name: browsers keep the old file for a year.
FILE_VERSION = {'Stahlbaum': '1.001', 'StahlbaumInitials': '1.000'}
UPM = 2000
big = TTFont(f'{SRC}/BigelowRules-Regular.ttf')
imb = instantiateVariableFont(TTFont(f'{SRC}/Imbue-Variable.ttf'), {'opsz': 62, 'wght': 400})

# ---------- outlines as lists of quadratic segments ((a, b, c), ...)
def contours(font, name, k):
    gs = font.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[name].draw(pen); out = []; cur = None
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
            out.append([tuple((x * k, y * k) for x, y in s) for s in segs])
    return out
at = lambda s, t: tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in zip(*s))
def cut(cs, step=170):
    """Splits long segments, so that a straight stem can bend."""
    out = []
    for c in cs:
        o = []
        for s in c:
            n = max(1, math.ceil(math.dist(s[0], s[2]) / step))
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n; a, m, b = at(s, t0), at(s, (t0 + t1) / 2), at(s, t1)
                o.append((a, tuple(2 * q - (p + r) / 2 for p, q, r in zip(a, m, b)), b))
        out.append(o)
    return out
def warp(cs, f):
    out = []
    for c in cs:
        o = []
        for s in c:
            a, m, b = f(*s[0]), f(*at(s, .5)), f(*s[2])
            o.append((a, tuple(2 * q - (p + r) / 2 for p, q, r in zip(a, m, b)), b))
        out.append(o)
    return out
def swell(cs, d):
    """Moves the outline along its normals; d is a pair for horizontal and vertical growth."""
    out = []
    for c in cs:
        n = len(c); pts = [s[0] for s in c]; tan = []
        for i in range(n):
            a, b = c[i - 1], c[i]
            u = (a[2][0] - a[1][0], a[2][1] - a[1][1]); v = (b[1][0] - b[0][0], b[1][1] - b[0][1])
            lu, lv = math.hypot(*u) or 1, math.hypot(*v) or 1; u = (u[0] / lu, u[1] / lu); v = (v[0] / lv, v[1] / lv)
            nx, ny = -(u[1] + v[1]), u[0] + v[0]; l = math.hypot(nx, ny) or 1; nx /= l; ny /= l
            k = min(1.5, 1 / max(.5, abs(nx * -u[1] + ny * u[0])))
            tan.append((nx * k * d[0], ny * k * d[1]))
        new = [(p[0] + t[0], p[1] + t[1]) for p, t in zip(pts, tan)]
        o = []
        for i in range(n):
            j = (i + 1) % n; s = c[i]
            o.append((new[i], (s[1][0] + (tan[i][0] + tan[j][0]) / 2, s[1][1] + (tan[i][1] + tan[j][1]) / 2), new[j]))
        out.append(o)
    return out
def box(cs):
    p = [q for c in cs for s in c for q in (s[0], at(s, .5))]
    return min(x for x, _ in p), min(y for _, y in p), max(x for x, _ in p), max(y for _, y in p)
def area(cs): return sum(s[0][0] * s[2][1] - s[2][0] * s[0][1] for c in cs for s in c) / 2

# ---------- the curl: a thin ribbon that rolls up and ends in a drop
def curl(p, head, turn, r, w=30, turns=1.35, drop=2.1):
    """head in degrees, turn +1 left or -1 right, r the first radius."""
    n = 26; x, y = p; a = math.radians(head); mid = [(x, y, a, w)]
    for i in range(1, n + 1):
        t = i / n; rad = r * (1 - .78 * t ** .75); da = turn * turns * 2 * math.pi / n
        x += rad * abs(da) * math.cos(a + da / 2); y += rad * abs(da) * math.sin(a + da / 2); a += da
        k = 1 + (drop - 1) * max(0, (t - .72) / .28) ** 1.5 if t < .96 else drop * .72
        mid.append((x, y, a, w * k))
    left = [(x - math.sin(a) * w / 2, y + math.cos(a) * w / 2) for x, y, a, w in mid]
    right = [(x + math.sin(a) * w / 2, y - math.cos(a) * w / 2) for x, y, a, w in mid]
    ring = right + left[::-1]
    c = [(ring[i], tuple((p + q) / 2 for p, q in zip(ring[i], ring[(i + 1) % len(ring)])), ring[(i + 1) % len(ring)]) for i in range(len(ring))]
    return c
def shut(c, p): return [tuple(((x - p[0]) * .01 + p[0], (y - p[1]) * .01 + p[1]) for x, y in s) for s in c]

# ---------- midnight: lean, bend, funnel, hop, reach. One line per letter, set by eye.
#        lean  bend  funnel hop  reach
NIGHT = {
 'a': (-3, 14, .10, -8, 1.00), 'b': (3, -30, -.10, 6, 1.10), 'c': (4, 10, .10, -14, 1.04), 'd': (-3, 34, .10, 0, 1.16), 'e': (-5, -12, .12, 12, .95),
 'f': (4, 34, .10, -10, 1.10), 'g': (-3, -14, .08, 8, 1.02), 'h': (2, -36, -.12, 0, 1.18), 'i': (-4, 20, .0, 10, 1.08), 'j': (4, -20, 0, 0, 1.06),
 'k': (-3, 30, .14, -6, 1.12), 'l': (4, -38, 0, 4, 1.20), 'm': (-2, 12, -.10, 0, .95), 'n': (3, -14, .12, -10, 1.05), 'o': (-5, 0, .16, 16, .94),
 'p': (3, 16, .10, 0, 1.04), 'q': (-3, -14, -.08, 6, 1.0), 'r': (4, -18, .10, 0, 1.06), 's': (-4, 14, -.14, -10, 1.06), 't': (5, 26, .0, 4, 1.14),
 'u': (-3, -14, .14, 10, .98), 'v': (4, 12, .08, -8, 1.05), 'w': (-3, 10, .10, 6, .96), 'x': (4, -12, -.10, 0, 1.03), 'y': (-3, 18, .12, 0, 1.05), 'z': (4, 14, -.12, -6, .97),
 'A': (3, 26, -.06, 0, 1.03), 'B': (-2, -30, -.12, 0, 1.02), 'C': (3, 20, .08, 0, 1.04), 'D': (-2, 34, .10, 0, 1.03), 'E': (2, -30, .10, 0, 1.02),
 'F': (-3, 30, .16, 0, 1.05), 'G': (3, -20, .08, 0, 1.02), 'H': (-2, 34, .14, 0, 1.05), 'I': (3, -40, .0, 0, 1.06), 'J': (-3, 30, .1, 0, 1.03),
 'K': (2, -30, .14, 0, 1.04), 'L': (-3, 40, -.10, 0, 1.06), 'M': (2, -26, -.12, 0, 1.02), 'N': (-2, 34, .12, 0, 1.05), 'O': (3, 0, .14, 0, 1.0),
 'P': (-3, 36, .12, 0, 1.04), 'Q': (2, 10, .12, 0, 1.0), 'R': (-2, -34, .10, 0, 1.03), 'S': (3, 24, -.10, 0, 1.05), 'T': (-2, 42, .10, 0, 1.06),
 'U': (2, -26, .14, 0, 1.02), 'V': (-3, 22, .08, 0, 1.04), 'W': (2, 18, .10, 0, 1.02), 'X': (-3, -20, -.10, 0, 1.03), 'Y': (3, 30, .08, 0, 1.05), 'Z': (-2, -26, -.12, 0, 1.02),
}
# A Cyrillic letter borrows the movement of the Latin one it stands closest to.
LIKE = dict(p.split(':') for p in 'а:a б:b в:u г:r ґ:r д:d е:e є:c ж:x з:s и:u і:i к:x л:v м:n н:n о:o п:n р:p с:c т:z у:y ф:p х:x ц:u ч:a ш:w щ:w ъ:e ы:r ь:c э:c ю:m я:z ѕ:s ј:j џ:u'.split())
LIKE |= {k.upper(): v.upper() for k, v in LIKE.items()}
def BASE(ch): b = unicodedata.normalize('NFD', ch)[0]; return LIKE.get(b, b)
def midnight(ch, cs, big_letter, xh):
    b = BASE(ch); n = sum(map(ord, ch))
    lean, bend, fun, hop, reach = NIGHT.get(b) or ((3, -3)[n % 2], (14, -14)[n % 2], .06, (8, -8)[n // 2 % 2], 1.02) if ch.isalnum() else ((2, -2)[n % 2], 0, 0, 0, 1)
    x0, y0, x1, y1 = box(cs); cx = (x0 + x1) / 2; H = max(y1, 1); s = 1.6 if big_letter else 1.6
    tan = math.tan(math.radians(lean * (.7 if big_letter else .55)))
    def f(x, y):
        t = y / H; up = max(0, t)
        yy = y * (reach if big_letter or y1 < xh * 1.15 else 1) if y > 0 else y
        if not big_letter and y1 >= xh * 1.15 and y > xh: yy = xh + (y - xh) * (1 + (reach - 1) * 2.1)
        k = 1 + fun * s * (up - .5)
        X = cx + (x - cx) * k + tan * (y - H * .35) + bend * s * math.sin(math.pi * min(1, max(-.3, t))) * (1 if t > 0 else .5)
        return X, yy + hop * (1.5 if big_letter else 8.5)
    return f

# where a curl grows on an initial: letter -> [(corner, head, turn, radius, turns)]
HOOK = ('tl', 176, 1, 215, 1.5)
CURLS = {c: [HOOK] for c in 'BDFHIKMNPRTUVWXY'}
CURLS |= {'A': [('bl', 182, -1, 200, 1.5)]}
def corner(cs, where, hw):
    x0, y0, x1, y1 = box(cs[:1]); h = y1 - y0; zone = .22 if where[0] == 't' else .1
    pts = [s[0] for s in cs[0] if (s[0][1] > y1 - h * zone if where[0] == 't' else s[0][1] < y0 + h * zone)]
    px, py = (min if where[1] == 'l' else max)(pts, key=lambda p: p[0])
    return px + (hw if where[1] == 'l' else -hw), py

# Letters whose first contour starts with a serif at the top left.
CYR_HOOKS = 'БВГҐИЙКНПРТУФХЦЧШЩЪЫЬЮМ'
def make(ch, cs, w, big_letter, xh, tall):
    cs = cut(cs); night = warp(cs, midnight(ch, cs, big_letter, xh)); day = [list(c) for c in cs]
    hooks = CURLS.get(ch if ch < '\u0250' and len(unicodedata.normalize('NFD', ch)) == 1 else unicodedata.normalize('NFD', ch)[0], [HOOK] if ch in CYR_HOOKS else CURLS['A'] if ch == 'А' else [])
    for where, head, turn, r, turns in hooks if tall else []:
        hair = 38; p, q = corner(cs, where, hair * .6), corner(night, where, hair * .6)
        full = curl(q, head, turn, r, hair, turns); d = curl(p, head, turn, r, hair, turns)
        if area([full]) * area(night[:1]) < 0: full = full[::-1]; d = d[::-1]; full = [s[::-1] for s in full]; d = [s[::-1] for s in d]
        night.append(full); day.append(shut(d, p))
    return day, night, w

def width(cs, y):
    xs = []
    for c in cs:
        for s in c:
            for i in range(8):
                a, b = at(s, i / 8), at(s, (i + 1) / 8)
                if (a[1] - y) * (b[1] - y) < 0: xs.append(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
    xs.sort(); return xs
IX = imb['OS/2'].sxHeight
def capital(ch, kb, grow):
    bc = big.getBestCmap(); cs = contours(big, bc[ord(ch)], kb); d = grow if area(cs[:1]) < 0 else -grow
    return left(swell(cs, (d, d * .35)))
SHARED = dict(zip('АВЕЁКМНОРСТХІЇЅЈ', 'ABEËKMHOPCTXIÏSJ')); shared = dict(zip('аеёорсухіїѕј', 'aeëopcyxiïsj'))
def cyr(only_caps, kb, grow, stem, cap):
    """Cyrillic of one style: letter -> (contours, advance)."""
    ic = imb.getBestCmap(); bc = big.getBestCmap(); out = {}
    up = lambda c: capital(c, kb, grow)
    s = width(up('I'), cap * .5 + .7); s = s[1] - s[0]
    y = capital('y', kb * .9, grow * 1.1); y = move(y, 0, -ends(y)[1]); y = size(y, 1, cap / ends(y)[3])
    three = size(up('3'), .95); own = {'У': y}
    b = contours(big, bc[0x2D8], kb); b = swell(b, (6, 6) if area(b[:1]) < 0 else (-6, -6))
    A = alphabet(lambda c: three if c == '3' else up(c), cap, s, 44 * kb / 1.1, b, True, own); A['У'] = y
    for k, v in SHARED.items(): A[k] = up(v)
    side = 26
    for k, cs in A.items():
        cs = left(cs); out[k] = move(cs, side + (8 if k in 'ОСЮЭЄФЗ' else 0)), ends(cs)[2] + side + 34 + (8 if k in 'ОСЮЭЄФЯ' else 0)
    if only_caps: return out
    ky = IX / 1400; H = contours(imb, ic[ord('I')], 1); w = width(H, 701.3); kx = stem / (w[1] - w[0]) * .97
    def low(c):
        if c == 'O': return left(contours(imb, ic[ord('o')], 1))
        if c == 'C': return left(contours(imb, ic[ord('c')], 1))
        if c == 'K': return left(contours(imb, ic[0x138], 1))
        if c == 'V': return left(contours(imb, ic[ord('v')], 1))
        if c == '3': return size(left(contours(imb, ic[ord('3')], 1)), .84, ky)
        return left(size(contours(imb, ic[ord(c)], 1), kx, ky))
    hair = 35; br = contours(imb, ic[0x2D8], 1)
    a = alphabet(low, IX, stem, hair, br, False, {'Н': low('H'), 'У': left(contours(imb, ic[ord('y')], 1))})
    for k, v in {'в': 'B', 'м': 'M', 'т': 'T'}.items(): a[v and k.upper()] = low(v)
    a['К'] = low('K'); a['Б'] = be(low('O'), IX, stem, hair)
    for k, cs in a.items():
        k = k.lower(); cs = left(cs); r = 48 if k in 'оюэєфяз' else 40; l = 50 if k in 'эєфобз' else 40
        if k in 'лд': l = r = 14
        if k in 'ж': l = r = 26
        out[k] = move(cs, l), ends(cs)[2] + l + r
    for k, v in shared.items(): out[k] = contours(imb, ic[ord(v)], 1), imb['hmtx'][ic[ord(v)]][0]
    for k, cs in signs(1400, stem, hair).items(): cs = left(cs); out[k] = move(cs, 60), ends(cs)[2] + 120
    return out
def family(name, file, cap, only_caps):
    """cap is the height of a flat capital in units of the em."""
    order = ['.notdef']; cmap = {}; glyphs = {}; metrics = {}; variations = {}; shapes = {}
    bc, ic = big.getBestCmap(), imb.getBestCmap(); kb = cap / 1470
    stem = width(contours(imb, 'l', 1), 600); stem = stem[1] - stem[0]
    old = width(contours(big, bc[ord('I')], kb), cap * .5 + .7); old = old[1] - old[0]
    want = stem * (1.12 if only_caps else 1.0); grow = max(0, (want - old) / 2)
    print(name, 'small stem', round(stem), 'capital stem', round(old), '->', round(old + 2 * grow))
    chars = [c for c in sorted(set(bc) | set(ic)) if c < 0x250 or c in (0x1E9E,) or c in range(0x1E00, 0x1F00) or c in range(0x2010, 0x2300) and c not in range(0x2028, 0x2030) or c in range(0xFB01, 0xFB03)]
    extra = cyr(only_caps, kb, grow, stem, cap); chars += [ord(c) for c in extra if ord(c) not in chars]
    for u in chars:
        ch = chr(u); caps = ch.isupper() and unicodedata.category(ch) == 'Lu' or ch.isdigit() and ch.isascii()
        if only_caps and not caps: continue
        if unicodedata.category(ch) == 'Cc': continue
        if ch in extra: cs, adv = extra[ch]
        elif caps and u in bc:
            k = kb * (.93 if ch.isdigit() else 1); cs = contours(big, bc[u], k); adv = big['hmtx'][bc[u]][0] * k
            if cs:
                hand = -1 if area(cs[:1]) < 0 else 1
                cs = swell(cs, (-hand * grow if hand > 0 else grow, -hand * grow * .35 if hand > 0 else grow * .35)); adv += 2 * grow
                x0, _, x1, _ = box(cs); side = 34 if ch in 'CDGOQS' else 26
                shift = side - x0; cs = [[tuple((x + shift, y) for x, y in s) for s in c] for c in cs]; adv = x1 - x0 + side + (18 if ch in 'TVWYFP' else 30)
        elif u in ic:
            cs = contours(imb, ic[u], 1); adv = imb['hmtx'][ic[u]][0]
            if ch in '«»‹›': cs = swell(cs, (13, 10) if area(cs[:1]) < 0 else (-13, -10)); adv += 16
        else: continue
        gn = f'u{u:04X}'; order.append(gn); cmap[u] = gn
        if not cs: glyphs[gn] = Glyph(); glyphs[gn].numberOfContours = 0; metrics[gn] = (round(adv), 0); continue
        day, night, adv = make(ch, cs, adv, caps, IX, only_caps); shapes[ch] = day, adv, night
        def pts(cs): return [(round(x), round(y)) for c in cs for s in c for x, y in (s[0], s[1])]
        a, b = pts(day), pts(night); g = Glyph(); g.numberOfContours = len(day); g.coordinates = GlyphCoordinates(a)
        flags = [1, 0] * (len(a) // 2); flags[0] |= 0x40; g.flags = array('B', flags)
        ends = list(itertools.accumulate(2 * len(c) for c in day)); g.endPtsOfContours = [e - 1 for e in ends]
        from fontTools.ttLib.tables import ttProgram
        g.program = ttProgram.Program(); g.program.fromBytecode(b''); glyphs[gn] = g; metrics[gn] = (round(adv), min(x for x, _ in a))
        variations[gn] = [TupleVariation({'wght': (0, 1, 1)}, [(q[0] - p[0], q[1] - p[1]) for p, q in zip(a, b)] + [(0, 0)] * 4)]
    if 0x2018 in cmap: cmap[0x2BB] = cmap[0x2018]  # the Hawaiian okina
    nd = Glyph(); nd.numberOfContours = 0; glyphs['.notdef'] = nd; metrics['.notdef'] = (600, 0)
    fb = FontBuilder(UPM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=1900, descent=-500)
    fb.setupNameTable({'familyName': name, 'styleName': 'Regular', 'uniqueFontIdentifier': f'1.001;{name}', 'fullName': name, 'psName': name.replace(' ', '') + '-Regular', 'version': 'Version 1.001',
      'copyright': 'Copyright 2026 Sinaida Krivchenko. ' + big['name'].getDebugName(0).replace('ReservedFont', 'Reserved Font') + '. ' + imb['name'].getDebugName(0) + '.',
      'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org', 'licenseInfoURL': 'https://openfontlicense.org'})
    fb.setupOS2(sTypoAscender=1900, sTypoDescender=-500, sTypoLineGap=0, usWinAscent=2300, usWinDescent=700, sxHeight=IX, sCapHeight=round(cap), usWeightClass=100, fsType=0); fb.setupPost()
    fb.setupFvar([('wght', 100, 100, 900, 'Midnight')], [dict(location={'wght': 100}, stylename='Evening'), dict(location={'wght': 900}, stylename='Midnight')])
    fb.setupGvar(variations)
    kern = [] if only_caps else pairs(shapes, cmap)
    if kern: addOpenTypeFeaturesFromString(fb.font, 'languagesystem DFLT dflt; languagesystem latn dflt; feature kern {\n' + '\n'.join(f'pos {a} {b} {v};' for a, b, v in kern) + '\n} kern;')
    fb.save(f'{OUT}/{file}-{FILE_VERSION[file]}.ttf'); fb.font.flavor = 'woff2'; fb.save(f'{OUT}/{file}-{FILE_VERSION[file]}.woff2'); print(len(order), 'glyphs', len(kern), 'pairs')
    return shapes
# ---------- spacing: the white between two letters is compared with the white inside n
EDGES = {}
def edge(shape, right):
    k = id(shape[0]), right
    if k not in EDGES: EDGES[k] = measure(shape, right)
    return EDGES[k]
def measure(shape, right):
    cs, adv, _ = shape; e = []
    for y in range(40, IX, 40):
        xs = width(cs, y + .5); e.append(min(260, (adv - xs[-1]) if right else xs[0]) if xs else 260)
    return e
def air(a, b): g = [p + q for p, q in zip(a, b)]; return sum(min(v, 230) for v in g) / len(g), min(g)
def pairs(shapes, cmap):
    target = air(edge(shapes['n'], True), edge(shapes['n'], False))[0]; out = []
    for low in ('abcdefghijklmnopqrstuvwxyz', 'абвгґдеёєжзиіїйклмнопрстуўфхцчшщъыьэюя'):
      caps = low.upper()
      for a in low + caps:
        ea = edge(shapes[a], True)
        for b in low:
            mean, near = air(ea, edge(shapes[b], False)); v = (target - mean) * (.85 if a in caps else .5); v = max(v, 34 - near) if v < 0 else min(v, 40)
            if abs(v) >= 8: out.append((cmap[ord(a)], cmap[ord(b)], round(v)))
    return out
small = family('Stahlbaum', 'Stahlbaum', 1610, False)
tall = family('Stahlbaum Initials', 'StahlbaumInitials', 2080, True)
target = air(edge(small['n'], True), edge(small['n'], False))[0]; tuck = {}
for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ':
    v = [max(target - air(edge(tall[c], True), edge(small[b], False))[0], 30 - air(edge(tall[c], True), edge(small[b], False))[1]) for b in ('aehiou' if c < 'Ѐ' else 'аеинор')]
    tuck[c] = round(sum(v) / len(v) / UPM, 3)
print('tuck', {k: v for k, v in tuck.items() if abs(v) > .008})
