"""Cyrillic letters for Stahlbaum, put together from the parts of its Latin.

Every function takes and returns contours: lists of (start, control, end).
"""
T = lambda cs, f: [[tuple(f(*p) for p in s) for s in c] for c in cs]
back = lambda cs: [[s[::-1] for s in c[::-1]] for c in cs]
move = lambda cs, dx, dy=0: T(cs, lambda x, y: (x + dx, y + dy))
grow = lambda cs, kx, ky=1: T(cs, lambda x, y: (x * kx, y * ky))
def ends(cs):
    p = [q for c in cs for s in c for q in (s[0], tuple((a + 2 * b + c) / 4 for a, b, c in zip(*s)))]
    return min(x for x, _ in p), min(y for _, y in p), max(x for x, _ in p), max(y for _, y in p)
def left(cs): return move(cs, -ends(cs)[0])
def mirror(cs): return left(back(T(cs, lambda x, y: (-x, y))))
def flip(cs, h): return left(back(T(cs, lambda x, y: (x, h - y))))
def turn(cs, h): return left(T(cs, lambda x, y: (-x, h - y)))
def poly(pts):
    """A clockwise polygon. A point given as (x, y, True) is the control of a curve."""
    out, cur, ctl = [], pts[0], None
    for p in [*pts[1:], pts[0]]:
        if len(p) == 3: ctl = p[:2]; continue
        out.append((cur, ctl or ((cur[0] + p[0]) / 2, (cur[1] + p[1]) / 2), p)); cur, ctl = p, None
    return [out]
def bar(x0, x1, y, w, slope=0): return poly([(x0, y), (x0, y + w), (x1, y + w + slope), (x1, y + slope)])

def stand(cs, h):
    """Puts a letter exactly between the baseline and h."""
    _, y0, _, y1 = ends(cs); return T(cs, lambda x, y: (x, (y - y0) * h / (y1 - y0)))
def first(cs, y):
    """Both sides of the leftmost stroke at height y."""
    xs = []
    for c in cs:
        for a, m, b in c:
            p = a
            for i in range(1, 9):
                t = i / 8; q = tuple((1 - t) ** 2 * u + 2 * t * (1 - t) * v + t * t * w for u, v, w in zip(a, m, b))
                if (p[1] - y) * (q[1] - y) < 0: xs.append(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]))
                p = q
    return sorted(xs)[:2]
