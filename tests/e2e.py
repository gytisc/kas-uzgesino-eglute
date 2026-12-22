#!/usr/bin/env python3
"""Pereina visą žaidimą tikroje naršyklėje (Chrome) – liečiant ir vien klaviatūra.

Paleidimas iš projekto aplanko:  python3 tests/e2e.py            (visos dalys vienu metu, apie minutę)
                                 python3 tests/e2e.py klaviatura (tik viena dalis)
Reikia tik Python 3 ir Chrome. Ekrano nuotraukos: tests/nuotraukos/.
Kitą naršyklės vietą galima nurodyti kintamuoju CHROME.
"""
import base64, concurrent.futures, contextlib, functools, http.server, json, os, shutil, socket, struct, subprocess, sys, tempfile, threading, time
import urllib.parse, urllib.request

import versija

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "tests", "nuotraukos")
CHROME = os.environ.get("CHROME") or next((p for p in (
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    shutil.which("google-chrome") or "", shutil.which("chromium") or "", shutil.which("chrome") or "",
) if p and os.path.exists(p)), None)

failures = []


def check(ok, what):
    print(("✓ " if ok else "✗ ") + what)
    if not ok:
        failures.append(what)


# ---------- Mažas WebSocket ir DevTools klientas ----------
class Page:
    def __init__(self, url):
        host, path = url[5:].split("/", 1)
        name, port = host.split(":")
        self.sock = socket.create_connection((name, int(port)))
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET /{path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                           f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            head += self.sock.recv(1)
        self.count, self.requests, self.errors = 0, [], []
        for domain in ("Page", "Runtime", "Network", "Log"):
            self.send(domain + ".enable")

    def _read(self, n):
        data = b""
        while len(data) < n:
            part = self.sock.recv(n - len(data))
            if not part:
                raise ConnectionError("naršyklė užsidarė")
            data += part
        return data

    def _message(self):
        out = b""
        while True:
            a, b = self._read(2)
            size = b & 127
            if size == 126:
                size = struct.unpack(">H", self._read(2))[0]
            elif size == 127:
                size = struct.unpack(">Q", self._read(8))[0]
            data = self._read(size)
            if a & 15 in (0, 1, 2):
                out += data
                if a & 128:
                    return json.loads(out)

    def send(self, method, **params):
        self.count += 1
        data = json.dumps({"id": self.count, "method": method, "params": params}).encode()
        head = b"\x81" + (bytes([128 | len(data)]) if len(data) < 126 else
                          b"\xfe" + struct.pack(">H", len(data)) if len(data) < 65536 else
                          b"\xff" + struct.pack(">Q", len(data)))
        mask = os.urandom(4)
        self.sock.sendall(head + mask + bytes(c ^ mask[i % 4] for i, c in enumerate(data)))
        while True:
            msg = self._message()
            if msg.get("id") == self.count:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error']}")
                return msg["result"]
            self._event(msg)

    def _event(self, msg):
        kind, p = msg.get("method"), msg.get("params", {})
        if kind == "Network.requestWillBeSent":
            self.requests.append(p["request"]["url"])
        elif kind == "Runtime.exceptionThrown":
            self.errors.append(p["exceptionDetails"].get("exception", {}).get("description", "klaida"))
        elif kind == "Runtime.consoleAPICalled" and p["type"] in ("error", "warning"):
            self.errors.append(str(p["args"]))
        elif kind == "Log.entryAdded" and p["entry"]["level"] in ("error", "warning"):
            self.errors.append(p["entry"]["text"] + " " + p["entry"].get("url", ""))

    # ---------- Patogūs veiksmai ----------
    def js(self, code):
        r = self.send("Runtime.evaluate", expression=code, awaitPromise=True, returnByValue=True, userGesture=True)
        if "exceptionDetails" in r:
            raise RuntimeError(r["exceptionDetails"].get("exception", {}).get("description", code))
        return r["result"].get("value")

    def size(self, w, h, touch):
        self.touch = touch
        self.send("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=2 if touch else 1, mobile=touch)
        self.send("Emulation.setTouchEmulationEnabled", enabled=touch, maxTouchPoints=1)

    def open(self, url):
        self.send("Page.navigate", url=url)
        self.wait("document.readyState === 'complete' && !!document.querySelector('#play, iframe, #list')")

    def wait(self, cond, limit=12):
        end = time.time() + limit
        while time.time() < end:
            if self.js(cond):
                return True
            time.sleep(0.05)
        state = self.js("[app.dataset.screen, progress.textContent, say.textContent, document.visibilityState, document.activeElement.id, document.querySelectorAll('.on').length]")
        self.shot("nesulaukta")
        raise TimeoutError(f"nesulaukta: {cond}\n  būsena: {state}\n  klaidos: {self.errors}")

    def tap(self, selector):
        """Tikras prisilietimas (arba pelės paspaudimas) elemento viduryje."""
        x, y, hit = self.js("""(() => { const n = document.querySelector(%s); const r0 = n.getBoundingClientRect();
          if (r0.top < 0 || r0.bottom > innerHeight) n.scrollIntoView({block: 'center'});
          const r = n.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, h = document.elementFromPoint(x, y);
          const row = n.closest('.can-edit');
          return [x, y, !!h && (n.contains(h) || h.contains(n) || (!!row && row.contains(h)))]; })()""" % json.dumps(selector))
        if not hit:
            raise RuntimeError("elementas uždengtas: " + selector)
        if self.touch:
            self.send("Input.dispatchTouchEvent", type="touchStart", touchPoints=[{"x": x, "y": y}])
            self.send("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
        else:
            self.send("Input.dispatchMouseEvent", type="mousePressed", x=x, y=y, button="left", clickCount=1)
            self.send("Input.dispatchMouseEvent", type="mouseReleased", x=x, y=y, button="left", clickCount=1)
        time.sleep(0.06)

    KEYS = {"Tab": 9, "Enter": 13, "Escape": 27, " ": 32, "ArrowLeft": 37, "ArrowUp": 38, "ArrowRight": 39, "ArrowDown": 40}

    def key(self, key, shift=False):
        extra = {"text": "\r"} if key == "Enter" else {"text": " "} if key == " " else {}
        base = dict(key=key, code="Space" if key == " " else key, windowsVirtualKeyCode=self.KEYS[key], modifiers=8 if shift else 0)
        self.send("Input.dispatchKeyEvent", type="keyDown", **base, **extra)
        self.send("Input.dispatchKeyEvent", type="keyUp", **base)
        time.sleep(0.03)

    def tab_to(self, selector, limit=30):
        for _ in range(limit):
            if self.js("document.activeElement.matches(%s)" % json.dumps(selector)):
                return
            self.key("Tab")
        raise RuntimeError("klaviatūra nepasiekia: " + selector)

    def shot(self, name, full=False):
        extra = {}
        if full:
            box = self.send("Page.getLayoutMetrics")["cssContentSize"]
            extra = {"captureBeyondViewport": True, "clip": {"x": 0, "y": 0, "width": box["width"], "height": box["height"], "scale": 1}}
        data = self.send("Page.captureScreenshot", format="png", **extra)["data"]
        with open(os.path.join(SHOTS, name + ".png"), "wb") as f:
            f.write(base64.b64decode(data))


READY = "document.getElementById('run').getAttribute('aria-disabled') === 'false'"
SMALL = """[...document.querySelectorAll('button, a, input')].filter(n => n.offsetParent && n.type !== 'radio').map(n => {
  const r = n.getBoundingClientRect(); return [n.id || n.className || n.textContent, Math.round(r.width), Math.round(r.height)];
}).filter(v => v[1] < 44 || v[2] < 44)"""
CONTRAST = """(() => { const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const rgb = s => s.match(/[\\d.]+/g).map(Number), bad = [], walk = document.createTreeWalker(document.getElementById('app'), 4);
  while (walk.nextNode()) { const n = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !n.offsetParent || n.closest('.sr') || getComputedStyle(n).visibility === 'hidden') continue;
    let bg = [27, 66, 112]; for (let e = n; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (e.id !== 'app' && e !== document.body && e !== document.documentElement && (c.length < 4 || c[3] === 1)) { bg = c; break; } }
    const a = lum(rgb(getComputedStyle(n).color).slice(0, 3)), b = lum(bg.slice(0, 3)), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (k < 4.5) bad.push([walk.currentNode.data.trim(), k.toFixed(2)]); } return bad; })()"""
# Viskas telpa be slinkimo, o debesėlis, skirtukai, programa ir mygtukas neužlipa vienas ant kito
FITS = """(() => { const b = n => n.getBoundingClientRect(), c = b(code), inside = [...code.querySelectorAll('.loop, .cond, .slot, .cmd, .seq, .py')].filter(n => !n.closest('.picker')).every(n => b(n).top >= c.top - 2 && b(n).bottom <= c.bottom + 2 && b(n).right <= c.right + 2);
  return inside && b(say).top >= 0 && b(say).bottom <= b(tabBlocks).top + 1 && b(tabBlocks).bottom <= c.top + 1 && c.bottom <= b(run).top + 1 && b(run).bottom <= innerHeight + 1
    && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight; })()"""
SAY = "document.getElementById('say').innerText"
LIT = "document.querySelectorAll('#tree .bulb.on').length"


def play_by_pointer(p, base, tag):
    """Visas kelias paspaudimais: klaida → pataisymas → kitas lygis → finalas."""
    p.open(base)
    p.shot(tag + "-1-pradzia")
    check(p.js("document.documentElement.scrollHeight <= innerHeight"), f"{tag}: pradžia telpa be slinkimo")
    check(p.js(CONTRAST) == [], f"{tag}: pradžios teksto kontrastas AA {p.js(CONTRAST) or ''}")
    p.tap("#play")
    fixes = [("z4", "up", "1 iš 3", 3, "Tai seka: robotas komandas vykdo iš eilės, po vieną."),
             ("c1", "4", "2 iš 4", 7, "Tai ciklas: trumpas kodas, daug darbo."),
             ("s3", "off", "užgesino visas lemputes", 11, "Tai sąlyga: jei atsakymas „taip“, komanda vykdoma.")]
    for i, (block, value, bad, lit, learned) in enumerate(fixes):
        n = i + 1
        time.sleep(0.5)
        p.shot(f"{tag}-lygis{n}-a")
        check(p.js("document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth"), f"{tag}: {n} lygis telpa be slinkimo")
        check(p.js(SMALL) == [], f"{tag}: {n} lygio mygtukai bent 44×44 {p.js(SMALL) or ''}")
        p.tap("#run")
        time.sleep(1.75)
        p.shot(f"{tag}-lygis{n}-b-vykdoma")
        p.wait(READY)
        check(bad in p.js(SAY), f"{tag}: {n} lygis su klaida – „{p.js(SAY)}“")
        time.sleep(0.6)
        shown = p.js("document.querySelectorAll('#field .lamp.on').length")
        check(shown == [1, 2, 0][i] and p.js(LIT) == [1, 5, 7][i], f"{tag}: po nesėkmės lauke ir eglutėje lieka tai, ką sako Bitas ({shown})")
        p.shot(f"{tag}-lygis{n}-b-rezultatas")
        p.tap("#tabPython")
        before = p.js("document.querySelector('.py').innerText")
        time.sleep(0.1)
        p.shot(f"{tag}-lygis{n}-c-python")
        check(p.js(CONTRAST) == [], f"{tag}: {n} lygio Python rodinio kontrastas AA {p.js(CONTRAST) or ''}")
        p.tap("#tabBlocks")
        check(p.js(CONTRAST) == [], f"{tag}: {n} lygio teksto kontrastas AA {p.js(CONTRAST) or ''}")
        p.tap(f"[data-edit={block}]")
        time.sleep(0.2)
        check(p.js(LIT) == [0, 3, 9][i] and p.js("document.querySelector('#field svg').getAttribute('aria-label')").startswith("Laukas 5 × 5. Robotas: 1 stulpelis"), f"{tag}: palietus bloką robotas ir lemputės grįžta į pradžią")
        p.shot(f"{tag}-lygis{n}-d-pasirinkimas")
        check(p.js(SMALL) == [], f"{tag}: {n} lygio pasirinkimai bent 44×44")
        check(p.js("(r => r.left >= 0 && r.right <= innerWidth && r.top >= 0)(document.querySelector('.picker').getBoundingClientRect())"), f"{tag}: pasirinkimai ekrane")
        p.tap(f'.picker [data-value="{value}"]')
        p.tap("#tabPython")
        check(p.js("document.querySelector('.py').innerText") != before, f"{tag}: Python kodas atsinaujino")
        p.tap("#tabBlocks")
        p.tap("#run")
        p.wait(READY)
        check(learned in p.js(SAY), f"{tag}: {n} lygis įveiktas – „{p.js(SAY)}“")
        check(p.js(LIT) == lit, f"{tag}: eglutėje dega {lit} iš 12")
        time.sleep(0.4)
        p.shot(f"{tag}-lygis{n}-e-iveikta")
        p.tap("#run")
    p.wait(LIT + " === 12")
    time.sleep(1.6)
    p.shot(tag + "-finalas")
    text = p.js("[...document.querySelectorAll('#greet p, #greet h1')].map(n => n.textContent).join(' ')")
    check(text == "Eglutė vėl šviečia, nes perskaitei kodą, radai klaidą ir ją pataisei. 2027-aisiais linkime drąsiai bandyti, "
          "klysti ir kurti. Gražių Kalėdų! KTU Jaunųjų kompiuterininkų mokykla", f"{tag}: sveikinimo tekstas tikslus")
    check(p.js(CONTRAST) == [], f"{tag}: finalo teksto kontrastas AA {p.js(CONTRAST) or ''}")
    if p.touch:
        check(p.js("toDesk.getBoundingClientRect().bottom <= innerHeight"), f"{tag}: sveikinimas ir mygtukas į atviruką telpa pirmame ekrane")
        p.tap("#toDesk")
        time.sleep(0.9)
        check(p.js("Math.abs(flakeTitle.getBoundingClientRect().top) < 60"), f"{tag}: mygtukas nuveda prie snaigės")
    check(p.js("document.documentElement.scrollWidth <= innerWidth"), f"{tag}: finale nėra slinkimo į šoną")
    check(p.js(SMALL) == [], f"{tag}: finalo mygtukai bent 44×44 {p.js(SMALL) or ''}")
    p.tap(".swatches label:nth-child(3) input")
    p.js("""(() => { for (const [id, v] of [['rays', 9], ['branch', 4]]) { const n = document.getElementById(id);
      n.value = v; n.dispatchEvent(new Event('input', {bubbles: true})); } })()""")
    p.tap("#name")
    p.send("Input.insertText", text="Ąžuolė")
    time.sleep(1.5)
    check("360° / 9 = 40°" in p.js("document.getElementById('flakeCode').innerText"), f"{tag}: rodoma snaigės formulė")
    p.js("document.activeElement.blur()")
    p.shot(tag + "-finalas-visas", full=True)


def play_by_keyboard(p, base):
    p.open(base)
    p.tab_to("#play")
    p.key("Enter")
    for n, block, presses in ((1, "z4", ["ArrowLeft"]), (2, "c1", ["ArrowRight", "ArrowRight"]), (3, "s3", ["ArrowRight"])):
        check(p.js("document.activeElement.id") == "run", f"klaviatūra: {n} lygyje fokusas ant „Paleisti“")
        p.key("Enter")
        p.wait(READY)
        p.key("Tab", shift=True)
        for _ in range(8):
            if p.js(f"document.activeElement.matches('[data-edit={block}]')"):
                break
            p.key("Tab", shift=True)
        p.key("Enter")
        check(p.js("!!document.activeElement.closest('.picker')"), f"klaviatūra: {n} lygio pasirinkimas gauna fokusą")
        p.key("Escape")
        check(p.js(f"document.activeElement.matches('[data-edit={block}]') && !document.querySelector('.picker')"), "klaviatūra: Esc uždaro ir grąžina fokusą")
        p.key(" ")
        for k in presses:
            p.key(k)
        if n == 1:
            p.shot("klaviatura-fokusas")
        p.key("Enter")
        check(p.js(f"document.activeElement.matches('[data-edit={block}]')"), "klaviatūra: pasirinkus fokusas grįžta prie bloko")
        p.tab_to("#run")
        p.key("Enter")
        p.wait(READY)
        p.key("Enter")
    p.wait(LIT + " === 12")
    check(p.js("document.activeElement.id") == "greet", "klaviatūra: finale fokusas ant sveikinimo")
    p.tab_to("#rays")
    p.key("ArrowRight")
    check("kartoti 7 kartus" in " ".join(p.js("flakeCode.innerText").split()), "klaviatūra: kartojama tiek, kiek spindulių")
    check(p.js("document.getElementById('raysOut').textContent") == "7", "klaviatūra: spinduliai keičiami rodyklėmis")
    check("≈ 51,4°" in p.js("document.getElementById('flakeCode').innerText"), "7 spinduliai: kampas suapvalintas su ≈")
    for target, shown in (("pairs", "4 poros"), ("branch", "ilgos"), ("width", "stora")):
        p.tab_to("#" + target)
        p.key("ArrowRight")
        check(p.js(f"document.getElementById('{target}Out').textContent") == shown, f"klaviatūra: „{target}“ keičiamas rodyklėmis ({shown})")
    p.tab_to('input[type="radio"]')
    p.key("ArrowRight")
    check(p.js("document.getElementById('colorOut').textContent") == "geltona", "klaviatūra: spalva keičiama rodyklėmis")
    for target in ("#name", "#save", "#share", "#more", "#again"):
        p.tab_to(target)
    p.key("Enter")
    check(p.js("document.getElementById('app').dataset.screen") == "start" and p.js(LIT) == 0, "klaviatūra: „Į pradžią“ grąžina tamsią eglutę")


def play_in_python(p, base):
    """Visas žaidimas neišeinant iš Python rodinio: vieną kartą liečiant, kitą – klaviatūra."""
    touch = p.touch
    tag = "Python liečiant" if touch else "Python klaviatūra"
    p.open(base)
    p.tap("#play")
    p.tap("#tabPython")
    lines = "[...document.querySelectorAll('.py .ln')].map(n => n.querySelector('code').textContent).join('\\n')"
    for n, (block, value, fixed, arrows) in enumerate((("z4", "up", 'eik("aukštyn")', ["ArrowLeft"]), ("c1", "4", "for i in range(4):", ["ArrowRight"] * 2),
                                                       ("s3", "off", "    if not dega():", ["ArrowRight"])), 1):
        check(p.js("document.querySelectorAll('.py').length") == 1, f"{tag}: {n} lygyje lieka Python rodinys")
        p.tap("#run")
        time.sleep(1.2)
        check(p.js("document.querySelectorAll('.py .ln.on').length") == 1, f"{tag}: vykdoma eilutė paryškinta")
        p.wait(READY)
        rows = p.js("[...document.querySelectorAll('.py .can-edit')].map(r => Math.round(r.getBoundingClientRect().height))")
        want = 28 if n == 1 and p.js("innerHeight") < 760 else 44
        check(min(rows) >= want, f"{tag}: {n} lygio keičiamos eilutės bent {want} px aukščio {rows}")
        check(p.js("(c => { const r = c.getBoundingClientRect(), y = document.querySelector('.py').getBoundingClientRect(); return y.top >= r.top - 1 && y.bottom <= r.bottom + 1; })(code)"), f"{tag}: kodas telpa savo vietoje")
        if touch:
            p.tap(f".py [data-block={block}] .no")  # galima liesti bet kurią eilutės vietą
        else:
            p.js("tabPython.focus()")
            p.tab_to(f"[data-edit={block}]")
            p.key("Enter")
        time.sleep(0.2)
        check(p.js("!!document.querySelector('.picker')"), f"{tag}: palietus eilutę atsidaro pasirinkimai")
        check(p.js("[...document.querySelectorAll('.picker button')].every(b => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.top >= 0; })"), f"{tag}: pasirinkimai bent 44×44 ir ekrane")
        check(p.js(CONTRAST) == [], f"{tag}: kontrastas AA {p.js(CONTRAST) or ''}")
        p.shot(f"python-{'lieciant' if touch else 'klaviatura'}-lygis{n}")
        if touch:
            p.tap(f'.picker [data-value="{value}"]')
        else:
            for k in arrows:
                p.key(k)
            p.key("Enter")
        check(fixed in p.js(lines).split("\n"), f"{tag}: kode dabar „{fixed.strip()}“")
        check(p.js(f"document.activeElement.matches('[data-edit={block}]')"), f"{tag}: fokusas grįžta prie pakeistos reikšmės")
        p.tap("#tabBlocks")
        shown = {"up": "aukštyn", "4": "4", "off": "nedega"}[value]
        check(shown in p.js(f"document.querySelector('.code [data-edit={block}]').getAttribute('aria-label')"), f"{tag}: blokas irgi pasikeitė ({shown})")
        p.tap("#tabPython")
        p.tap("#run")
        p.wait(READY)
        check("Tai s" in p.js(SAY) or "Tai c" in p.js(SAY), f"{tag}: {n} lygis įveiktas")
        p.tap("#run")
    p.wait(LIT + " === 12")
    check("perskaitei kodą" in p.js("greet1.textContent"), f"{tag}: pasiektas sveikinimas")


def python_hint(p, base):
    p.open(base)
    p.tap("#play")
    p.tap("#tabPython")
    for _ in range(2):
        p.tap("#run")
        p.wait(READY)
    p.tap("#hint")
    check(p.js("!!document.querySelector('.py [data-edit=z4].wink')") and "4 žingsnį" in p.js(SAY), "užuomina Python rodinyje parodo 4 eilutę")


def coder_path(p, base):
    """Kelias „Jau programuoju“: telefone pakaitom Python ir blokai, kompiuteryje vien klaviatūra."""
    tag = "Jau programuoju telefone" if p.touch else "Jau programuoju klaviatūra"
    p.open(base)
    if p.touch:
        p.tap("#playCoder")
    else:
        p.tab_to("#playCoder")
        p.key("Enter")
    check(p.js("!!document.querySelector('.py')"), f"{tag}: pradedama Python rodinyje")
    steps = (("d2", "2", "Uždegta 1 iš 4", "Tai ciklas cikle", ["ArrowRight"], 1, 4), ("k4", "up", "sukasi be galo", "Tai ciklas „kol“", ["ArrowRight"], 1, 7),
             ("j2", "on", "užgesino degančią lemputę", "Tai „jei… kitaip“", ["ArrowLeft"], 1, 11))
    for n, (block, value, bad, learned, arrows, shown, lit) in enumerate(steps, 1):
        for view in ("tabBlocks", "tabPython"):
            p.js(f"{view}.click()")
            check(p.js(FITS), f"{tag}: {n} lygis telpa ({view})")
            check(p.js(CONTRAST) == [] and p.js(SMALL.replace("'button, a, input'", "'button:not(.py-slot), a, input'")) == [], f"{tag}: {n} lygio kontrastas ir mygtukai ({view}) {p.js(CONTRAST) or ''}")
            p.shot(f"jau-{'telefone' if p.touch else 'kompiuteryje'}-lygis{n}-{view}")
        if p.touch and n == 2:
            p.tap("#tabBlocks")
        p.js("run.focus()")
        p.key("Enter") if not p.touch else p.tap("#run")
        p.wait(READY, 20)
        check(bad in p.js(SAY) and p.js("document.querySelectorAll('#field .lamp.on').length") == shown, f"{tag}: {n} lygis su klaida – „{p.js(SAY)}“")
        check(p.js(FITS), f"{tag}: {n} lygio atsakymas telpa")
        if p.touch:
            p.tap(f"[data-edit={block}]")
            time.sleep(0.2)
            check(p.js("(r => r.left >= 0 && r.right <= innerWidth && r.top >= 0)(document.querySelector('.picker').getBoundingClientRect())") and p.js("[...document.querySelectorAll('.picker button')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)"), f"{tag}: {n} lygio pasirinkimai ekrane, bent 44×44")
            p.tap(f'.picker [data-value="{value}"]')
            p.tap("#run")
        else:
            p.js("tabPython.focus()")
            p.tab_to(f"[data-edit={block}]")
            for key in ["Enter"] + arrows + ["Enter"]:
                p.key(key)
            p.tab_to("#run")
            p.key("Enter")
        p.wait(READY, 20)
        check(learned in p.js(SAY) and p.js(LIT) == lit, f"{tag}: {n} lygis įveiktas – „{p.js(SAY)}“")
        check(p.js(FITS), f"{tag}: {n} lygio išvada telpa")
        p.shot(f"jau-{'telefone' if p.touch else 'kompiuteryje'}-lygis{n}-iveikta")
        p.key("Enter") if not p.touch else p.tap("#run")
    p.wait(LIT + " === 12")
    check("perskaitei kodą" in p.js("greet1.textContent"), f"{tag}: pasiektas sveikinimas")
    p.js("again.click(); play.click()")
    check(p.js("!!document.querySelector('.seq') && app.dataset.path") == "basic", f"{tag}: po to „Uždegti eglutę“ vėl atidaro paprastą kelią blokais")


def bump_and_result(p, base):
    """Atsitrenkimas įvardijamas; užuomina ir naujas paleidimas pradeda nuo pradinės būsenos."""
    p.open(base)
    p.tap("#play")
    p.tap("[data-edit=z1]")
    p.tap('.picker [data-value="left"]')
    p.tap("#run")
    p.wait(READY)
    check("1 žingsnyje robotas atsitrenkė į lauko kraštą" in p.js(SAY), f"atsitrenkimas: „{p.js(SAY)}“")
    p.tap("#run")
    time.sleep(0.2)
    check(p.js(LIT) == 0, "paleidus iš naujo lemputės pradeda nuo pradžios")
    p.wait(READY)
    check(p.js(LIT) == 1, "po antros nesėkmės vėl matomas rezultatas")
    p.tap("#hint")
    check(p.js(LIT) == 0, "paprašius užuominos laukas grįžta į pradžią")


def skipping(p, base):
    # Tik sveikinimas – vienu paspaudimu
    p.open(base)
    p.tap("#onlyGreeting")
    check(p.js("!document.getElementById('final').hidden"), "„Tik sveikinimas“ finalą parodo vienu paspaudimu")
    check(p.js("document.getElementById('greet1').textContent") == "Eglutė vėl šviečia.", "„Tik sveikinimas“ keičia pirmą sakinį")
    p.wait(LIT + " === 12")

    # Užuomina po dviejų, praleidimas po trijų nesėkmių
    p.open(base)
    p.tap("#play")
    seen = []
    for _ in range(3):
        p.tap("#run")
        p.wait(READY)
        seen.append(p.js("[!hint.hidden, !skip.hidden]"))
    check(seen == [[False, False], [True, False], [True, True]], f"užuomina po 2, praleidimas po 3 nesėkmių {seen}")
    p.shot("uzuomina-ir-praleidimas")
    p.tap("#hint")
    check("4 žingsnį" in p.js(SAY), f"užuomina: „{p.js(SAY)}“")
    p.tap("#skip")
    check(p.js(LIT) == 3 and "2 lygis" in p.js("progress.textContent"), "praleidus lygį jo šviesos dega, atidaromas 2 lygis")
    for block, value in (("c1", "4"), ("s3", "off")):
        p.tap(f"[data-edit={block}]")
        p.tap(f'.picker [data-value="{value}"]')
        p.tap("#run")
        p.wait(READY)
        p.tap("#run")
    p.wait(LIT + " === 12")
    check(p.js("greet1.textContent") == "Eglutė vėl šviečia.", "praleidus lygį pirmas sakinys sutrumpintas")


def card_and_share(p, base):
    # Atvirukas: tikras failas, vardas nepatenka į nuorodą
    p.open(base)
    p.tap("#onlyGreeting")
    p.wait(LIT + " === 12")
    folder = tempfile.mkdtemp()
    p.send("Browser.setDownloadBehavior", behavior="allow", downloadPath=folder)
    p.tap("#name")
    p.send("Input.insertText", text="Ugnė")
    p.tap("#save")
    target = os.path.join(folder, "kaledinis-atvirukas-ktu-jkm.png")
    end = time.time() + 8
    while not os.path.exists(target) and time.time() < end:
        time.sleep(0.1)
    ok = os.path.exists(target)
    check(ok, "atvirukas išsaugomas kaip PNG")
    if ok:
        time.sleep(0.3)
        with open(target, "rb") as f:
            data = f.read()
        check(struct.unpack(">II", data[16:24]) == (1080, 1350), f"atviruko dydis 1080×1350 ({len(data) // 1024} KB)")
        shutil.copy(target, os.path.join(SHOTS, "atvirukas.png"))
    shutil.rmtree(folder)

    p.js("window.shared = null; Object.defineProperty(navigator, 'share', {configurable: true, value: d => { shared = d; return Promise.resolve(); }})")
    p.tap("#share")
    shared = p.js("shared")
    check(shared["url"] == base and "Ugn" not in json.dumps(shared, ensure_ascii=False), f"dalijimosi nuoroda be vardo: {shared['url']}")
    p.js("""Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
      window.copied = null; Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: t => { copied = t; return Promise.resolve(); }}})""")
    p.tap("#share")
    check(p.js("copied") == base and "nukopijuota" in p.js("shareSay.textContent"), "be Web Share nuoroda nukopijuojama")
    p.js("Object.defineProperty(navigator, 'clipboard', {configurable: true, value: undefined}); document.execCommand = () => false")
    p.tap("#share")
    check(p.js("!shareUrl.hidden && shareUrl.value") == base, "jei kopijuoti neleidžiama, nuoroda parodoma lauke")
    check(p.js("document.cookie === '' && localStorage.length === 0 && sessionStorage.length === 0"), "slapukų ir saugomų duomenų nėra")


def snowflake(p, base):
    """Snaigės algoritmas: spinduliai, linijos storis, šakų skaičius ir ilgis."""
    tag = "snaigė telefone" if p.touch else "snaigė kompiuteryje"
    p.open(base)
    p.tap("#onlyGreeting")
    p.wait(LIT + " === 12")

    def put(**values):
        for key, value in values.items():
            p.js(f"{key}.value = {value}; {key}.dispatchEvent(new Event('input', {{bubbles: true}}))")
        time.sleep(1.3)  # piešimo animacija, daugiausia 12 kartų po 90 ms

    # Kiek nupiešta taškų ir kurių spindulių galai matomi (skaitoma iš kopijos, kad žaidimo drobė liktų nepaliesta)
    p.js("""window.copy = () => { const c = document.createElement('canvas'); c.width = c.height = 560;
      const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(flake, 0, 0); return x; }; 0""")
    ink = """(() => { const d = copy().getImageData(0, 0, 560, 560).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 128; return n; })()"""
    ends = """(rays => { const c = copy(); return [...Array(rays).keys()].filter(i => { const a = i * 2 * Math.PI / rays;
      return c.getImageData(280 + Math.sin(a) * 233, 280 - Math.cos(a) * 233, 1, 1).data[3] > 128; }); })"""
    code = lambda: " ".join(p.js("flakeCode.innerText").split())
    p.js("flakeTitle.scrollIntoView({block: 'start', behavior: 'instant'})")
    p.shot(f"snaige-{'telefone' if p.touch else 'kompiuteryje'}")
    check(p.js("document.querySelectorAll('.controls input[type=range]').length") == 4, f"{tag}: keturi slankikliai, kartojimų atskirai rinktis nereikia")
    for rays, angle in ((5, "72"), (12, "30"), (6, "60")):
        put(rays=rays)
        check(p.js(ends + f"({rays})") == list(range(rays)), f"{tag}: nupiešti visi {rays} spinduliai")
        check(f"kartoti {rays} kart" in code() and f"360° / {rays} = {angle}°" in code(), f"{tag}: algoritme kartojama {rays} k., kampas {angle}°")

    for key, low, high in (("width", 1, 5), ("pairs", 1, 6), ("branch", 1, 5)):
        put(**{key: low})
        small = p.js(ink)
        put(**{key: high})
        check(p.js(ink) > small * 1.15, f"{tag}: didinant „{key}“ snaigė tankėja ({small} → {p.js(ink)})")
    edge = """(() => { const c = copy(); return [[0, 0, 560, 1], [0, 559, 560, 1], [0, 0, 1, 560], [559, 0, 1, 560]].every(r => c.getImageData(...r).data.every(v => v === 0)); })()"""
    check(p.js(edge), f"{tag}: didžiausia snaigė neapkirpta")
    check("linijos storis labai stora" in code() and "šakų porų 6" in code(), f"{tag}: algoritmas atnaujintas – {code()}")
    p.shot(f"snaige-{'telefone' if p.touch else 'kompiuteryje'}-tanki")
    before = p.js("cardImg.src")
    put(width=2)
    time.sleep(0.5)
    check(p.js("cardImg.src") != before, f"{tag}: atvirukas perpieštas")
    check(p.js(CONTRAST) == [] and p.js(SMALL) == [], f"{tag}: kontrastas AA, valdikliai bent 44×44 {p.js(CONTRAST) + p.js(SMALL) or ''}")
    if p.touch:
        p.js("width.scrollIntoView({block: 'end', behavior: 'instant'})")
        time.sleep(0.2)
        seen = "(() => { const r = flake.getBoundingClientRect(), w = width.getBoundingClientRect(); return r.top >= 0 && r.bottom < w.top && r.height > 150; })()"
        check(p.js(seen), f"{tag}: keičiant storį snaigė lieka matoma")
        p.shot("snaige-telefone-slankikliai")
        for w, h in ((320, 568), (390, 844), (768, 1024), (740, 360), (568, 320)):
            p.size(w, h, True)
            time.sleep(0.2)
            check(p.js("document.documentElement.scrollWidth <= innerWidth") and p.js(SMALL) == [], f"{tag}: {w}×{h} telpa, mygtukai bent 44×44 {p.js(SMALL) or ''}")
            p.js("width.scrollIntoView({block: 'end', behavior: 'instant'})")
            check(p.js("(r => r.top >= 0 && r.bottom <= innerHeight)(flake.getBoundingClientRect())"), f"{tag}: {w}×{h} snaigė matoma keičiant storį")
            p.shot(f"snaige-{w}x{h}")
        p.size(360, 640, True)
        p.js("formula.scrollIntoView({block: 'end', behavior: 'instant'})")
        time.sleep(0.2)
        check(p.js("flake.getBoundingClientRect().bottom <= flakeCode.getBoundingClientRect().top"), f"{tag}: kartu matoma snaigė ir visas algoritmas")
        p.shot("snaige-telefone-algoritmas")


def sound_and_calm(p, base):
    p.open(base)
    check(p.js("sound.getAttribute('aria-pressed')") == "false", "garsas pradžioje išjungtas")
    p.tap("#sound")
    check(p.js("sound.getAttribute('aria-pressed')") == "true", "garsas įjungiamas")

    # Mažiau judesio
    p.send("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
    p.open(base)
    p.tap("#play")
    p.tap("[data-edit=z4]")
    p.tap('.picker [data-value="up"]')
    p.tap("#run")
    p.wait(READY)
    check("Tai seka" in p.js(SAY), "su prefers-reduced-motion lygis pereinamas")
    check(p.js("document.getAnimations().length") == 0, "su prefers-reduced-motion animacijų nėra")
    p.open(base)
    p.tap("#onlyGreeting")
    check(p.js(LIT) == 12 and p.js("flurry.children.length") == 0, "su prefers-reduced-motion finalas rodomas iškart")
    p.send("Emulation.setEmulatedMedia", features=[])


def python_view(p, base):
    """Vykdo rodomą Python kodą tikrame Python ir lygina su žaidimo varikliu."""
    p.open(base)
    cases = p.js("""(() => { const E = Eglute, out = []; [].concat(E.paths.basic, E.paths.coder).forEach((level, li) => {
      const blocks = E.flatten(level.program).filter(b => b.edit);
      let all = [{}]; blocks.forEach(b => { all = all.flatMap(e => E.options[b.edit].map(v => ({...e, [b.id]: v}))); });
      all.forEach(e => { const p = E.applyEdits(level.program, e), r = E.run(level, p);
        out.push([li, E.toPython(p).map(l => l.text).join('\\n'), r.lamps, r.robot.x, r.robot.y, r.endless]); }); }); return out; })()""")
    levels = p.js("[].concat(Eglute.paths.basic, Eglute.paths.coder).map(l => ({start: l.start, auto: l.autoLight, lamps: l.lamps, size: l.size}))")
    moves = {"aukštyn": (0, -1), "žemyn": (0, 1), "kairėn": (-1, 0), "dešinėn": (1, 0)}
    bad = 0
    for li, code, lamps, rx, ry, endless in cases:
        lv = levels[li]
        pos = [lv["start"]["x"], lv["start"]["y"]]
        on = {(l["x"], l["y"]): l["on"] for l in lv["lamps"]}

        def eik(kur):
            x, y = pos[0] + moves[kur][0], pos[1] + moves[kur][1]
            if 0 <= x < lv["size"] and 0 <= y < lv["size"]:
                pos[:] = [x, y]
                if lv["auto"] and (x, y) in on:
                    on[(x, y)] = True

        def perjunk():
            if tuple(pos) in on:
                on[tuple(pos)] = not on[tuple(pos)]

        asked = []

        def dega():
            asked.append(1)
            if len(asked) > 200:
                raise RecursionError("begalinis ciklas")
            return on.get(tuple(pos), False)

        try:
            exec(code, {"eik": eik, "perjunk": perjunk, "dega": dega})
            bad += endless or list(on.values()) != lamps or pos != [rx, ry]
        except RecursionError:
            bad += not endless
    check(bad == 0 and len(cases) == 4182, f"Python kodas veikia taip pat kaip blokai ({len(cases)} programų)")


def in_iframe(p, base):
    p.open(base + "tests/iframe.html")
    p.wait("!!frames[0].document.querySelector('#play') && !frames[0].document.getElementById('app').hidden")
    p.js("frames[0].document.getElementById('onlyGreeting').click()")
    p.wait("frames[0].document.querySelectorAll('#tree .bulb.on').length === 12")
    check(True, "veikia įkeltas per iframe")


def screen_sizes(p, base, sizes):
    """Kiti dažni dydžiai: valdymas pasiekiamas, nieko neapkirpta iš šonų."""
    for w, h in sizes:
        p.size(w, h, True)
        p.open(base)
        ok = p.js("document.documentElement.scrollWidth <= innerWidth")
        p.js("play.click()")
        ok = ok and p.js("document.documentElement.scrollWidth <= innerWidth && field.getBoundingClientRect().width > 100")
        ok = ok and p.js("run.getBoundingClientRect().bottom <= innerHeight + 1")
        ok = ok and p.js("logo.getBoundingClientRect().right <= progress.getBoundingClientRect().left && progress.getBoundingClientRect().right <= sound.getBoundingClientRect().left")
        p.shot(f"dydis-{w}x{h}")
        p.js("tabPython.click()")
        ok = ok and p.js("(c => { const r = c.getBoundingClientRect(), y = document.querySelector('.py').getBoundingClientRect(); return y.top >= r.top - 1 && y.bottom <= r.bottom + 1 && y.right <= innerWidth; })(code)")
        ok = ok and p.js("Math.min(...[...document.querySelectorAll('.py .ln')].map(r => r.getBoundingClientRect().height)) >= 24 && document.documentElement.scrollWidth <= innerWidth")
        p.shot(f"dydis-{w}x{h}-python")
        check(ok, f"{w}×{h}: žaidimas telpa, logotipas nieko neuždengia")
        # „Jau programuoju“: visi trys lygiai abiem rodiniais
        p.open(base)
        p.js("playCoder.click()")
        tight = []
        for n, (block, value) in enumerate((("d2", "2"), ("k4", "up"), ("j2", "on")), 1):
            for view in ("tabPython", "tabBlocks"):
                p.js(f"{view}.click()")
                tight += [] if p.js(FITS) else [f"{n} {view}"]
                p.shot(f"dydis-{w}x{h}-jau{n}-{view}")
            p.js(f"""document.querySelector('[data-edit={block}]').click(); document.querySelector('.picker [data-value="{value}"]').click(); run.click()""")
            p.wait(READY, 20)
            tight += [] if p.js(FITS) else [f"{n} išvada"]
            p.js("run.click()")
        check(not tight, f"{w}×{h}: „Jau programuoju“ telpa {tight or ''}")


def logo_file(p, base):
    p.open(base)
    check(p.js("Eglute.config.logo === '' ? logo.textContent !== '' : logo.querySelector('img').naturalWidth > 0"), "logotipas rodomas")
    known = len(p.errors)
    p.send("Network.setBlockedURLs", urls=["*jkm-logo*"])
    p.open(base)
    check(p.js("logo.textContent") == "KTU JKM", "neįsikėlus logotipui rodomas tekstas „KTU JKM“")
    p.send("Network.setBlockedURLs", urls=[])
    p.errors[known:] = [e for e in p.errors[known:] if "ERR_BLOCKED_BY_CLIENT" not in e]


def missing_extras(p, base):
    """Silpnas ryšys: neįsikėlė garso ar atviruko failas."""
    known = len(p.errors)
    p.send("Network.setBlockedURLs", urls=["*sound.js*", "*card.js*"])
    p.open(base)
    p.tap("#play")
    p.tap("#run")
    p.wait(READY)
    check("1 iš 3" in p.js(SAY), "be sound.js ir card.js lygis nestringa")
    p.open(base)
    p.tap("#onlyGreeting")
    p.wait(LIT + " === 12")
    check(p.js("!document.querySelector('.desk').offsetParent && !!headline.offsetParent"), "be card.js sveikinimas vis tiek rodomas")
    p.send("Network.setBlockedURLs", urls=[])
    unexpected = [e for e in p.errors[known:] if "ERR_BLOCKED_BY_CLIENT" not in e]
    del p.errors[known:]
    p.errors += unexpected


def without_server(p, base):
    """index.html atidarytas tiesiai iš disko."""
    p.open("file://" + urllib.parse.quote(ROOT) + "/index.html")
    p.tap("#onlyGreeting")
    p.wait(LIT + " === 12")
    p.wait("cardImg.src.startsWith('blob:') && cardImg.naturalWidth === 1080")
    check(True, "veikia atidarius failą be serverio, atvirukas nupiešiamas")


def unit(p, base):
    p.open(base + "tests/index.html")
    check(p.js("EgluteTests.failed") == 0, f"variklio testai naršyklėje: {p.js('EgluteTests.results.length')}")
    check(versija.is_current(), "index.html nurodo naujausią js ir css versiją (jei ne – python3 tests/versija.py)")
    size = sum(os.path.getsize(os.path.join(d, f)) for top in ("css", "js", "assets") for d, _, fs in os.walk(os.path.join(ROOT, top))
               for f in fs if not f.startswith("jkm-logo")) + os.path.getsize(os.path.join(ROOT, "index.html"))
    check(size < 300 * 1024, f"svetainės dydis {size / 1024:.0f} KB iš 300 KB")


@contextlib.contextmanager
def session(root=ROOT):
    """Vietinis serveris ir atskira naršyklė su laikinu profiliu."""
    if not CHROME:
        sys.exit("Nerasta Chrome. Nurodyk kelią kintamuoju CHROME.")
    os.makedirs(SHOTS, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 128  # numatytų 5 neužtenka, kai kelios dalys testuojamos vienu metu

    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profile = tempfile.mkdtemp()
    chrome = subprocess.Popen([CHROME, "--headless=new", "--remote-debugging-port=0", f"--user-data-dir={profile}", "--no-first-run",
                               "--no-default-browser-check", "--disable-extensions", "--mute-audio", "about:blank"],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        port_file = os.path.join(profile, "DevToolsActivePort")
        end = time.time() + 30
        while not (os.path.exists(port_file) and os.path.getsize(port_file)) and time.time() < end:
            time.sleep(0.1)
        time.sleep(0.2)
        with open(port_file) as f:
            port = f.readline().strip()
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/json") as r:
            target = next(t for t in json.load(r) if t["type"] == "page")
        yield Page(target["webSocketDebuggerUrl"]), f"http://127.0.0.1:{server.server_port}/"
    finally:
        chrome.terminate()
        chrome.wait()
        shutil.rmtree(profile, ignore_errors=True)
        server.shutdown()


SIZES = ((320, 568), (360, 560), (390, 844), (412, 730), (768, 1024), (740, 360))
PHONE, DESKTOP = (360, 640, True), (1280, 800, False)
PARTS = {  # ilgiausios dalys pirmos
    "telefonas": (PHONE, [lambda p, b: play_by_pointer(p, b, "360x640")]),
    "kompiuteris": (DESKTOP, [lambda p, b: play_by_pointer(p, b, "1280x800")]),
    "klaviatura": (DESKTOP, [play_by_keyboard]),
    "python": (PHONE, [play_in_python]),
    "python-klaviatura": (DESKTOP, [play_in_python, python_hint]),
    "praleidimas": (PHONE, [skipping, bump_and_result]),
    "dydziai": (PHONE, [lambda p, b: screen_sizes(p, b, SIZES[::3])]),
    "dydziai-2": (PHONE, [lambda p, b: screen_sizes(p, b, SIZES[1::3])]),
    "dydziai-3": (PHONE, [lambda p, b: screen_sizes(p, b, SIZES[2::3])]),
    "jau-programuoju": (PHONE, [coder_path]),
    "jau-klaviatura": (DESKTOP, [coder_path]),
    "snaige": (PHONE, [snowflake]),
    "snaige-kompiuteryje": (DESKTOP, [snowflake]),
    "atvirukas": (PHONE, [card_and_share, sound_and_calm]),
    "kita": (PHONE, [unit, python_view, in_iframe, logo_file, missing_extras, without_server]),
}


def run_part(name):
    size, steps = PARTS[name]
    with session() as (p, base):
        p.size(*size)
        for step in steps:
            step(p, base)
        local = (base, "data:", "blob:", "about:", "file://" + urllib.parse.quote(ROOT))
        foreign = [u for u in p.requests if not u.startswith(local)]
        check(not foreign, f"{name}: užklausų į kitus domenus nėra (iš viso {len(p.requests)}) {foreign or ''}")
        check(not p.errors, f"{name}: konsolėje klaidų ir įspėjimų nėra {p.errors or ''}")
    return not failures


def main():
    if len(sys.argv) > 1:
        sys.exit(0 if run_part(sys.argv[1]) else 1)
    start = time.time()

    def child(name):
        return name, subprocess.run([sys.executable, os.path.abspath(__file__), name], capture_output=True, text=True)

    bad = []
    with concurrent.futures.ThreadPoolExecutor(max(1, min(len(PARTS), (os.cpu_count() or 2) * 3 // 4))) as pool:
        for name, done in pool.map(child, PARTS):
            print(f"\n== {name}\n{done.stdout}{done.stderr[-1500:]}", end="")
            if done.returncode:
                bad.append(name)
    print(f"\n{'Viskas pavyko' if not bad else 'Nepavyko: ' + ', '.join(bad)} ({time.time() - start:.0f} s)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
