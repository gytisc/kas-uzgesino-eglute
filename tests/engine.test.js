/*
 * Variklio testai be jokių bibliotekų. Paleisk vienu iš būdų:
 *   – atidaryk tests/index.html naršyklėje;
 *   – node tests/engine.test.js
 */
(function (root) {
  "use strict";
  if (!root.Eglute) {
    if (typeof require === "function") { require("../js/levels.js"); require("../js/engine.js"); }
    else if (typeof load === "function") { load("js/levels.js"); load("js/engine.js"); }
  }
  var E = root.Eglute;
  var results = [];

  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (err) { results.push({ name: name, ok: false, error: err.message }); }
  }
  function equal(actual, expected, what) {
    var a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error((what || "reikšmė") + ": gauta " + a + ", laukta " + b);
  }
  function runWith(level, edits) { return E.run(level, E.applyEdits(level.program, edits)); }

  var L1 = E.levels[0], L2 = E.levels[1], L3 = E.levels[2];

  test("1 lygis su klaida uždega 1 iš 3 ir neįveikiamas", function () {
    var r = runWith(L1, {});
    equal([r.lit, r.total, r.won], [1, 3, false]);
    equal(r.robot, { x: 4, y: 4 }, "roboto vieta");
  });
  test("1 lygis pataisytas įveikiamas", function () {
    equal(runWith(L1, L1.solution).won, true);
  });
  test("1 lygį išsprendžia tik viena rodyklių seka iš 4096", function () {
    var dirs = E.options.dir, ids = Object.keys(L1.solution), wins = [];
    equal(ids.length, 6, "rodyklių skaičius");
    for (var code = 0; code < 4096; code++) {
      var edits = {}, rest = code;
      ids.forEach(function (id) { edits[id] = dirs[rest % 4]; rest = Math.floor(rest / 4); });
      if (runWith(L1, edits).won) wins.push(edits);
    }
    equal(wins, [L1.solution], "laiminčios sekos");
  });

  test("2 lygis su klaida uždega 2 iš 4 ir neįveikiamas", function () {
    var r = runWith(L2, {});
    equal([r.lit, r.total, r.won], [2, 4, false]);
  });
  test("lemputė pati užsidega tik 1 lygyje, kituose ją perjungia komanda", function () {
    equal(E.levels.map(function (level) { return level.autoLight; }), [true, false, false]);
    equal(E.levels.map(function (level) {
      return E.flatten(level.program).some(function (block) { return block.type === "toggle"; });
    }), [false, true, true]);
    E.levels.slice(1).forEach(function (level) {
      E.run(level, level.program).steps.forEach(function (step) {
        if (step.kind === "move") equal(step.changed, -1);
      });
    });
  });
  test("„Jau programuoju“: kiekvieną lygį pataiso lygiai vienas pakeitimas", function () {
    var fixes = E.paths.coder.map(function (level) {
      equal(E.run(level, level.program).won, false);
      equal(E.run(level, E.applyEdits(level.program, level.solution)).won, true);
      var found = [];
      E.flatten(level.program).forEach(function (block) {
        if (!block.edit) return;
        E.options[block.edit].forEach(function (value) {
          var edits = {};
          edits[block.id] = value;
          if (value !== block[block.edit] && E.run(level, E.applyEdits(level.program, edits)).won) found.push(block.id + "=" + value);
        });
      });
      return found.join();
    });
    equal(fixes, ["d2=2", "k4=up", "j2=on"]);
    var grades = [].concat.apply([], E.paths.coder.map(function (l) { return l.lamps.map(function (p) { return p.grade; }); }));
    equal(grades, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
  test("ciklas „kol“: begalinis atpažįstamas, baigtinis baigiasi, netenkinama sąlyga jo nepradeda", function () {
    var level = E.paths.coder[1];
    function go(edits) { return E.run(level, E.applyEdits(level.program, edits)); }
    equal([go({}).endless, go({}).won, go({}).steps.length < 20], [true, false, true]);
    equal([go({ k4: "up" }).endless, go({ k4: "up" }).won], [false, true]);
    equal([go({ k1: "on" }).endless, go({ k1: "on" }).steps.length], [false, 1]);
  });
  test("„jei… kitaip“ vykdo tik vieną šaką, tuščiame langelyje niekas nedega", function () {
    var level = E.paths.coder[2];
    var first = E.run(level, level.program).steps.slice(1, 3).map(function (s) { return [s.kind, s.value, s.blockId]; });
    equal(first, [["move", null, "j3"], ["check", false, "j2"]]);
    equal(E.run(level, level.program).lamps[0], false);
    equal(E.toPython(level.program).map(function (l) { return l.text; }), [
      "for i in range(4):", "    if not dega():", '        eik("aukštyn")', "    else:", "        perjunk()", '        eik("dešinėn")']);
    equal(E.toPython(E.paths.coder[0].program)[1].text, "    for j in range(1):");
  });
  test("2 lygį įveikia tik 4 kartojimai", function () {
    equal(E.options.times.filter(function (n) { return runWith(L2, { c1: n }).won; }), [4]);
    equal(runWith(L2, L2.solution).won, true);
  });

  test("3 lygis pradedamas būsena: nedega, dega, nedega, dega", function () {
    equal(L3.lamps.map(function (l) { return l.on; }), [false, true, false, true]);
  });
  test("3 lygyje su klaida visos lemputės užgęsta", function () {
    var r = runWith(L3, {});
    equal([r.lit, r.total, r.won], [0, 4, false]);
  });
  test("3 lygį įveikia tik sąlyga „nedega“", function () {
    equal(E.options.cond.filter(function (c) { return runWith(L3, { s3: c }).won; }), ["off"]);
  });
  test("3 lygyje užlipus lemputė pati nepersijungia", function () {
    var first = runWith(L3, {}).steps[0];
    equal([first.kind, first.x, first.changed, first.lamps[0]], ["move", 1, -1, false]);
  });

  test("prie krašto robotas lieka vietoje", function () {
    var r = runWith(L1, { z1: "left", z2: "down" });
    equal([r.steps[0].x, r.steps[0].y, r.steps[0].bumped], [0, 4, true]);
    equal([r.steps[1].x, r.steps[1].y, r.steps[1].bumped], [0, 4, true]);
  });
  test("kiekviename lygyje yra viena klaida", function () {
    E.levels.forEach(function (level) {
      var wrong = E.flatten(level.program).filter(function (b) {
        return level.solution[b.id] !== undefined && b[b.edit] !== level.solution[b.id];
      });
      equal(wrong.length, 1, level.id);
    });
  });
  test("vykdymas yra gryna funkcija: duomenys nepakinta, rezultatas tas pats", function () {
    E.levels.forEach(function (level) {
      var before = JSON.stringify(level);
      var a = runWith(level, level.solution), b = runWith(level, level.solution);
      equal(a, b);
      equal(JSON.stringify(level), before, "lygio duomenys");
    });
  });
  test("lygiai uždega 3, 4 ir 4 lemputes, iš viso 11 skirtingų šviesų", function () {
    equal(E.levels.map(function (l) { return l.lamps.length; }), [3, 4, 4]);
    var grades = [].concat.apply([], E.levels.map(function (l) { return l.lamps.map(function (p) { return p.grade; }); }));
    equal(grades, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
  test("užuomina rodo pirmą klaidingą bloką, o pataisius jos nėra", function () {
    equal(E.firstMistake(L1, L1.program), { id: "z4", index: 3 });
    equal(E.firstMistake(L1, E.applyEdits(L1.program, { z2: "up" })), { id: "z2", index: 1 });
    equal(E.firstMistake(L1, E.applyEdits(L1.program, L1.solution)), null);
  });

  test("Python rodinys atitinka blokus ir jų pakeitimus", function () {
    var text = function (level, edits) {
      return E.toPython(E.applyEdits(level.program, edits)).map(function (l) { return l.text; });
    };
    equal(text(L1, {})[3], 'eik("žemyn")');
    equal(text(L1, { z4: "up" })[3], 'eik("aukštyn")');
    equal(text(L2, { c1: 4 }), ["for i in range(4):", '    eik("dešinėn")', '    eik("aukštyn")', "    perjunk()"]);
    equal(text(L3, {}), ["for i in range(4):", '    eik("dešinėn")', "    if dega():", "        perjunk()"]);
    equal(text(L3, { s3: "off" })[2], "    if not dega():");
  });
  test("Python eilutėje keičiama kaip tik ta vieta, kuri keičiama ir bloke", function () {
    var editable = E.levels.map(function (level) {
      return E.toPython(level.program).filter(function (l) { return l.edit; }).map(function (l) { return l.blockId + ":" + l.value; });
    });
    equal(editable, [
      ['z1:"dešinėn"', 'z2:"dešinėn"', 'z3:"aukštyn"', 'z4:"žemyn"', 'z5:"dešinėn"', 'z6:"dešinėn"'], ["c1:2"], ["s3:dega()"]
    ]);
    E.levels.forEach(function (level) {
      E.flatten(level.program).forEach(function (block) {
        if (!block.edit) return;
        E.options[block.edit].forEach(function (value) {
          var edits = {};
          edits[block.id] = value;
          var line = E.toPython(E.applyEdits(level.program, edits)).filter(function (l) { return l.blockId === block.id; })[0];
          equal(line.value, E.pythonValue(block.edit, value));
          equal(line.before + line.value + line.after, line.text);
        });
      });
    });
  });
  test("snaigės kampas ir skaičių formos", function () {
    equal([5, 6, 8, 12].map(E.turnAngle), [72, 60, 45, 30]);
    equal([1, 2, 4, 5, 10, 11, 12, 21].map(function (n) { return E.plural(n, "kartą", "kartus", "kartų"); }),
      ["kartą", "kartus", "kartus", "kartus", "kartų", "kartų", "kartų", "kartą"]);
  });
  test("snaigės šakų poros: skaičius, vieta ir ilgis", function () {
    [1, 2, 3, 4, 5, 6].forEach(function (count) {
      [1, 3, 5].forEach(function (length) {
        var pairs = E.branchPairs(count, length);
        equal(pairs.length, count);
        pairs.forEach(function (pair, i) {
          equal(pair.at > 0.2 && pair.at < 0.9 && pair.size > 0.1, true);
          if (i) equal(pair.at > pairs[i - 1].at && pair.size < pairs[i - 1].size, true);
        });
      });
    });
    equal(E.branchPairs(3, 5)[0].size > E.branchPairs(3, 1)[0].size, true);
  });

  var failed = results.filter(function (r) { return !r.ok; });
  results.forEach(function (r) {
    var line = (r.ok ? "✓ " : "✗ ") + r.name + (r.ok ? "" : " – " + r.error);
    if (typeof console !== "undefined") console.log(line); else print(line);
  });
  var sum = "Pavyko " + (results.length - failed.length) + " iš " + results.length;
  if (typeof console !== "undefined") console.log(sum); else print(sum);
  root.EgluteTests = { results: results, failed: failed.length };
  if (failed.length && typeof process !== "undefined" && process.exit) process.exit(1);
})(typeof globalThis !== "undefined" ? globalThis : this);
