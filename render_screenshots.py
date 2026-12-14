#!/usr/bin/env python3
"""EMBERFALL screenshot renderer — Python stdlib only (zlib/struct PNG).

Visual-first by design: one dramatic isometric hero battle with large,
characterful units and a visible wall of fire (the twist), a campaign map
whose regions/modes each look different, and a giant boss arena. No letter
tokens, no stick figures, no identical boxes, no clipped text.
"""
import math, os, random, struct, zlib

W, H = 1280, 800

# ---------- raster canvas ----------
class C:
    def __init__(self, w=W, h=H):
        self.w, self.h = w, h
        self.px = bytearray(w * h * 3)
    def set(self, x, y, col, a=1.0):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 3
            if a >= 1.0:
                self.px[i], self.px[i+1], self.px[i+2] = col
            else:
                for k in range(3):
                    self.px[i+k] = int(self.px[i+k] * (1-a) + col[k] * a)
    def vgrad(self, top, bot, y0=0, y1=None):
        y1 = self.h if y1 is None else y1
        for y in range(y0, y1):
            t = (y - y0) / max(1, y1 - y0)
            col = tuple(int(top[k] + (bot[k]-top[k]) * t) for k in range(3))
            row = bytes(col) * self.w
            self.px[y*self.w*3:(y+1)*self.w*3] = row
    def rect(self, x, y, w, h, col, a=1.0):
        for yy in range(int(y), int(y+h)):
            for xx in range(int(x), int(x+w)):
                self.set(xx, yy, col, a)
    def ellipse(self, cx, cy, rx, ry, col, a=1.0):
        for yy in range(int(cy-ry), int(cy+ry)+1):
            for xx in range(int(cx-rx), int(cx+rx)+1):
                if ((xx-cx)/rx)**2 + ((yy-cy)/ry)**2 <= 1:
                    self.set(xx, yy, col, a)
    def circle(self, cx, cy, r, col, a=1.0):
        self.ellipse(cx, cy, r, r, col, a)
    def poly(self, pts, col, a=1.0):
        ys = [p[1] for p in pts]
        for yy in range(int(min(ys)), int(max(ys))+1):
            xs = []
            n = len(pts)
            for i in range(n):
                x1, y1 = pts[i]; x2, y2 = pts[(i+1) % n]
                if (y1 <= yy < y2) or (y2 <= yy < y1):
                    xs.append(x1 + (yy-y1) * (x2-x1) / (y2-y1))
            xs.sort()
            for i in range(0, len(xs)-1, 2):
                for xx in range(int(xs[i]), int(xs[i+1])+1):
                    self.set(xx, yy, col, a)
    def line(self, x1, y1, x2, y2, col, wdt=3, a=1.0):
        steps = max(2, int(math.hypot(x2-x1, y2-y1) * 2))
        r = wdt / 2
        for s in range(steps+1):
            t = s / steps
            self.ellipse(x1+(x2-x1)*t, y1+(y2-y1)*t, r, r, col, a)
    def arc(self, cx, cy, r, a0, a1, col, wdt=3, alpha=1.0, ry=None):
        ry = r if ry is None else ry
        steps = 90
        prev = None
        for s in range(steps+1):
            t = a0 + (a1-a0) * s / steps
            p = (cx + r*math.cos(t), cy + ry*math.sin(t))
            if prev: self.line(prev[0], prev[1], p[0], p[1], col, wdt, alpha)
            prev = p
    def save(self, path):
        raw = b"".join(b"\x00" + bytes(self.px[y*self.w*3:(y+1)*self.w*3]) for y in range(self.h))
        def chunk(tag, data):
            c = struct.pack(">I", len(data)) + tag + data
            return c + struct.pack(">I", zlib.crc32(tag+data) & 0xffffffff)
        png = (b"\x89PNG\r\n\x1a\n"
               + chunk(b"IHDR", struct.pack(">IIBBBBB", self.w, self.h, 8, 2, 0, 0, 0))
               + chunk(b"IDAT", zlib.compress(raw, 6))
               + chunk(b"IEND", b""))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "wb").write(png)

