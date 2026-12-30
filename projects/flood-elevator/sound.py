"""Procedural sound for the 10 s cut: roar, splashing steps, whip, lift bell, doors. Usage: sound.py out.wav"""
import sys, wave
import numpy as np
from scipy.signal import butter, sosfilt
SR, D = 48000, 10.0
N = int(SR * D); T = np.arange(N) / SR; rng = np.random.default_rng(4)
STEP, CUT3, GRAB = 1 / 3, 19 / 3, 7.85
out = np.zeros((N, 2))
def noise(n, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), rng.standard_normal(n))
def env(points): return np.interp(T, *zip(*points))
def norm(x): return x / (np.abs(x).max() + 1e-9)
def put(t, x, g, pan=0.0):
    i = int(t * SR); x = x[: N - i]
    out[i:i + len(x)] += np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1) * g
def tail(n, k): return np.exp(-np.arange(n) / SR * k)
# Flood roar: swells before the whip, chases the runner, muffles once indoors.
for ch in (0, 1):
    out[:, ch] += norm(noise(N, 28, 160)) * env([(0, .25), (2.3, .75), (2.8, .5), (4.6, .42), (6.3, .5), (6.4, .22), (8, .14), (9.8, .12), (10, 0)])
    out[:, ch] += norm(noise(N, 500, 4200)) * (1 + .3 * np.sin(T * 7 + ch)) * env([(0, .12), (2.3, .34), (2.8, .2), (6.3, .2), (6.36, .025), (9.8, .02), (10, 0)])
# Tension: low pulse that quickens nothing but simply stops when the hand hits the doors.
f = 55 * np.cumsum(np.ones(N)) / SR
pulse = (np.sin(2 * np.pi * f) + .4 * np.sin(4 * np.pi * f)) * np.exp(-(T % STEP) * 9)
out += (pulse * env([(0, 0), (2.7, 0), (2.8, .3), (GRAB - .05, .42), (GRAB, 0), (10, 0)]))[:, None]
drone = np.sin(2 * np.pi * 73.4 * T) + .6 * np.sin(2 * np.pi * 77.8 * T + np.sin(T * 3))
out += (drone * env([(0, .03), (2.3, .1), (2.8, .05), (8, .05), (9.8, .09), (10, 0)]))[:, None]
# Steps: splashes in the street, dry slaps on the lobby tiles.
for i in range(8, 23):
    t = i * STEP; wet = t < 5.9; n = int(.3 * SR); pan = .25 if i % 2 else -.25
    put(t, norm(noise(n, 700 if wet else 180, 5200 if wet else 1500) * tail(n, 13 if wet else 34)), .3 if wet else .34, pan)
    put(t, np.sin(2 * np.pi * 70 * np.arange(n) / SR) * tail(n, 26), .4, pan)
# Whip pan.
n = int(.6 * SR); w = noise(n, 300, 3000) * np.sin(np.linspace(0, np.pi, n)) ** 3; put(2.24, norm(w), .75)
# Lift bell is heard before the picture gets there.
n = int(1.6 * SR); k = np.arange(n) / SR
bell = sum(a * np.sin(2 * np.pi * h * k) * np.exp(-k * d) for h, a, d in ((1318, 1, 3), (2637, .4, 5), (3960, .15, 8)))
put(CUT3 - .38, norm(bell), .34, .1); put(GRAB + .3, norm(bell), .26)
# Doors sliding shut, the hand stopping them, then opening again.
def slide(d): n = int(d * SR); return norm(noise(n, 160, 900) * np.sin(np.linspace(0, np.pi, n)) ** .6)
put(CUT3 + .1, slide(GRAB - CUT3 - .1), .22); put(GRAB + .25, slide(.85), .24)
n = int(.5 * SR); put(GRAB, norm(noise(n, 60, 1800) * tail(n, 22)) + np.sin(2 * np.pi * 62 * np.arange(n) / SR) * tail(n, 9), .62)
out = np.tanh(out * 1.1)
with wave.open(sys.argv[1], "wb") as f_:
    f_.setnchannels(2); f_.setsampwidth(2); f_.setframerate(SR)
    f_.writeframes((np.clip(out / np.abs(out).max() * .9, -1, 1) * 32767).astype("<i2").tobytes())
