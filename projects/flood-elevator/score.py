"""Original score and sound effects for The Last Elevator, synthesised from the cue sheet. Usage: score.py score.json out.wav"""
import json, sys, wave
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; C = json.load(open(sys.argv[1])); D = C["total"]; N = int(SR * D); rng = np.random.default_rng(11); TAU = 2 * np.pi
music, sfx, bed = (np.zeros((N + SR * 6, 2), np.float32) for _ in range(3))
def tt(d): return np.arange(int(d * SR)) / SR
def band(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)
def low(x, f, o=2): return sosfilt(butter(o, f, fs=SR, output="sos"), x, axis=0)
def nz(d): return rng.standard_normal(int(d * SR))
def norm(x): return x / (np.abs(x).max() + 1e-9)
def put(bus, t, x, g=1., pan=0.):
    i = int(t * SR); x = x[:max(0, len(bus) - i)]
    bus[i:i + len(x), 0] += x * g * min(1, 1 - pan); bus[i:i + len(x), 1] += x * g * min(1, 1 + pan)
def hz(m): return 440 * 2 ** ((m - 69) / 12)

# ---------------------------------------------------------------- instruments
def fade(x, a, r):
    a, r = int(a * SR), int(r * SR); x = x.copy(); a = min(a, len(x)); r = min(r, len(x))
    if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r: x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x
@lru_cache(None)
def piano(m, d=2.6):
    k, f = tt(d), hz(m); x = sum((.9 / h ** 1.35) * np.sin(TAU * f * h * (1 + .0003 * h * h) * k) * np.exp(-k * (1.1 + .55 * h) * (f / 260) ** .4) for h in range(1, 9) if f * h < 9000)
    return fade(x * .5 + .02 * np.exp(-k * 70) * np.sin(TAU * 1900 * k), .003, .2)
@lru_cache(None)
def strings(m, d, br=1.35):
    k, f = tt(d + .5), hz(m); x = 0
    for det, ph in ((-.0022, 0), (.0004, 1.7), (.0027, 3.1)):
        p = TAU * f * (1 + det) * k + .09 * np.sin(TAU * 5.3 * k + ph) * np.minimum(1, k * 1.5)
        x = x + sum(np.sin(h * p + ph * h) / h ** br for h in range(1, 10) if f * h < 8000)
    return fade(x / 5, min(.28, d * .4), .5)
@lru_cache(None)
def brass(m, d):
    k, f = tt(d + .25), hz(m); e = np.minimum(1, k / .09); x = sum(np.sin(TAU * f * h * k + .05 * np.sin(TAU * 5 * k)) * e ** (1 + h * .35) / h ** .95 for h in range(1, 12) if f * h < 7000); return fade(x / 3.4, .02, .25)
@lru_cache(None)
def spic(m):
    k, f = tt(.34), hz(m); return fade(sum(np.sin(TAU * f * h * k + h) / h ** 1.05 for h in range(1, 14) if f * h < 8000) * np.exp(-k * 13) / 2, .006, .08)
@lru_cache(None)
def celesta(m):
    k, f = tt(2), hz(m); return fade((np.sin(TAU * f * k) * np.exp(-k * 3) + .35 * np.sin(TAU * 4 * f * k) * np.exp(-k * 8) + .1 * np.sin(TAU * 10.1 * f * k) * np.exp(-k * 22)) * .5, .002, .2)
@lru_cache(None)
def bass(m, d):
    k, f = tt(d + .1), hz(m); return fade(np.tanh(1.5 * (np.sin(TAU * f * k) + .5 * np.sin(2 * TAU * f * k) + .2 * np.sin(3 * TAU * f * k))) * np.exp(-k * 1.2) * .6, .008, .1)
def taiko(f=62, d=1.1): k = tt(d); return np.sin(TAU * (f * k + 26 * (1 - np.exp(-k * 22)) / 22)) * np.exp(-k * 5.5) + .35 * norm(band(nz(d), 90, 900)) * np.exp(-k * 24)
DRUM = [taiko(), taiko(74), taiko(96, .7)]; TICK = [norm(band(nz(.09), 5000, 14000)) * np.exp(-tt(.09) * 60) for _ in range(4)]; SN = norm(band(nz(.25), 180, 7000)) * np.exp(-tt(.25) * 22)
def swell(d): k = tt(d); return norm(band(nz(d), 2500, 13000)) * (k / d) ** 3
CYM = norm(band(nz(3), 2600, 14000)) * np.exp(-tt(3) * 1.7)