# ---------- stroke font (vector, never tofu) ----------
# each glyph: list of polylines in a 0..4 x 0..6 box
F = {
 'A':[[(0,6),(2,0),(4,6)],[(1,4),(3,4)]], 'B':[[(0,0),(0,6)],[(0,0),(3,0),(4,1.5),(3,3),(0,3)],[(3,3),(4,4.5),(3,6),(0,6)]],
 'C':[[(4,1),(2.5,0),(1,0),(0,2),(0,4),(1,6),(2.5,6),(4,5)]], 'D':[[(0,0),(0,6)],[(0,0),(2.5,0),(4,2),(4,4),(2.5,6),(0,6)]],
 'E':[[(4,0),(0,0),(0,6),(4,6)],[(0,3),(3,3)]], 'F':[[(4,0),(0,0),(0,6)],[(0,3),(3,3)]],
 'G':[[(4,1),(2.5,0),(1,0),(0,2),(0,4),(1,6),(3,6),(4,4.5),(4,3.5),(2.5,3.5)]],
 'H':[[(0,0),(0,6)],[(4,0),(4,6)],[(0,3),(4,3)]], 'I':[[(2,0),(2,6)],[(0.5,0),(3.5,0)],[(0.5,6),(3.5,6)]],
 'J':[[(4,0),(4,4.5),(3,6),(1,6),(0,5)]], 'K':[[(0,0),(0,6)],[(4,0),(0,3.5)],[(1.2,2.6),(4,6)]],
 'L':[[(0,0),(0,6),(4,6)]], 'M':[[(0,6),(0,0),(2,3),(4,0),(4,6)]], 'N':[[(0,6),(0,0),(4,6),(4,0)]],
 'O':[[(1,0),(3,0),(4,2),(4,4),(3,6),(1,6),(0,4),(0,2),(1,0)]], 'P':[[(0,6),(0,0),(3,0),(4,1.5),(3,3),(0,3)]],
 'Q':[[(1,0),(3,0),(4,2),(4,4),(3,6),(1,6),(0,4),(0,2),(1,0)],[(2.5,4.5),(4,6.5)]],
 'R':[[(0,6),(0,0),(3,0),(4,1.5),(3,3),(0,3)],[(2,3),(4,6)]], 'S':[[(4,1),(3,0),(1,0),(0,1.5),(1,3),(3,3.5),(4,4.5),(3,6),(1,6),(0,5)]],
 'T':[[(0,0),(4,0)],[(2,0),(2,6)]], 'U':[[(0,0),(0,4.5),(1,6),(3,6),(4,4.5),(4,0)]],
 'V':[[(0,0),(2,6),(4,0)]], 'W':[[(0,0),(1,6),(2,2.5),(3,6),(4,0)]], 'X':[[(0,0),(4,6)],[(4,0),(0,6)]],
 'Y':[[(0,0),(2,3),(4,0)],[(2,3),(2,6)]], 'Z':[[(0,0),(4,0),(0,6),(4,6)]],
 '0':[[(1,0),(3,0),(4,2),(4,4),(3,6),(1,6),(0,4),(0,2),(1,0)]], '1':[[(1,1),(2.5,0),(2.5,6)],[(0.5,6),(3.5,6)]],
 '2':[[(0,1.5),(1,0),(3,0),(4,1.5),(0,6),(4,6)]], '3':[[(0,1),(1.5,0),(3,0),(4,1.5),(3,3),(1.5,3)],[(3,3),(4,4.5),(3,6),(1,6),(0,5)]],
 '4':[[(3,6),(3,0),(0,4),(4,4)]], '5':[[(4,0),(0,0),(0,2.5),(3,2.5),(4,4),(3,6),(0,6)]],
 '6':[[(4,1),(2,0),(0.5,2),(0,4.5),(1,6),(3,6),(4,4.5),(3,3),(0.5,3.5)]],
 '7':[[(0,0),(4,0),(1.5,6)]], '8':[[(1,0),(3,0),(4,1.5),(2,3),(0,1.5),(1,0)],[(2,3),(4,4.5),(3,6),(1,6),(0,4.5),(2,3)]],
 '9':[[(0,5),(2,6),(3.5,4),(4,1.5),(3,0),(1,0),(0,1.5),(1,3),(3.5,2.5)]],
 ' ':[], '-':[[(0.5,3),(3.5,3)]], '.':[[(2,6),(2,5.6)]], ':':[[(2,1.6),(2,1.2)],[(2,5.2),(2,4.8)]],
 '/':[[(0.5,6),(3.5,0)]], '+':[[(2,1),(2,5)],[(0,3),(4,3)]], "'":[[(2,0),(2,1.4)]],
}
def text(c, s, x, y, size, col, wdt=None, align="left", shadow=True):
    s = s.upper()
    cw = size * 0.72
    total = cw * len(s)
    if align == "center": x -= total / 2
    if align == "right": x -= total
    wdt = wdt or max(2, size * 0.14)
    for passes in ((2, (18,10,8)), (0, col)) if shadow else ((0, col),):
        off, cc = passes
        cx = x
        for ch in s:
            for stroke in F.get(ch, []):
                pts = [(cx + px*size/6 + off, y + py*size/6 + off) for px, py in stroke]
                for i in range(len(pts)-1):
                    c.line(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], cc, wdt)
            cx += cw
    return total

# ---------- shared scenery ----------
def flame(c, x, y, s, rng, lean=0.25):
    for (col, k, a) in [((214,64,18),1.0,0.95),((245,124,26),0.72,0.95),((252,196,64),0.45,1.0),((255,240,170),0.22,1.0)]:
        w, h = s*k, s*2.1*k
        tipx = x + lean*s + rng.uniform(-3,3)
        c.poly([(x-w, y), (x-w*0.55, y-h*0.55), (tipx, y-h), (x+w*0.6, y-h*0.5), (x+w, y)], col, a)
def tree(c, x, y, s, pine=True, col=(38,92,52), dark=(24,64,38)):
    c.rect(x-3*s/40, y-26*s/40, 6*s/40, 28*s/40, (92,60,36))
    if pine:
        for i, (ww, yy) in enumerate([(34,0),(27,-20),(19,-38)]):
            c.poly([(x-ww*s/40, y-18*s/40+yy*s/40), (x+ww*s/40, y-18*s/40+yy*s/40), (x, y-52*s/40+yy*s/40)], col if i%2==0 else dark)
    else:
        for dx, dy, r in [(-16,-34,20),(16,-36,22),(0,-52,26)]:
            c.circle(x+dx*s/40, y+dy*s/40, r*s/40, col)
        c.circle(x-8*s/40, y-56*s/40, 12*s/40, (86,150,78))
def rock(c, x, y, s, col=(110,112,122)):
    c.poly([(x-30*s/40,y),(x-18*s/40,y-24*s/40),(x+4*s/40,y-34*s/40),(x+28*s/40,y-14*s/40),(x+32*s/40,y)], col)
    c.poly([(x-18*s/40,y-24*s/40),(x+4*s/40,y-34*s/40),(x+10*s/40,y-8*s/40),(x-8*s/40,y)], (140,142,152))
