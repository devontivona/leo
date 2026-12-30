"""The desktop icons: 48 x 48, OS 9's "huge" size, in color, drawn with the same lit renderer as the display art.

    python3 trmnl/art/icons.py      (needs numpy and pillow)

House rules, after OS 9: seen from the front, lit from the top left, dark outline all the way
round, a few flat steps of color per material, and barely any dither.
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image

from pixel import BAYER, Scene

OUT = Path(__file__).resolve().parents[2] / "app/components/icons"
COLORS = {
    "ink": ["#000000"],
    "red": ["#660a14", "#99161f", "#cc2a2a", "#ee5544", "#ff9980"],
    "gold": ["#7a4a00", "#b87400", "#eea511", "#ffcc33", "#ffee99"],
    "blue": ["#0f2a66", "#1f4a99", "#3366cc", "#6699ee", "#aaccff"],
    "paper": ["#8888a0", "#bbbbcc", "#ddddee", "#ffffff"],
    "metal": ["#444455", "#777788", "#aaaabb", "#ddddee", "#ffffff"],
    "dark": ["#111118", "#2a2a38", "#444455", "#666677"],
    "glass": ["#0a1033", "#1a2f77", "#3a66bb", "#88bbee", "#eeffff"],
    "skin": ["#cc7f55", "#eeaa77", "#ffcc99", "#ffe5cc"],
    "peach": ["#b34d00", "#dd7711", "#ff9933", "#ffbb66"],
}
N = 48
FLAT = {"k": "#000000", "w": "#ffffff", "r": "#cc2a2a", "g": "#777788", "l": "#bbbbcc", "b": "#3366cc", "y": "#ffcc33", "h": "#663311", "p": "#ee8877", "s": "#dddde8", "d": "#444455", "G": "#339944", "o": "#dd7711", "O": "#ffbb66", "B": "#aaccff"}


class Icon(Scene):
    def __init__(self):
        super().__init__(N, N)
        self.names = list(COLORS)

    def render(self):
        thr = .5 + (np.tile(BAYER, (N // 4, N // 4)) - .5) * .4  # mostly clean steps
        v = np.clip(self.sh, 0, .999)
        out = np.zeros((N, N, 4), np.uint8)
        rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)] + [255]
        for i, n in enumerate(self.names):
            ramp = np.array([rgb(c) for c in COLORS[n]])
            m = self.mat == i
            out[m] = ramp[np.clip(np.floor(v * (len(ramp) - 1) + thr), 0, len(ramp) - 1).astype(int)[m]]
        for (x, y), c in self.flat.items():
            out[y, x] = rgb(FLAT[c])
        return Image.fromarray(out)


def up_next():
    """An alarm clock, about to go off."""
    s = Icon()
    for d, x in ((-1, 13), (1, 34)):  # feet
        s.line([(x, 39), (x + d * 4, 45)], "metal", .35, 3)
    for x0 in (4, 26):  # bells
        s.ball(x0, 3, x0 + 17, 20, "gold", .05, 1.05)
    s.line([(23, 4), (23, 10)], "metal", .7, 2)
    s.rect(19, 2, 28, 4, "metal", s.fade(2, 4, 1, .4))
    s.outline()
    s.oval(5, 7, 42, 44, "ink")
    s.ball(6, 8, 41, 43, "red", .05, 1.05)
    s.oval(10, 12, 37, 39, "ink")
    s.ball(11, 13, 36, 38, "paper", .62, 1.25)
    for i in range(12):
        a = i * math.pi / 6
        x, y = 23.5 + 10.4 * math.sin(a), 25.5 - 10.4 * math.cos(a)
        if i % 3 == 0:
            s.stamp(round(x - .5), round(y - .5), "dd\ndd")
        else:
            s.dot(round(x), round(y), "g")
    s.line([(23, 26), (23, 18)], "ink", 0, 2)
    s.line([(24, 26), (31, 29)], "ink", 0, 2)
    s.line([(24, 25), (18, 32)], "red", .5)
    s.stamp(22, 24, ".rr.\nrrrr\nrrrr\n.rr.")
    s.stamp(9, 7, "ww\nw."); s.stamp(31, 7, "ww\nw.")
    s.stamp(12, 15, ".w\nw.")
    return s.render()


def my_day():
    """A tear-off calendar: some days done, one circled, a corner curling up."""
    s = Icon()
    for k in (3, 2, 1):  # the pages underneath
        s.rect(5 + k, 8 + k, 40 + k, 42 + k, "paper", .75 if k % 2 else .3)
    s.outline()
    s.rect(4, 7, 41, 43, "ink")
    s.rect(5, 8, 40, 42, "paper", 1)
    s.rect(5, 8, 40, 17, "red", s.fade(8, 17, .85, .4))
    s.rect(5, 8, 40, 8, "red", 1)
    s.rect(5, 18, 40, 18, "ink")
    s.rect(40, 19, 40, 42, "paper", .4)
    s.rect(5, 42, 40, 42, "paper", .4)
    for x in (12, 32):
        s.oval(x - 2, 11, x + 3, 15, "red", 0)
        s.rect(x - 1, 2, x + 2, 13, "ink")
        s.rect(x, 3, x + 1, 12, "metal", .9)
        s.rect(x + 1, 4, x + 1, 12, "metal", .4)
    for j in range(4):
        for i in range(5):
            x, y, n = 8 + i * 6, 21 + j * 5, j * 5 + i
            if n < 12:
                s.stamp(x, y, "BBBB\nBbbb\nbbbb")
            elif n > 12 and n < 19:
                s.stamp(x, y, "llll\nllll\nllll")
    x, y = 8 + 2 * 6, 21 + 2 * 5
    s.stamp(x - 2, y - 2, ".rrrrrr.\nrr....rr\nr..rr..r\nr.rrrr.r\nr..rr..r\nrr....rr\n.rrrrrr.")
    s.poly([(41, 33), (41, 43), (31, 43)], "metal", .2)  # the curl
    s.line([(41, 33), (31, 43)], "ink")
    s.poly([(32, 41), (39, 34), (33, 35)], "paper", .9)
    s.line([(31, 43), (32, 34), (41, 33)], "ink")
    return s.render()


def photos():
    """A chunky point-and-shoot."""
    s = Icon()
    s.poly([(14, 12), (17, 5), (30, 5), (33, 12)], "metal", s.fade(5, 12, .9, .4))
    s.rect(6, 8, 12, 12, "red", s.tube(6, 12, .3, 1))
    s.rect(37, 9, 42, 12, "metal", s.tube(37, 42, .1, .8))
    s.rect(2, 12, 45, 40, "metal", s.fade(12, 40, .85, .4))
    s.rect(2, 20, 45, 34, "dark", s.fade(20, 34, .75, .25))
    s.outline()
    s.rect(2, 12, 45, 13, "metal", 1)
    s.rect(2, 19, 45, 19, "ink"); s.rect(2, 35, 45, 35, "ink")
    for x in range(3, 45, 2):  # leatherette
        for y in range(21, 34, 2):
            if (x + y) % 4 == 0:
                s.dot(x, y, "k")
    s.rect(18, 7, 29, 11, "ink")
    s.rect(19, 8, 28, 10, "glass", s.shade(19, 8, 28, 10, .5, 1.1))
    s.rect(36, 14, 43, 18, "ink")
    s.rect(37, 15, 42, 17, "gold", .95)
    s.stamp(37, 16, "o.o.o.")
    s.stamp(5, 15, "rrr\nrrr\nrrr")
    s.oval(10, 12, 37, 39, "ink")
    s.ball(11, 13, 36, 38, "metal", .1, 1.1)
    s.oval(14, 16, 33, 35, "ink")
    s.ball(15, 17, 32, 34, "dark", .1, .9)
    s.oval(17, 19, 30, 32, "ink")
    s.ball(18, 20, 29, 31, "glass", 0, .85, .45, .6)
    s.stamp(20, 21, "..www\n.www.\nwww..\nww...")
    s.stamp(26, 27, "..B\n.BB\nBB.")
    return s.render()


def food():
    """Something orange, and the spoon it won't stay on."""
    s = Icon()
    s.line([(28, 19), (40, 6)], "metal", .75, 4)
    s.ball(35, 1, 45, 11, "metal", .2, 1.1)
    s.outline()
    m = s.mask("ellipse", (2, 14, 45, 29))
    bowl = np.zeros_like(m)
    for y in range(21, 44):
        half = 21 * math.sqrt(max(0, 1 - ((y - 21) / 25) ** 2))
        bowl[y] = np.abs(s.xx[y] - 23.5) <= half
    foot = s.mask("rectangle", (15, 41, 32, 44))
    s.put(m | bowl | foot, "blue", s.tube(2, 45, .05, 1, .26))
    s.outline()
    s.put(foot, "blue", s.tube(15, 32, 0, .6, .26))
    s.put(m, "blue", s.tube(2, 45, .75, 1.1, .3))
    s.oval(5, 15, 42, 27, "ink")
    s.put(s.mask("ellipse", (6, 16, 41, 27)), "peach", s.shade(6, 14, 41, 28, .1, 1))
    s.ball(11, 13, 28, 24, "peach", .3, 1.1)
    s.ball(14, 9, 25, 19, "peach", .35, 1.15)
    s.ball(24, 16, 35, 25, "peach", .25, 1)
    s.line([(27, 19), (34, 12)], "metal", .85, 4)
    s.line([(28, 20), (35, 13)], "metal", .35)
    s.stamp(17, 11, "www\nw..")
    s.stamp(14, 17, "O.O"); s.stamp(28, 18, "OO"); s.stamp(9, 21, "OO")
    for i, x in enumerate((8, 16, 24, 32)):  # painted stars
        s.stamp(x, 31 + (1 if i in (1, 2) else 0), "..y..\n.yyy.\nyyyyy\n.yyy.\n.y.y.")
    s.stamp(37, 4, "ww\nw.")
    return s.render()


