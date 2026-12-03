#!/usr/bin/env python3
"""Synthesize every Arcane Dice Forge sound effect (license-free, made from scratch).

Usage: python3 tools/generate_sounds.py   -> writes sounds/*.mp3 (needs numpy, scipy and ffmpeg with libmp3lame)
"""
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sounds")
rng = np.random.default_rng(7)


def t(d):
    return np.arange(int(SR * d)) / SR


def env(n, a=0.005, d=0.3, curve=4.0):
    x = np.arange(n) / SR
    att = np.clip(x / max(a, 1e-4), 0, 1)
    return att * np.exp(-x / max(d, 1e-4) * curve / 4)


def lp(x, f):
    b, a = butter(2, min(f / (SR / 2), 0.99), "low")
    return lfilter(b, a, x)


def lp_var(x, cut):
    """One-pole low-pass whose cutoff (Hz, per sample) changes over time: a wah."""
    y = np.zeros_like(x)
    a = 1 - np.exp(-2 * np.pi * np.asarray(cut) / SR)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def hp(x, f):
    b, a = butter(2, min(f / (SR / 2), 0.99), "high")
    return lfilter(b, a, x)


def bp(x, lo, hi):
    b, a = butter(2, [lo / (SR / 2), min(hi / (SR / 2), 0.99)], "band")
    return lfilter(b, a, x)


def place(dst, src, at):
    i = int(at * SR)
    n = min(len(src), len(dst) - i)
    if n > 0:
        dst[i:i + n] += src[:n]


def bell(f, d=1.5, partials=((1, 1), (2.0, 0.5), (3.01, 0.3), (4.2, 0.15))):
    x = t(d)
    s = sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-x * (1.5 + m)) for m, a in partials)
    return s * env(len(x), 0.002, d)


def note(f, d, kind="sine"):
    x = t(d)
    if kind == "saw":
        s = 2 * ((f * x) % 1) - 1
    elif kind == "square":
        s = np.sign(np.sin(2 * np.pi * f * x))
    else:
        s = np.sin(2 * np.pi * f * x)
    return s


def save(name, x, gain=0.85):
    x = np.asarray(x, dtype=np.float64)
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(0.02 * SR))
    x[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, "s.wav")
        wavfile.write(wav, SR, (x * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-codec:a", "libmp3lame", "-q:a", "4",
                        os.path.join(OUT, name + ".mp3")], check=True)
    print("wrote", name)