def shadow(c, x, y, rx):
    c.ellipse(x, y, rx, rx*0.28, (10,16,10), 0.35)
def hpbar(c, x, y, w, frac, col=(92,220,110)):
    c.rect(x-w/2-2, y-2, w+4, 9, (16,18,22), 0.85)
    c.rect(x-w/2, y, w*frac, 5, col)

# ---------- large characterful units (drawn, never tokens) ----------
def knight(c, x, y, s, cape=(178,38,44), armor=(196,204,216), plume=(240,190,60), flip=1):
    shadow(c, x, y, 34*s)
    c.poly([(x-8*s*flip,y-78*s),(x-46*s*flip,y-6*s),(x-14*s*flip,y-4*s),(x+2*s*flip,y-60*s)], cape)          # cape
    c.line(x-10*s, y-34*s, x-16*s, y-2*s, (70,74,88), 13*s)                                                    # legs
    c.line(x+12*s, y-34*s, x+20*s, y-2*s, (84,88,102), 13*s)
    c.poly([(x-22*s,y-82*s),(x+22*s,y-82*s),(x+17*s,y-32*s),(x-17*s,y-32*s)], armor)                           # cuirass
    c.poly([(x-22*s,y-82*s),(x,y-82*s),(x,y-32*s),(x-17*s,y-32*s)], (222,228,238))
    c.rect(x-17*s, y-40*s, 34*s, 7*s, (110,72,34))                                                             # belt
    c.circle(x, y-64*s, 8*s, plume)                                                                            # sun sigil
    c.circle(x-24*s, y-78*s, 13*s, armor); c.circle(x+24*s, y-78*s, 13*s, armor)                               # pauldrons
    # shield with emblem
    sx = x - 38*s*flip
    c.poly([(sx-17*s,y-84*s),(sx+17*s,y-84*s),(sx+15*s,y-40*s),(sx,y-24*s),(sx-15*s,y-40*s)], (46,86,160))
    c.poly([(sx-17*s,y-84*s),(sx+17*s,y-84*s),(sx+16*s,y-72*s),(sx-16*s,y-72*s)], (240,190,60))
    c.poly([(sx,y-70*s),(sx+8*s,y-52*s),(sx,y-38*s),(sx-8*s,y-52*s)], (245,245,240))
    # raised sword
    hx, hy = x + 30*s*flip, y - 66*s
    c.line(x+22*s*flip, y-76*s, hx, hy, armor, 11*s)
    c.line(hx, hy, hx+34*s*flip, hy-52*s, (235,242,250), 7*s)
    c.line(hx+34*s*flip, hy-52*s, hx+42*s*flip, hy-64*s, (250,252,255), 4*s)
    c.line(hx-8*s*flip, hy+2*s, hx+10*s*flip, hy-8*s, (240,190,60), 6*s)
    # helm + plume
    c.ellipse(x, y-96*s, 17*s, 19*s, armor)
    c.rect(x-15*s, y-100*s, 30*s, 8*s, (52,56,68))
    for i in range(5):
        c.line(x-4*s, y-112*s, x-(26-i*5)*s*flip, y-(124-i*4)*s, plume, 7*s)
    hpbar(c, x, y-140*s, 62*s, 0.86)

def archer(c, x, y, s, cloak=(44,110,66), flip=1):
    shadow(c, x, y, 30*s)
    c.poly([(x-6*s*flip,y-80*s),(x-40*s*flip,y-4*s),(x-10*s*flip,y-4*s),(x+4*s*flip,y-58*s)], (30,80,48))
    c.line(x-8*s, y-36*s, x-18*s, y-2*s, (74,58,40), 12*s)
    c.line(x+10*s, y-36*s, x+22*s, y-4*s, (88,68,46), 12*s)
    c.poly([(x-19*s,y-84*s),(x+19*s,y-84*s),(x+15*s,y-34*s),(x-15*s,y-34*s)], cloak)
    c.line(x-16*s, y-78*s, x+16*s, y-44*s, (150,104,52), 8*s)                                                  # strap
    c.circle(x, y-97*s, 15*s, (236,190,150))                                                                   # face
    c.poly([(x-19*s,y-92*s),(x+19*s,y-92*s),(x+6*s,y-122*s),(x-8*s,y-124*s)], (30,80,48))                      # hood
    c.poly([(x-19*s,y-92*s),(x+19*s,y-92*s),(x+14*s,y-84*s),(x-14*s,y-84*s)], (58,140,84))
    # bow drawn, arrow nocked
    bx, by = x + 40*s*flip, y - 78*s
    c.arc(bx, by, 44*s, -1.25 if flip>0 else math.pi-1.25, 1.25 if flip>0 else math.pi+1.25, (122,80,40), 6*s)
    top = (bx + 44*s*math.cos(-1.25)*flip, by + 44*s*math.sin(-1.25))
    bot = (bx + 44*s*math.cos(1.25)*flip, by + 44*s*math.sin(1.25))
    c.line(top[0], top[1], x+2*s*flip, by, (240,240,230), 2.5*s)
    c.line(bot[0], bot[1], x+2*s*flip, by, (240,240,230), 2.5*s)
    c.line(x+2*s*flip, by, bx+26*s*flip, by, (210,180,120), 4*s)
    c.poly([(bx+26*s*flip,by-5*s),(bx+40*s*flip,by),(bx+26*s*flip,by+5*s)], (235,242,250))
    c.line(x+14*s*flip, y-78*s, bx, by, (236,190,150), 9*s)
    hpbar(c, x, y-138*s, 56*s, 0.72)

