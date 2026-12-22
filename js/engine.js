/*
 * Žaidimo variklis: grynos funkcijos be vaizdo, laiko ir atsitiktinumo.
 *
 * run(level, program) grąžina visą vykdymo eigą kaip žingsnių sąrašą.
 * Vaizdas tą sąrašą tik parodo, todėl taisykles galima testuoti atskirai.
 */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});

  var MOVES = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 }
  };
  var STEP_LIMIT = 500;

  function copyBlock(block, edits) {
    var next = {};
    for (var key in block) next[key] = block[key];
    if (block.edit && edits && edits[block.id] !== undefined) next[block.edit] = edits[block.id];
    if (block.body) next.body = E.applyEdits(block.body, edits);
    if (block.other) next.other = E.applyEdits(block.other, edits);
    return next;
  }

  /* Nauja programa su žaidėjo pakeitimais; pradinė lieka nepakeista. */
  E.applyEdits = function (program, edits) {
    return program.map(function (block) { return copyBlock(block, edits); });
  };

  /* Visi blokai iš eilės, įskaitant įdėtus. */
  E.flatten = function (program) {
    return program.reduce(function (all, block) {
      return all.concat([block], block.body ? E.flatten(block.body) : [], block.other ? E.flatten(block.other) : []);
    }, []);
  };

  E.run = function (level, program) {
    var x = level.start.x;
    var y = level.start.y;
    var lamps = level.lamps.map(function (lamp) { return !!lamp.on; });
    var steps = [];
    var endless = false;

    function lampAt(px, py) {
      for (var i = 0; i < level.lamps.length; i++) {
        if (level.lamps[i].x === px && level.lamps[i].y === py) return i;
      }
      return -1;
    }

    /* Ar sąlyga teisinga čia, kur stovi robotas. Tuščiame langelyje niekas nedega. */
    function holds(cond) {
      var at = lampAt(x, y);
      return (at >= 0 && lamps[at]) === (cond === "on");
    }

    function record(kind, block, loops, extra) {
      var step = {
        kind: kind, blockId: block.id, x: x, y: y,
        lamps: lamps.slice(), loops: loops, changed: -1, bumped: false, value: null
      };
      for (var key in extra) step[key] = extra[key];
      steps.push(step);
    }

    function exec(blocks, loops) {
      for (var i = 0; i < blocks.length; i++) {
        if (endless || steps.length >= STEP_LIMIT) return;
        var block = blocks[i];

        if (block.type === "move") {
          var move = MOVES[block.dir];
          var nx = x + move.dx;
          var ny = y + move.dy;
          var bumped = nx < 0 || ny < 0 || nx >= level.size || ny >= level.size;
          var changed = -1;
          if (!bumped) {
            x = nx;
            y = ny;
            var here = lampAt(x, y);
            if (level.autoLight && here >= 0 && !lamps[here]) {
              lamps[here] = true;
              changed = here;
            }
          }
          record("move", block, loops, { bumped: bumped, changed: changed, dir: block.dir });
        } else if (block.type === "toggle") {
          var target = lampAt(x, y);
          if (target >= 0) lamps[target] = !lamps[target];
          record("toggle", block, loops, { changed: target });
        } else if (block.type === "if") {
          var value = holds(block.cond);
          record("check", block, loops, { value: value });
          if (value) exec(block.body, loops);
          else if (block.other) exec(block.other, loops);
        } else if (block.type === "repeat") {
          for (var n = 1; n <= block.times; n++) {
            exec(block.body, loops.concat([{ id: block.id, turn: n, total: block.times }]));
          }
        } else if (block.type === "while") {
          repeatWhile(block, loops);
        }
      }
    }

    /* Jei tikrinant sąlygą trečią kartą viskas lygiai taip pat (vieta ir lemputės), ciklas tikrai begalinis. */
    function repeatWhile(block, loops) {
      var seen = {};
      for (var turn = 1; !endless && steps.length < STEP_LIMIT; turn++) {
        var value = holds(block.cond);
        record("check", block, loops, { value: value });
        if (!value) return;
        var now = [x, y].concat(lamps).join();
        seen[now] = (seen[now] || 0) + 1;
        if (seen[now] === 3) { endless = true; return; }
        exec(block.body, loops.concat([{ id: block.id, turn: turn, total: null }]));
      }
    }

    exec(program, []);

    var lit = lamps.filter(Boolean).length;
    return {
      steps: steps, lamps: lamps, robot: { x: x, y: y },
      lit: lit, total: lamps.length, won: !endless && lit === lamps.length, endless: endless
    };
  };

  /* Pirmas blokas, kurio reikšmė skiriasi nuo sprendimo (užuominai). */
  E.firstMistake = function (level, program) {
    var blocks = E.flatten(program);
    for (var i = 0; i < blocks.length; i++) {
      var right = level.solution[blocks[i].id];
      if (right !== undefined && blocks[i][blocks[i].edit] !== right) return { id: blocks[i].id, index: i };
    }
    return null;
  };

  /* Kaip bloko reikšmė užrašoma Python kalba. */
  var PY_DIR = { up: "aukštyn", down: "žemyn", left: "kairėn", right: "dešinėn" };

  E.pythonValue = function (kind, value) {
    if (kind === "dir") return '"' + PY_DIR[value] + '"';
    if (kind === "cond") return value === "on" ? "dega()" : "not dega()";
    return String(value);
  };

  /* Ta pati programa Python kalba. Kiekviena eilutė: before + value + after.
     edit – bloko savybė, kurią žaidėjas gali keisti (tada value yra keičiama vieta). */
  E.toPython = function (program, depth, loops) {
    var pad = new Array((depth || 0) + 1).join("    ");
    return program.reduce(function (lines, block) {
      var parts =
        block.type === "move" ? ["eik(", E.pythonValue("dir", block.dir), ")"] :
        block.type === "repeat" ? ["for " + "ijk"[loops || 0] + " in range(", E.pythonValue("times", block.times), "):"] :
        block.type === "if" ? ["if ", E.pythonValue("cond", block.cond), ":"] :
        block.type === "while" ? ["while ", E.pythonValue("cond", block.cond), ":"] :
        ["perjunk()", "", ""];
      return lines.concat(
        [{
          blockId: block.id, edit: block.edit || null,
          before: pad + parts[0], value: parts[1], after: parts[2],
          text: pad + parts.join("")
        }],
        block.body ? E.toPython(block.body, (depth || 0) + 1, (loops || 0) + (block.type === "repeat" ? 1 : 0)) : [],
        block.other ? [{ blockId: block.id + "-kitaip", edit: null, before: pad + "else:", value: "", after: "", text: pad + "else:" }] : [],
        block.other ? E.toPython(block.other, (depth || 0) + 1, loops) : []
      );
    }, []);
  };

  /* Snaigės posūkio kampas laipsniais. */
  E.turnAngle = function (rays) { return 360 / rays; };

  /* Šakų poros ant vieno spindulio: at – vieta (0 – centras, 1 – galas), size – ilgis spindulio dalimis.
     length – šakelių ilgis nuo 1 iki 5. Arčiau galo šakelės trumpėja. */
  E.branchPairs = function (count, length) {
    var list = [], first = 0.48 - 0.04 * count, last = 0.79 + 0.01 * count;
    for (var i = 0; i < count; i++) {
      var part = count > 1 ? i / (count - 1) : 0;
      list.push({ at: count > 1 ? first + (last - first) * part : 0.6, size: (0.12 + length * 0.075) * (1 - 0.4 * part) });
    }
    return list;
  };

  /* Daiktavardžio forma po skaičiaus: 1 kartą, 2 kartus, 10 kartų. */
  E.plural = function (n, one, few, many) {
    var tens = n % 100;
    if (n % 10 === 0 || (tens > 10 && tens < 20)) return many;
    return n % 10 === 1 ? one : few;
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
