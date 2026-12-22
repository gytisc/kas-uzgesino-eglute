/*
 * Lygių duomenys. Čia nėra jokios logikos: variklis (engine.js) juos tik skaito.
 *
 * Laukas: (0, 0) yra viršuje kairėje, x auga dešinėn, y auga žemyn.
 * edit     – kurią bloko savybę žaidėjas gali keisti: "dir", "times" arba "cond".
 * solution – teisingos keičiamų blokų reikšmės (naudoja užuomina ir testai).
 * grade    – kurią eglutės šviesą (1–11) atitinka lemputė.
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
      autoLight: true,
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
            { id: "c3", type: "move", dir: "up" }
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

  /* Reikšmės, kurias galima pasirinkti palietus bloką. */
  E.options = {
    dir: ["left", "up", "down", "right"],
    times: [1, 2, 3, 4],
    cond: ["on", "off"]
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