def mage(c, x, y, s, robe=(96,52,150), flip=1):
    shadow(c, x, y, 32*s)
    c.poly([(x-26*s,y-4*s),(x-14*s,y-86*s),(x+14*s,y-86*s),(x+28*s,y-4*s)], robe)
    c.poly([(x-26*s,y-4*s),(x-14*s,y-86*s),(x,y-86*s),(x-4*s,y-4*s)], (126,76,186))
    c.poly([(x-24*s,y-16*s),(x+26*s,y-16*s),(x+28*s,y-4*s),(x-26*s,y-4*s)], (240,190,60))
    c.circle(x, y-98*s, 15*s, (240,198,160))
    c.ellipse(x, y-88*s, 12*s, 16*s, (232,232,238))                                                            # beard
    c.poly([(x-30*s,y-108*s),(x+30*s,y-108*s),(x+8*s,y-118*s),(x-16*s,y-160*s)], (70,38,116))                   # tall hat
    c.circle(x-8*s, y-132*s, 4*s, (255,230,120)); c.circle(x+2*s, y-120*s, 3*s, (255,230,120))
    sx = x + 34*s*flip
    c.line(sx, y-6*s, sx+6*s*flip, y-128*s, (110,72,34), 7*s)                                                  # staff
    for r, col, a in [(26,(120,200,255),0.30),(17,(140,220,255),0.55),(10,(220,248,255),1.0)]:
        c.circle(sx+7*s*flip, y-138*s, r*s, col, a)
    c.line(x+14*s*flip, y-76*s, sx, y-84*s, robe, 11*s)
    hpbar(c, x, y-172*s, 56*s, 0.94)

def golem(c, x, y, s, flip=1):
    shadow(c, x, y, 44*s)
    c.line(x-20*s, y-40*s, x-28*s, y-2*s, (96,98,108), 22*s)
    c.line(x+22*s, y-40*s, x+32*s, y-2*s, (110,112,122), 22*s)
    c.poly([(x-42*s,y-104*s),(x+42*s,y-104*s),(x+34*s,y-36*s),(x-34*s,y-36*s)], (122,124,134))
    c.poly([(x-42*s,y-104*s),(x,y-104*s),(x,y-36*s),(x-34*s,y-36*s)], (148,150,160))
    for dx, dy in [(-24,-84),(8,-70),(-6,-50),(24,-92)]:                                                       # lava cracks
        c.line(x+dx*s, y+dy*s, x+(dx+12)*s, y+(dy+14)*s, (255,140,40), 4*s)
    c.line(x-40*s, y-96*s, x-66*s, y-44*s, (110,112,122), 24*s)                                                # arms
    c.line(x+40*s, y-96*s, x+70*s*flip, y-128*s, (122,124,134), 24*s)
    c.circle(x-68*s, y-40*s, 17*s, (96,98,108)); c.circle(x+72*s*flip, y-132*s, 18*s, (110,112,122))
    c.poly([(x-20*s,y-104*s),(x+20*s,y-104*s),(x+14*s,y-130*s),(x-14*s,y-130*s)], (134,136,146))               # head
    c.circle(x-8*s, y-118*s, 4.5*s, (255,180,60)); c.circle(x+8*s, y-118*s, 4.5*s, (255,180,60))
    for dx in (-30, 0, 30):                                                                                    # back crystals
        c.poly([(x+dx*s-9*s,y-102*s),(x+dx*s+9*s,y-102*s),(x+dx*s,y-136*s)], (255,120,40))
    hpbar(c, x, y-150*s, 78*s, 0.64, (255,170,60))

def wolf(c, x, y, s, flip=1, col=(86,90,104), hp=True):
    shadow(c, x, y, 40*s)
    for dx in (-26,-14,18,30):
        c.line(x+dx*s*flip, y-30*s, x+(dx-4)*s*flip, y-2*s, (66,70,84), 10*s)
    c.ellipse(x, y-44*s, 44*s, 24*s, col)
    c.ellipse(x-6*s*flip, y-52*s, 34*s, 18*s, (110,114,128))
    hx, hy = x+46*s*flip, y-62*s
    c.ellipse(hx, hy, 20*s, 16*s, col)
    c.poly([(hx+8*s*flip,hy-6*s),(hx+34*s*flip,hy+2*s),(hx+8*s*flip,hy+10*s)], (70,74,88))                     # snout
    c.circle(hx+32*s*flip, hy+1*s, 4*s, (24,24,30))
    c.poly([(hx-14*s*flip,hy-12*s),(hx-4*s*flip,hy-30*s),(hx+4*s*flip,hy-12*s)], col)                          # ear
    c.circle(hx+8*s*flip, hy-5*s, 3.5*s, (255,190,70))
    c.line(x-42*s*flip, y-54*s, x-72*s*flip, y-78*s, col, 12*s)                                                # tail
    c.poly([(x-20*s*flip,y-64*s),(x+16*s*flip,y-66*s),(x+2*s*flip,y-44*s),(x-12*s*flip,y-44*s)], (178,38,44))  # war saddle
    if hp: hpbar(c, x, y-96*s, 60*s, 0.8)

