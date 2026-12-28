"""Builds Stahlbaum Tale, the text face of The Nut, from Old Standard.

Every letter is drawn large, inked and pressed: hairlines gain weight, stems
open a little towards both ends, corners fill with ink, and the edge is never
quite straight. The print is then traced back into curves.
Usage: python3 build.py SOURCE.ttf OUT_DIR Regular|Italic|Bold
With no source it only cuts the web files again: python3 build.py web OUT_DIR Regular
Needs fontTools, brotli, numpy, scipy, pillow, potracer.
"""
import sys, zlib
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import potrace
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
SRC, OUT, STYLE = sys.argv[1:4]
VERSION = '1.000'
K = 2                      # pixels in one unit
PAD = 60
# hair: extra height of thin horizontals; ink: spread everywhere; flare: extra spread at the ends of a stem; soft: how far ink fills a corner; sway: unevenness of the edge
SET = {'Regular': dict(hair=7, ink=2.6, flare=5.5, soft=6.5, sway=2.2, track=-16),
       'Italic': dict(hair=5, ink=3.2, flare=3.0, soft=6.0, sway=2.0, track=-10),
       'Bold': dict(hair=8, ink=1.0, flare=4.0, soft=7.0, sway=2.4, track=-12)}[STYLE]
# one web file for each script: an English page never loads Cyrillic
WEB = {'latin': [*range(0x20, 0x100), 0x152, 0x153, *range(0x2009, 0x2040), 0x20ac, 0x2122], 'ext': [*range(0x100, 0x152), *range(0x154, 0x400), *range(0x2190, 0x2213)], 'cyrillic': [*range(0x400, 0x460), 0x490, 0x491, 0x2116]}
KEEP = [*range(0x20, 0x180), *range(0x400, 0x460), 0x490, 0x491, 0x2c6, 0x2dc, 0x301, 0x300, 0x306, 0x308, *range(0x2010, 0x2027), 0x2030, 0x2032, 0x2033, 0x2039, 0x203a, 0x20ac, 0x2116, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x202f, 0x2009, 0x200a]

def cut(path):
    for part, codes in WEB.items():
        f = TTFont(path + '.ttf'); o = subset.Options(); o.layout_features = ['*']; o.hinting = False
        s = subset.Subsetter(o); s.populate(unicodes=codes); s.subset(f); f.flavor = 'woff2'; f.save(f'{path}-{part}.woff2')

if SRC == 'web': cut(f'{OUT}/StahlbaumTale-{STYLE}-{VERSION}'); sys.exit()
font = TTFont(SRC)
opt = subset.Options(); opt.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'liga']; opt.name_IDs = ['*']; opt.notdef_outline = True; opt.hinting = False
s = subset.Subsetter(opt); s.populate(unicodes=KEEP); s.subset(font)
glyphs, cmap, glyf = font.getGlyphSet(), font.getBestCmap(), font['glyf']
XH, CAP = font['OS/2'].sxHeight, font['OS/2'].sCapHeight

def rings(name):
    pen = DecomposingRecordingPen(glyphs); glyphs[name].draw(pen); out = []; cur = None
    for op, a in pen.value:
        if op == 'moveTo': pts = [a[0]]; cur = a[0]
        elif op == 'lineTo': pts.append(a[0]); cur = a[0]
        elif op == 'qCurveTo':
            if a[-1] is None:
                off = a[:-1]; cur = tuple((p + q) / 2 for p, q in zip(off[-1], off[0])); pts = [cur]; a = (*off, cur)
            for c, p in decomposeQuadraticSegment(a):
                pts += [tuple((1 - t) ** 2 * u + 2 * t * (1 - t) * v + t * t * w for u, v, w in zip(cur, c, p)) for t in np.linspace(.1, 1, 10)]; cur = p
        elif op == 'closePath': out.append(pts)
    return out

def plate(name, box):
    """The letter as black pixels, by the nonzero rule."""
    x0, y0, x1, y1 = box; size = ((x1 - x0) * K, (y1 - y0) * K); wind = np.zeros(size[::-1], np.int16)
    for r in rings(name):
        im = Image.new('1', size); ImageDraw.Draw(im).polygon([((x - x0) * K, (y1 - y) * K) for x, y in r], fill=1)
        turn = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1])) > 0 else -1
        wind += turn * np.asarray(im, np.int16)
    return wind != 0

def bounds(name):
    pts = [p for r in rings(name) for p in r]
    if not pts: return None
    xs, ys = zip(*pts); return int(min(xs)) - PAD, int(min(ys)) - PAD, int(max(xs)) + PAD, int(max(ys)) + PAD

def runs(row):
    d = np.flatnonzero(np.diff(np.r_[0, row.astype(int), 0])); return list(zip(d[::2], d[1::2]))