def milestones():
    """A gold star on a ribbon, the kind you get for holding your head up."""
    s = Icon()
    for d in (-1, 1):  # ribbon tails
        s.poly([(23.5 + d * 3, 26), (23.5 + d * 14, 44), (23.5 + d * 9, 43), (23.5 + d * 6, 47), (23.5 - d * 2, 30)], "blue", .75 if d < 0 else .4)
    s.outline()
    c, pts = (23.5, 21.5), []
    for i in range(10):
        a, r = -math.pi / 2 + i * math.pi / 5, 21.5 if i % 2 == 0 else 10.2
        pts.append((c[0] + r * math.cos(a), c[1] + r * math.sin(a)))
    t = Icon()
    t.poly(pts, "gold", .7)
    star = t.mat >= 0
    p = np.pad(star, 1)
    rim = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~star
    s.put(star, "gold", .7)
    for i in range(10):  # ten facets, each catching the light its own way
        a = -math.pi / 2 + (i + .5) * math.pi / 5
        facet = s.mask("polygon", [c, pts[i], pts[(i + 1) % 10]]) & star
        ridge = .16 if i % 2 else -.16
        s.sh[facet] = np.clip(.6 + .3 * (-.5 * math.cos(a) - .8 * math.sin(a)) + ridge, .12, 1)
    s.put(rim, "ink", 0)
    s.stamp(20, 11, "..w\n.ww\n.w.\nww.")
    s.stamp(8, 16, "www")
    return s.render()


