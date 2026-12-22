/* Atvirukas: 1080 × 1350 PNG su eglute, žaidėjo snaige ir sveikinimu. */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});
  var W = 1080, HH = 1350;
  var FONT = 'ui-rounded, "SF Pro Rounded", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

  /* Nedidelis pastovus „atsitiktinumas“, kad žvaigždės ir snaigės nešokinėtų. */
  E.scatter = function (count, seed) {
    var list = [], s = seed;
    function next() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < count; i++) list.push([next(), next(), next()]);
    return list;
  };

  /* clear – [x0, y0, x1, y1] sritis tekstui, kurioje žvaigždžių nėra. */
  E.drawNight = function (ctx, w, h, clear) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#081427");
    sky.addColorStop(1, "#1B4270");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#DCEBFA";
    E.scatter(70, 77).forEach(function (p) {
      var x = p[0] * w, y = p[1] * h * 0.75;
      if (clear && x > clear[0] && y > clear[1] && x < clear[2] && y < clear[3]) return;
      ctx.globalAlpha = 0.25 + p[2] * 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 1 + p[2] * 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  function wrap(ctx, text, width) {
    var lines = [], line = "";
    text.split(" ").forEach(function (word) {
      var next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    });
    return lines.concat(line);
  }
  /* Laužo taip, kad eilutės būtų panašaus ilgio ir paskutinėje neliktų vieno žodžio. */
  function balance(ctx, text, width) {
    var best = wrap(ctx, text, width);
    for (var w = width - 20; w > width / 2; w -= 20) {
      var next = wrap(ctx, text, w);
      if (next.length > best.length) break;
      best = next;
    }
    return best;
  }

  /* options: { solved, flake, name, logo } */
  E.drawCard = function (canvas, options) {
    var t = E.texts.greeting;
    canvas.width = W;
    canvas.height = HH;
    var ctx = canvas.getContext("2d");
    E.drawNight(ctx, W, 960, [560, 110, 1040, 690]);

    var small = { rays: options.flake.rays, branch: options.flake.branch, color: options.flake.color };
    ctx.globalAlpha = 0.5;
    [[90, 120, 34], [500, 90, 24], [1010, 770, 32], [650, 755, 28], [70, 560, 26], [545, 300, 20]].forEach(function (p) {
      E.drawFlake(ctx, small, p[0], p[1], p[2]);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#EAF2FA";
    ctx.beginPath();
    ctx.moveTo(0, 890);
    ctx.quadraticCurveTo(300, 800, 640, 868);
    ctx.quadraticCurveTo(880, 912, 1080, 850);
    ctx.lineTo(1080, HH);
    ctx.lineTo(0, HH);
    ctx.fill();

    var lights = [];
    for (var i = 0; i < 12; i++) lights.push(true);
    E.drawTree(ctx, 62, 48, 3.1, lights);

    E.drawFlake(ctx, options.flake, 795, 345, 215);
    if (options.name) {
      ctx.fillStyle = "#F4FAFF";
      ctx.textAlign = "center";
      var label = E.fill(E.texts.madeBy, { name: options.name });
      var size = 36;
      do { ctx.font = "600 " + size + "px " + FONT; size -= 2; }
      while (size > 18 && ctx.measureText(label).width > 480);
      ctx.fillText(label, 795, 652);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#0D2340";
    ctx.font = "800 100px " + FONT;
    ctx.fillText(t.headline, 78, 1010);
    ctx.font = "500 37px " + FONT;
    var y = 1076;
    [options.solved ? t.solved : t.plain, t.wish].forEach(function (part) {
      balance(ctx, part, 924).forEach(function (line) { ctx.fillText(line, 80, y); y += 49; });
    });
    ctx.font = "700 32px " + FONT;
    ctx.fillStyle = "#1C4F7C";
    ctx.fillText(t.from, 80, 1290);

    /* 12 klasių spalvų juosta */
    E.colors.forEach(function (color, i) {
      ctx.fillStyle = color;
      ctx.fillRect(i * W / 12, HH - 16, W / 12 + 1, 16);
    });
    if (options.logo) {
      var ratio = Math.min(236 / options.logo.naturalWidth, 84 / options.logo.naturalHeight);
      var lw = options.logo.naturalWidth * ratio, lh = options.logo.naturalHeight * ratio;
      ctx.drawImage(options.logo, W - 78 - lw, 1278 - lh / 2, lw, lh);
    }
  };

  E.cardBlob = function (canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error("toBlob")); }, "image/png");
    });
  };
  E.font = FONT;
})(typeof globalThis !== "undefined" ? globalThis : this);