# ---------------------------------------------------------------- score
# Theme: one tune that belongs to the father. Hinted at on the photo and the scarf, whole at the reunion, and in full at the end.
TH = [[(0, 1, 66), (1, 1, 69), (2, 2, 74)], [(0, 1.5, 73), (1.5, .5, 71), (2, 2, 69)], [(0, 1, 71), (1, 1, 74), (2, 2, 78)], [(0, 1.5, 76), (1.5, .5, 74), (2, 2, 71)],
      [(0, 1, 69), (1, 1, 74), (2, 1, 78), (3, 1, 81)], [(0, 1.5, 79), (1.5, .5, 78), (2, 2, 76)], [(0, 1, 74), (1, 1, 73), (2, 2, 76)], [(0, 4, 74)]]
CH = [(50, 62, 66, 69), (49, 61, 64, 69), (47, 62, 66, 71), (43, 62, 67, 71), (42, 62, 66, 69), (40, 62, 67, 71), (45, 61, 64, 69), (38, 62, 66, 69)]
def theme(a, L, bpm, bars, lead="piano", full=0, g=1., start=0):
    b = 60 / bpm
    for n in range(bars):
        t0 = a + n * 4 * b
        if t0 > a + L - .3: break
        j = (start + n) % 8; c = CH[j]
        for o, d, m in TH[j]:
            t = t0 + o * b
            if t > a + L - .2: continue
            if lead in ("piano", "both"): put(music, t, piano(m), .34 * g, .1)
            if lead in ("strings", "both"): put(music, t, strings(m, round(d * b, 2)), .2 * g, -.15)
            if lead == "celesta": put(music, t, celesta(m + 12), .2 * g, .2)
            if full > 1: put(music, t, brass(m - 12, round(d * b, 2)), .11 * g, .2); put(music, t, strings(m + 12, round(d * b, 2)), .09 * g, -.3)
        for q in range(8 if full else 4):
            t = t0 + q * b * (4 / (8 if full else 4))
            if t < a + L - .2: put(music, t, piano((c[0] + 12, c[1], c[2], c[3], c[1], c[3], c[2], c[1])[q], 2.0), .15 * g, -.2)
        d = round(min(4 * b, max(.5, a + L - t0)), 2)
        for i, m in enumerate(c[1:]): put(music, t0, strings(m, d, 1.7), (.07 + .035 * full) * g, (i - 1) * .4)
        put(music, t0, strings(c[0], d, 1.6), (.1 + .05 * full) * g)
        if full: put(music, t0, bass(c[0] - 12 if c[0] > 44 else c[0], d), .16 * full * g)
        if full > 1:
            for q, i in ((0, 0), (1.5, 2), (2, 1), (3, 2)): put(music, t0 + q * b, DRUM[i], .22 * g)
            if n % 4 == 0: put(music, t0, CYM, .16 * g)
def drive(a, L, bpm, roots, g=1., up=0, br=1):
    """Running ostinato in D minor; layers add up as it goes."""
    b = 60 / bpm; pat = [0, 0, 7, 0, 8, 7, 3, 2]; n = 0; t = a
    while t < a + L - .08:
        bar = n // 8; r = roots[min(bar // 2, len(roots) - 1) if up else (bar // 2) % len(roots)]; k = min(1, .6 + .4 * (t - a) / max(3, L * .5))
        put(music, t, spic(r + 12 + pat[n % 8]), .3 * g * k * (1.25 if n % 4 == 0 else 1), -.25); put(music, t, spic(r + 24 + pat[(n + 3) % 8]), .11 * g * k, .35)
        if n % 8 == 0: put(music, t, bass(r, round(3.5 * b, 2)), .42 * g)
        if n % 8 in (0, 3, 6): put(music, t, DRUM[0 if n % 8 == 0 else 1], .5 * g * k)
        if n % 8 in (4,): put(music, t, SN, .15 * g * k)
        put(music, t, TICK[n % 4], .05 * g, .3 * (-1) ** n)
        if n % 16 == 0 and br and t + 1 < a + L:
            d = round(min(7 * b, a + L - t), 2)
            for m in (r + 12, r + 19, r + 24, r + 27): put(music, t, brass(m, d), .075 * g * k)
        t += b / 2; n += 1