def phi():
    """A plain ф for the regular and the bold: the left half of d, the right half of p, one stem."""
    d, p = cmap[ord('d')], cmap[ord('p')]; box = (-100, -320, 1100, 800); D, P = plate(d, box), plate(p, box)
    mid = (800 - XH // 2) * K; stem_d, stem_p = runs(D[mid])[-1], runs(P[mid])[0]; w = stem_d[1] - stem_d[0]
    out = np.zeros((D.shape[0], D.shape[1] * 2), bool); at = D.shape[1]
    left = D[:, :stem_d[1]]; out[:, at + w - left.shape[1]:at + w] |= left
    right = P[:, stem_p[0]:]; out[:, at:at + right.shape[1]] |= right
    low = P[(800 + 40) * K:]; out[(800 + 40) * K:, at - stem_p[0]:at - stem_p[0] + low.shape[1]] |= low
    xs = np.flatnonzero(out.any(0)); side = 38; x0 = xs[0] // K - side - PAD
    return out[:, x0 * K:(xs[-1] // K + PAD + 2) * K], (side - PAD, -320, 0, 800), (xs[-1] - xs[0]) // K + 2 * side

def press(job):
    name, a, box = job; x0, y0, x1, y1 = box; h, w = a.shape; seed = np.random.default_rng(zlib.crc32(name.encode()))
    top = y1 - np.arange(h) / K                                     # height of every row
    a = nd.binary_dilation(a, np.ones((SET['hair'] * K // 2 * 2 + 1, 1)))    # thin horizontals
    dist = nd.distance_transform_edt(~a) - nd.distance_transform_edt(a)
    small = top.reshape(-1, 1); tall = a[:int((y1 - XH - 60) * K)].any() if y1 > XH + 60 else False
    end = CAP if tall else XH
    t = np.clip(small / end, 0, 1); open_ = (np.abs(2 * t - 1) ** 2.6) * SET['flare']  # stems open towards both ends
    noise = nd.zoom(seed.normal(size=(h // 90 + 4, w // 90 + 4)), 90, order=3)[:h, :w]
    field = SET['ink'] - SET['flare'] * .30 + open_ + noise * SET['sway'] * .5 - dist / K
    ink = nd.gaussian_filter(1 / (1 + np.exp(-np.clip(field * 1.6, -30, 30))), SET['soft'] * K / 2) > .5
    pen = TTGlyphPen(None); q = Cu2QuPen(pen, 1.4, reverse_direction=False)
    P = lambda p: (p.x / K + x0, y1 - p.y / K)
    for c in potrace.Bitmap(~ink).trace(turdsize=60, alphamax=1.2, opttolerance=1.4):
        q.moveTo(P(c.start_point))
        for g in c.segments:
            if g.is_corner: q.lineTo(P(g.c)); q.lineTo(P(g.end_point))
            else: q.curveTo(P(g.c1), P(g.c2), P(g.end_point))
        q.closePath()
    return name, pen.glyph()

if __name__ == '__main__':
    jobs, wide = [], {}
    for n in font.getGlyphOrder():
        b = bounds(n)
        if n == cmap.get(ord('ф')) and STYLE != 'Italic': a, b, wide[n] = phi(); b = (b[0], b[1], b[0] + a.shape[1] // K, b[3]); jobs.append((n, a, b))
        elif b: jobs.append((n, plate(n, b), b))
    with Pool(3) as pool: done = dict(pool.imap_unordered(press, jobs, 4))
    marks = {n for c, n in cmap.items() if 0x300 <= c < 0x370}
    for n in font.getGlyphOrder():
        if n in done: glyf[n] = done[n]
        g = glyf[n]; g.recalcBounds(glyf); adv, _ = font['hmtx'][n]; adv = wide.get(n, adv)
        if adv and n not in marks:
            adv += SET['track']
            if n in done: g.coordinates.translate((SET['track'] // 2, 0)); g.recalcBounds(glyf)
        font['hmtx'][n] = (adv, getattr(g, 'xMin', 0) if g.numberOfContours else 0)
    family = 'Stahlbaum Tale'; name = font['name']
    old = name.getDebugName(0); name.names = []
    for i, v in {0: f'{old}. Stahlbaum Tale is a modified version of Old Standard, made for The Nut, 2026.', 1: family, 2: STYLE, 3: f'{VERSION};StahlbaumTale-{STYLE}', 4: f'{family} {STYLE}', 5: f'Version {VERSION}', 6: f'StahlbaumTale-{STYLE}',
                 13: 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', 14: 'https://openfontlicense.org'}.items():
        name.setName(v, i, 3, 1, 0x409)
    font['head'].fontRevision = float(VERSION)
    for t in ('FFTM', 'DSIG', 'gasp', 'GDEF') if 'mark' not in opt.layout_features else ('FFTM', 'DSIG', 'gasp'):
        if t in font: del font[t]
    font['maxp'].recalc(font); path = f'{OUT}/StahlbaumTale-{STYLE}-{VERSION}'
    font.save(path + '.ttf'); cut(path); print(path, len(done))