def cannon(c, x, y, s, flip=1):
    shadow(c, x, y, 42*s)
    c.circle(x-22*s, y-18*s, 19*s, (92,60,36)); c.circle(x-22*s, y-18*s, 8*s, (150,104,52))
    c.circle(x+24*s, y-18*s, 19*s, (92,60,36)); c.circle(x+24*s, y-18*s, 8*s, (150,104,52))
    c.poly([(x-34*s,y-34*s),(x+34*s,y-34*s),(x+26*s,y-52*s),(x-26*s,y-52*s)], (122,80,40))
    c.line(x-6*s*flip, y-58*s, x+58*s*flip, y-84*s, (58,60,70), 24*s)                                          # barrel
    c.line(x-6*s*flip, y-64*s, x+58*s*flip, y-90*s, (96,100,112), 8*s)
    c.ellipse(x+60*s*flip, y-85*s, 10*s, 13*s, (30,30,38))
    for i in range(3):
        c.circle(x-(44+i*4)*s*flip, y-(10+i*13)*s, 11*s, (44,46,54))                                           # shot pile
    # crew dwarf
    c.circle(x-46*s*flip, y-66*s, 13*s, (236,178,140))
    c.ellipse(x-46*s*flip, y-52*s, 13*s, 15*s, (196,96,40))
    c.poly([(x-60*s*flip,y-74*s),(x-32*s*flip,y-74*s),(x-46*s*flip,y-96*s)], (150,104,52))
    hpbar(c, x, y-112*s, 64*s, 0.58)

def dragon(c, x, y, s, flip=-1, body=(150,44,52), belly=(236,190,140)):
    shadow(c, x, y, 150*s)
    # tail sweeping left, spiked
    pts = [(x-40*s*flip, y-70*s), (x-150*s*flip, y-40*s), (x-235*s*flip, y-78*s)]
    for i in range(len(pts)-1):
        c.line(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], body, (44-i*14)*s)
    c.poly([(pts[2][0],pts[2][1]-16*s),(pts[2][0]-34*s*flip,pts[2][1]-34*s),(pts[2][0]-8*s*flip,pts[2][1]+16*s)], (110,30,40))
    # far wing
    c.poly([(x-10*s*flip,y-150*s),(x-150*s*flip,y-300*s),(x-120*s*flip,y-190*s),(x-70*s*flip,y-250*s),(x-30*s*flip,y-160*s)], (110,30,40), 0.9)
    # legs
    c.line(x-52*s, y-66*s, x-66*s, y-4*s, (124,36,44), 34*s)
    c.line(x+58*s, y-66*s, x+78*s, y-4*s, (124,36,44), 34*s)
    for dx in (-66, 78):
        for k in range(3):
            c.poly([(x+(dx-12+k*12)*s,y-8*s),(x+(dx-6+k*12)*s,y-8*s),(x+(dx-9+k*12)*s,y+4*s)], (245,240,220))
    # body + belly plates
    c.ellipse(x, y-104*s, 104*s, 62*s, body)
    c.ellipse(x+18*s*flip, y-82*s, 74*s, 40*s, belly)
    for i in range(5):
        c.arc(x+18*s*flip, y-82*s, (64-i*11)*s, 0.25, math.pi-0.25, (198,150,96), 4*s, ry=(34-i*5)*s)
    # near wing, huge, membrane scallops
    wx, wy = x-6*s*flip, y-148*s
    c.poly([(wx,wy),(wx-190*s*flip,wy-190*s),(wx-150*s*flip,wy-70*s),(wx-104*s*flip,wy-128*s),(wx-62*s*flip,wy-44*s),(wx-24*s*flip,wy-86*s)], (178,54,62))
    c.line(wx, wy, wx-190*s*flip, wy-190*s, (110,30,40), 12*s)
    c.line(wx-190*s*flip, wy-190*s, wx-150*s*flip, wy-70*s, (110,30,40), 8*s)
    # neck + head
    hx, hy = x+128*s*flip, y-196*s
    c.line(x+66*s*flip, y-128*s, hx, hy+18*s, body, 52*s)
    for i in range(4):                                                                                         # neck spikes
        px = x+(60+i*20)*s*flip; py = y-(150+i*16)*s
        c.poly([(px-10*s,py),(px+10*s,py),(px-16*s*flip,py-30*s)], (245,230,200))
    c.ellipse(hx, hy, 42*s, 30*s, body)
    c.poly([(hx+18*s*flip,hy-14*s),(hx+84*s*flip,hy+2*s),(hx+20*s*flip,hy+18*s)], (164,48,56))                 # snout
    c.poly([(hx+16*s*flip,hy+16*s),(hx+76*s*flip,hy+26*s),(hx+18*s*flip,hy+30*s)], (124,36,44))                # jaw
    for i in range(5):                                                                                         # teeth
        tx = hx+(30+i*11)*s*flip
        c.poly([(tx-4*s,hy+12*s),(tx+4*s,hy+12*s),(tx,hy+24*s)], (250,248,238))
    for dx in (-16, 4):                                                                                        # horns
        c.line(hx+dx*s*flip, hy-24*s, hx+(dx-40)*s*flip, hy-58*s, (245,230,200), 10*s)
    c.circle(hx+16*s*flip, hy-10*s, 7*s, (255,200,60)); c.circle(hx+18*s*flip, hy-10*s, 3*s, (20,16,12))
    c.circle(hx+72*s*flip, hy-2*s, 4*s, (90,22,28))
    return hx+84*s*flip, hy+12*s   # mouth point for fire breath

