/*
 * Visi žaidimo tekstai ir nustatymai. Norėdamas pakeisti žodžius, keisk tik šį failą.
 * {lit}, {total}, {n} – vietos, į kurias žaidimas įrašo skaičius.
 */
(function (root) {
  "use strict";
  var E = (root.Eglute = root.Eglute || {});

  E.config = {
    /* Logotipas (SVG arba PNG). Rodomas ant šviesios plokštelės, todėl tinka tamsi versija.
       Jei tuščia arba failo nėra, rodomas tekstas iš logoText. */
    logo: "assets/jkm-logo.png",
    logoText: "KTU JKM",
    /* Logotipas atviruke, ant šviesaus fono. Kol tuščia, naudojamas tas pats „logo“. */
    cardLogo: "",
    programsUrl: "https://jkm.ktu.edu/mokymo-programos/",
    /* Nuoroda dalijimuisi. Kol tuščia, naudojamas atidaryto puslapio adresas. */
    shareUrl: "",
    cardFile: "kaledinis-atvirukas-ktu-jkm.png"
  };

  E.texts = {
    title: "Kas užgesino eglutę?",
    story: "DI pagalbininkas Bitas labai greitai parašė programą robotui, bet eglutė vis tiek tamsi – padėk rasti klaidas.",
    play: "Uždegti eglutę",
    onlyGreeting: "Tik sveikinimas",

    progress: "{n} lygis iš 3",
    sound: "Garsas",
    program: "Bito programa",
    blocks: "Blokai",
    python: "Python",
    run: "Paleisti",
    running: "Vykdoma…",
    next: "Toliau",
    lightStar: "Uždegti žvaigždę",
    hint: "Užuomina",
    skip: "Praleisti lygį",

    runningSay: "Robotas vykdo programą. Stebėk, kuris blokas veikia.",
    hintReady: "Gali paprašyti užuominos.",
    skipReady: "Lygį jau galima praleisti.",
    looksRight: "Programa atrodo gerai. Paleisk ją!",

    levels: {
      seka: {
        intro: "Labas, aš Bitas! Parašiau programą, bet kažkas ne taip. Paleisk ją ir stebėk robotą.",
        fail: "Uždegta {lit} iš {total}. Kuriame žingsnyje robotas pasuko ne ten?",
        firstFail: "Paliesk tą komandą ir pakeisk.",
        hint: "Pažiūrėk į {n} žingsnį. Kur čia eiti, kad pasiektum kitą lemputę?",
        thanks: "Ačiū! Aš parašiau, o tu supratai.",
        learned: "Tai seka: komandų tvarka svarbi."
      },
      ciklas: {
        intro: "Čia panaudojau ciklą: robotas kartoja tas pačias komandas. Paleisk ir stebėk.",
        fail: "Uždegta {lit} iš {total}. Robotas sustojo per anksti. Kodėl?",
        firstFail: "Paliesk skaičių ir pakeisk.",
        hint: "Per vieną kartojimą robotas uždega vieną lemputę. Kiek lempučių yra lauke?",
        thanks: "Ačiū! Klaidą radai tu.",
        learned: "Tai ciklas: trumpas kodas, daug darbo."
      },
      salyga: {
        intro: "Dvi lemputės jau dega, kitos dvi dar ne. Paleisk ir stebėk, kas nutiks.",
        fail: "Dega {lit} iš {total}. Visos lemputės užgeso. Kada robotas jas perjungia?",
        firstFail: "Paliesk sąlygą ir pakeisk.",
        hint: "Perjungta deganti lemputė užgęsta. Kurias lemputes reikia perjungti?",
        thanks: "Štai kas gesino eglutę! Ačiū.",
        learned: "Tai sąlyga: programa pati nusprendžia, ką daryti."
      }
    },

    dirs: { up: "aukštyn", down: "žemyn", left: "kairėn", right: "dešinėn" },
    conds: { on: "dega", off: "nedega" },
    repeat: "kartoti",
    timesForms: ["kartą", "kartus", "kartų"],
    ifLamp: "jei lemputė",
    toggle: "perjungti",
    yes: "taip",
    no: "ne",
    turn: "{n} iš {total}",
    pick: { dir: "Pasirink kryptį", times: "Kiek kartų kartoti?", cond: "Pasirink sąlygą" },
    blockLabel: {
      dir: "{n} žingsnis: {value}. Pakeisti",
      times: "Kartojimų skaičius: {value}. Pakeisti",
      cond: "Sąlyga: lemputė {value}. Pakeisti"
    },
    codeLabel: "{code}, {label}",

    treeLabel: "Eglutė: dega {lit} iš 12 šviesų",
    fieldLabel: "Laukas 5 × 5. Robotas: {x} stulpelis, {y} eilutė. {lamps}",
    lampLabel: "Lemputė ({x} stulpelis, {y} eilutė) {state}.",
    robotEnd: "Robotas sustojo: {x} stulpelis, {y} eilutė.",

    greeting: {
      solved: "Eglutė vėl šviečia, nes perskaitei kodą, radai klaidą ir ją pataisei.",
      plain: "Eglutė vėl šviečia.",
      wish: "2027-aisiais linkime drąsiai bandyti, klysti ir kurti.",
      headline: "Gražių Kalėdų!",
      from: "KTU Jaunųjų kompiuterininkų mokykla"
    },

    toDesk: "Kurti snaigę ir atviruką",
    flakeTitle: "Sukurk savo snaigę",
    flakeLabel: "Tavo snaigė. Nupiešta spindulių: {n} iš {rays}. Šakų porų ant spindulio: {pairs}. Šakelės {branch}. Linija {width}. Spalva {color}.",
    rays: "Spinduliai",
    repeatTimes: "Kiek kartų kartoti",
    pairs: "Šakos ant spindulio",
    pairsForms: ["pora", "poros", "porų"],
    branch: "Šakelių ilgis",
    branchNames: ["labai trumpos", "trumpos", "vidutinės", "ilgos", "labai ilgos"],
    width: "Linijos storis",
    widthNames: ["labai plona", "plona", "vidutinė", "stora", "labai stora"],
    color: "Spalva",
    colors: [
      { id: "balta", name: "balta", hex: "#F4FAFF" },
      { id: "geltona", name: "geltona", hex: "#F4C43F" },
      { id: "zalia", name: "žalia", hex: "#BDCB31" },
      { id: "zydra", name: "žydra", hex: "#8CCBE6" },
      { id: "melyna", name: "mėlyna", hex: "#6FA6F0" }
    ],
    setWidth: "linijos storis",
    drawRay: "nupiešti spindulį, šakų porų",
    turnBy: "pasukti",
    formula: "Posūkio kampas =\u00a0360°\u00a0/\u00a0spindulių skaičius",
    flakeFull: "Kartojama tiek, kiek yra spindulių, todėl snaigė pilna.",
    flakePart: "Kartojama {n} {times} iš {rays}, todėl snaigė nebaigta.",
    flakeExtra: "Snaigė pilna jau po {rays} kartų. Toliau spinduliai gula ant viršaus.",

    cardTitle: "Tavo atvirukas",
    cardAlt: "Atvirukas: šviečianti eglutė, tavo snaigė ir sveikinimas „Gražių Kalėdų!“",
    name: "Vardas (nebūtina)",
    nameNote: "Vardas bus tik atviruke. Jo niekur nesiunčiame.",
    madeBy: "Snaigę sukūrė {name}",
    save: "Išsaugoti atviruką",
    share: "Pasidalyti",
    saved: "Atvirukas atsiunčiamas. Jei nepavyko, palaikyk pirštą ant paveikslėlio ir išsaugok.",
    saveFailed: "Nepavyko sukurti failo. Palaikyk pirštą ant paveikslėlio ir išsaugok.",
    copied: "Nuoroda nukopijuota. Nusiųsk ją draugams.",
    copyManual: "Nukopijuok šią nuorodą:",
    shareText: "Rask klaidą kode ir uždek eglutę. Kalėdinis KTU JKM žaidimas.",
    more: "Pažiūrėk, ką dar gali sukurti",
    again: "Į pradžią"
  };

  /* Įrašo reikšmes į {vietas}. */
  E.fill = function (text, values) {
    return text.replace(/\{(\w+)\}/g, function (all, key) {
      return values && values[key] !== undefined ? values[key] : all;
    });
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
