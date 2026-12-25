#!/usr/bin/env python3
"""Checks the colour pairs in global.css against WCAG 2.1 AA. Exits non-zero on a miss."""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
css = (root / "frontend/src/styles/global.css").read_text()
token = dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{6})", css))


def luminance(colour):
    channels = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


PAIRS = [
    ("ink", "ground", 4.5), ("ink", "surface-3", 4.5),
    ("ink-2", "ground", 4.5), ("ink-2", "surface", 4.5), ("ink-2", "surface-2", 4.5), ("ink-2", "surface-3", 4.5),
    ("on-primary", "primary", 4.5), ("on-primary", "out", 4.5),
    ("in", "surface", 4.5), ("out", "surface", 4.5), ("in", "surface-3", 3), ("out", "surface-3", 3),
    ("edge", "surface", 3), ("edge", "ground", 3), ("accent", "surface-2", 3),
]
failed = 0
for fg, bg, need in PAIRS:
    got = ratio(token[fg], token[bg])
    failed += got < need
    print(f"{'ok  ' if got >= need else 'FAIL'} {fg:>10} on {bg:<10} {got:5.1f}:1  (needs {need}:1)")
sys.exit(1 if failed else 0)