# ---------- scene 1: hero battle ----------
def scene_hero(path):
    rng = random.Random(7)
    c = C()
    c.vgrad((52,66,44), (26,38,28), 300, 800)                                                                  # meadow foreground
    c.vgrad((38,30,64), (232,120,62), 0, 330)                                                                  # dusk sky
    c.circle(1050, 128, 58, (255,196,96), 0.35); c.circle(1050, 128, 40, (255,220,150))
    for (mx, mh, col) in [(60,210,(74,58,92)),(300,260,(88,66,102)),(560,190,(74,58,92)),(900,240,(82,62,98)),(1180,200,(74,58,92))]:
        c.poly([(mx-190,340),(mx,340-mh),(mx+190,340)], col)
        c.poly([(mx-42,340-mh+52),(mx,340-mh),(mx+42,340-mh+52),(mx+16,340-mh+66),(mx,340-mh+50),(mx-18,340-mh+68)], (240,238,246))
    # castle silhouette left
    for (bx, bw, bh) in [(70,64,150),(150,52,205),(212,60,130)]:
        c.rect(bx, 340-bh, bw, bh, (44,40,66))
        c.poly([(bx-6,340-bh),(bx+bw+6,340-bh),(bx+bw/2,340-bh-52)], (30,28,50))
        c.rect(bx+bw/2-5, 340-bh+34, 10, 16, (255,200,96))
    c.line(176, 84, 176, 132, (30,28,50), 4)
    c.poly([(176,84),(224,96),(176,110)], (214,64,44))
    # isometric battlefield
    ox, oy, tw, th = 640, 230, 128, 64
    def iso(gx, gy): return (ox + (gx-gy)*tw/2, oy + (gx+gy)*th/2)
    tiles = []
    for gy in range(7):
        for gx in range(9):
            tiles.append((gx+gy, gx, gy))
    for _, gx, gy in sorted(tiles):
        cx, cy = iso(gx, gy)
        fireline = gx - gy  # burning front sweeps diagonally: the twist, in the picture
        if fireline >= 4:   top, side = (52,40,36), (36,28,26)        # scorched
        elif fireline == 3: top, side = (196,92,40), (140,62,28)      # burning NOW
        elif (gx*7+gy*13) % 11 == 0: top, side = (66,116,150), (46,86,116)  # river ponds
        elif (gx+gy) % 2 == 0: top, side = (96,150,74), (70,116,56)
        else: top, side = (112,164,82), (82,128,62)
        c.poly([(cx-tw/2,cy),(cx,cy+th/2),(cx,cy+th/2+16),(cx-tw/2,cy+16)], side)
        c.poly([(cx+tw/2,cy),(cx,cy+th/2),(cx,cy+th/2+16),(cx+tw/2,cy+16)], tuple(int(v*0.82) for v in side))
        c.poly([(cx,cy-th/2),(cx+tw/2,cy),(cx,cy+th/2),(cx-tw/2,cy)], top)
        if fireline < 3 and (gx*5+gy*3) % 4 == 0:                     # grass tufts
            for k in range(3):
                c.line(cx-14+k*13, cy+6, cx-18+k*13, cy-8, (64,120,52), 3)
    # trees / rocks behind units
    for (gx, gy) in [(0,2),(0,5),(4,6),(7,0),(8,1)]:
        cx, cy = iso(gx, gy); tree(c, cx-18, cy+8, 52, pine=(gx%2==0))
    rock(c, *iso(6,5), 46); rock(c, iso(1,1)[0]+24, iso(1,1)[1]+10, 34)
    # movement-range glow + target ring (minimal HUD, in-world)
    for (gx, gy) in [(2,3),(3,3),(2,4),(3,2)]:
        cx, cy = iso(gx, gy)
        c.poly([(cx,cy-th/2+5),(cx+tw/2-9,cy),(cx,cy+th/2-5),(cx-tw/2+9,cy)], (120,220,255), 0.30)
    tx, ty = iso(6,2)
    c.ellipse(tx, ty+6, 52, 26, (255,84,60), 0.35)
    c.arc(tx, ty+6, 52, 0, math.tau, (255,110,80), 4, ry=26)
    # fire front: wall of flame + embers + smoke
    for gy in range(7):
        gx = gy + 3
        if gx > 8: continue
        cx, cy = iso(gx, gy)
        for k in range(4):
            flame(c, cx-36+k*24+rng.uniform(-5,5), cy+14, rng.uniform(17,27), rng)
        c.ellipse(cx+16, cy-96-rng.uniform(0,26), 30, 17, (70,62,70), 0.40)
        c.ellipse(cx-8, cy-128-rng.uniform(0,20), 38, 20, (84,74,84), 0.32)
    for _ in range(90):
        c.circle(rng.uniform(560,1240), rng.uniform(180,700), rng.uniform(1.5,3.5), (255,190,80), 0.85)
    # arrows + spell arc in flight
    c.arc(430, 470, 190, -2.5, -0.55, (255,230,170), 3, 0.8, ry=120)
    c.arc(300, 560, 240, -2.7, -0.4, (150,220,255), 4, 0.75, ry=140)
    # LARGE units, sorted back-to-front
    archer(c, iso(3,1)[0], iso(3,1)[1]+12, 1.12)
    mage(c, iso(1,3)[0], iso(1,3)[1]+12, 1.08)
    golem(c, tx, ty+22, 1.22, flip=-1)
    knight(c, iso(3,4)[0], iso(3,4)[1]+18, 1.30)
    knight(c, iso(7,4)[0], iso(7,4)[1]+18, 1.12, cape=(52,52,64), armor=(120,124,140), plume=(214,64,44), flip=-1)
    wolf(c, iso(2,6)[0]+6, iso(2,6)[1]+16, 1.05)
    cannon(c, iso(0,5)[0]+16, iso(0,5)[1]+18, 1.02)
    # title block, top-left, fully inside frame
    c.rect(36, 30, 560, 118, (16,14,28), 0.62)
    c.rect(36, 30, 560, 5, (245,150,50))
    text(c, "EMBERFALL", 58, 48, 58, (255,226,170))
    text(c, "THE BATTLEFIELD BURNS EVERY TURN", 60, 116, 21, (255,196,130))
    # one slim turn banner, bottom centre
    c.rect(430, 736, 420, 44, (16,14,28), 0.72)
    text(c, "TURN 4 - FIRE SPREADS", 640, 747, 24, (255,220,170), align="center")
    c.save(path)