def messages():
    """Leo has something to say."""
    s = Icon()
    s.oval(1, 1, 46, 37, "paper", 1)
    s.poly([(8, 28), (5, 45), (22, 35)], "paper", 1)
    s.sh = np.where(s.mat >= 0, s.shade(1, 1, 46, 40, .55, 1.4), 0)
    s.outline()
    for x in (9, 32):  # ears
        s.oval(x - 1, 16, x + 6, 25, "ink")
        s.ball(x, 17, x + 5, 24, "skin", .15, .85)
    s.oval(11, 7, 36, 32, "ink")
    s.ball(12, 8, 35, 31, "skin", .3, 1.15)
    head = s.mask("ellipse", (12, 8, 35, 31))
    fringe = [16, 15, 14, 13, 12, 12, 11, 12, 13, 12, 11, 12, 13, 12, 12, 13, 14, 13, 14, 15, 16, 18, 19, 21]
    for i, low in enumerate(fringe):
        for y in range(7, low):
            if head[y, 12 + i]:
                s.dot(12 + i, y, "h")
    s.stamp(17, 9, ".oo\noo.")  # a shine in the hair
    s.stamp(21, 3, "..kkk.\n.k...k\n.k.k.k\n..k..k\n....k.")
    for x in (17, 27):
        s.stamp(x, 18, ".kk.\nkwkk\nkkkk\n.kk.")
    s.stamp(14, 23, "pppp\n.pp."); s.stamp(30, 23, "pppp\n.pp.")
    s.stamp(23, 22, "oo")
    s.stamp(19, 25, "k........k\n.k......k.\n..kkkkkk..")
    return s.render()


ICONS = {"up-next": up_next, "my-day": my_day, "photos": photos, "food": food, "milestones": milestones, "messages": messages}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, draw in ICONS.items():
        draw().save(OUT / f"{name}.png", optimize=True)
        print(name)