def pad(a, L, notes, g=.1, br=1.6, step=None):
    d = step or L; n = max(1, int(np.ceil(L / d)))
    for j in range(n):
        ch = notes[j % len(notes)] if isinstance(notes[0], (list, tuple)) else notes; t = a + j * d; dd = round(min(d, a + L - t), 2)
        if dd > .2:
            for i, m in enumerate(ch): put(music, t, strings(m, dd, br), g, (i % 3 - 1) * .45)
def tense(a, L, root=38, g=1., bpm=100):
    pad(a, L, (root + 12, root + 13, root + 19), .07 * g); b = 60 / bpm; t = a; n = 0
    while t < a + L - .1:
        k = (t - a) / L; put(music, t, spic(root + 24 + (0, 1, 0, 3)[n % 4]), (.1 + .16 * k) * g, .3 * (-1) ** n)
        if n % 4 == 0: put(music, t, DRUM[1], (.22 + .2 * k) * g)
        t += b / 2; n += 1
    d = min(2.2, L * .6); put(music, a + L - d, swell(d), .09 * g)
def comic(a, L, g=1.):
    """Pizzicato and celesta for the breathers."""
    b = 60 / 108; t = a; n = 0
    while t < a + L - .15:
        c = ((50, 54, 57), (55, 59, 62), (52, 55, 59), (45, 49, 52))[(n // 8) % 4]
        if n % 2 == 0: put(music, t, spic(c[(n // 2) % 3]), .2 * g, -.2)
        else: put(music, t, spic(c[1] + 12), .1 * g, .2); put(music, t, spic(c[2] + 12), .1 * g, .25)
        if n % 8 in (0, 3, 6): put(music, t, celesta(c[(n * 5) % 3] + 24 + (12 if n % 16 > 8 else 0)), .15 * g, .3)
        t += b / 2; n += 1
def play(k, a, L):
    if k == "chase": put(music, a, DRUM[0], .7); drive(a, L, 168, [38, 38, 34, 36])
    elif k == "choice": pad(a, L, (50, 57, 62, 65), .13); [put(music, a + i * .5, piano(m), .22) for i, m in enumerate((74, 72, 70, 69, 74, 77)) if i * .5 < L]
    elif k == "lull": pad(a, L, (50, 57, 62, 66), .08); comic(a + .3, L - .3, .55)
    elif k == "tense": tense(a, L)
    elif k == "descend": pad(a, L, [(38, 50, 57, 62), (36, 48, 55, 60), (34, 46, 53, 58)], .11, step=2.2); [put(music, a + i * .55, spic(62 - i), .14, .2) for i in range(int(L / .55))]
    elif k == "photo": theme(a, L, 74, 9, "celesta", 0, .95)
    elif k == "dread": pad(a, L, (26, 38, 39, 45), .13, 1.3); [put(music, a + i * 1.05, DRUM[0], .2 + .04 * i) for i in range(int(L / 1.05))]; put(music, a + L - 2.5, swell(2.5), .07)
    elif k == "silence": pad(a, L, (86, 87), .016, 2.2); pad(a, L, (26, 27), .1, 1.5)
    elif k == "wonder": [pad(a, L, c, .08, 1.8) for c in [(50, 57, 62, 66, 69)]]; [put(music, a + .5 + i * .42, celesta((74, 78, 81, 86, 85, 81, 78, 76)[i % 8]), .16, .3 * (-1) ** i) for i in range(int((L - .5) / .42))]
    elif k == "warm": comic(a, L, 1.15); pad(a, L, [(50, 62, 66), (55, 62, 67), (52, 64, 67), (45, 61, 64)], .04, step=2.22)
    elif k == "trap": tense(a, L, 37, 1.25, 124); [put(music, a + i * 2, brass(m, 1.4), .16) for i, m in enumerate((49, 50, 49, 52, 50, 49, 53, 52, 49, 50)) if i * 2 < L - .5]
    elif k == "resolve": drive(a, L, 112, [38, 41], .55, br=0); pad(a, L, (50, 57, 62, 65), .09)
    elif k == "reveal": pad(a, L, [(35, 47, 54, 62), (31, 43, 50, 59)], .12, step=L / 2); [put(music, a + i * .8, piano(m), .2) for i, m in enumerate((66, 69, 74, 73)) if i * .8 < L]
    elif k == "theme1": theme(a, L, 66, 8, "piano", 0, 1.1)
    elif k == "theme2": theme(a, L, 72, 8, "both", 1, 1.25); put(music, a, CYM, .1)
    elif k == "action": put(music, a, DRUM[0], .7); drive(a, L, 152, [38, 41, 43, 45], .95, up=1)
    elif k == "under": pad(a, L, [(38, 50, 53, 57), (34, 46, 53, 58), (43, 50, 55, 58), (45, 52, 57, 61)], .11, step=L / 4); [put(music, a + i * .42, celesta((62, 65, 69, 74, 69, 65)[i % 6]), .1 + .1 * i * .42 / L, .4 * (-1) ** i) for i in range(int(L / .42))]; [put(music, a + L - 8 + i * .5, DRUM[0], .12 + .03 * i) for i in range(16)]; put(music, a + L - 3, swell(3), .16)
    elif k == "triumph": put(music, a, CYM, .3); put(music, a, DRUM[0], .8); theme(a, L, 126, 16, "strings", 2, 1.15, 4)
    elif k == "rise": drive(a, L, 160, [38, 40, 42, 43, 45], .85, up=1); [put(music, a + i * L / 12, strings(62 + i, round(L / 12, 2)), .1) for i in range(12)]; put(music, a + L - 2, swell(2), .14)
    elif k == "theme3": theme(a, L, 84, 8, "piano", 1, 1.05)
    elif k == "dawn": put(music, a + .8, CYM, .2); theme(a + .4, L - .4, 92, 16, "both", 2, 1.)
    elif k == "theme4": theme(a, L, 74, 8, "both", 1, 1.2, 4)
    elif k == "finale":
        theme(a, L - 3.6, 96, 8, "both", 2, 1.1, 5)
        for m in (38, 50, 57, 62, 66, 74): put(music, D - 4, strings(m, 2.6), .12)
        for i, m in enumerate((62, 66, 69, 74, 78, 86)): put(music, D - 4 + i * .22, piano(m), .24)
cues = C["cues"] + [[D, None]]
for (a, k), (b, _) in zip(cues, cues[1:]):
    keep = music; music = np.zeros((int((b - a + 6) * SR), 2), np.float32); play(k, 0, b - a)
    n = int((b - a) * SR); hard = k in ("descend", "tense", "dread") and _ == "silence"; r = int((.06 if hard else .7) * SR); music[n:n + r] *= np.linspace(1, 0, r)[:, None] ** 1.5; music[n + r:] = 0  # let notes ring briefly into the next cue
    i = int(a * SR); m = music[:len(keep) - i]; keep[i:i + len(m)] += m; music = keep
IR = np.stack([norm(band(nz(2.4), 180, 7000)) * np.exp(-tt(2.4) * 2.6) for _ in (0, 1)], 1); IR /= np.sqrt((IR ** 2).sum(0))
def verb(x, w): return x + w * np.stack([fftconvolve(x[:, c], IR[:, c])[:len(x)] for c in (0, 1)], 1)
music = verb(music, .3)

# ---------------------------------------------------------------- effects
def hit(f, k, lo, hi, nk, d=1.2): e = tt(d); return np.sin(TAU * f * e * (1 + .5 * np.exp(-e * 30))) * np.exp(-e * k) + .7 * norm(band(nz(d), lo, hi)) * np.exp(-e * nk)
def hump(d, p=1.): return np.sin(np.linspace(0, np.pi, int(d * SR))) ** p
def bell(fs, d=1.8, k=3.): e = tt(d); return norm(sum(np.sin(TAU * f * e) * np.exp(-e * k * (1 + i)) / (1 + i) for i, f in enumerate(fs)))
def creak(d=.9):
    e = tt(d); f = 95 + 60 * np.sin(e * 5 + rng.random() * 6) + 30 * np.sin(e * 17); saw = (np.cumsum(f) / SR) % 1 - .5; return norm(sum(band(saw, c, c * 1.25) for c in (420, 900, 1700))) * hump(d, .6) * (.6 + .4 * np.sin(e * 90))
def drip(): e = tt(.35); return np.sin(TAU * (900 * e + 1500 * e * e * 3)) * np.exp(-e * 16)
def roar(d=3.): e = tt(d); return (norm(band(nz(d), 30, 190)) + .45 * norm(band(nz(d), 400, 3500)) * (1 + .3 * np.sin(e * 9))) * hump(d, .6) * .8
def shards(n, d, lo, hi):
    x = np.zeros(int((d + .4) * SR))
    for _ in range(n): e = tt(.3); y = np.sin(TAU * rng.uniform(lo, hi) * e) * np.exp(-e * rng.uniform(14, 40)); i = int(rng.random() ** 2 * d * SR); x[i:i + len(y)] += y * rng.uniform(.2, 1)
    return norm(x)
def splash(d=.8): e = tt(d); return norm(band(nz(d), 350, 6500)) * np.minimum(1, e * 60) * np.exp(-e * 7)
def motor(d=3.): e = tt(d); f = 58 + 16 * np.minimum(1, e / .8); p = np.cumsum(f) / SR; return (np.sin(TAU * p) + .4 * np.sin(TAU * 2 * p) + .25 * np.sin(TAU * 5 * p) + .15 * norm(band(nz(d), 200, 900))) * hump(d, .4) * .6
def add(*xs): n = max(map(len, xs)); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def after(t, x): return np.concatenate([np.zeros(int(t * SR)), x])
F = {
  "crash": lambda: add(hit(48, 3.5, 60, 3000, 4, 1.8), .5 * splash(1.5)), "bigcrash": lambda: add(hit(38, 2.4, 40, 2500, 3.2, 2.4), .6 * after(.03, shards(26, .9, 300, 2400)), .5 * splash(1.6)),
  "roar": roar, "roarlow": lambda: low(roar(3.2), 220) * 1.5, "splash": splash, "thud": lambda: hit(68, 10, 60, 900, 22, .6), "slam": lambda: add(hit(58, 8, 70, 2200, 15, .9), .3 * bell([210, 347, 560], .8, 6)),
  "heart": lambda: add(hit(52, 16, 40, 200, 30, .4), after(.19, .7 * hit(46, 16, 40, 200, 30, .4))), "grab": lambda: norm(band(nz(.18), 300, 2600)) * np.exp(-tt(.18) * 26) * .8, "paper": lambda: norm(band(nz(.4), 2200, 9000)) * hump(.4, 2) * .5,
  "whistle": lambda: np.sin(np.cumsum(TAU * (2350 + 90 * np.sign(np.sin(TAU * 26 * tt(.55)))) / SR)) * hump(.55, .3) * .5, "chime": lambda: bell([1174, 1760, 2349], 2, 2) * .8, "ding": lambda: bell([1318, 2637, 3960], 1.7, 2.6),
  "crackle": lambda: shards(38, .7, 1500, 6500), "glass": lambda: add(shards(90, 1.1, 1700, 9000), .9 * norm(band(nz(.5), 1500, 12000)) * np.exp(-tt(.5) * 12)), "creak": creak, "groan": lambda: low(creak(1.5), 700) * 1.3,
  "door": lambda: norm(band(nz(.9), 160, 1100)) * hump(.9, .6), "doorslow": lambda: add(norm(band(nz(1.8), 120, 800)) * hump(1.8, .5), .5 * creak(1.5)), "button": lambda: add(.5 * hit(180, 40, 900, 5000, 90, .15), after(.05, .3 * hit(240, 50, 900, 5000, 100, .12))),
  "deny": lambda: sum(np.sign(np.sin(TAU * f * tt(.22))) for f in (155, 164)) * hump(.22, .2) * .22, "motor": motor, "drip": drip, "flicker": lambda: np.sign(np.sin(TAU * 100 * tt(.5))) * (np.sin(tt(.5) * 70) > .2) * .25 + .2 * norm(band(nz(.5), 3000, 9000)) * (np.sin(tt(.5) * 70) > .5),
  "powerdown": lambda: np.sin(np.cumsum(TAU * (40 + 260 * np.exp(-tt(1.6) * 2.4)) / SR)) * hump(1.6, .4) * .6, "powerup": lambda: np.sin(np.cumsum(TAU * (60 + 300 * tt(1.2) ** 1.6) / SR)) * hump(1.2, .5) * .5, "squeak": lambda: np.sin(np.cumsum(TAU * (900 + 700 * hump(.28, 1)) / SR)) * hump(.28, .5) * .55,
  "sting": lambda: add(*[brass(m, 1.5) * .6 for m in (50, 51, 56, 63, 74, 75)], hit(40, 2.5, 50, 600, 5, 2)), "snap": lambda: add(norm(band(nz(.5), 900, 9000)) * np.exp(-tt(.5) * 16), bell([190, 433, 871, 1330], 1.5, 2.5), hit(60, 7, 80, 2000, 12)), "fall": lambda: norm(band(nz(2), 300, 2600)) * (tt(2) / 2) ** 1.4 * hump(2, .3) + .25 * np.sin(np.cumsum(TAU * (900 - 300 * tt(2)) / SR)) * hump(2),
  "clink": lambda: bell([2900, 4700, 6100], .5, 10) * .6, "boing": lambda: np.sin(np.cumsum(TAU * (190 + 170 * hump(.35)) / SR)) * np.exp(-tt(.35) * 7) * .7, "low": lambda: add(strings(26, 1.4), strings(27, 1.4)) * 1.2, "alarm": lambda: np.sin(np.cumsum(TAU * np.where(tt(1) < .5, 660, 520) / SR)) * hump(1, .15) * .28,
  "slip": lambda: np.sin(np.cumsum(TAU * (700 - 1100 * tt(.35)) / SR)) * hump(.35, .6) * .5, "tap": lambda: hit(310, 45, 600, 3000, 60, .15) * .7, "whoosh": lambda: norm(band(nz(.7), 350, 3200)) * hump(.7, 2.5), "rung": lambda: bell([420, 980, 1510], .35, 12) * .6, "scrape": lambda: norm(band(nz(1.1), 700, 3500) * (1 + .8 * np.sin(tt(1.1) * 130))) * hump(1.1, .6),
  "wipe": lambda: norm(band(nz(.4), 900, 5000)) * hump(.4, 1.5) * .6, "rumble": lambda: norm(low(nz(2.8), 90)) * hump(2.8, .4), "hero": lambda: add(*[brass(m, .9) * .5 for m in (62, 66, 69, 74)], .5 * CYM), "bubble": lambda: add(*[after(rng.random() * 1.1, .5 * np.sin(np.cumsum(TAU * (rng.uniform(220, 480) + 900 * tt(.14)) / SR)) * hump(.14)) for _ in range(14)]),
  "clunk": lambda: add(hit(110, 14, 120, 1500, 30, .7), .6 * bell([330, 610, 990], .9, 5)), "wheel": lambda: add(*[after(i * .17, .35 * bell([520 + 12 * i, 1210], .15, 20)) for i in range(12)], .6 * creak(1.6)), "drain": lambda: add(low(roar(4), 900) * 1.2, .3 * np.sin(np.cumsum(TAU * (160 + 50 * np.sin(tt(4) * 19)) / SR)) * hump(4)), "gasp": lambda: norm(band(nz(.5), 900, 4200)) * (tt(.5) / .5) ** 1.5 * .5,
  "birds": lambda: add(*[after(rng.random() * 2.2, .3 * np.sin(np.cumsum(TAU * (rng.uniform(2600, 3900) + 600 * np.sin(tt(.13) * rng.uniform(40, 70))) / SR)) * hump(.13)) for _ in range(13)]), "cheer": lambda: add(*[sum(band(norm((np.cumsum(np.full(int(1.6 * SR), f)) / SR) % 1 - .5), c, c * 1.3) for c in (700, 1150)) * hump(1.6, .6) * .22 for f in (210, 247, 265, 312, 330, 392)]), "beep": lambda: np.sin(TAU * 1500 * tt(.09)) * hump(.09, .3) * .4, "shutter": lambda: add(hit(300, 50, 1500, 9000, 50, .2), after(.09, .8 * hit(260, 50, 1200, 8000, 60, .2))),
}
GAIN = {"crash": .6, "bigcrash": .8, "roar": .42, "roarlow": .4, "motor": .17, "ding": .3, "chime": .2, "heart": .6, "creak": .22, "groan": .25, "sting": .3, "crackle": .25, "glass": .55, "whistle": .2, "birds": .22, "cheer": .5, "hero": .22, "drain": .4, "alarm": .4, "fall": .35, "snap": .6, "clink": .18, "chime ": .2, "low": .35, "rumble": .6, "door": .25, "doorslow": .28, "bubble": .3, "wheel": .35}
missing = {e for _, e, _ in C["events"]} - set(F)
assert not missing, missing
for i, (t, n, g) in enumerate(C["events"]):
    if g: put(sfx, t, np.asarray(F[n](), np.float64), g * GAIN.get(n, .4), .22 * np.sin(i * 2.4))
for a, b, rate, kind in C["steps"]:
    for i in range(int((b - a) * rate)):
        t, pan = a + i / rate, .25 * (-1) ** i
        if kind == "wet": put(sfx, t, splash(.3), .2 * rng.uniform(.7, 1.1), pan); put(sfx, t, hit(70, 24, 60, 300, 40, .25), .22, pan)
        else: put(sfx, t, hit(95, 34, 180, 1700, 42, .2), .24 if kind == "dry" else .13, pan)
# Room tone per set: storm outside, muffled flood in the lobby, hum and wind elsewhere.
LV = {"street": (.34, .13), "lobby": (.2, .03), "cabin": (.07, .012), "b1": (.25, .07), "b3": (.06, .008), "b4": (.03, .006), "pump": (.12, .05), "section": (.2, .035), "roof": (.0, .018)}
T = np.arange(N) / SR; cue = [(a, k) for a, k in C["cues"]]; wet_in = next(a for a, k in cue if k == "under"); wet_out = next(a for a, k in cue if k == "triumph"); trap = next(a for a, k in cue if k == "trap")
px, lo, hi = [], [], []
for a, d, s in C["shots"]: px += [a + .03, a + d - .03]; k = 2.2 if s in ("b4",) and trap - 10 < a else 1; lo += [LV[s][0] * k] * 2; hi += [LV[s][1] * k] * 2
for c in (0, 1): bed[:N, c] = norm(band(rng.standard_normal(N), 28, 170)) * np.interp(T, px, lo) + norm(band(rng.standard_normal(N), 500, 4500)) * (1 + .25 * np.sin(T * 1.7 + c)) * np.interp(T, px, hi)
sfx = verb(sfx, .1) + bed
# Under water everything above the chest disappears.
i, j = int(wet_in * SR), int(wet_out * SR); i += int(4 * SR) * 0
under = [a for a, d, s in C["shots"] if s == "pump" and wet_in <= a < wet_out]; i = int(under[0] * SR)
sfx[i:j] = low(sfx[i:j], 620) * 1.5
# Duck the music a little under the loud effects.
e = low(np.abs(sfx[:N]).sum(1), 4, 1); duck = 1 - .35 * np.clip(e / (np.percentile(e, 98) + 1e-9), 0, 1)
mix = music[:N] * duck[:, None] * .95 + sfx[:N] * .9
mix = np.tanh(mix / (np.percentile(np.abs(mix), 99.9) + 1e-9) * .8); mix[-int(.6 * SR):] *= np.linspace(1, 0, int(.6 * SR))[:, None]
with wave.open(sys.argv[2], "wb") as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix / np.abs(mix).max() * .9 * 32767).astype("<i2").tobytes())
