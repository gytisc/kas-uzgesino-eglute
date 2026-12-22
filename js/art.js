/*
 * Piešiniai: eglutė, robotas, Bitas, laukas ir snaigė.
 * Eglutė sudėta iš 11 eilučių – tarsi kodo blokų, po vieną klasei. Trys pakopos atitinka tris lygius.
 * Ta pati geometrija naudojama ir SVG, ir atviruko drobei (canvas).
 */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});
  var NS = "http://www.w3.org/2000/svg";

  /* 1–8 klasių spalvos tokios kaip jkm.ktu.edu, 9–12 pašviesintos, kad matytųsi naktyje. */
  var COLORS = E.colors = [
    "#F4C43F", "#E0CF2F", "#D8D724", "#BDCB31", "#A0BF67", "#87B498",
    "#70ABC3", "#64A3CC", "#5A9AD6", "#5592E0", "#578CEB", "#A9D3FF"
  ];
  var INK = "#0D2340";

  /* ---------- Eglutės geometrija (160 × 262) ---------- */
  var WIDTHS = [156, 132, 106, 134, 112, 88, 62, 98, 76, 53, 29];   // 1 → 11 klasė
  var BULB = [-0.7, 0.5, -0.25, 0.64, -0.5, 0.32, -0.2, 0.56, -0.42, 0.2, 0];
  var CX = 80, ROW = 18, H = 14.5, BOTTOM = 220;

  /* Šaka: trapecija su tiesiais šonais, kad pakopa atrodytų kaip eglutės kontūras. */
  function bough(i) {
    var y = BOTTOM - i * ROW, h = WIDTHS[i] / 2, t = Math.max(h - 13, 3.5);
    var k = (h - t) / H, b = y + H;
    function side(s) { return function (dx, yy) { return (CX + s * dx).toFixed(1) + " " + yy.toFixed(1); }; }
    var R = side(1), L = side(-1);
    return "M" + L(t - 2.5, y) + "L" + R(t - 2.5, y) +
      "Q" + R(t, y) + " " + R(t + 3 * k, y + 3) +
      "L" + R(h - 2.5 * k, b - 2.5) + "Q" + R(h, b) + " " + R(h - 5, b + 0.4) +
      "Q" + CX + " " + (b + 3.4) + " " + L(h - 5, b + 0.4) +
      "Q" + L(h, b) + " " + L(h - 2.5 * k, b - 2.5) +
      "L" + L(t + 3 * k, y + 3) + "Q" + L(t, y) + " " + L(t - 2.5, y) + "Z";
  }

  function starPath(cx, cy, outer, inner) {
    var d = "";
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? inner : outer;
      d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(2) + " " + (cy + r * Math.sin(a)).toFixed(2);
    }
    return d + "Z";
  }

  var ROWS = WIDTHS.map(function (w, i) {
    return { d: bough(i), x: CX + BULB[i] * (w / 2 - 6), y: BOTTOM - i * ROW + H / 2 + 0.8, color: COLORS[i] };
  });
  var STAR = { d: starPath(CX, 21, 17, 7.6), x: CX, y: 21, color: COLORS[11] };
  var WIRE = (function () {
    var d = "M" + ROWS[0].x + " " + ROWS[0].y;
    for (var i = 1; i < ROWS.length; i++) {
      var a = ROWS[i - 1], b = ROWS[i];
      d += "Q" + ((a.x + b.x) / 2).toFixed(1) + " " + (Math.max(a.y, b.y) + 1).toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
    }
    return d;
  })();

  /* ---------- SVG pagalbininkai ---------- */
  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    for (var key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  }
  function rays(x, y, from, to, count) {
    var d = "";
    for (var i = 0; i < count; i++) {
      var a = i * 2 * Math.PI / count - Math.PI / 2;
      d += "M" + (x + from * Math.cos(a)).toFixed(1) + " " + (y + from * Math.sin(a)).toFixed(1) +
        "L" + (x + to * Math.cos(a)).toFixed(1) + " " + (y + to * Math.sin(a)).toFixed(1);
    }
    return d;
  }

  /* ---------- Eglutė (SVG) ---------- */
  E.createTree = function (box) {
    var svg = el("svg", { viewBox: "0 0 160 262", preserveAspectRatio: "xMidYMax meet", role: "img", "class": "tree-svg" }, box);
    var defs = el("defs", {}, svg);
    COLORS.forEach(function (color, i) {
      var g = el("radialGradient", { id: "glow" + i }, defs);
      el("stop", { offset: "0", "stop-color": color, "stop-opacity": ".95" }, g);
      el("stop", { offset: "1", "stop-color": color, "stop-opacity": "0" }, g);
    });
    el("ellipse", { cx: CX, cy: 254, rx: 62, ry: 8, "class": "tree-snow" }, svg);
    el("rect", { x: 71, y: 230, width: 18, height: 24, rx: 4, "class": "tree-trunk" }, svg);
    var boughs = ROWS.map(function (row) { return el("path", { d: row.d, "class": "bough", style: "--c:" + row.color }, svg); });
    el("path", { d: WIRE, "class": "wire" }, svg);
    var bulbs = ROWS.map(function (row, i) {
      var g = el("g", { "class": "bulb", style: "--c:" + row.color }, svg);
      el("circle", { cx: row.x, cy: row.y, r: 15, fill: "url(#glow" + i + ")", "class": "glow" }, g);
      el("circle", { cx: row.x, cy: row.y, r: 5.2, "class": "core" }, g);
      return g;
    });
    var star = el("g", { "class": "bulb star", style: "--c:" + STAR.color }, svg);
    el("circle", { cx: STAR.x, cy: STAR.y, r: 34, fill: "url(#glow11)", "class": "glow" }, star);
    el("path", { d: STAR.d, "class": "core" }, star);

    var state = [];
    return {
      /* lights: 12 reikšmių (true/false), paskutinė – žvaigždė */
      set: function (lights) {
        state = lights.slice();
        lights.forEach(function (on, i) {
          var target = i === 11 ? star : bulbs[i];
          target.classList.toggle("on", !!on);
          if (boughs[i]) boughs[i].classList.toggle("on", !!on);
        });
        svg.setAttribute("aria-label", E.fill(E.texts.treeLabel, { lit: lights.filter(Boolean).length }));
      },
      get: function () { return state.slice(); }
    };
  };

  /* ---------- Robotas ir Bitas ---------- */
  E.robotSvg =
    '<ellipse cx="0" cy="17" rx="15" ry="3" fill="#061222" opacity=".45"/>' +
    '<path d="M0-9V-14" stroke="#F4FAFF" stroke-width="2.4" stroke-linecap="round"/>' +
    '<circle cx="0" cy="-16.5" r="3.4" fill="#F4C43F" stroke="#0D2340" stroke-width="1.2"/>' +
    '<rect x="-14" y="8" width="28" height="8.5" rx="4.2" fill="#0D2340" stroke="#C9DDF0" stroke-width="1.6"/>' +
    '<circle cx="-8" cy="12.2" r="1.7" fill="#C9DDF0"/><circle cx="0" cy="12.2" r="1.7" fill="#C9DDF0"/><circle cx="8" cy="12.2" r="1.7" fill="#C9DDF0"/>' +
    '<rect x="-15" y="-9.5" width="30" height="19" rx="7.5" fill="#F4FAFF" stroke="#0D2340" stroke-width="1.6"/>' +
    '<rect x="-11" y="-6" width="22" height="10.5" rx="5.2" fill="#12305A"/>' +
    '<g class="eyes"><circle cx="-4.6" cy="-.8" r="2.3" fill="#F4C43F"/><circle cx="4.6" cy="-.8" r="2.3" fill="#F4C43F"/></g>' +
    '<path d="M-12.5 7.2H12.5" stroke="#BDCB31" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M7.5 7.5V13" stroke="#BDCB31" stroke-width="3.4" stroke-linecap="round"/>';

  /* Bito akys – 0 ir 1. mood: "ok", "oops" arba "happy" */
  var MOUTHS = {
    ok: '<path d="M27 47Q32 51 37 47" fill="none"/>',
    oops: '<ellipse cx="32" cy="48.5" rx="3" ry="2.6" fill="none"/>',
    happy: '<path d="M25.5 45.5H38.5Q37.5 53 32 53T25.5 45.5Z" fill="#0D2340"/>'
  };
  E.bitasSvg = function (mood) {
    return '<svg viewBox="0 0 64 66" aria-hidden="true" focusable="false">' +
      '<g stroke="#0D2340" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M22 58V63M42 58V63M7.5 36H3.5M7.5 44H3.5M56.5 36H60.5M56.5 44H60.5" fill="none"/>' +
      '<rect x="8" y="17" width="48" height="41" rx="14" fill="#BFE1F3"/>' +
      '<path d="M13 21C13 10 21 5.5 32 5.5S51 10 51 21Z" fill="#F4C43F"/>' +
      '<path d="M24 7.5V18M32 6V18M40 7.5V18" stroke-width="1.6" opacity=".45" fill="none"/>' +
      '<rect x="9.5" y="17.5" width="45" height="8" rx="4" fill="#F4FAFF"/>' +
      '<circle cx="32" cy="5" r="3.7" fill="#F4FAFF"/>' +
      '<ellipse cx="23" cy="37" rx="3.7" ry="5.4" fill="none" stroke-width="3.2"/>' +
      '<path d="M38.5 34L41.5 31.8V42.2" fill="none" stroke-width="3.2"/>' +
      MOUTHS[mood || "ok"] + "</g></svg>";
  };
  E.robotIcon = '<svg viewBox="-18 -22 36 43" aria-hidden="true" focusable="false">' + E.robotSvg + "</svg>";

  /* ---------- Robotų laukas ---------- */
  var CELL = 50;
  function mid(n) { return n * CELL + CELL / 2; }

  E.createField = function (box, level) {
    box.textContent = "";
    var side = level.size * CELL;
    var svg = el("svg", { viewBox: "0 0 " + side + " " + side, preserveAspectRatio: "xMidYMax meet", role: "img", "class": "field-svg" }, box);
    el("rect", { x: 0, y: 0, width: side, height: side, rx: 14, "class": "floor" }, svg);
    for (var y = 0; y < level.size; y++) {
      for (var x = 0; x < level.size; x++) {
        el("rect", { x: x * CELL + 2.5, y: y * CELL + 2.5, width: CELL - 5, height: CELL - 5, rx: 9, "class": "tile" }, svg);
      }
    }
    el("rect", {
      x: level.start.x * CELL + 6, y: level.start.y * CELL + 6, width: CELL - 12, height: CELL - 12, rx: 7, "class": "home"
    }, svg);

    var lamps = level.lamps.map(function (lamp) {
      var g = el("g", { "class": "lamp", style: "--c:" + COLORS[lamp.grade - 1] }, svg);
      var cx = mid(lamp.x), cy = mid(lamp.y);
      el("rect", { x: cx - 22.5, y: cy - 22.5, width: 45, height: 45, rx: 9, "class": "lamp-tile" }, g);
      el("path", { d: rays(cx, cy, 17, 21.5, 12), "class": "lamp-rays" }, g);
      el("path", { d: "M" + (cx - 4) + " " + (cy + 6) + "c0-3.600-5.500-4.800-5.500-10.500a9.500 9.500 0 0 1 19 0c0 5.700-5.500 6.900-5.500 10.500Z", "class": "lamp-glass" }, g);
      el("path", { d: "M" + (cx - 3.6) + " " + (cy + 10) + "h7.200M" + (cx - 2) + " " + (cy + 13.6) + "h4", "class": "lamp-cap" }, g);
      el("path", { d: "M" + (cx - 3.6) + " " + (cy - 4) + "l3.600 3.400 3.600-3.400M" + cx + " " + (cy - 0.6) + "V" + (cy + 5), "class": "lamp-wire" }, g);
      return g;
    });

    var trail = el("g", { "class": "trail" }, svg);
    var robot = el("g", { "class": "robot" }, svg);
    var inner = el("g", { "class": "robot-body" }, robot);
    inner.innerHTML = E.robotSvg;
    var eyes = inner.querySelector(".eyes");

    var at = { x: level.start.x, y: level.start.y };
    var used = {};
    var lampState = [];

    function label() {
      svg.setAttribute("aria-label", E.fill(E.texts.fieldLabel, {
        x: at.x + 1, y: at.y + 1,
        lamps: level.lamps.map(function (lamp, i) {
          return E.fill(E.texts.lampLabel, {
            x: lamp.x + 1, y: lamp.y + 1, state: E.texts.conds[lampState[i] ? "on" : "off"]
          });
        }).join(" ")
      }));
    }
    function place(nx, ny) {
      at = { x: nx, y: ny };
      robot.style.transform = "translate(" + mid(nx) + "px," + mid(ny) + "px)";
    }

    return {
      setLamps: function (list) {
        lampState = list.slice();
        lamps.forEach(function (g, i) { g.classList.toggle("on", !!list[i]); });
        label();
      },
      /* Vienas žingsnis: robotas pajuda ir palieka pėdsaką. */
      move: function (step) {
        var from = at;
        var look = { up: [0, -2], down: [0, 1.6], left: [-3, 0], right: [3, 0] }[step.dir] || [0, 0];
        eyes.style.transform = "translate(" + look[0] + "px," + look[1] + "px)";
        if (step.bumped) {
          inner.style.setProperty("--bx", look[0] * 2 + "px");
          inner.style.setProperty("--by", look[1] * 3 + "px");
          inner.classList.remove("bump");
          void inner.getBoundingClientRect();
          inner.classList.add("bump");
          return;
        }
        var key = [Math.min(from.x, step.x), Math.min(from.y, step.y), from.x === step.x].join();
        var shift = (used[key] = (used[key] || 0) + 1) - 1;
        var off = shift ? (shift % 2 ? 7 : -7) * Math.ceil(shift / 2) : 0;
        var ox = from.x === step.x ? off : 0, oy = from.x === step.x ? 0 : off;
        el("path", {
          d: "M" + (mid(from.x) + ox) + " " + (mid(from.y) + oy) + "L" + (mid(step.x) + ox) + " " + (mid(step.y) + oy)
        }, trail);
        place(step.x, step.y);
        label();
      },
      clearTrail: function () { trail.textContent = ""; used = {}; },
      home: function () {
        eyes.style.transform = "";
        place(level.start.x, level.start.y);
        label();
      }
    };
  };

  /* ---------- Snaigė (canvas) ---------- */
  /* Vienas spindulys, nupieštas į viršų nuo centro. */
  function drawRay(ctx, r, flake) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    E.branchPairs(flake.pairs, flake.branch).forEach(function (pair) {
      var y = -r * pair.at;
      var bx = r * pair.size * Math.sin(Math.PI / 3.6), by = r * pair.size * Math.cos(Math.PI / 3.6);
      ctx.moveTo(-bx, y - by);
      ctx.lineTo(0, y);
      ctx.lineTo(bx, y - by);
    });
    ctx.stroke();
  }

  /* Linijos storis (1–5) snaigės spindulio dalimis. */
  var WIDTHS = [0.015, 0.028, 0.045, 0.06, 0.075];

  /* flake: { rays, repeat, pairs, branch, width, color }.
     Snaigę piešia ciklas: repeat kartų nupiešti spindulį ir pasukti 360 / rays laipsnių.
     Apsukus visą ratą spinduliai gultų ant jau nupieštų, todėl antrą kartą jų nebepiešiame. */
  E.drawFlake = function (ctx, flake, x, y, r, upTo) {
    var count = Math.min(upTo === undefined ? flake.repeat : upTo, flake.rays);
    var angle = E.turnAngle(flake.rays) * Math.PI / 180;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = flake.color;
    ctx.lineWidth = Math.max(r * WIDTHS[flake.width - 1], 1);
    ctx.lineCap = ctx.lineJoin = "round";
    for (var i = 0; i < count; i++) {
      drawRay(ctx, r, flake);
      ctx.rotate(angle);
    }
    ctx.restore();
  };

  /* ---------- Eglutė (canvas) ---------- */
  function glow(ctx, x, y, r, color, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  E.drawTree = function (ctx, x, y, scale, lights) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#4A3B3A";
    ctx.fillRect(71, 230, 18, 26);
    ROWS.forEach(function (row, i) {
      var path = new Path2D(row.d);
      ctx.fillStyle = lights[i] ? row.color : "#17375F";
      ctx.fill(path);
      if (!lights[i]) { ctx.strokeStyle = "#3D648F"; ctx.lineWidth = 1.2; ctx.stroke(path); }
    });
    ctx.strokeStyle = "rgba(13,35,64,.4)";
    ctx.lineWidth = 1.3;
    ctx.stroke(new Path2D(WIRE));
    ROWS.forEach(function (row, i) {
      if (lights[i]) glow(ctx, row.x, row.y, 15, "#FFFFFF", 0.6);
      ctx.beginPath();
      ctx.arc(row.x, row.y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = lights[i] ? "#FFFDF2" : "#0D2340";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = lights[i] ? INK : "#8FB0D2";
      ctx.stroke();
    });
    if (lights[11]) glow(ctx, STAR.x, STAR.y, 40, STAR.color, 0.75);
    var star = new Path2D(STAR.d);
    ctx.fillStyle = lights[11] ? "#F4FAFF" : "#0D2340";
    ctx.fill(star);
    ctx.lineJoin = "round";
    ctx.lineWidth = 2;
    ctx.strokeStyle = lights[11] ? STAR.color : "#8FB0D2";
    ctx.stroke(star);
    ctx.restore();
  };

  /* Bitas ir robotas drobėje (nuorodos paveikslėliui). */
  E.svgImage = function (markup) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
        markup.replace("<svg ", '<svg xmlns="' + NS + '" width="640" height="660" '));
    });
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
