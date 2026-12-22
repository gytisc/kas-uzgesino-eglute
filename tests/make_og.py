#!/usr/bin/env python3
"""Iš tests/og.html nupiešia assets/og.jpg (1200 × 630)."""
import base64, os
from e2e import ROOT, session

with session() as (p, base):
    p.size(1280, 800, False)
    p.send("Page.navigate", url=base + "tests/og.html")
    p.wait("typeof ready !== 'undefined'")
    p.js("ready")
    data = p.js("document.getElementById('og').toDataURL('image/jpeg', 0.92).split(',')[1]")
target = os.path.join(ROOT, "assets", "og.jpg")
with open(target, "wb") as f:
    f.write(base64.b64decode(data))
print(target, os.path.getsize(target) // 1024, "KB")
