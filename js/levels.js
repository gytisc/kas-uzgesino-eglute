/*
 * Lygių duomenys. Čia nėra jokios logikos: variklis (engine.js) juos tik skaito.
 *
 * Laukas: (0, 0) yra viršuje kairėje, x auga dešinėn, y auga žemyn.
 * edit     – kurią bloko savybę žaidėjas gali keisti: "dir", "times" arba "cond".
 * solution – teisingos keičiamų blokų reikšmės (naudoja užuomina ir testai).
 * grade    – kurią eglutės šviesą (1–11) atitinka lemputė.
 * other    – „jei“ bloko dalis „kitaip“.
 * autoLight – true: robotas uždega lemputę užvažiavęs (tai pasako 1 lygio įžanga);
 *             false: lemputę perjungia tik komanda „perjungti“.
 */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});

  E.levels = [
    {
      id: "seka",
      size: 5,
      start: { x: 0, y: 4 },
      autoLight: true,
      lamps: [
        { x: 2, y: 4, on: false, grade: 1 },
        { x: 2, y: 2, on: false, grade: 2 },
        { x: 4, y: 2, on: false, grade: 3 }
      ],
      program: [
        { id: "z1", type: "move", dir: "right", edit: "dir" },
        { id: "z2", type: "move", dir: "right", edit: "dir" },
        { id: "z3", type: "move", dir: "up", edit: "dir" },
        { id: "z4", type: "move", dir: "down", edit: "dir" },
        { id: "z5", type: "move", dir: "right", edit: "dir" },
        { id: "z6", type: "move", dir: "right", edit: "dir" }
      ],
      solution: { z1: "right", z2: "right", z3: "up", z4: "up", z5: "right", z6: "right" }
    },
    {
      id: "ciklas",
      size: 5,
      start: { x: 0, y: 4 },
      autoLight: false,
      lamps: [
        { x: 1, y: 3, on: false, grade: 4 },
        { x: 2, y: 2, on: false, grade: 5 },
        { x: 3, y: 1, on: false, grade: 6 },
        { x: 4, y: 0, on: false, grade: 7 }
      ],
      program: [
        {
          id: "c1", type: "repeat", times: 2, edit: "times",
          body: [
            { id: "c2", type: "move", dir: "right" },
            { id: "c3", type: "move", dir: "up" },
            { id: "c4", type: "toggle" }
          ]
        }
      ],
      solution: { c1: 4 }
    },
    {
      id: "salyga",
      size: 5,
      start: { x: 0, y: 2 },
      autoLight: false,
      lamps: [
        { x: 1, y: 2, on: false, grade: 8 },
        { x: 2, y: 2, on: true, grade: 9 },
        { x: 3, y: 2, on: false, grade: 10 },
        { x: 4, y: 2, on: true, grade: 11 }
      ],
      program: [
        {
          id: "s1", type: "repeat", times: 4,
          body: [
            { id: "s2", type: "move", dir: "right" },
            {
              id: "s3", type: "if", cond: "on", edit: "cond",
              body: [{ id: "s4", type: "toggle" }]
            }
          ]
        }
      ],
      solution: { s3: "off" }
    }
  ];

  /* Kelias „Jau programuoju“: tos pačios 11 lempučių, sudėtingesnės programos. */
  var coder = [
    {
      id: "ciklaiCikle",
      size: 5,
      start: { x: 0, y: 4 },
      autoLight: false,
      lamps: [
        { x: 1, y: 4, on: false, grade: 1 },
        { x: 2, y: 4, on: false, grade: 2 },
        { x: 3, y: 3, on: false, grade: 3 },
        { x: 4, y: 3, on: false, grade: 4 }
      ],
      program: [
        {
          id: "d1", type: "repeat", times: 2, edit: "times",
          body: [
            {
              id: "d2", type: "repeat", times: 1, edit: "times",
              body: [
                { id: "d3", type: "move", dir: "right" },
                { id: "d4", type: "toggle" }
              ]
            },
            { id: "d5", type: "move", dir: "up" }
          ]
        }
      ],
      solution: { d1: 2, d2: 2 }
    },
    {
      id: "kol",
      size: 5,
      start: { x: 0, y: 4 },
      autoLight: false,
      lamps: [
        { x: 1, y: 3, on: false, grade: 5 },
        { x: 2, y: 2, on: false, grade: 6 },
        { x: 3, y: 1, on: true, grade: 7 }
      ],
      program: [
        {
          id: "k1", type: "while", cond: "off", edit: "cond",
          body: [
            { id: "k2", type: "toggle" },
            { id: "k3", type: "move", dir: "right", edit: "dir" },
            { id: "k4", type: "move", dir: "left", edit: "dir" }
          ]
        }
      ],
      solution: { k1: "off", k3: "right", k4: "up" }
    },
    {
      id: "kitaip",
      size: 5,
      start: { x: 0, y: 4 },
      autoLight: false,
      lamps: [
        { x: 0, y: 3, on: true, grade: 8 },
        { x: 1, y: 4, on: false, grade: 9 },
        { x: 2, y: 4, on: true, grade: 10 },
        { x: 2, y: 3, on: false, grade: 11 }
      ],
      program: [
        {
          id: "j1", type: "repeat", times: 4,
          body: [
            {
              id: "j2", type: "if", cond: "off", edit: "cond",
              body: [{ id: "j3", type: "move", dir: "up", edit: "dir" }],
              other: [
                { id: "j4", type: "toggle" },
                { id: "j5", type: "move", dir: "right", edit: "dir" }
              ]
            }
          ]
        }
      ],
      solution: { j2: "on", j3: "up", j5: "right" }
    }
  ];

  E.paths = { basic: E.levels, coder: coder };

  /* Reikšmės, kurias galima pasirinkti palietus bloką. */
  E.options = {
    dir: ["left", "up", "down", "right"],
    times: [1, 2, 3, 4],
    cond: ["on", "off"]
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
