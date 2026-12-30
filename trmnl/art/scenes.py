"""The screen's pixel art. One pixel here is one Mac pixel: 3 x 3 on the panel.

    python3 trmnl/art/scenes.py      (needs numpy and pillow)

The look comes from Leo's Adventure (docs/ART_BIBLE.md there): a hushed old house at night, seen from
a baby's height, where light only comes from things in the room.
"""
import math
from pathlib import Path

import numpy as np

from pixel import Scene

OUT = Path(__file__).resolve().parents[2] / "app/components/trmnl/platinum/art"
W, H = 280, 92  # the pictures in Up Next, before `quiet` trims them to 86


# --- Shared bits

def planks(s, y1, step=12):
    s.rect(0, 0, s.w, y1, "wall", .62)
    s.grain(0, 0, s.w - 1, y1, .13, vertical=True)
    for x in range(step // 2, s.w, step):
        s.line([(x, 0), (x, y1)], "ink", 0)
        s.line([(x + 1, 0), (x + 1, y1)], "wall", .8)


def pine(s, x, base, h, mat="pine", snow=0.0, sh=.4, side=1):
    """A fir with ragged tiers. `snow` is how much of the moon side is white."""
    s.rect(x, base - 2, x, base + 1, mat, sh * .5)
    for y in range(h):
        tier = max(4, h // 6)
        half = (y / h) * h * .24 + (y % tier) / tier * h * .1
        w = int(half + s.rng.random() * 1.2)
        yy = base - h + y
        s.rect(x - w, yy, x + w, yy, mat, sh)
        if snow and y % tier > tier * .35 and w > 1:
            n = max(1, int(w * snow * (.6 + s.rng.random() * .6)))
            a, b = (x + w - n, x + w) if side > 0 else (x - w, x - w + n)
            s.rect(a, yy, b, yy, "snow", .75)


def moon(s, cx, cy, r):
    box = (cx - r, cy - r, cx + r, cy + r)
    disc = s.mask("ellipse", box)
    s.put(disc, "moon", s.shade(*box, .55, 1.12), lit=True)
    # the seas: soft blobs melted together, then broken up by the dither
    seas = np.zeros((s.h, s.w))
    for x, y, q in ((-.34, -.3, .26), (-.12, -.46, .17), (.12, -.4, .16), (.34, -.2, .2), (.42, .06, .16), (-.5, .02, .2), (-.22, .2, .13), (.06, -.12, .15), (.26, .3, .13)):
        seas += np.exp(-(((s.xx - cx - x * r) ** 2 + (s.yy - cy - y * r) ** 2) / (q * r) ** 2))
    s.sh[disc] -= .42 * np.clip(seas[disc] * 1.5 - .45, 0, 1)
    if r > 30:
        for x, y, c in ((.08, .62, .09), (.5, .46, .06), (-.2, .8, .05), (.66, -.34, .05), (-.02, .3, .05), (-.7, -.34, .04)):
            px, py, q = cx + x * r, cy + y * r, c * r
            s.sh[s.mask("ellipse", (px - q, py - q, px + q, py + q))] = .5
            s.sh[s.mask("ellipse", (px - q + 1.5, py - q + 1.5, px + q, py + q))] = .98
        for i in range(9):  # rays from the big crater
            a, n = i * .7 + .3, r * (.16 + .1 * (i % 3))
            for k in range(int(r * .11), int(n), 2):
                s.dot(cx + .08 * r + k * math.cos(a), cy + .62 * r + k * math.sin(a), "f")


def window(s, x0, y0, x1, y1, day=False, moon_at=None):
    s.rect(x0 - 4, y0 - 4, x1 + 4, y1 + 4, "wood", .62)
    s.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, "ink", 0)
    s.put(s.mask("rectangle", (x0, y0, x1, y1)), "day" if day else "sky", s.fade(y0, y1, .35, 1) if day else s.fade(y0, y1, .25, .9), lit=True)
    if moon_at:
        moon(s, *moon_at)
    s_rng, w = s.rng, x1 - x0
    keep = s.mat.copy(), s.sh.copy(), s.lit.copy()
    n, tall = max(5, w // 13), min(w, y1 - y0)
    for i in range(n):
        pine(s, x0 + int((i + .5) * w / n) + s_rng.randint(-2, 2), y1 - 3, s_rng.randint(int(tall * .3), int(tall * .62)), "far" if day else "pine", snow=.35, sh=.5)
    s.rect(x0, y1 - 4, x1, y1, "snow", .75 if day else .5)
    out = ~s.mask("rectangle", (x0, y0, x1, y1))
    s.mat[out], s.sh[out], s.lit[out] = keep[0][out], keep[1][out], keep[2][out]
    s.lit[~out] = True
    mx, my = (x0 + x1) // 2, y0 + (y1 - y0) * 45 // 100
    s.rect(mx - 1, y0, mx, y1, "wood", .55)
    s.rect(x0, my, x1, my + 1, "wood", .55)
    s.rect(x0 - 6, y1 + 3, x1 + 6, y1 + 6, "wood", .85)
    s.line([(x0 - 6, y1 + 7), (x1 + 6, y1 + 7)], "ink", 0)


def snowfall(s, n, box, c="f"):
    x0, y0, x1, y1 = box
    for _ in range(n):
        s.dot(s.rng.randint(x0, x1), s.rng.randint(y0, y1), c)


def leo(s, cx, cy, asleep=False):
    """Leo's face from the front, 34 x 30: a blond cap of hair, big eyes, the tuft that never lies down."""
    x0, y0, x1, y1 = cx - 16, cy - 14, cx + 16, cy + 14
    for x in (x0 - 2, x1 - 2):
        s.oval(x - 1, cy - 1, x + 5, cy + 7, "ink", 0)
        s.oval(x, cy, x + 4, cy + 6, "skin", .6)
    s.oval(x0 - 1, y0 - 1, x1 + 1, y1 + 1, "ink", 0)
    s.ball(x0, y0, x1, y1, "skin", .5, 1.15)
    head = s.mask("ellipse", (x0, y0, x1, y1))
    fringe = np.array([6 + 1.6 * math.sin(x * .9) + abs(x - cx + 3) ** 1.9 * .045 for x in range(s.w)])
    s.put(head & (s.yy < y0 + fringe[s.xx]), "hair", s.shade(x0, y0, x1, y0 + 18, .3, 1.1))
    for dx in (-9, -4, 2, 7):
        s.line([(cx + dx, y0 + 2 + abs(dx) // 4), (cx + dx + 2, y0 + 5 + abs(dx) // 4)], "hair", 1)
    s.stamp(cx - 3, y0 - 6, """
...000..
..0ee00.
.0e00e0.
.0e0.00.
..0e00..
..0ee0..
""")
    if asleep:
        for x in (cx - 10, cx + 4):
            s.stamp(x, cy + 3, "0.....0\n.0...0.\n..000..")
        s.stamp(cx - 2, cy + 9, ".000.\n0...0\n.000.")
    else:
        for x in (cx - 9, cx + 5):
            s.stamp(x, cy, ".000.\n0ff00\n0f000\n00000\n00000\n.000.")
        s.stamp(cx - 3, cy + 9, "0.....0\n.00000.")
    for x in (cx - 13, cx + 9):
        s.stamp(x, cy + 7, "9.9.9\n.9.9.")


# --- The pictures in Up Next. The title is set in white over the top left, so that corner is
# just wall: the subject stands to the right, and anything on the left stays below y = 44.

def quiet(s, amount=.7):
    """Let the room fall dark behind the title, and trim to size."""
    s.origin(0, 0)
    s.light *= 1 - amount * np.clip((178 - s.xx) / 70, 0, 1) * np.clip((66 - s.yy) / 26, 0, 1)
    return s.render().crop((0, 4, W, 90))


def block(s, x, y, letter):
    s.rect(x, y, x + 15, y + 15, "ink", 0)
    s.rect(x + 1, y + 1, x + 14, y + 14, "wood", .95)
    s.rect(x + 3, y + 3, x + 12, y + 12, "wood", .4)
    s.stamp(x + 5, y + 4, {"L": "ff...\n" * 6 + "fffff\nfffff", "E": "fffff\nfffff\nff...\nffff.\nffff.\nff...\nfffff\nfffff", "O": ".fff.\nfffff\nff.ff\nff.ff\nff.ff\nff.ff\nfffff\n.fff."}[letter])


def books(s, x, base):
    """A stack of picture books, 38 wide."""
    for i, (dx, w, h, mat, sh) in enumerate(((0, 38, 6, "cloth", .4), (3, 32, 5, "white", .8), (1, 34, 6, "metal", .45))):
        y = base - 6 * (i + 1) - (i == 0)
        s.rect(x + dx, y, x + dx + w, y + 6, "ink", 0)
        s.rect(x + dx + 1, y + 1, x + dx + w - 1, y + 5, mat, sh)
        s.rect(x + dx + 5, y + 1, x + dx + 7, y + 5, mat, sh * 1.8)


def bear(s, x, base, lo=.5, hi=1.5):
    """A teddy bear sitting on the floor, 26 x 32."""
    y = base - 32
    for bx in ((x + 3, y, x + 10, y + 7), (x + 15, y, x + 22, y + 7), (x + 4, y + 13, x + 21, y + 31), (x + 3, y + 2, x + 22, y + 17),
               (x, y + 15, x + 6, y + 26), (x + 19, y + 15, x + 25, y + 26), (x - 2, y + 24, x + 9, y + 32), (x + 16, y + 24, x + 27, y + 32)):
        s.oval(bx[0] - 1, bx[1] - 1, bx[2] + 1, bx[3] + 1, "ink", 0)
        s.ball(*bx, "wood", lo, hi)
    s.oval(x + 8, y + 9, x + 17, y + 16, "white", .8)
    s.stamp(x + 7, y + 7, "00.......00\n00.......00\n....000....\n.....0.....\n...0.0.0...\n....0.0....")
    for fx in (x, x + 18):
        s.oval(fx + 1, y + 26, fx + 6, y + 31, "white", .7)


def solids(day=False):
    s = Scene(W, H, ambient=.62 if day else .42)
    planks(s, 68)
    window(s, 226, 14, 262, 46, day)
    # table and its cloth
    s.rect(0, 68, W, H, "cloth", .5)
    for y in range(68, H, 8):
        for x in range(0, W, 8):
            if (x // 8 + y // 8) % 2:
                s.rect(x, y, x + 7, y + 7, "cloth", .18)
    s.rect(0, 67, W, 68, "white", .95)
    # his mug
    s.oval(54, 54, 68, 70, "ink", 0)
    s.oval(55, 55, 67, 69, "white", .8)
    s.oval(57, 58, 64, 66, "ink", 0)
    s.rect(37, 50, 59, 75, "ink", 0)
    s.rect(38, 51, 58, 74, "white", s.tube(38, 58, .5, 1.2))
    s.rect(38, 55, 58, 57, "cloth", .2)
    s.stamp(44, 61, "....0....\n...000...\n000000000\n.0000000.\n..00000..\n.000.000.\n.0.....0.")
    s.oval(38, 48, 58, 53, "ink", 0)
    s.oval(39, 49, 57, 52, "metal", .5)
    # half a banana's worth of slices
    for x, y in ((86, 72), (97, 75), (107, 71)):
        s.oval(x - 1, y - 1, x + 10, y + 6, "ink", 0)
        s.oval(x, y, x + 9, y + 5, "white", .95)
        s.stamp(x + 3, y + 2, "8.8")
    s.origin(150, 8)
    s.line([(33, -8), (33, 3)], "ink", 0, 1)
    s.poly([(28, 3), (38, 3), (48, 13), (18, 13)], "metal", s.tube(18, 48, .35, 1))
    s.rect(18, 13, 48, 14, "glow", 1, lit=True)
    s.glow(33, 24, 34, .8, 40)
    s.glow(36, 72, 70, .6, 16)
    s.shaft([(20, 14), (46, 14), (76, 62), (-8, 62)], .22)
    s.oval(12, 66, 66, 76, "ink", 0)
    # spoon standing in the bowl
    s.line([(50, 42), (66, 22)], "ink", 0, 5)
    s.line([(50, 42), (66, 22)], "metal", .95, 3)
    # porridge, then the bowl
    s.ball(14, 38, 58, 56, "white", .5, .95)
    s.ball(22, 35, 40, 50, "white", .55, 1.05)
    s.ball(36, 37, 53, 50, "white", .5, .95)
    for x, y in ((23, 40), (34, 38), (45, 41)):
        s.stamp(x, y, ".00.\n0f30\n0330\n.00.")
    bowl = s.mask("ellipse", (10, 24, 62, 72)) & (s.yy >= 46)
    s.put(bowl, "metal", s.tube(10, 62, .28, 1.05, .28))
    s.put(bowl & (s.yy >= 51) & (s.yy <= 54), "ink", 0)
    s.put(bowl & (s.yy >= 57) & (s.yy <= 57), "metal", s.tube(10, 62, .1, .5, .28))
    s.rect(9, 45, 63, 47, "white", s.tube(9, 63, .5, 1.2, .28))
    s.line([(9, 48), (63, 48)], "ink", 0)
    s.rect(26, 71, 46, 73, "metal", s.tube(26, 46, .2, .8))
    for x, y in ((23, 27), (31, 24), (39, 28)):
        s.stamp(x, y - 4, "..e.\n.e..\n.e..\n..e.\n...e\n...e\n..e.\n.e..")
    return quiet(s, .35 if day else .7)


def bottle_at(s, x, y, h=1.0):
    """A bottle of milk, 24 x 54, top left at (x, y)."""
    def shape(x0, y0, x1, y1, mat, sh):
        s.rect(x0, y0, x1, y1, mat, sh)
    s.poly([(x + 9, y + 4), (x + 14, y + 4), (x + 18, y + 13), (x + 5, y + 13)], "ink", 0)
    s.oval(x + 8, y - 1, x + 15, y + 9, "ink", 0)
    s.poly([(x + 10, y + 3), (x + 13, y + 3), (x + 16, y + 12), (x + 7, y + 12)], "cloth", s.tube(x + 6, x + 17, .4, 1.1))
    s.oval(x + 9, y, x + 14, y + 7, "cloth", s.tube(x + 8, x + 15, .5, 1.1))
    shape(x + 1, y + 12, x + 22, y + 19, "ink", 0)
    shape(x + 2, y + 13, x + 21, y + 18, "dark", s.tube(x + 2, x + 21, .3, 1.4))
    for i in range(x + 4, x + 21, 3):
        s.line([(i, y + 14), (i, y + 17)], "ink", 0)
    s.poly([(x + 3, y + 20), (x + 20, y + 20), (x + 24, y + 25), (x + 24, y + 51), (x + 21, y + 54), (x + 2, y + 54), (x - 1, y + 51), (x - 1, y + 25)], "ink", 0)
    s.poly([(x + 4, y + 20), (x + 19, y + 20), (x + 23, y + 25), (x + 23, y + 50), (x + 20, y + 53), (x + 3, y + 53), (x, y + 50), (x, y + 25)], "metal", s.tube(x, x + 23, .4, .85, .25))
    s.poly([(x + 1, y + 29), (x + 22, y + 29), (x + 22, y + 50), (x + 20, y + 52), (x + 3, y + 52), (x + 1, y + 50)], "white", s.tube(x, x + 23, .45, 1.25, .28))
    s.line([(x + 1, y + 29), (x + 22, y + 29)], "white", .3)
    for i, yy in enumerate(range(y + 32, y + 51, 4)):
        s.line([(x + (15 if i % 2 else 12), yy), (x + 19, yy)], "ink", 0)
    s.line([(x + 3, y + 24), (x + 3, y + 48)], "white", 1.3)


def bottle(day=False):
    s = Scene(W, H, ambient=.62 if day else .44)
    planks(s, 78)
    window(s, 164, 9, 262, 64, day, None if day else (186, 25, 9))
    snowfall(s, 24, (165, 10, 261, 60))
    s.rect(0, 73, W, H, "wood", .7)
    s.grain(0, 75, W - 1, H - 1, .2)
    s.rect(0, 72, W, 73, "wood", 1.2)
    s.line([(0, 84), (W, 84)], "ink", 0)
    s.glow(214, 74, 60, .8, 26)
    s.poly([(212, 82), (234, 82), (254, 89), (224, 89)], "ink", 0)
    bottle_at(s, 206, 28)
    for x, letter in ((30, "L"), (48, "E"), (67, "O")):  # wooden blocks for company
        block(s, x, 68, letter)
    return quiet(s, .35 if day else .7)


def nurse(day=False):
    s = Scene(W, H, ambient=.55 if day else .3)
    planks(s, 76)
    window(s, 142, 13, 176, 50, day, None if day else (151, 23, 5))
    s.rect(0, 76, W, H, "wood", .55)
    s.grain(0, 77, W - 1, H - 1, .16)
    for y in (81, 87):
        s.line([(0, y), (W, y)], "ink", 0)
    s.rect(0, 75, W, 76, "wood", .8)
    books(s, 24, 85)
    bear(s, 74, 86)
    s.origin(174, 8)
    # rug
    s.glow(-100, 74, 50, .35, 16)
    s.oval(-14, 70, 92, 82, "cloth", .3)
    s.oval(-10, 71, 88, 81, "cloth", .6)
    s.oval(-5, 73, 83, 79, "cloth", .35)
    # lamp
    s.rect(71, 34, 72, 70, "metal", .9)
    s.oval(65, 69, 78, 73, "metal", .5)
    s.poly([(66, 16), (77, 16), (82, 33), (61, 33)], "glow", s.fade(16, 33, .5, 1), lit=True)
    s.line([(61, 34), (82, 34)], "ink", 0)
    s.glow(70, 36, 34, 1.05, 34)
    # wingback chair, seen from the front
    s.poly([(27, 30), (32, 25), (54, 25), (59, 30), (60, 62), (26, 62)], "ink", 0)
    s.poly([(28, 31), (33, 26), (53, 26), (58, 31), (58, 60), (28, 60)], "cloth", s.shade(20, 20, 62, 70, .22, .9, .7, -.4))
    for y in range(32, 50, 6):
        for x in range(35 + (y // 6 % 2) * 4, 54, 8):
            s.stamp(x, y, "00\n.d")
    for a, b in ((19, 31), (55, 67)):
        s.oval(a - 1, 43, b + 1, 55, "ink", 0)
        s.rect(a - 1, 49, b + 1, 70, "ink", 0)
        s.oval(a, 44, b, 54, "cloth", s.shade(a, 44, b, 54, .4, 1))
        s.rect(a, 50, b, 69, "cloth", s.tube(a, b, .3, .85, .7))
    s.rect(31, 54, 55, 62, "ink", 0)
    s.oval(31, 51, 55, 60, "white", s.shade(31, 51, 55, 60, .5, 1.1, .6, -.6))
    s.rect(32, 62, 54, 69, "cloth", .4)
    # his blanket, thrown over the arm
    s.poly([(20, 45), (30, 44), (31, 62), (28, 60), (25, 63), (22, 60), (19, 62)], "white", .95)
    for y in (49, 55):
        s.line([(20, y), (30, y)], "ink", 0)
    for x in (21, 64):
        s.rect(x, 70, x + 2, 73, "ink", 0)
    return quiet(s, .35 if day else .7)


def cup(s, x, base, k=1.0):
    """A two-handled trophy with a star on it, standing at (x, base)."""
    p = lambda dx, dy: (x + dx * k, base - dy * k)
    for d in (-1, 1):  # handles
        pts = [p(d * 13, 46), p(d * 22, 45), p(d * 23, 36), p(d * 18, 29), p(d * 9, 25)]
        s.line(pts, "ink", 0, 5)
        s.line(pts, "metal", .85 if d < 0 else .5, 3)
    bowl = [p(-16, 52), p(16, 52), p(15, 38), p(10, 26), p(3, 20), p(3, 12), p(-3, 12), p(-3, 20), p(-10, 26), p(-15, 38)]
    s.poly([(a + (1 if a > x else -1), b + (1 if b > base - 40 else -1)) for a, b in bowl], "ink", 0)
    s.poly(bowl, "metal", s.tube(x - 16 * k, x + 16 * k, .3, 1.1, .3))
    s.oval(*p(-17, 55), *p(17, 49), "ink", 0)
    s.oval(*p(-16, 54), *p(16, 50), "metal", .45)
    for w, y0, y1 in ((9, 13, 8), (14, 8, 0)):  # foot
        s.rect(*p(-w - 1, y0 + 1), *p(w + 1, y1), "ink", 0)
        s.rect(*p(-w, y0), *p(w, y1 + 1), "dark", s.tube(x - w * k, x + w * k, .3, 1.5))


def star(s, cx, cy, r, sh=1.1, lit=False):
    pts = [(cx + (r if i % 2 == 0 else r * .45) * math.sin(i * math.pi / 5), cy - (r if i % 2 == 0 else r * .45) * math.cos(i * math.pi / 5)) for i in range(10)]
    s.poly([(cx + (a - cx) * (r + 2) / r, cy + (b - cy) * (r + 2) / r) for a, b in pts], "ink", 0)
    s.poly(pts, "glow" if sh else "ink", sh, lit)


def trophies():
    """The shelf where he keeps his firsts."""
    s = Scene(W, H, ambient=.42)
    planks(s, H)
    s.glow(206, 34, 46, 1.0, 44)
    s.glow(206, 74, 90, .5, 14)
    for x in (24, 256):  # brackets
        s.poly([(x - 3, 80), (x + 3, 80), (x + 3, 91), (x - 3, 91)], "ink", 0)
    s.rect(0, 75, W, 81, "wood", 1)
    s.grain(0, 76, W - 1, 80, .18)
    s.line([(0, 74), (W, 74)], "ink", 0)
    s.line([(0, 75), (W, 75)], "wood", 1.4)
    s.line([(0, 82), (W, 82)], "ink", 0)
    for i, (x, c) in enumerate(((22, "L"), (39, "E"), (56, "O"))):
        block(s, x, 58, c)
    bear(s, 92, 73, .5, 1.3)
    # a medal, pinned to the wall
    for x, y in ((258, 22),):
        s.poly([(x - 6, y), (x + 6, y), (x + 2, y + 18), (x - 2, y + 18)], "ink", 0)
        s.poly([(x - 5, y), (x - 1, y), (x + 1, y + 16), (x - 1, y + 16)], "cloth", .7)
        s.poly([(x + 1, y), (x + 5, y), (x + 1, y + 16)], "cloth", .35)
        s.oval(x - 9, y + 14, x + 9, y + 32, "ink", 0)
        s.ball(x - 8, y + 15, x + 8, y + 31, "metal", .4, 1.05)
        star(s, x, y + 23.5, 5, .9)
    cup(s, 206, 73, 1.05)
    star(s, 206, 37, 7, 0)
    cup(s, 168, 73, .42)
    cup(s, 242, 73, .5)
    for x, y in ((186, 14), (229, 24), (222, 9)):  # twinkles
        s.stamp(x, y, "..8..\n..f..\n8fff8\n..f..\n..8..")
    return quiet(s, .75)


def crib(s, x0, y0, x1, y1, sh=.9):
    """Front rail of a cot, with the mattress behind it."""
    for x in range(x0 + 7, x1 - 3, 7):
        s.rect(x - 1, y0 + 4, x + 2, y1 - 4, "ink", 0)
        s.rect(x, y0 + 4, x + 1, y1 - 4, "wood", sh)
    for y in (y0, y1 - 5):
        s.rect(x0, y - 1, x1, y + 5, "ink", 0)
        s.rect(x0, y, x1, y + 4, "wood", sh)
        s.line([(x0, y), (x1, y)], "wood", sh * 1.4)
    for x in (x0 - 2, x1 - 3):
        s.rect(x - 1, y0 - 7, x + 6, y1 + 7, "ink", 0)
        s.rect(x, y0 - 4, x + 5, y1 + 6, "wood", s.tube(x, x + 5, sh * .6, sh * 1.2))
        s.ball(x - 1, y0 - 10, x + 6, y0 - 3, "wood", .4, 1.3)


def sleeper(s, cx, cy, lo, hi, foot):
    """Leo in his cot, on his back, face tipped our way, with the blanket pulled up."""
    s.oval(cx - 20, cy + 1, cx + 14, cy + 22, "ink", 0)
    s.oval(cx - 19, cy + 2, cx + 13, cy + 22, "white", s.shade(cx - 19, cy + 2, cx + 13, cy + 22, lo, hi * .9))
    box = (cx - 13, cy - 12, cx + 12, cy + 12)
    s.oval(box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1, "ink", 0)
    s.put(s.mask("ellipse", box), "skin", s.shade(*box, lo, hi, .3, -.7))
    fringe = np.array([4.5 + 1.4 * math.sin(x * .9) + abs(min(x - cx - 3, 0)) ** 1.9 * .06 for x in range(s.w)])
    s.put(s.mask("ellipse", box) & (s.yy < box[1] + fringe[s.xx]), "hair", s.shade(*box, lo, hi * 1.1, .3, -.7))
    s.stamp(cx - 1, box[1] - 5, "..00.\n.0..0\n.0.0.\n..0..\n..0..")
    for x in (cx - 7, cx + 3):
        s.stamp(x, cy + 1, "0...0\n.000.")
    s.stamp(cx - 1, cy + 6, ".00.\n0..0\n.00.")
    for x in (cx - 9, cx + 6):
        s.stamp(x, cy + 4, "8.8\n.8.")
    hill = s.mask("ellipse", (cx + 2, cy - 5, cx + 72, cy + 40)) & (s.xx < foot)
    edge = s.mask("ellipse", (cx + 1, cy - 6, cx + 73, cy + 41)) & (s.xx < foot)
    s.put(edge & (s.yy > cy - 7) & (s.xx > cx + 11), "ink", 0)
    quilt = hill & (s.xx > cx + 12)
    s.put(quilt, "cloth", s.shade(cx + 2, cy - 5, cx + 60, cy + 36, lo, hi, -.3, -.8))
    for x in range(cx + 18, foot, 9):  # stitched squares
        s.put(quilt & (abs(s.xx - x - (s.yy - cy) * .35) < .8), "cloth", lo * .4)
    s.put(quilt & (abs((s.yy - cy) - 6 - (s.xx - cx) * .04) < .8), "cloth", lo * .4)


def nap():
    s = Scene(W, H, ambient=.62)
    s.rect(0, 0, W, 78, "wall", .72)
    for y in range(6, 76, 10):  # wallpaper stars
        for x in range((y // 10 % 2) * 7 + 3, W, 14):
            if x > 150 or y > 44:
                s.stamp(x, y, ".4.\n4.4\n.4.")
    s.rect(0, 78, W, H, "wood", .6)
    s.grain(0, 79, W - 1, H - 1, .16)
    s.line([(0, 78), (W, 78)], "ink", 0)
    bear(s, 40, 87)
    # drawn curtains with the afternoon leaking round them
    s.origin(150, 6)
    s.rect(6, 7, 54, 48, "glow", 1, lit=True)
    for a, b in ((3, 28), (32, 57)):
        for x in range(a, b):
            s.rect(x, 6, x, 51 + (x % 4 == 0), "cloth", .34 + .3 * math.sin(x * 1.05))
    s.rect(1, 3, 59, 5, "wood", .9)
    s.line([(1, 6), (59, 6)], "ink", 0)
    s.shaft([(28, 8), (32, 8), (92, 86), (30, 86)], .3)
    s.glow(30, 26, 34, .5)
    # mobile
    s.line([(92, -6), (92, 9)], "ink", 0)
    s.line([(76, 10), (108, 10)], "ink", 0)
    for x, y, a in ((76, 17, "..f..\n.fff.\nfffff\n.fff.\n.f.f."), (91, 23, ".ff.\nff..\nff..\n.fff"), (108, 16, "..f..\n.fff.\nfffff\n.fff.\n.f.f.")):
        s.line([(x + (x == 91), 10), (x + (x == 91), y)], "ink", 0)
        s.stamp(x - 2, y, a)
    sleeper(s, 30, 55, .45, 1.05, 108)
    crib(s, 5, 65, 112, 84, .8)
    return quiet(s, .4)


def bedtime():
    s = Scene(W, H, ambient=.28, seed=5)
    planks(s, 78, 14)
    window(s, 166, 9, 252, 57, moon_at=(230, 25, 10))
    for x, y in ((172, 14), (184, 26), (194, 13), (176, 34), (206, 22), (246, 12), (214, 12)):
        s.dot(x, y, "f")
    s.rect(0, 78, W, H, "wood", .5)
    s.grain(0, 79, W - 1, H - 1, .16)
    s.line([(0, 78), (W, 78)], "ink", 0)
    s.shaft([(166, 58), (252, 58), (270, 92), (150, 92)], .16)
    s.glow(210, 56, 50, .3)
    s.glow(60, 80, 60, .5, 18)
    books(s, 24, 87)
    bear(s, 74, 88)
    for x in range(16):  # curtains
        for xx in (148 + x, 270 - x):
            s.rect(xx, 8, xx, 68 + (x % 4 == 0), "cloth", .9 + .6 * math.sin(x * 1.3))
    s.rect(145, 6, 273, 8, "wood", 1.5)
    sleeper(s, 186, 61, .8, 2.0, 258)
    crib(s, 162, 71, 262, 90, 1.3)
    return quiet(s, .5)


# --- Leo, as his own computer

def mac(asleep):
    s = Scene(64, 72)
    s.rect(8, 62, 55, 69, "metal", s.fade(62, 69, .55, .3))
    s.rect(4, 2, 59, 62, "metal", s.shade(0, -6, 64, 74, .52, 1.02, -.6, -.6))
    for x, y in ((4, 2), (59, 2), (4, 62), (59, 62)):
        s.mat[y, x] = -1
    s.line([(5, 2), (58, 2)], "white", 1)
    s.line([(4, 3), (4, 61)], "white", 1)
    s.line([(59, 4), (59, 61)], "metal", .3)
    s.rect(9, 6, 54, 47, "metal", .35)
    s.rect(10, 7, 55, 48, "white", .95)
    s.rect(10, 7, 54, 47, "ink", 0)
    s.rect(12, 9, 52, 45, "sky" if asleep else "day", s.fade(9, 45, .2, .9) if asleep else s.fade(9, 45, .1, .75))
    if asleep:
        for x, y in ((15, 12), (47, 13), (20, 20), (49, 24), (14, 29)):
            s.dot(x, y, "f")
        s.stamp(43, 11, "ffff\n..f.\n.f..\nffff")
        s.stamp(48, 18, "fff\n.f.\nfff")
    else:
        s.stamp(14, 12, "..fff...\n.fffff..\nffffffff")
        s.stamp(43, 14, "..ff...\n.fffff.\nfffffff")
    leo(s, 32, 31, asleep)
    s.rect(12, 46, 52, 47, "ink", 0)
    s.stamp(8, 52, "0000000\n0666660\n0ccccc0\n0666660\n0000000")
    s.rect(34, 53, 53, 54, "ink", 0)
    s.line([(34, 55), (53, 55)], "white", 1)
    for x in range(12, 52, 3):
        s.line([(x, 58), (x + 1, 58)], "metal", .3)
    s.outline()
    return s.render()


def room(asleep):
    """His computer on the desk in his room, for when there's no plan to picture."""
    s = Scene(W, H, ambient=.3 if asleep else .55)
    planks(s, 82)
    s.glow(210, 42, 50, .35 if asleep else .55, 40)
    s.rect(0, 82, W, H, "wood", .8)
    s.grain(0, 84, W - 1, H - 1, .18)
    s.rect(0, 81, W, 82, "wood", 1.3)
    s.line([(0, 83), (W, 83)], "ink", 0)
    books(s, 30, 86)
    bear(s, 80, 87)
    s.oval(174, 83, 248, 90, "ink", 0)
    im = quiet(s, .7 if asleep else .4).convert("L")
    computer = mac(asleep)
    im.paste(computer.getchannel(0), (178, 12), computer.getchannel(1))
    return im


# --- Landscapes

def ridge(s, base, amp, seed, mat, sh, trees=0, size=(10, 20), snow=.4, side=1):
    y = [base + amp * (math.sin(x / 61 + seed) + .5 * math.sin(x / 23 + seed * 2.3)) for x in range(s.w)]
    top = np.array(y)
    xs = sorted(s.rng.randint(0, s.w - 1) for _ in range(trees))
    for x in xs:
        pine(s, x, int(top[x]) + 2, s.rng.randint(*size), "pine" if mat != "far" else "far", snow, .5, side)
    s.put(s.yy >= top[s.xx], mat, sh)
    return top


def house(s, px, g):
    """The A-frame from Leo's Adventure's title screen (tools/assets/title.py there), measure for measure:
    low wing, wreath on the door, snowed-in wagon. Here one light is on, up in the loft.
    `px` is the middle of the A-frame and `g` the ground."""
    X, Y = px - 166, g - 142  # from the game's coordinates
    at = lambda pts: [(x + X, y + Y) for x, y in pts]
    rect = lambda x0, y0, x1, y1, *a, **k: s.rect(x0 + X, y0 + Y, x1 + X, y1 + Y, *a, **k)
    line = lambda pts, *a, **k: s.line(at(pts), *a, **k)
    poly = lambda pts, *a, **k: s.poly(at(pts), *a, **k)

    # low wing
    rect(70, 124, 132, 142, "wall", .72)
    for y in range(126, 142, 3):
        line([(70, y), (132, y)], "wall", .3)
    poly([(78, 107), (150, 107), (150, 124), (66, 124)], "snow", s.fade(107 + Y, 124 + Y, .85, .55))
    poly([(66, 124), (150, 124), (150, 126), (66, 126)], "ink", 0)
    line([(78, 107), (150, 107)], "snow", 1)
    rect(84, 98, 91, 110, "wall", .8)
    for y in (101, 105):
        line([(84, y), (91, y)], "ink", 0)
    rect(83, 96, 92, 98, "snow", 1)
    for x in (76, 95, 114):
        rect(x, 128, x + 12, 138, "ink", 0)
        rect(x + 1, 129, x + 11, 137, "sky", .7)
        line([(x + 6, 129), (x + 6, 137)], "ink", 0)
        line([(x + 2, 135), (x + 4, 130)], "snow", .5)
        line([(x - 1, 139), (x + 13, 139)], "snow", .95)

    # A-frame
    peak, hw = 97, 50
    slope = (142 - peak) / hw
    poly([(166, peak), (166 + hw, 142), (166 - hw, 142)], "wall", .8)
    boards = s.mat == s.names.index("wall")
    for x in range(166 - hw, 166 + hw, 5):
        s.put(s.mask("line", at([(x, peak), (x, 142)])) & boards & (np.abs(s.xx - px) * slope < s.yy - peak - Y), "wall", .3)
    for d in (-1, 1):  # deep snowy roof edge with its shadow
        poly([(166, peak + 6), (166 + d * (hw - 5), 142), (166 + d * hw, 142), (166, peak)], "ink", 0)
        poly([(166, peak - 5), (166 + d * (hw + 8), 142), (166 + d * (hw + 1), 142), (166, peak + 2)], "snow", .72 if d < 0 else .92)
        line([(166, peak - 5), (166 + d * (hw + 8), 142)], "snow", .95 if d < 0 else 1)
    rect(154, 109, 177, 128, "ink", 0)
    rect(156, 111, 175, 126, "glow", 1, lit=True)
    line([(165, 111), (165, 126)], "ink", 0, 2)
    line([(156, 118), (175, 118)], "ink", 0)
    rect(153, 128, 178, 129, "snow", 1)
    # door, wreath and side lights
    rect(159, 131, 172, 142, "ink", 0)
    rect(161, 132, 170, 142, "wood", .5)
    for x, y in ((-2, 134), (-1, 133), (0, 133), (1, 134), (1, 135), (0, 136), (-1, 136), (-2, 135)):
        s.dot(166 + x + X, y + Y, "1")
    s.dot(169 + X, 139 + Y, "f")
    for x in (146, 186):
        rect(x - 6, 132, x + 5, 141, "ink", 0)
        rect(x - 5, 133, x + 4, 140, "sky", .7)
        line([(x - 4, 139), (x - 1, 134)], "snow", .5)

    # snowed-in station wagon with wood sides
    poly([(27, 139), (27, 133), (36, 132), (66, 132), (66, 139)], "wood", .55)
    rect(27, 133, 66, 133, "ink", 0)
    rect(27, 137, 66, 137, "wood", .9)
    poly([(36, 132), (41, 126), (63, 126), (66, 132)], "ink", 0)
    for pts in ([(38, 131), (42, 127), (48, 127), (48, 131)], [(50, 131), (50, 127), (56, 127), (56, 131)], [(58, 131), (58, 127), (62, 127), (64, 131)]):
        poly(pts, "sky", .95)
    poly([(39, 126), (42, 122), (61, 122), (65, 126)], "snow", .85)
    line([(42, 122), (61, 122)], "snow", 1)
    poly([(26, 132), (28, 129), (36, 129), (38, 132)], "snow", .85)
    rect(26, 134, 27, 135, "snow", 1)
    for x in (31, 55):
        s.oval(x + X, 135 + Y, x + 7 + X, 142 + Y, "ink", 0)
        rect(x + 3, 138, x + 4, 139, "snow", .9)


def night():
    s = Scene(624, 468, ambient=1, seed=11)
    s.put(s.yy >= 0, "sky", s.fade(60, 330, .0, .95))
    mx, my, r = 482, 116, 58
    d = np.hypot(s.xx - mx, s.yy - my)
    s.sh += .75 * np.exp(-((d - r).clip(0) / 46) ** 1.4)
    for _ in range(150):
        x, y = s.rng.randint(4, 619), int(s.rng.random() ** 1.3 * 280)
        if math.hypot(x - mx, y - my) > r + 26:
            s.dot(x, y, s.rng.choice("79bf"))
    for x, y in ((40, 26), (212, 20), (300, 44), (392, 30), (590, 32), (352, 196), (586, 214), (26, 176), (250, 208)):
        s.stamp(x - 2, y - 2, "..8..\n..f..\n8fff8\n..f..\n..8..")
    moon(s, mx, my, r)
    ridge(s, 292, 9, 1.0, "far", s.fade(270, 330, .75, .3), trees=90, size=(9, 17), snow=0)
    ridge(s, 312, 7, 3.1, "snow", s.fade(296, 350, .42, .15), trees=60, size=(16, 30), snow=.45)
    hill = ridge(s, 334, 8, 5.2, "snow", s.fade(316, 400, .8, .4), trees=0)
    hx, hy = 476, 328
    for x, h in ((346, 66), (372, 78), (398, 60), (424, 70), (532, 88), (556, 64), (578, 96), (606, 74), (24, 84), (52, 62), (84, 92), (118, 54), (150, 40)):
        pine(s, x, int(hill[x]) + 2, h, "pine", .5, .5)
    yard = hy + 1.5 * np.sin(s.xx / 23) + 1.2 * np.sin(s.xx / 9 + 2) + np.clip(310 - s.xx, 0, 400) * .12
    house(s, hx, hy)
    drift = (s.yy >= yard) & (s.xx > 250)
    s.put(drift, "snow", s.fade(hy, 400, .85, .4))
    s.put(drift & (s.yy < yard + 1), "snow", 1)
    # light on the snow, and smoke from the wing's chimney
    s.put(s.mask("polygon", [(hx - 10, hy + 3), (hx + 9, hy + 3), (hx + 26, hy + 34), (hx - 30, hy + 34)]) & (s.mat == s.names.index("snow")), "snow", s.fade(hy, hy + 36, 1, .7))
    for i in range(46):
        t = i / 45
        x, y, q = hx - 78 - 22 * t + 6 * math.sin(i / 6), hy - 49 - i * 1.7, 2 + 5 * t
        s.put(s.mask("ellipse", (x - q, y - q * .7, x + q, y + q * .7)) & ((s.xx + s.yy) % 2 == 0), "snow", .55 - .3 * t)
    snowfall(s, 170, (0, 0, 623, 460))
    return s.render()


def morning():
    """The same hills at breakfast time. Anchored to the bottom, so any height of it works."""
    s = Scene(300, 400, ambient=1, seed=8)
    s.put(s.yy >= 0, "day", s.fade(20, 350, -.1, 1))
    cx, cy, r = 178, 322, 20
    d = np.hypot(s.xx - cx, s.yy - cy)
    a = np.arctan2(s.yy - cy, s.xx - cx)
    s.sh = np.minimum(s.sh, .72)
    s.sh += .2 * np.exp(-(d / 60) ** 2) + .16 * (np.sin(a * 14) > .35) * np.exp(-(d / 120) ** 2)
    s.sh = np.minimum(s.sh, .74)
    s.sh[d < r + 5] = .55
    s.oval(cx - r, cy - r, cx + r, cy + r, "white", 1.2)
    for x, y, k in ((44, 312, 1.0), (246, 300, .8), (110, 262, .8), (220, 214, 1.1), (60, 180, 1.0), (180, 120, .9), (80, 70, 1.1), (240, 40, .8)):
        for dx, dy, q in ((-16, 4, 7), (-6, -2, 10), (7, -1, 9), (17, 4, 6)):
            s.ball(x + (dx - q) * k, y + (dy - q) * k, x + (dx + q) * k, y + (dy + q) * k, "white", .45, 1.3, -.1, -1)
        s.rect(x - 17 * k, y + 6 * k, x + 17 * k, y + 10 * k, "white", .6)
    ridge(s, 350, 5, .6, "far", s.fade(340, 372, 1.1, .7), trees=50, size=(8, 15), snow=0)
    ridge(s, 366, 5, 2.4, "snow", s.fade(356, 392, 1, .45), trees=26, size=(16, 30), snow=.3)
    ridge(s, 386, 4, 4.2, "snow", s.fade(378, 400, 1, .7), trees=0)
    for x, h in ((14, 58), (36, 40), (268, 50), (288, 72)):
        pine(s, x, 394, h, "pine", .45, .5, -1 if x > 178 else 1)
    return s.render()


ART = {"trophies": trophies, "solids-day": lambda: solids(True), "bottle-day": lambda: bottle(True), "nurse-day": lambda: nurse(True), "solids": solids, "bottle": bottle, "nurse": nurse, "nap": nap, "bedtime": bedtime, "mac-awake": lambda: mac(False),
       "mac-asleep": lambda: mac(True), "room-awake": lambda: room(False), "room-asleep": lambda: room(True), "night": night, "morning": morning}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, draw in ART.items():
        draw().save(OUT / f"{name}.png", optimize=True)
        print(name)