# ---------- scene 2: campaign map + modes ----------
def scene_campaign(path):
    rng = random.Random(11)
    c = C()
    c.vgrad((24,42,74), (64,110,140), 0, 800)                                                                  # sea
    for _ in range(160):                                                                                       # wave flecks
        x, y = rng.uniform(0,1280), rng.uniform(0,800)
        c.arc(x, y, rng.uniform(8,18), 0.2, 2.6, (150,200,225), 2, 0.35, ry=5)
    # continent with distinct biomes
    c.poly([(70,600),(120,300),(300,140),(560,90),(860,120),(1120,220),(1180,470),(980,640),(620,690),(300,680)], (222,198,150))
    c.poly([(120,300),(300,140),(470,110),(430,330),(220,430),(110,470)], (236,240,246))                       # snowcap north
    c.poly([(860,120),(1120,220),(1180,470),(950,470),(880,300)], (232,190,110))                               # desert east
    c.poly([(430,330),(700,260),(880,300),(950,470),(700,560),(470,540)], (104,160,84))                        # green heartland
    c.poly([(220,430),(470,540),(700,560),(620,690),(300,680),(120,600)], (66,120,70))                         # deep forest
    c.poly([(700,560),(950,470),(980,640),(620,690)], (88,88,98))                                              # ashlands
    # volcano with lava (the burning heart)
    c.poly([(700,560),(800,400),(900,560)], (74,66,78))
    c.poly([(768,448),(800,400),(832,448),(814,462),(800,448),(786,464)], (255,120,40))
    c.line(800, 452, 786, 512, (255,140,40), 8); c.line(800, 452, 818, 508, (245,100,30), 7); c.line(786,512,778,548,(255,140,40),5); c.line(818,508,828,544,(245,100,30),5)
    flame(c, 800, 402, 20, rng); flame(c, 782, 410, 13, rng); flame(c, 820, 410, 13, rng)
    for (x, y, s, pine, col) in [(300,520,44,True,(34,96,54)),(380,580,50,False,(44,116,62)),(240,600,40,True,(34,96,54)),
                                  (560,420,42,False,(70,150,76)),(640,480,38,True,(52,128,66)),(520,330,36,False,(86,164,88))]:
        tree(c, x, y, s, pine=pine, col=col)
    for (x, y) in [(1010,330),(1070,400),(960,280)]:                                                           # cacti
        c.line(x, y, x, y-44, (52,140,80), 13); c.line(x, y-26, x-18, y-26, (52,140,80), 9); c.line(x-18, y-26, x-18, y-42, (52,140,80), 9)
        c.line(x, y-34, x+18, y-34, (52,140,80), 9); c.line(x+18, y-34, x+18, y-52, (52,140,80), 9)
    for (x, y) in [(300,220),(400,180),(240,280)]:                                                             # pines in snow
        tree(c, x, y, 40, pine=True, col=(52,110,96), dark=(38,88,78))
    # winding campaign path, 100 maps as nodes
    path_pts = [(180,620),(300,540),(420,560),(500,450),(600,470),(660,370),(760,380),(840,300),(950,320),(1030,240),(1120,300)]
    for i in range(len(path_pts)-1):
        x1,y1 = path_pts[i]; x2,y2 = path_pts[i+1]
        for s in range(26):
            t = s/25
            if s % 2 == 0:
                c.circle(x1+(x2-x1)*t, y1+(y2-y1)*t + math.sin(t*math.pi)*-16, 5, (255,244,214))
    for i, (x, y) in enumerate(path_pts):
        done = i < 5
        c.circle(x, y-16, 21, (24,22,36))
        c.circle(x, y-16, 17, (245,180,60) if done else (240,240,236))
        if done: text(c, str(i+1), x, y-27, 22, (90,52,10), align="center", shadow=False)
        else: c.circle(x, y-16, 6, (120,124,140))
    # castle at path end + banner
    c.rect(1096, 196, 56, 76, (90,94,112)); c.rect(1072, 226, 34, 52, (76,80,98)); c.rect(1146, 226, 34, 52, (76,80,98))
    c.poly([(1090,196),(1158,196),(1124,150)], (178,44,52))
    c.rect(1114, 238, 20, 34, (40,36,52)); c.rect(1118, 210, 12, 16, (255,200,96))
    # title
    c.rect(36, 28, 700, 104, (14,20,36), 0.66); c.rect(36, 28, 700, 5, (245,180,60))
    text(c, "100 MAPS - 10 BURNING REGIONS", 58, 46, 36, (255,238,200))
    text(c, "EVERY MAP CATCHES FIRE AS YOU FIGHT", 60, 96, 20, (190,224,245))
    # 7 mode tiles along bottom, each a different little scene (not identical boxes)
    modes = [("CAMPAIGN",(104,160,84)),("SKIRMISH",(214,110,50)),("SIEGE",(120,124,140)),("DUEL",(96,52,150)),
             ("HORDE",(52,110,66)),("ASH RACE",(232,190,110)),("BOSS RUSH",(178,44,52))]
    for i, (name, col) in enumerate(modes):
        x = 46 + i*172; y = 700
        c.rect(x, y, 156, 76, (16,18,30), 0.88)
        c.rect(x, y, 156, 34, col)
        cx, cy = x+78, y+17
        if i == 0:   tree(c, cx, cy+16, 30, pine=False)
        elif i == 1: flame(c, cx, cy+16, 15, rng)
        elif i == 2: c.rect(cx-24, cy-12, 48, 28, (210,214,224)); c.poly([(cx-28,cy-12),(cx+28,cy-12),(cx,cy-30)], (178,44,52))
        elif i == 3: c.line(cx-22, cy+14, cx+22, cy-16, (240,242,248), 6); c.line(cx+22, cy+14, cx-22, cy-16, (240,242,248), 6)
        elif i == 4:
            for dx in (-30,0,30): wolf(c, cx+dx, cy+16, 0.34, hp=False)
        elif i == 5: c.arc(cx, cy+10, 30, math.pi, math.tau, (255,244,214), 5, ry=18); c.circle(cx+30, cy+10, 6, (255,244,214))
        else:
            c.ellipse(cx, cy+4, 30, 18, (150,44,52)); c.poly([(cx-26,cy-8),(cx-52,cy-30),(cx-8,cy-16)], (178,54,62))
            c.circle(cx+24, cy-6, 5, (255,200,60))
        text(c, name, cx, y+44, 19, (245,242,232), align="center")
    c.save(path)

