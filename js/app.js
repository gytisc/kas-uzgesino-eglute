/* Žaidimo eiga: ekranai, blokai, programos paleidimas, snaigė ir atvirukas. */
(function (root) {
  "use strict";
  var E = root.Eglute;
  var T = E.texts;
  var C = E.config;
  function $(id) { return document.getElementById(id); }
  function make(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  var calm = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var STEP = 470;
  var FASTEST = 300;   // ilgesnės programos vykdomos sparčiau, bet ne sparčiau nei tiek

  var state = {
    screen: "start",
    path: "basic",      // "basic" arba "coder" („Jau programuoju“)
    level: 0,
    edits: {},
    fails: 0,
    busy: false,
    solved: false,      // ar šis lygis jau įveiktas
    showsResult: false, // ar laukas dar rodo nepavykusio bandymo rezultatą
    skipped: false,     // ar praleistas bent vienas lygis arba visas žaidimas
    view: "blocks",
    lights: []
  };
  for (var i = 0; i < 12; i++) state.lights.push(false);

  var tree = E.createTree($("tree"));
  var field = null;

  /* Garsas ir atvirukas yra priedai: jei jų failai neįsikėlė, žaidimas vis tiek veikia. */
  function play(name, value) { if (E.sound) E.sound.play(name, value); }

  /* ---------- Laikmačiai ---------- */
  /* Pakeitus ekraną visi suplanuoti veiksmai atšaukiami. */
  var timers = [];
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function cancelAll() { timers.forEach(clearTimeout); timers = []; }

  /* ---------- Ekranai ---------- */
  function show(screen) {
    cancelAll();
    closePicker();
    state.busy = false;
    state.screen = screen;
    $("app").dataset.screen = screen;
    ["start", "game", "final"].forEach(function (id) { $(id).hidden = id !== screen; });
    $("progress").textContent = "";
    root.scrollTo(0, 0);
  }

  function setLights(change) {
    change(state.lights);
    tree.set(state.lights);
  }

  function goStart() {
    show("start");
    state.skipped = false;
    setLights(function (l) { l.fill(false); });
    $("title").focus({ preventScroll: true });
  }

  /* ---------- Lygis ---------- */
  function levels() { return E.paths[state.path]; }
  function level() { return levels()[state.level]; }
  function words() { return T.levels[level().id]; }
  function program() { return E.applyEdits(level().program, state.edits); }

  function startPath(path, view) {
    state.path = path;
    state.view = view;
    $("app").dataset.path = path;
    openLevel(0);
  }

  function openLevel(index) {
    show("game");
    state.level = index;
    state.edits = {};
    state.fails = 0;
    state.solved = false;
    state.showsResult = false;
    setLights(function (l) {
      for (var i = level().lamps[0].grade - 1; i < 12; i++) l[i] = false;
    });
    field = E.createField($("field"), level());
    field.home();
    resetLamps();
    var title = E.fill(T.progress, { n: index + 1 });
    $("progress").textContent = title;
    $("levelTitle").textContent = title;
    say(words().intro, "ok");
    renderCode();
    renderActions();
    $("run").focus({ preventScroll: true });
  }

  /* Lauko lemputės ir jų poros eglutėje visada rodo tą pačią būseną. */
  function setLamps(list) {
    field.setLamps(list);
    setLights(function (l) {
      level().lamps.forEach(function (lamp, i) { l[lamp.grade - 1] = !!list[i]; });
    });
  }
  /* Po nesėkmės laukas rodo rezultatą, kol žaidėjas ko nors imasi. Tada viskas grįžta į pradžią. */
  function backToStart() {
    if (!state.showsResult) return;
    state.showsResult = false;
    field.home();
    resetLamps();
  }
  function resetLamps() { setLamps(level().lamps.map(function (lamp) { return lamp.on; })); }

  /* say(tekstas, nuotaika, paryškintas sakinys, tekstas tik ekrano skaitytuvui) */
  function say(text, mood, strong, quiet) {
    $("bitas").innerHTML = E.bitasSvg(mood);
    var box = $("say");
    box.textContent = "";
    box.appendChild(make("span", "", text));
    if (strong) box.appendChild(make("strong", "", strong));
    if (quiet) box.appendChild(make("span", "sr", " " + quiet));
  }

  /* ---------- Programos rodymas ---------- */
  var ARROWS = {
    up: "M12 20V4.500M5 11.500l7-7 7 7",
    down: "M12 4v15.500M5 12.500l7 7 7-7",
    left: "M20 12H4.500M11.500 5l-7 7 7 7",
    right: "M4 12h15.500M12.500 5l7 7-7 7"
  };
  function arrowIcon(dir) {
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + ARROWS[dir] + '"/></svg>';
  }
  function valueText(kind, value) {
    return kind === "dir" ? T.dirs[value] : kind === "cond" ? T.conds[value] : String(value);
  }
  function timesWord(n) { return E.plural(n, T.timesForms[0], T.timesForms[1], T.timesForms[2]); }

  function editable(node, block, n) {
    node.type = "button";
    node.dataset.edit = block.id;
    node.setAttribute("aria-haspopup", "true");
    node.setAttribute("aria-expanded", "false");
    var label = state.path === "coder" ? { dir: "go", cond: "here" }[block.edit] || block.edit : block.edit;
    node.setAttribute("aria-label", E.fill(T.blockLabel[label], { n: n, value: valueText(block.edit, block[block.edit]) }));
    node.addEventListener("click", function () { togglePicker(node, block); });
    return node;
  }

  function blockNode(block, n) {
    var node, head;
    if (block.type === "move" && block.edit && n === undefined) {
      node = editable(make("button", "slot go"), block);
      node.innerHTML = arrowIcon(block.dir);
    } else if (block.type === "move" && block.edit) {
      node = editable(make("button", "arrow"), block, n);
      node.innerHTML = arrowIcon(block.dir);
      node.appendChild(make("small", "", n));
    } else if (block.type === "move") {
      node = make("div", "cmd");
      node.innerHTML = arrowIcon(block.dir);
      node.appendChild(make("span", "", T.dirs[block.dir]));
    } else if (block.type === "toggle") {
      node = make("div", "cmd toggle", T.toggle);
    } else {
      var isLoop = block.type === "repeat";
      node = make("div", block.type === "if" ? "cond" : "loop");
      head = make("div", "head");
      head.appendChild(make("span", "", isLoop ? T.repeat : block.type === "while" ? T.whileHere : block.other ? T.ifHere : T.ifLamp));
      var value = isLoop ? String(block.times) : T.conds[block.cond];
      head.appendChild(block.edit ? editable(make("button", "slot", value), block) : make("span", "", value));
      if (isLoop) head.appendChild(make("span", "", timesWord(block.times)));
      head.appendChild(make("span", "badge"));
      node.appendChild(head);
      node.appendChild(bodyNode(block.body, block.other && T.then));
      if (block.other) node.appendChild(bodyNode(block.other, T.otherwise));
    }
    node.dataset.block = block.id;
    return node;
  }

  function bodyNode(blocks, label) {
    var body = make("div", "body");
    if (label) body.appendChild(make("span", "branch", label));
    blocks.forEach(function (child) { body.appendChild(blockNode(child)); });
    return body;
  }

  /* Spalvina kodo gabalėlį ir įdeda jį į duotą elementą. */
  function paintPython(node, code) {
    code.split(/(".*?"|\b(?:for|in|if|not|while|else)\b|\d+)/).forEach(function (part) {
      if (!part) return;
      var cls = part[0] === '"' ? "s" : /^\d+$/.test(part) ? "n" : /^(for|in|if|not|while|else)$/.test(part) ? "k" : "";
      node.appendChild(cls ? make("span", cls, part) : document.createTextNode(part));
    });
    return node;
  }

  /* Python rodinys: tos pačios reikšmės keičiamos tiesiai kode. */
  function pythonNode(prog) {
    var blocks = {};
    E.flatten(prog).forEach(function (block) { blocks[block.id] = block; });
    var box = make("div", "py");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", T.python);
    E.toPython(prog).forEach(function (line, i) {
      var row = make("div", "ln" + (line.edit ? " can-edit" : ""));
      row.dataset.block = line.blockId;
      var number = make("span", "no", i + 1);
      number.setAttribute("aria-hidden", "true");
      row.appendChild(number);
      var code = make("code");
      paintPython(code, line.before);
      if (line.edit) {
        var slot = editable(make("button", "py-slot"), blocks[line.blockId], i + 1);
        slot.setAttribute("aria-label", E.fill(T.codeLabel, { code: line.value, label: slot.getAttribute("aria-label") }));
        code.appendChild(paintPython(slot, line.value));
      } else {
        paintPython(code, line.value);
      }
      paintPython(code, line.after);
      row.appendChild(code);
      box.appendChild(row);
    });
    return box;
  }

  function renderCode() {
    closePicker();
    var box = $("code");
    var prog = program();
    box.textContent = "";
    if (state.view === "python") {
      box.appendChild(pythonNode(prog));
    } else if (prog[0].type === "move") {
      var row = make("div", "seq");
      prog.forEach(function (block, i) { row.appendChild(blockNode(block, i + 1)); });
      box.appendChild(row);
    } else {
      prog.forEach(function (block) { box.appendChild(blockNode(block)); });
    }
    $("tabBlocks").setAttribute("aria-pressed", String(state.view === "blocks"));
    $("tabPython").setAttribute("aria-pressed", String(state.view === "python"));
    box.classList.toggle("locked", state.busy || state.solved);
  }

  function setView(view) { state.view = view; renderCode(); if (state.busy) markStep(state.step); }

  /* ---------- Reikšmės pasirinkimas ---------- */
  var picker = null;
  function closePicker(back) {
    if (!picker) return;
    var open = picker;
    picker = null;
    open.node.remove();
    open.from.setAttribute("aria-expanded", "false");
    if (back) open.from.focus();
  }

  function togglePicker(from, block) {
    if (state.busy || state.solved) return;
    var same = picker && picker.from === from;
    closePicker();
    if (same) return;
    backToStart();

    var kind = block.edit;
    var python = state.view === "python";
    var node = make("div", "picker" + (python ? " py-pick pick-" + kind : ""));
    node.setAttribute("role", "group");
    node.setAttribute("aria-label", T.pick[kind]);
    E.options[kind].forEach(function (value) {
      var b = make("button");
      b.type = "button";
      b.dataset.value = value;
      if (python) paintPython(b.appendChild(make("code")), E.pythonValue(kind, value));
      else if (kind === "dir") { b.innerHTML = arrowIcon(value); b.setAttribute("aria-label", T.dirs[value]); }
      else b.textContent = valueText(kind, value);
      b.setAttribute("aria-pressed", String(block[kind] === value));
      b.addEventListener("click", function () { choose(block, value); });
      node.appendChild(b);
    });
    node.addEventListener("keydown", function (e) {
      var list = [].slice.call(node.children);
      var at = list.indexOf(document.activeElement);
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); list[(at + step + list.length) % list.length].focus(); }
      if (e.key === "Escape") { e.stopPropagation(); closePicker(true); }
    });
    node.addEventListener("focusout", function (e) {
      if (picker && picker.node === node && e.relatedTarget && !node.contains(e.relatedTarget) && e.relatedTarget !== from) closePicker();
    });

    /* Virš paliesto bloko, bet neišlendant už lauko kraštų. */
    var box = $("code");
    box.appendChild(node);
    var b0 = box.getBoundingClientRect(), f = from.getBoundingClientRect(), w = node.offsetWidth;
    node.style.left = Math.max(0, Math.min(b0.width - w, f.left - b0.left + f.width / 2 - w / 2)) + "px";
    node.style.top = f.top - b0.top - node.offsetHeight - 8 + "px";
    picker = { node: node, from: from };
    from.setAttribute("aria-expanded", "true");
    (node.querySelector('[aria-pressed="true"]') || node.firstChild).focus({ preventScroll: true });
  }

  function choose(block, value) {
    state.edits[block.id] = value;
    play("pick");
    renderCode();
    var again = $("code").querySelector('[data-edit="' + block.id + '"]');
    if (again) again.focus({ preventScroll: true });
  }

  /* ---------- Paleidimas ---------- */
  function markStep(step) {
    [].forEach.call($("code").querySelectorAll(".on"), function (n) { n.classList.remove("on"); });
    [].forEach.call($("code").querySelectorAll(".badge"), function (n) { n.classList.remove("show"); });
    if (!step) return;
    var node = $("code").querySelector('[data-block="' + step.blockId + '"]');
    if (node) node.classList.add("on");
    step.loops.forEach(function (loop) {
      var badge = $("code").querySelector('[data-block="' + loop.id + '"] > .head > .badge');
      if (badge) { badge.textContent = E.fill(loop.total ? T.turn : T.turnOnly, { n: loop.turn, total: loop.total }); badge.classList.add("show"); }
    });
    if (step.kind === "check" && node) {
      var answer = node.querySelector(":scope > .head > .badge");
      if (answer) { answer.textContent = step.value ? T.yes : T.no; answer.classList.add("show"); }
    }
  }

  function run() {
    if (state.busy) return;
    if (state.solved) return next();
    closePicker();
    state.busy = true;
    $("code").classList.add("locked");
    renderActions();
    say(T.runningSay, "ok");
    state.showsResult = false;
    field.clearTrail();
    field.home();
    resetLamps();

    var result = E.run(level(), program());
    var steps = result.steps;
    var pace = Math.max(FASTEST, Math.min(STEP, 8000 / steps.length));
    steps.forEach(function (step, i) { later(350 + i * pace, function () { playStep(step); }); });
    later(350 + steps.length * pace + 200, function () { finish(result); });
  }

  function playStep(step) {
    state.step = step;
    markStep(step);
    if (step.kind === "move") {
      field.move(step);
      play(step.bumped ? "bump" : "step");
    }
    var changed = step.changed;
    if (changed < 0) return;
    later(step.kind === "move" && !calm.matches ? 230 : 0, function () {
      setLamps(step.lamps);
      if (step.lamps[changed]) play("lamp", level().lamps[changed].grade);
      else play("off");
    });
  }

  /* Kuris Bito sakinys tinka tam, kas iš tikrųjų įvyko. */
  function failText(w, result) {
    var bump = result.steps.map(function (step) { return step.bumped; }).indexOf(true);
    var wentOut = level().lamps.some(function (lamp, i) { return lamp.on && !result.lamps[i]; });
    var text = result.endless && w.endless || wentOut && w.wentOut || bump >= 0 && w.bumped || w.fail;
    return E.fill(text, { lit: result.lit, total: result.total, n: bump + 1 });
  }

  function finish(result) {
    var w = words();
    var detail = E.fill(T.robotEnd, { x: result.robot.x + 1, y: result.robot.y + 1 });
    markStep(null);
    state.step = null;

    if (result.won) {
      state.busy = false;
      state.solved = true;
      say(w.thanks, "happy", w.learned, detail);
      play("win");
      renderActions();
      return;
    }

    state.fails++;
    state.showsResult = true;
    var text = failText(w, result);
    if (state.fails === 1) text += " " + w.firstFail;
    if (state.fails === 2) detail += " " + T.hintReady;
    if (state.fails === 3) detail += " " + T.skipReady;
    say(text, "oops", "", detail);
    play("fail");
    later(700, function () {
      state.busy = false;
      $("code").classList.remove("locked");
      renderActions();
      if (state.fails === 1) wink("[data-edit]");
    });
  }

  function wink(selector) {
    [].forEach.call($("code").querySelectorAll(selector), function (n) {
      n.classList.remove("wink");
      void n.offsetWidth;
      n.classList.add("wink");
    });
  }

  function renderActions() {
    var btn = $("run");
    btn.textContent = state.busy ? T.running : !state.solved ? T.run : state.level < levels().length - 1 ? T.next : T.lightStar;
    btn.setAttribute("aria-disabled", String(state.busy));
    $("hint").hidden = state.solved || state.fails < 2;
    $("skip").hidden = state.solved || state.fails < 3;
    $("hint").setAttribute("aria-disabled", String(state.busy));
    $("skip").setAttribute("aria-disabled", String(state.busy));
  }

  function giveHint() {
    if (state.busy) return;
    var mistake = E.firstMistake(level(), program());
    backToStart();
    if (!mistake) return say(T.looksRight, "happy");
    say(E.fill(words().hint, { n: mistake.index + 1 }), "ok");
    wink('[data-edit="' + mistake.id + '"]');
  }

  function next() {
    if (state.level < levels().length - 1) openLevel(state.level + 1);
    else openFinal();
  }

  function skip() {
    if (state.busy) return;
    state.skipped = true;
    setLights(function (l) { level().lamps.forEach(function (lamp) { l[lamp.grade - 1] = true; }); });
    next();
  }

  /* ---------- Finalas ---------- */
  function openFinal() {
    show("final");
    $("greet1").textContent = state.skipped ? T.greeting.plain : T.greeting.solved;
    if (E.drawCard) {
      drawFlake(false);
      updateCard();
    }
    $("greet").focus({ preventScroll: true });
    if (calm.matches) return setLights(function (l) { l.fill(true); });

    var wait = 250;
    for (var i = 0; i < 11; i++) {
      if (state.lights[i]) continue;
      (function (n) { later(wait, function () { setLights(function (l) { l[n] = true; }); }); })(i);
      wait += 60;
    }
    later(wait + 350, function () {
      setLights(function (l) { l.fill(true); });
      play("star");
      flurry();
    });
  }

  /* ---------- Snaigė ---------- */
  var flake = { rays: 6, pairs: 3, branch: 3, width: 3, color: T.colors[0].hex, colorName: T.colors[0].name };
  var flakeTimer = null;

  function showFlakeValues() {
    var names = { branch: T.branchNames[flake.branch - 1], width: T.widthNames[flake.width - 1] };
    $("raysOut").textContent = flake.rays;
    $("pairsOut").textContent = flake.pairs + " " + E.plural(flake.pairs, T.pairsForms[0], T.pairsForms[1], T.pairsForms[2]);
    $("pairs").setAttribute("aria-valuetext", $("pairsOut").textContent);
    ["branch", "width"].forEach(function (id) {
      $(id + "Out").textContent = names[id];
      $(id).setAttribute("aria-valuetext", names[id]);
    });
    $("colorOut").textContent = flake.colorName;
    $("flake").setAttribute("aria-label", E.fill(T.flakeLabel, {
      rays: flake.rays, pairs: flake.pairs, branch: names.branch, width: names.width, color: flake.colorName
    }));
  }

  /* Tas pats algoritmas blokais: linijos storis, tada ciklas. Grąžina ciklo skaitiklį. */
  function showFlakeCode() {
    var angle = E.turnAngle(flake.rays);
    var exact = Math.round(angle * 10) === angle * 10;
    var shown = String(Math.round(angle * 10) / 10).replace(".", ",");
    function cmd(text, value) {
      var node = make("div", "cmd", text);
      node.appendChild(make("span", "num", value));
      return node;
    }
    var head = make("div", "head", T.repeat);
    head.appendChild(make("span", "num", flake.rays));
    head.appendChild(make("span", "", timesWord(flake.rays)));
    var badge = make("span", "badge");
    head.appendChild(badge);
    var body = make("div", "body");
    body.appendChild(cmd(T.drawRay, flake.pairs));
    body.appendChild(cmd(T.turnBy, "360° / " + flake.rays + (exact ? " = " : " ≈ ") + shown + "°"));
    var loop = make("div", "loop");
    loop.appendChild(head);
    loop.appendChild(body);
    $("flakeCode").textContent = "";
    $("flakeCode").appendChild(cmd(T.setWidth, T.widthNames[flake.width - 1]));
    $("flakeCode").appendChild(loop);
    return badge;
  }

  function drawFlake(animate) {
    var canvas = $("flake");
    var ctx = canvas.getContext("2d");
    showFlakeValues();
    var badge = showFlakeCode();
    clearInterval(flakeTimer);
    function paint(count) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      E.drawFlake(ctx, flake, canvas.width / 2, canvas.height / 2, canvas.width * 0.42, count);
    }
    if (!animate || calm.matches) return paint(flake.rays);
    var n = 0;
    badge.classList.add("show");
    function tick() {
      n++;
      paint(n);
      badge.textContent = E.fill(T.turn, { n: n, total: flake.rays });
      if (n >= flake.rays) {
        clearInterval(flakeTimer);
        flakeTimer = setTimeout(function () { badge.classList.remove("show"); }, 700);
      }
    }
    tick();
    flakeTimer = setInterval(tick, 90);
  }

  /* Kelios žaidėjo snaigės trumpam nusileidžia per ekraną. */
  function flurry() {
    var box = $("flurry");
    box.textContent = "";
    if (calm.matches || !E.scatter) return;
    var c = document.createElement("canvas");
    c.width = c.height = 96;
    E.drawFlake(c.getContext("2d"), flake, 48, 48, 42);
    var src = c.toDataURL();
    E.scatter(12, 11 + flake.rays * 7 + flake.branch).forEach(function (p, i) {
      var img = new Image();
      var size = 18 + p[2] * 26;
      img.alt = "";
      img.src = src;
      img.width = img.height = size;
      img.style.left = (i + p[0]) / 12 * 100 + "%";
      img.style.setProperty("--dx", (p[1] - 0.5) * 120 + "px");
      img.style.animationDuration = 2.6 + p[1] * 1.6 + "s";
      img.style.animationDelay = p[2] * 0.5 + "s";
      img.addEventListener("animationend", function () { img.remove(); });
      box.appendChild(img);
    });
  }

  var changeTimer = null;
  function flakeChanged() {
    drawFlake(true);
    clearTimeout(changeTimer);
    changeTimer = setTimeout(updateCard, 250);
  }

  /* ---------- Atvirukas ---------- */
  var cardCanvas = document.createElement("canvas");
  var cardUrl = null;
  var logoImage = null;

  function updateCard() {
    E.drawCard(cardCanvas, { solved: !state.skipped, flake: flake, name: $("name").value.trim(), logo: logoImage });
    return E.cardBlob(cardCanvas).catch(function (err) {
      /* Atidarius failą be serverio naršyklė gali neleisti naudoti logotipo – tada piešiame be jo. */
      if (!logoImage) throw err;
      logoImage = null;
      cardCanvas = document.createElement("canvas");
      E.drawCard(cardCanvas, { solved: !state.skipped, flake: flake, name: $("name").value.trim() });
      return E.cardBlob(cardCanvas);
    }).then(function (blob) {
      var old = cardUrl;
      cardUrl = URL.createObjectURL(blob);
      $("cardImg").src = cardUrl;
      if (old) setTimeout(function () { URL.revokeObjectURL(old); }, 2000);
      return cardUrl;
    });
  }

  function saveCard() {
    clearTimeout(changeTimer);
    updateCard().then(function (url) {
      var a = document.createElement("a");
      a.href = url;
      a.download = C.cardFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
      $("shareSay").textContent = T.saved;
    }).catch(function () { $("shareSay").textContent = T.saveFailed; });
  }

  /* Į nuorodą nepatenka nei vardas, nei jokie kiti parametrai. */
  function shareLink() { return C.shareUrl || root.location.href.split(/[?#]/)[0]; }

  function copyLink() {
    var url = shareLink();
    var box = $("shareUrl");
    function manual() {
      box.hidden = false;
      box.value = url;
      box.focus();
      box.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      if (ok) { box.hidden = true; $("share").focus(); }
      $("shareSay").textContent = ok ? T.copied : T.copyManual;
    }
    if (!root.navigator.clipboard || !root.navigator.clipboard.writeText) return manual();
    root.navigator.clipboard.writeText(url).then(function () {
      box.hidden = true;
      $("shareSay").textContent = T.copied;
    }, manual);
  }

  function share() {
    $("shareSay").textContent = "";
    if (!root.navigator.share) return copyLink();
    root.navigator.share({ title: T.title, text: T.shareText, url: shareLink() }).catch(function (err) {
      if (err && err.name === "AbortError") return;
      copyLink();
    });
  }

  /* ---------- Paruošimas ---------- */
  function fillTexts() {
    var map = {
      title: T.title, story: T.story, play: T.play, playCoder: T.playCoder, onlyGreeting: T.onlyGreeting,
      tabBlocks: T.blocks, tabPython: T.python, hint: T.hint, skip: T.skip,
      greet2: T.greeting.wish, headline: T.greeting.headline, greetFrom: T.greeting.from,
      toDesk: T.toDesk, flakeTitle: T.flakeTitle, raysLabel: T.rays, pairsLabel: T.pairs, branchLabel: T.branch, widthLabel: T.width, colorLabel: T.color, formula: T.formula,
      cardTitle: T.cardTitle, nameLabel: T.name, nameNote: T.nameNote, save: T.save, share: T.share, more: T.more, again: T.again
    };
    for (var id in map) $(id).textContent = map[id];
    $("sound").setAttribute("aria-label", T.sound);
    $("sound").title = T.sound;
    $("program").setAttribute("aria-label", T.program);
    $("cardImg").alt = T.cardAlt;
    $("shareUrl").setAttribute("aria-label", T.copyManual);
    $("more").href = C.programsUrl;
    $("startBitas").innerHTML = E.bitasSvg("ok");
    $("startRobot").innerHTML = E.robotIcon;

    if (C.logo) {
      var img = new Image();
      img.alt = T.greeting.from;
      img.onerror = function () {
        $("logo").classList.remove("plate");
        $("logo").textContent = C.logoText;
      };
      img.src = C.logo;
      $("logo").classList.add("plate");
      $("logo").appendChild(img);
    } else {
      $("logo").textContent = C.logoText;
    }
    if (C.cardLogo || C.logo) {
      var forCard = new Image();
      forCard.onload = function () {
        if (!forCard.naturalWidth) return;
        logoImage = forCard;
        if (state.screen === "final") updateCard();
      };
      forCard.src = C.cardLogo || C.logo;
    }
  }

  function setupFlake() {
    ["rays", "pairs", "branch", "width"].forEach(function (id) {
      $(id).value = flake[id];
      $(id).addEventListener("input", function () {
        flake[id] = Number(this.value);
        flakeChanged();
      });
      $(id).addEventListener("change", flurry);
    });
    T.colors.forEach(function (color, i) {
      var label = make("label");
      var input = make("input");
      input.type = "radio";
      input.name = "flake-color";
      input.value = color.id;
      input.checked = i === 0;
      input.setAttribute("aria-label", color.name);
      input.addEventListener("change", function () {
        flake.color = color.hex;
        flake.colorName = color.name;
        flakeChanged();
        flurry();
      });
      var dot = make("i");
      dot.style.setProperty("--c", color.hex);
      label.appendChild(input);
      label.appendChild(dot);
      $("swatches").appendChild(label);
    });
  }

  function setupEvents() {
    $("play").addEventListener("click", function () { startPath("basic", "blocks"); });
    $("playCoder").addEventListener("click", function () { startPath("coder", "python"); });
    $("onlyGreeting").addEventListener("click", function () { state.skipped = true; openFinal(); });
    $("run").addEventListener("click", run);
    $("hint").addEventListener("click", giveHint);
    $("skip").addEventListener("click", skip);
    $("tabBlocks").addEventListener("click", function () { setView("blocks"); });
    $("tabPython").addEventListener("click", function () { setView("python"); });
    $("sound").addEventListener("click", function () { this.setAttribute("aria-pressed", String(E.sound.toggle())); });
    $("toDesk").addEventListener("click", function () {
      $("flakeTitle").focus({ preventScroll: true });
      $("flakeTitle").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
    });
    $("save").addEventListener("click", saveCard);
    $("share").addEventListener("click", share);
    $("again").addEventListener("click", goStart);
    $("name").addEventListener("input", function () {
      clearTimeout(changeTimer);
      changeTimer = setTimeout(updateCard, 350);
    });
    document.addEventListener("pointerdown", function (e) {
      if (picker && !picker.node.contains(e.target) && !picker.from.contains(e.target)) closePicker();
    });
    root.addEventListener("resize", function () { closePicker(); });
  }

  fillTexts();
  setupFlake();
  setupEvents();
  $("sound").hidden = !E.sound;
  document.querySelector(".desk").hidden = $("toDesk").hidden = !E.drawCard;
  tree.set(state.lights);
  $("app").hidden = false;
})(typeof globalThis !== "undefined" ? globalThis : this);