def alphabet(up, h, stem, hair, breve, big_letter, own):
    """up gives an upright letter of height h with its left edge at 0. own holds letters taken as they are."""
    I = stand(up('I'), h); iw = ends(I)[2]; mid = iw / 2; sl = hair * .35 if big_letter else 0
    gap = stem * (3.0 if big_letter else 2.6)             # from one stem to the next
    tight = gap * (.84 if big_letter else .96)           # the same in letters of three stems
    two = lambda: I + move(I, gap)
    P = flip(stand(up('P'), h), h); G = flip(stand(up('L'), h), h); L = turn(stand(up('V'), h), h); R = mirror(up('R')); K = up('K'); C = mirror(up('C')); O = up('O')
    tail = lambda x: poly([(x - hair, hair), (x + stem * .55, hair), (x + stem * .55, -h * .15), (x + stem * .55 - hair, -h * .15), (x + stem * .2, 0)])
    arm = lambda x0, x1: poly([(x0, h), (x1, h), (x1, h - hair), (x0 + hair * 1.7, h - hair), (x0 + hair, h * .77), (x0, h * .77)])
    n = {}
    d = hair * (2.1 if big_letter else 2.0); x0, x1 = mid + stem * .3, gap + mid - stem * .3
    n['И'] = two() + poly([(x0, h * .05), (x0, h * .05 + d * 2.2), (x1, h * .95), (x1, h * .95 - d * 2.2)])
    n['П'] = two() + bar(mid, mid + gap, h - hair, hair)
    n['Н'] = own.get('Н') or two() + bar(mid, mid + gap, h * .5, hair, sl)
    n['Ц'] = two() + bar(mid, mid + gap, 0, hair) + tail(gap + iw - hair * .5)
    n['Ш'] = I + move(I, tight) + move(I, 2 * tight) + bar(mid, mid + 2 * tight, 0, hair)
    n['Щ'] = n['Ш'] + tail(2 * tight + iw - hair * .5)
    n['Џ'] = two() + bar(mid, mid + gap, 0, hair) + poly([(mid + gap / 2 - stem * .3, hair), (mid + gap / 2 + stem * .3, hair), (mid + gap / 2, -h * .16)])
    n['Г'] = G; gx = ends(G)[2]
    n['Ґ'] = G + poly([(gx - hair, h - hair), (gx - hair, h * 1.14), (gx, h * 1.14), (gx, h - hair)])
    n['Ь'] = P; pw = ends(P)[2]
    n['Ъ'] = move(P, stem * 1.25) + arm(0, stem * 1.25 + mid)
    n['Ы'] = P + move(I, pw + stem * .55)
    if big_letter: n['Б'] = P + bar(mid, pw * .86, h - hair, hair) + poly([(pw * .86 - hair, h), (pw * .86, h), (pw * .86, h * .8), (pw * .86 - hair, h * .8)])
    lw = ends(L)[2]
    n['Л'] = L
    n['Д'] = move(L, stem * .2) + bar(0, lw + stem * .4, 0, hair) + poly([(0, hair), (hair * 1.5, hair), (hair, -h * .15), (0, -h * .15)]) + poly([(lw + stem * .4 - hair * 1.5, hair), (lw + stem * .4, hair), (lw + stem * .4, -h * .15), (lw + stem * .4 - hair, -h * .15)])
    # The stem of K keeps its place, the mirrored arms go to its other side.
    a, b = first(K, h * .247); kw = ends(K)[2]; n['Ж'] = mirror(K) + move(K, kw - a - b)
    n['Я'] = R
    cw = ends(C)[2]
    n['Э'] = C + bar(cw * .3, cw - stem * .5, h * .5 - hair / 2, hair, sl)
    c = left(up('C')); n['Є'] = c + bar(stem * .5, cw * .7, h * .5 - hair / 2, hair, sl)
    o = grow(O, .92); n['Ю'] = I + bar(mid, iw + stem * .95, h * .5, hair, sl) + move(o, iw + stem * .42)
    f = grow(O, .9 if big_letter else .82, .8 if big_letter else 1); fw = ends(f)[2]; lift = h * .1 if big_letter else 0; ov = stem * .86
    if big_letter: post = move(I, fw - ov / 2 - mid)
    else: post = move(T(I, lambda x, y: (x, y * 1.75 - h * .42)), fw - ov / 2 - mid)
    n['Ф'] = move(f, 0, lift) + post + move(f, fw - ov, lift)
    # The bowl of Ч: a stem that turns into a hairline and meets the right stem.
    q = gap * (.86 if big_letter else .94); s = stem * .5; y0 = h * .5
    n['Ч'] = poly([(mid - s, h), (mid + s, h), (mid + s, y0 + h * .13), (mid + s, y0, True), (mid + s + gap * .24, y0, ), (mid + q * .8, y0, True), (mid + q, y0 + h * .1), (mid + q, y0 + h * .1 - hair * 1.3), (mid + q * .8, y0 - hair * 1.15, True), (mid + s + gap * .1, y0 - hair * 1.15), (mid - s, y0 - hair, True), (mid - s, y0 + h * .13)]) + bar(0, iw, h - hair, hair) + move(I, q)
    n['З'] = up('3')
    for a, b in (('Й', 'И'), ('Ў', 'У')):
        base = n.get(b) or own.get(b)
        if base:
            x0, _, x1, y1 = ends(base); b0 = ends(breve); n[a] = base + move(breve, (x0 + x1) / 2 - (b0[0] + b0[2]) / 2, y1 + hair * .9 - b0[1] if big_letter else 0)
    if own.get('Н'): n['Н'] = own['Н']
    return n