# ---------- scene 3: boss arena + progression ----------
def scene_boss(path):
    rng = random.Random(23)
    c = C()
    c.vgrad((26,18,44), (150,52,40), 0, 470)
    c.circle(640, 300, 150, (255,170,80), 0.22); c.circle(640, 300, 104, (255,196,110), 0.5)
    for (mx, mh) in [(80,300),(340,220),(980,250),(1220,320)]:
        c.poly([(mx-230,470),(mx,470-mh),(mx+230,470)], (52,40,66))
    # lava arena floor, cracked stone
    c.rect(0, 470, 1280, 330, (58,48,52))
    for i in range(9):
        c.line(0, 500+i*38, 1280, 486+i*38, (44,36,42), 4)
    for i in range(14):
        c.line(i*96-40, 800, i*96+120, 470, (44,36,42), 4)
    for _ in range(26):                                                                                        # lava cracks
        x, y = rng.uniform(30,1250), rng.uniform(500,780)
        c.line(x, y, x+rng.uniform(-70,70), y+rng.uniform(-14,20), (255,130,36), rng.uniform(3,6))
    c.ellipse(640, 660, 430, 96, (255,120,36), 0.16)
    for (x, y, s) in [(120,640,54),(1160,620,60),(220,730,44),(1060,736,48)]:
        rock(c, x, y, s, (84,76,86))
    for (x, y) in [(180,560),(1100,540),(90,700),(1190,700)]:
        flame(c, x, y, rng.uniform(20,30), rng)
    # THE BOSS, huge, breathing fire at the heroes
    mouth = dragon(c, 800, 648, 1.55, flip=-1)
    # fire breath cone toward heroes (left-down)
    for (col, a, wdt) in [((214,64,18),0.55,86),((245,124,26),0.7,58),((252,196,64),0.9,34),((255,242,180),1.0,16)]:
        c.poly([mouth, (300, 470-wdt), (268, 500), (300, 530+wdt)], col, a)
    for _ in range(70):
        t = rng.random()
        c.circle(mouth[0]+(290-mouth[0])*t+rng.uniform(-24,24), mouth[1]+(500-mouth[1])*t+rng.uniform(-40,40)*(0.3+t),
                 rng.uniform(2,5), (255,200,90), 0.9)
    # heroes small-but-characterful facing it, shield up against the breath
    mage(c, 150, 700, 1.05)
    knight(c, 318, 696, 1.24)
    archer(c, 468, 720, 1.05)
    c.arc(352, 602, 104, -1.05, 1.05, (140,220,255), 7, 0.7, ry=116)                                         # ward shield
    # boss name + health, top centre, inside frame
    c.rect(340, 34, 600, 92, (16,12,24), 0.68); c.rect(340, 34, 600, 5, (214,64,44))
    text(c, "PYRAXIS, THE FIRST EMBER", 640, 50, 30, (255,226,190), align="center")
    c.rect(400, 96, 480, 14, (30,24,34)); c.rect(400, 96, 480*0.68, 14, (232,74,44))
    text(c, "24 BOSSES", 640, 136, 20, (255,196,150), align="center")
    # progression strip: relic icons, each distinct, bottom
    c.rect(250, 742, 780, 48, (16,14,26), 0.78)
    icons = [(255,200,80),(120,220,255),(150,240,150),(240,150,220),(255,150,90),(200,200,255),(255,230,150),(160,255,230)]
    for i, col in enumerate(icons):
        cx, cy = 300+i*92, 766
        if i % 4 == 0: c.poly([(cx,cy-16),(cx+13,cy),(cx,cy+16),(cx-13,cy)], col)
        elif i % 4 == 1: c.circle(cx, cy, 14, col); c.circle(cx, cy, 6, (16,14,26))
        elif i % 4 == 2: c.poly([(cx-14,cy+14),(cx,cy-17),(cx+14,cy+14)], col)
        else: c.arc(cx, cy+8, 15, math.pi, math.tau, col, 7, ry=17)
    text(c, "36 RELICS", 640, 706, 20, (245,238,220), align="center")
    c.save(path)

if __name__ == "__main__":
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screenshots")
    scene_hero(os.path.join(base, "1-hero-battle.png"))
    scene_campaign(os.path.join(base, "2-campaign-modes.png"))
    scene_boss(os.path.join(base, "3-boss-relics.png"))
    print("screenshots written to", base)
