"""A lit, dithered pixel renderer in the panel's grays, after Leo's Adventure (tools/assets/pixel.py).

Shapes write a material and a base shade. Light then picks a step on that material's ramp of grays,
with a 4x4 ordered dither between steps. Every gray is a hex digit: one of the TRMNL X's 16 levels.
"""
import random

import numpy as np
from PIL import Image, ImageDraw

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
RAMPS = dict(ink="00", wall="0137a", wood="0259ce", dark="00124", cloth="258cf", white="48cef", metal="0269df", sky="0135",
             day="8bdf", snow="358bf", pine="0013", skin="59cef", hair="147b", glow="8cff", moon="7bdff", far="1246")


class Scene:
    def __init__(self, w, h, ambient=1.0, seed=3):
        self.w, self.h = w, h
        self.yy, self.xx = np.mgrid[0:h, 0:w]
        self.names = list(RAMPS)
        self.mat = np.full((h, w), -1)
        self.sh = np.zeros((h, w))
        self.light = np.full((h, w), float(ambient))
        self.lit = np.zeros((h, w), bool)  # lit from within: ignores the room's light
        self.flat = {}
        self.rng = random.Random(seed)
        self.ox = self.oy = 0

    def origin(self, x, y):
        """Everything drawn from here on is measured from this point."""
        self.xx, self.yy = self.xx + self.ox - x, self.yy + self.oy - y
        self.ox, self.oy = x, y

    def mask(self, kind, pts, width=1):
        flat = [c for p in pts for c in p] if isinstance(pts[0], (tuple, list)) else list(pts)
        pts = [c + (self.oy if i % 2 else self.ox) for i, c in enumerate(flat)]
        im = Image.new("1", (self.w, self.h))
        d = ImageDraw.Draw(im)
        d.line(pts, fill=1, width=width) if kind == "line" else getattr(d, kind)(pts, fill=1)
        return np.array(im)

    def put(self, m, mat, sh=.5, lit=False):
        self.mat[m] = self.names.index(mat)
        self.sh[m] = sh[m] if isinstance(sh, np.ndarray) else sh
        self.lit[m] = lit
        for p in [p for p in self.flat if m[p[1], p[0]]]:
            del self.flat[p]

    def rect(self, x0, y0, x1, y1, mat, sh=.5, lit=False):
        self.put(self.mask("rectangle", (x0, y0, x1, y1)), mat, sh, lit)

    def poly(self, pts, mat, sh=.5, lit=False):
        self.put(self.mask("polygon", [tuple(p) for p in pts]), mat, sh, lit)

    def oval(self, x0, y0, x1, y1, mat, sh=.5, lit=False):
        self.put(self.mask("ellipse", (x0, y0, x1, y1)), mat, sh, lit)

    def line(self, pts, mat, sh=.5, width=1, lit=False):
        self.put(self.mask("line", [tuple(p) for p in pts], width), mat, sh, lit)

    def shade(self, x0, y0, x1, y1, lo, hi, lx=-.4, ly=-.6):
        """Shading for something round in this box, lit from (lx, ly)."""
        cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, max((x1 - x0) / 2, 1), max((y1 - y0) / 2, 1)
        return lo + (hi - lo) * np.clip(.5 + .5 * ((self.xx - cx) / rx * lx + (self.yy - cy) / ry * ly), 0, 1)

    def ball(self, x0, y0, x1, y1, mat, lo=.2, hi=1, lx=-.4, ly=-.6, lit=False):
        self.put(self.mask("ellipse", (x0, y0, x1, y1)), mat, self.shade(x0, y0, x1, y1, lo, hi, lx, ly), lit)

    def tube(self, x0, x1, lo=.15, hi=.95, peak=.3):
        """Shading for something upright and round."""
        t = np.clip((self.xx - x0) / max(x1 - x0, 1), 0, 1)
        return lo + (hi - lo) * np.where(t < peak, t / peak, (1 - t) / (1 - peak))

    def fade(self, y0, y1, top, bottom):
        return top + (bottom - top) * np.clip((self.yy - y0) / max(y1 - y0, 1), 0, 1)

    def dot(self, x, y, c):
        x, y = x + self.ox, y + self.oy
        if 0 <= x < self.w and 0 <= y < self.h:
            self.flat[(int(x), int(y))] = c

    def stamp(self, x, y, art):
        """Hand-placed pixels: hex digits are grays, "." is clear."""
        for j, row in enumerate(art.strip("\n").split("\n")):
            for i, c in enumerate(row):
                if c not in ". ":
                    self.dot(x + i, y + j, c)

    def glow(self, x, y, r, i, ry=None):
        self.light += i * np.exp(-(((self.xx - x) / r) ** 2 + ((self.yy - y) / (ry or r)) ** 2))

    def shaft(self, pts, i):
        self.light += self.mask("polygon", [tuple(p) for p in pts]) * i

    def grain(self, x0, y0, x1, y1, amount=.12, vertical=False):
        for _ in range((x1 - x0) * (y1 - y0) // 40):
            x, y = self.rng.randint(x0, x1), self.rng.randint(y0, y1)
            n, s = self.rng.randint(3, 11), self.rng.choice((-1, 1)) * amount
            x, y = x + self.ox, y + self.oy
            if vertical:
                self.sh[y:min(y + n, y1 + self.oy), x:x + 1] += s
            else:
                self.sh[y:y + 1, x:min(x + n, x1 + self.ox)] += s

    def outline(self):
        """Ink around everything painted, for things that stand on the desktop."""
        m = self.mat >= 0
        p = np.pad(m, 1)
        self.put((p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~m, "ink", 0)

    def render(self):
        thr = np.tile(BAYER, (self.h // 4 + 1, self.w // 4 + 1))[:self.h, :self.w]
        v = np.clip(self.sh * np.where(self.lit, 1, self.light), 0, .999)
        out = np.zeros((self.h, self.w), np.uint8)
        for i, n in enumerate(self.names):
            ramp = np.array([int(c, 16) * 17 for c in RAMPS[n]])
            m = self.mat == i
            out[m] = ramp[np.clip(np.floor(v * (len(ramp) - 1) + thr), 0, len(ramp) - 1).astype(int)[m]]
        alpha = np.where(self.mat >= 0, 255, 0).astype(np.uint8)
        for (x, y), c in self.flat.items():
            out[y, x], alpha[y, x] = int(c, 16) * 17, 255
        im = Image.fromarray(out)
        return im if alpha.all() else Image.merge("LA", (im, Image.fromarray(alpha)))
