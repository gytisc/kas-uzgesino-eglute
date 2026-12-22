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
    story: "Eglutė švietė, kol DI pagalbininkas Bitas labai greitai perrašė roboto programą – padėk rasti klaidas.",
    play: "Uždegti eglutę",
    playCoder: "Jau programuoju",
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

    runningSay: "Robotas vykdo programą. Stebėk, kuri komanda veikia.",
    hintReady: "Gali paprašyti užuominos.",
    skipReady: "Lygį jau galima praleisti.",
    looksRight: "Programa atrodo gerai. Paleisk ją!",

    levels: {
      seka: {
        intro: "Labas, aš Bitas! Programos nepatikrinau. Lemputė užsidega, kai užvažiuoja robotas. Paleisk!",
        fail: "Uždegta {lit} iš {total}. Kuriame žingsnyje robotas pasuko ne ten?",
        bumped: "Uždegta {lit} iš {total}. {n} žingsnyje robotas atsitrenkė į lauko kraštą.",
        firstFail: "Paliesk tą komandą ir pakeisk.",
        hint: "Pažiūrėk į {n} žingsnį. Kur čia eiti, kad pasiektum kitą lemputę?",
        thanks: "Ačiū! Aš parašiau, o tu supratai.",
        learned: "Tai seka: robotas komandas vykdo iš eilės, po vieną."
      },
      ciklas: {
        intro: "Dabar lemputę perjungia atskira komanda, o ciklas viską kartoja. Paleisk ir stebėk.",
        fail: "Uždegta {lit} iš {total}. Robotas sustojo per anksti. Kodėl?",
        firstFail: "Paliesk skaičių ir pakeisk.",
        hint: "Per vieną kartojimą robotas uždega vieną lemputę. Kiek lempučių yra lauke?",
        thanks: "Ačiū! DI greitas, bet klaidą radai tu.",
        learned: "Tai ciklas: trumpas kodas, daug darbo."
      },
      salyga: {
        intro: "Dvi lemputės jau dega, kitos dvi dar ne. Paleisk ir stebėk, kas nutiks.",
        fail: "Robotas užgesino visas lemputes. Kada jis jas perjungia?",
        firstFail: "Paliesk sąlygą ir pakeisk.",
        hint: "Perjungta deganti lemputė užgęsta. Kurias lemputes reikia perjungti?",
        thanks: "Eglutę gesino žodis „dega“. Ačiū!",
        learned: "Tai sąlyga: jei atsakymas „taip“, komanda vykdoma."
      },

      /* Kelias „Jau programuoju“ */
      ciklaiCikle: {
        intro: "Labas, aš Bitas! Čia ciklas cikle, bet programos nepatikrinau. Paleisk ir stebėk.",
        fail: "Uždegta {lit} iš {total}. Kiek žingsnių dešinėn reikia, prieš kylant aukštyn?",
        firstFail: "Pakeisk skaičių.",
        hint: "Vidinis ciklas uždega lemputes vienoje eilėje. Kiek jų ten yra?",
        thanks: "Ačiū! DI greitas, bet klaidą radai tu.",
        learned: "Tai ciklas cikle: vidinis kaskart prasideda iš naujo."
      },
      kol: {
        intro: "Šis ciklas sukasi, kol čia nedega. Jį turi sustabdyti deganti lemputė. Paleisk!",
        fail: "Ciklas baigėsi per anksti: degė tik {lit} iš {total}. Kodėl?",
        endless: "Robotas sukasi be galo: degančios lemputės jis taip nepasieks. Kodėl?",
        firstFail: "Pakeisk programą.",
        hint: "Deganti lemputė yra įstrižai. Kur eiti po žingsnio dešinėn, kad ją pasiektum?",
        thanks: "Ačiū! Be tavęs suktųsi be galo.",
        learned: "Tai ciklas „kol“: jį stabdo sąlyga, ne skaičius."
      },
      kitaip: {
        intro: "Čia robotas renkasi iš dviejų šakų. Dvi lemputės jau dega. Paleisk ir stebėk.",
        fail: "Degė tik {lit} iš {total}. Kurią šaką robotas renkasi, kai čia dega?",
        wentOut: "Robotas užgesino degančią lemputę. Kurią šaką jis renkasi, kai čia dega?",
        firstFail: "Pakeisk programą.",
        hint: "Kur dega, reikia kilti aukštyn. Kur nedega – uždegti ir eiti dešinėn.",
        thanks: "Eglutę gesino sukeistos šakos!",
        learned: "Tai „jei… kitaip“: vykdoma tik viena šaka."
      }
    },

    dirs: { up: "aukštyn", down: "žemyn", left: "kairėn", right: "dešinėn" },
    conds: { on: "dega", off: "nedega" },
    repeat: "kartoti",
    timesForms: ["kartą", "kartus", "kartų"],
    ifLamp: "jei lemputė",
    ifHere: "jei čia",
    whileHere: "kol čia",
    then: "tada",
    otherwise: "kitaip",
    toggle: "perjungti",
    yes: "taip",
    no: "ne",
    turn: "{n} iš {total}",
    turnOnly: "{n} kartas",
    pick: { dir: "Pasirink kryptį", times: "Kiek kartų kartoti?", cond: "Pasirink sąlygą" },
    blockLabel: {
      dir: "{n} žingsnis: {value}. Pakeisti",
      times: "Kartojimų skaičius: {value}. Pakeisti",
      cond: "Sąlyga: lemputė {value}. Pakeisti",
      go: "Kryptis: {value}. Pakeisti",
      here: "Sąlyga: čia {value}. Pakeisti"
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
    flakeLabel: "Tavo snaigė. Spindulių: {rays}. Šakų porų ant spindulio: {pairs}. Šakos {branch}. Linija {width}. Spalva {color}.",
    rays: "Spinduliai",
    pairs: "Šakos ant spindulio",
    pairsForms: ["pora", "poros", "porų"],
    branch: "Šakų ilgis",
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

    cardTitle: "Tavo atvirukas",
    cardAlt: "Atvirukas: šviečianti eglutė, tavo snaigė ir sveikinimas „Gražių Kalėdų!“",
    name: "Vardas (nebūtina)",
    nameNote: "Vardas bus tik atviruke. Jo niekur nesiunčiame.",
    madeBy: "Snaigę sukūrė {name}",
    save: "Išsaugoti atviruką",
    share: "Pasidalyti žaidimu",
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
