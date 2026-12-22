"""Įrašo js ir css rinkmenų versiją į index.html (js/app.js?v=…).

Be versijos naršyklė po atnaujinimo apie 10 minučių gali naudoti seną kodą su nauju puslapiu, ir žaidimas neatsidaro.
Paleisk kaskart pakeitus js/ ar css/: python3 tests/versija.py
"""
import hashlib
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LINK = re.compile(r'((?:src|href)="((?:js|css)/[^"?]+))(?:\?v=(\w*))?"')


def read(name):
    with open(os.path.join(ROOT, name), "rb") as f:
        return f.read()


def expected(html):
    """Viena bendra versija: pasikeitus bent vienai rinkmenai, iš naujo atsiunčiamos visos."""
    return hashlib.sha256(b"".join(read(m[1]) for m in LINK.findall(html))).hexdigest()[:8]


def is_current():
    html = read("index.html").decode()
    return {m[2] for m in LINK.findall(html)} == {expected(html)}


if __name__ == "__main__":
    html = read("index.html").decode()
    version = expected(html)
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(LINK.sub(rf'\1?v={version}"', html))
    print("Versija:", version)