def main():
    os.makedirs(OUT, exist_ok=True)
    C6, E6, G6, C7 = 1046.5, 1318.5, 1568.0, 2093.0

    # ---- triumphant
    s = np.zeros(int(SR * 2.2))
    for i, f in enumerate((C6, E6, G6, C7)):
        place(s, bell(f, 1.6), i * 0.09)
    save("chime", s)

    s = np.zeros(int(SR * 2.4))
    for i, (f, d) in enumerate(((392, 0.16), (523.3, 0.16), (659.3, 0.16), (784, 1.1))):
        x = note(f, d, "saw") + 0.5 * note(f * 1.005, d, "saw")
        x = lp(x, 2600) * env(len(x), 0.02, d * 1.2)
        place(s, x, i * 0.17)
    save("fanfare", s)

    s = np.zeros(int(SR * 1.6))
    for _ in range(26):
        f = rng.uniform(2500, 6500)
        place(s, np.sin(2 * np.pi * f * t(0.25)) * env(int(SR * 0.25), 0.001, 0.08), rng.uniform(0, 1.1))
    save("sparkle", s, 0.7)

    x = t(2.6)
    s = sum(np.sin(2 * np.pi * f * x * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * x + k))) for k, f in enumerate((440, 554.4, 659.3, 880, 1108.7)))
    s = lp(s + 0.1 * rng.standard_normal(len(x)), 3500) * np.clip(x / 0.5, 0, 1) * np.clip((2.6 - x) / 0.8, 0, 1)
    save("angelic", s, 0.7)

    s = np.zeros(int(SR * 1.4))
    for _ in range(14):
        f = rng.uniform(2800, 5200)
        clink = sum(np.sin(2 * np.pi * f * m * t(0.4)) * np.exp(-t(0.4) * 18 * m) for m in (1, 2.76, 5.4))
        place(s, clink, rng.uniform(0, 0.9))
    save("coins", s, 0.75)

    x = t(1.6)
    sweep = np.sin(2 * np.pi * np.cumsum(400 + 1600 * (x / 1.6) ** 2) / SR)
    s = sweep * (0.6 + 0.4 * np.sin(2 * np.pi * 14 * x)) * env(len(x), 0.05, 1.4)
    s += 0.4 * lp(rng.standard_normal(len(x)), 6000) * np.exp(-x * 2) * 0.3
    save("shimmer", s, 0.7)

    s = np.zeros(int(SR * 1.2))
    for i, f in enumerate((523.3, 659.3, 784, 1046.5, 784, 1046.5, 1318.5)):
        place(s, note(f, 0.09, "square") * env(int(SR * 0.09), 0.001, 0.2), i * 0.085)
    place(s, note(1568, 0.4, "square") * env(int(SR * 0.4), 0.001, 0.4), 7 * 0.085)
    save("levelup", lp(s, 7000), 0.6)

    # ---- doom & gloom
    x = t(2.0)
    f = 70 * np.exp(-x * 1.2) + 30
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(x), 0.003, 1.2)
    s += lp(rng.standard_normal(len(x)), 300) * np.exp(-x * 6) * 0.6
    save("doom", s, 0.95)

    s = np.zeros(int(SR * 3.2))
    for i, (f, d) in enumerate(((392, 0.35), (370, 0.35), (349.2, 0.35), (329.6, 1.6))):
        xx = t(d)
        vib = 1 + (0.03 * np.sin(2 * np.pi * 6 * xx) if i == 3 else 0)
        x2 = 2 * ((np.cumsum(f * vib) / SR) % 1) - 1
        wah = 0.5 + 0.5 * np.sin(2 * np.pi * (2.0 if i == 3 else 3.0) * xx)
        x2 = lp_var(x2, 500 + 1500 * wah) * env(len(xx), 0.03, d * 1.3)
        place(s, x2, i * 0.4)
    save("trombone", s, 0.75)

    x = t(4.0)
    s = sum(a * np.sin(2 * np.pi * f * x) * np.exp(-x * dcy) for f, a, dcy in ((82, 1, 0.6), (131, 0.6, 0.8), (196.3, 0.5, 1.1), (247.7, 0.35, 1.4), (329, 0.2, 2.0)))
    s *= np.clip(x / 0.01, 0, 1) * (1 + 0.15 * np.sin(2 * np.pi * 3.1 * x))
    save("gong", s)

    x = t(3.0)
    s = lp(rng.standard_normal(len(x)), 220) * (np.exp(-x * 1.1) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 1.3 * x))))
    s += lp(rng.standard_normal(len(x)), 1800) * np.exp(-x * 9) * 0.6
    save("thunder", s)

    s = hp(rng.standard_normal(int(SR * 0.5)), 2500) * env(int(SR * 0.5), 0.001, 0.12)
    s = np.concatenate([s, np.zeros(int(SR * 0.9))])
    for _ in range(10):
        f = rng.uniform(3000, 7000)
        place(s, np.sin(2 * np.pi * f * t(0.3)) * np.exp(-t(0.3) * 25), rng.uniform(0.05, 0.9))
    save("glass", s, 0.8)

    x = t(1.6)
    s = np.sin(2 * np.pi * np.cumsum(700 + 500 * np.sin(2 * np.pi * 0.7 * x)) / SR * (1 + 0.04 * np.sin(2 * np.pi * 5 * x)))
    s = s * np.clip(x / 0.3, 0, 1) * np.clip((1.6 - x) / 0.5, 0, 1) + 0.2 * bp(rng.standard_normal(len(x)), 500, 2500) * np.clip(x / 0.4, 0, 1)
    save("ghost", s, 0.65)

    x = t(2.4)
    s = lp(rng.standard_normal(len(x)), 900) * env(len(x), 0.002, 0.7)
    s += np.sin(2 * np.pi * np.cumsum(60 * np.exp(-x * 2) + 30) / SR) * env(len(x), 0.002, 0.6)
    save("boom", s, 0.95)

    x = t(0.9)
    centre = 400 + 3000 * np.sin(np.pi * x / 0.9)
    s = np.zeros(len(x))
    noise = rng.standard_normal(len(x))
    for k in range(0, len(x), 2205):
        seg = noise[k:k + 2205]
        c = centre[min(k, len(x) - 1)]
        s[k:k + len(seg)] = bp(seg, max(c * 0.6, 50), c * 1.4)
    s *= np.sin(np.pi * x / 0.9)
    save("whoosh", s, 0.7)

    s = np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t(0.12) * 30) + 300) / SR) * env(int(SR * 0.12), 0.001, 0.05)
    save("pop", s, 0.6)

    x = t(0.8)
    s = np.sin(2 * np.pi * np.cumsum(110 * np.exp(-x * 8) + 55) / SR) * env(len(x), 0.002, 0.35)
    s += lp(rng.standard_normal(len(x)), 1200) * np.exp(-x * 30) * 0.5
    save("drum", s, 0.9)


if __name__ == "__main__":
    main()
