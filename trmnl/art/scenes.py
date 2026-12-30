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
N = 84  # the square pictures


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
    for i in range(5):
        pine(s, x0 + int((i + .5) * w / 5) + s_rng.randint(-2, 2), y1 - 3, s_rng.randint(int(w * .3), int(w * .62)), "far" if day else "pine", snow=.35, sh=.5)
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


# --- The square pictures

def solids(day=False):
    s = Scene(N, N, ambient=.62 if day else .42)
    planks(s, 60)
    window(s, 58, 12, 78, 40, day)
    s.line([(33, 0), (33, 7)], "ink", 0, 1)
    s.poly([(28, 7), (38, 7), (48, 17), (18, 17)], "metal", s.tube(18, 48, .35, 1))
    s.rect(18, 17, 48, 18, "glow", 1, lit=True)
    s.glow(33, 24, 30, .8, 40)
    s.glow(36, 72, 50, .6, 16)
    s.shaft([(20, 18), (46, 18), (74, 62), (-6, 62)], .22)
    # table and its cloth
    s.rect(0, 60, N, N, "cloth", .5)
    for y in range(60, N, 8):
        for x in range(-8, N, 8):
            if (x // 8 + y // 8) % 2:
                s.rect(x, y, x + 7, y + 7, "cloth", .18)
    s.rect(0, 59, N, 60, "white", .95)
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
    return s.render()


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
    s = Scene(N, N, ambient=.62 if day else .44)
    planks(s, 70)
    window(s, 8, 8, 74, 58, day, None if day else (24, 21, 8))
    snowfall(s, 16, (9, 9, 73, 54))
    s.rect(0, 65, N, N, "wood", .7)
    s.grain(0, 67, N - 1, N - 1, .2)
    s.rect(0, 64, N, 65, "wood", 1.2)
    s.line([(0, 76), (N, 76)], "ink", 0)
    s.glow(40, 66, 38, .8, 26)
    s.poly([(44, 74), (66, 74), (84, 81), (56, 81)], "ink", 0)
    bottle_at(s, 38, 20)
    # a wooden block for company
    s.rect(11, 60, 26, 75, "ink", 0)
    s.rect(12, 61, 25, 74, "wood", .95)
    s.rect(14, 63, 23, 72, "wood", .5)
    s.stamp(17, 64, "ff...\nff...\nff...\nff...\nff...\nff...\nfffff\nfffff")
    return s.render()


def nurse(day=False):
    s = Scene(N, N, ambient=.55 if day else .3)
    planks(s, 68)
    window(s, 9, 10, 33, 42, day, None if day else (17, 19, 5))
    s.rect(0, 68, N, N, "wood", .55)
    s.grain(0, 69, N - 1, N - 1, .16)
    for y in (73, 79):
        s.line([(0, y), (N, y)], "ink", 0)
    s.rect(0, 67, N, 68, "wood", .8)
    # rug
    s.oval(6, 70, 72, 82, "cloth", .3)
    s.oval(10, 71, 68, 81, "cloth", .6)
    s.oval(15, 73, 63, 79, "cloth", .35)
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
    return s.render()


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


def sleeper(s, cx, cy, lo, hi):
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
    hill = s.mask("ellipse", (cx + 2, cy - 5, cx + 72, cy + 40)) & (s.xx < s.w - 6)
    edge = s.mask("ellipse", (cx + 1, cy - 6, cx + 73, cy + 41)) & (s.xx < s.w - 6)
    s.put(edge & (s.yy > cy - 7) & (s.xx > cx + 11), "ink", 0)
    quilt = hill & (s.xx > cx + 12)
    s.put(quilt, "cloth", s.shade(cx + 2, cy - 5, cx + 60, cy + 36, lo, hi, -.3, -.8))
    for x in range(cx + 18, s.w, 9):  # stitched squares
        s.put(quilt & (abs(s.xx - x - (s.yy - cy) * .35) < .8), "cloth", lo * .4)
    s.put(quilt & (abs((s.yy - cy) - 6 - (s.xx - cx) * .04) < .8), "cloth", lo * .4)


def nap():
    s = Scene(N, N, ambient=.62)
    s.rect(0, 0, N, 70, "wall", .72)
    for y in range(4, 68, 10):  # wallpaper stars
        for x in range((y // 10 % 2) * 7 + 3, N, 14):
            s.stamp(x, y, ".4.\n4.4\n.4.")
    s.rect(0, 70, N, N, "wood", .6)
    s.grain(0, 71, N - 1, N - 1, .16)
    s.line([(0, 70), (N, 70)], "ink", 0)
    # drawn curtains with the afternoon leaking round them
    s.rect(6, 7, 48, 44, "glow", 1, lit=True)
    for a, b in ((3, 25), (29, 51)):
        for x in range(a, b):
            s.rect(x, 6, x, 47 + (x % 4 == 0), "cloth", .34 + .3 * math.sin(x * 1.05))
    s.rect(1, 3, 53, 5, "wood", .9)
    s.line([(1, 6), (53, 6)], "ink", 0)
    s.shaft([(25, 8), (29, 8), (72, 84), (30, 84)], .3)
    s.glow(27, 26, 26, .5)
    # mobile
    s.line([(66, 0), (66, 9)], "ink", 0)
    s.line([(54, 10), (78, 10)], "ink", 0)
    for x, y, a in ((54, 17, "..f..\n.fff.\nfffff\n.fff.\n.f.f."), (65, 21, ".ff.\nff..\nff..\n.fff"), (76, 16, "..f..\n.fff.\nfffff\n.fff.\n.f.f.")):
        s.line([(x + (0 if x != 65 else 1), 10), (x + (0 if x != 65 else 1), y)], "ink", 0)
        s.stamp(x - 2, y, a)
    sleeper(s, 27, 53, .45, 1.05)
    crib(s, 5, 63, 79, 82, .8)
    return s.render()


def bedtime():
    s = Scene(N, N, ambient=.28, seed=5)
    planks(s, 70, 14)
    window(s, 16, 7, 66, 50, moon_at=(48, 22, 10))
    for x, y in ((21, 12), (29, 22), (35, 11), (24, 30), (60, 10), (61, 30)):
        s.dot(x, y, "f")
    s.rect(0, 70, N, N, "wood", .5)
    s.grain(0, 71, N - 1, N - 1, .16)
    s.line([(0, 70), (N, 70)], "ink", 0)
    s.shaft([(18, 50), (66, 50), (84, 84), (4, 84)], .16)
    s.glow(42, 48, 34, .3)
    # curtains
    for x in range(13):
        for xx in (x, N - 1 - x):
            s.rect(xx, 3, xx, 60 + (x % 4 == 0), "cloth", .9 + .6 * math.sin(x * 1.3))
    s.rect(0, 1, N, 3, "wood", 1.5)
    sleeper(s, 32, 55, .8, 2.0)
    crib(s, 10, 65, 80, 84, 1.3)
    return s.render()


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
    s = Scene(N, N, ambient=.3 if asleep else .55)
    planks(s, 74)
    s.glow(42, 34, 40, .35 if asleep else .55)
    s.rect(0, 74, N, N, "wood", .8)
    s.grain(0, 76, N - 1, N - 1, .18)
    s.rect(0, 73, N, 74, "wood", 1.3)
    s.line([(0, 75), (N, 75)], "ink", 0)
    s.oval(6, 75, 80, 82, "ink", 0)
    im = s.render().convert("L")
    computer = mac(asleep)
    im.paste(computer.getchannel(0), (10, 8), computer.getchannel(1))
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


def house(s, x, y):
    """The house from Leo's Adventure, one light on. (x, y) is the middle of the doorstep."""
    s.rect(x - 34, y - 30, x + 34, y, "wall", .5)
    for yy in range(y - 28, y, 4):
        s.line([(x - 34, yy), (x + 34, yy)], "ink", 0)
    s.rect(x + 14, y - 66, x + 22, y - 40, "wall", .7)
    s.rect(x + 12, y - 68, x + 24, y - 66, "snow", .9)
    s.poly([(x - 42, y - 29), (x - 16, y - 54), (x + 24, y - 54), (x + 42, y - 29)], "snow", s.shade(x - 42, y - 60, x + 42, y - 24, .35, 1, .5, -.5))
    s.line([(x - 42, y - 28), (x + 42, y - 28)], "ink", 0, 2)
    s.poly([(x - 24, y - 28), (x - 8, y - 48), (x + 8, y - 28)], "wall", .45)
    s.line([(x - 27, y - 28), (x - 8, y - 50), (x + 11, y - 28)], "snow", 1, 3)
    for wx, wy, on in ((x - 8, y - 38, True), (x - 24, y - 20, False), (x + 22, y - 20, False)):
        s.rect(wx - 6, wy - 1, wx + 6, wy + 12, "ink", 0)
        s.rect(wx - 5, wy, wx + 5, wy + 11, "glow" if on else "sky", 1 if on else .6, lit=True)
        s.line([(wx, wy), (wx, wy + 11)], "ink", 0)
        s.line([(wx - 5, wy + 5), (wx + 5, wy + 5)], "ink", 0)
        s.rect(wx - 7, wy + 12, wx + 7, wy + 13, "snow", .9)
    s.rect(x - 5, y - 19, x + 5, y, "ink", 0)
    s.rect(x - 4, y - 18, x + 4, y, "wood", .5)
    s.dot(x + 2, y - 9, "f")
    s.rect(x - 8, y, x + 8, y + 2, "snow", .9)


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
    hx = 452
    hy = int(hill[hx]) + 6
    for x, h in ((372, 58), (390, 74), (520, 82), (546, 60), (566, 92), (602, 70), (352, 44), (24, 84), (52, 62), (84, 92), (118, 54), (150, 40)):
        pine(s, x, int(hill[x]) + 5, h, "pine", .5, .5)
    house(s, hx, hy)
    # light on the snow, smoke, footpath
    s.put(s.mask("polygon", [(hx - 12, hy + 4), (hx + 8, hy + 4), (hx + 26, hy + 34), (hx - 44, hy + 34)]) & (s.mat == s.names.index("snow")), "snow", s.fade(hy, hy + 36, 1, .7))
    for i in range(46):
        t = i / 45
        x, y, q = hx + 18 + 26 * t + 7 * math.sin(i / 6), hy - 71 - i * 1.7, 2 + 5 * t
        s.put(s.mask("ellipse", (x - q, y - q * .7, x + q, y + q * .7)) & ((s.xx + s.yy) % 2 == 0), "snow", .55 - .3 * t)
    for i, (x, y) in enumerate((x, hy + 10 + int((hx - x) * .13)) for x in range(hx - 6, 190, -9)):
        s.stamp(x, y + (i % 2) * 3, "44\n.4")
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


ART = {"solids-day": lambda: solids(True), "bottle-day": lambda: bottle(True), "nurse-day": lambda: nurse(True), "solids": solids, "bottle": bottle, "nurse": nurse, "nap": nap, "bedtime": bedtime, "mac-awake": lambda: mac(False),
       "mac-asleep": lambda: mac(True), "room-awake": lambda: room(False), "room-asleep": lambda: room(True), "night": night, "morning": morning}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, draw in ART.items():
        draw().save(OUT / f"{name}.png", optimize=True)
        print(name)