def be(o, h, stem, hair):
    """Small be: the bowl of o, whose left side climbs over it and leaves to the right in a wave.
    The open top with its flag keeps it apart from the figure six."""
    from math import hypot
    x0, _, x1, _ = ends(o); w = x1 - x0; s = stem * .94
    # the middle of the stroke and its width, from the side of the bowl to the tip of the flag
    knots = [(x0 + s * .52, h * .46, s), (x0 + s * .50, h * .80, s * 1.0), (x0 + s * .86, h * 1.10, s * .80), (x0 + w * .56, h * 1.262, s * .66), (x0 + w * .86, h * 1.318, s * .62), (x0 + w * 1.03, h * 1.42, hair * 1.25), (x0 + w * 1.055, h * 1.56, hair * .95)]
    mid = []
    for i in range(len(knots) - 1):
        p = [knots[max(0, i - 1)], knots[i], knots[i + 1], knots[min(len(knots) - 1, i + 2)]]
        for j in range(5):
            t = j / 5; mid.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*p)))
    mid.append(knots[-1]); one, two = [], []
    for i, (x, y, k) in enumerate(mid):
        a, b = mid[max(0, i - 1)], mid[min(len(mid) - 1, i + 1)]; l = hypot(b[0] - a[0], b[1] - a[1]); nx, ny = -(b[1] - a[1]) / l, (b[0] - a[0]) / l
        one.append((x + nx * k / 2, y + ny * k / 2)); two.append((x - nx * k / 2, y - ny * k / 2))
    return o + poly(one + two[::-1])

def signs(h, stem, hair):
    """A few signs of the theatre and of the season."""
    from math import cos, sin, pi
    def oval(cx, cy, rx, ry, tilt=0):
        p = []
        for i in range(9):
            a = -2 * pi * i / 8; k = 1 / cos(pi / 8); b = a + pi / 8
            for ang, m, off in ((b, k, True), (a, 1, False)):
                if i == 0 and off: continue
                x, y = rx * m * cos(ang), ry * m * sin(ang); q = (cx + x * cos(tilt) - y * sin(tilt), cy + x * sin(tilt) + y * cos(tilt))
                p.append((*q, True) if off else q)
        return poly(p[:-1])
    note = lambda x: oval(x, 130, 190, 125, .35) + bar(x + 150, x + 150 + hair * 1.5, 150, h - 150)
    flag = poly([(340, h), (360, h - 260, True), (600, h - 520), (700, h - 700, True), (560, h - 900), (610, h - 660, True), (340, h - 440)])
    out = {'♪': move(note(190), 0) + flag, '♫': note(190) + note(790) + poly([(340, h), (940 + hair * 1.5, h + 90), (940 + hair * 1.5, h - 90), (340, h - 180)])}
    star = []
    for i in range(10): a = pi / 2 - i * pi / 5; r = 520 if i % 2 == 0 else 200; star.append((520 + r * cos(a), 660 + r * sin(a)))
    out['★'] = poly(star)
    flake = []; r = 620; w = hair * .8
    for i in range(6):
        a = pi / 2 - i * pi / 3; u = lambda d, s, a=a: (620 + d * cos(a) - s * sin(a), 700 + d * sin(a) + s * cos(a))
        flake += poly([u(0, w), u(r, w * .6), u(r, -w * .6), u(0, -w)]) + oval(*u(r + 20, 0), 46, 46)
        for d, l in ((.42, .3), (.7, .2)):
            for sgn in (1, -1):
                e = u(r * (d + l * .7), sgn * r * l * .72); b0, b1 = u(r * d - w, 0), u(r * d + w * 1.4, 0)
                tri = [b0, e, b1]; ar = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(tri, tri[1:] + tri[:1]))
                flake += poly(tri if ar < 0 else tri[::-1])
    out['❄'] = flake
    return out
