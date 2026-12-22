# Kas užgesino eglutę?

**Žaisti: https://gytisc.github.io/kas-uzgesino-eglute/**

Kalėdinis KTU Jaunųjų kompiuterininkų mokyklos sveikinimas-žaidimas. Žaidėjas pataiso tris programas, uždega eglutę ir gauna atviruką. Yra du keliai: „Uždegti eglutę“ (seka, ciklas, sąlyga) ir „Jau programuoju“ (ciklas cikle, `while`, `if / else`). Statinis puslapis: be serverio programų, slapukų, analitikos ir išorinių užklausų.

## Kaip įkelti

1. Įkelk į vieną svetainės aplanką: `index.html`, `css/`, `js/`, `assets/`. Aplanko `tests/` ir šio failo kelti nereikia.
2. Faile `index.html` pakeisk `og:url` ir `og:image` adresus į naujus. Jie turi būti pilni, nes „Facebook“ ir kiti tinklai santykinio adreso dažnai nesupranta. Dabar ten įrašytas GitHub Pages adresas:

   ```html
   <meta property="og:url" content="https://TAVO-ADRESAS/">
   <meta property="og:image" content="https://TAVO-ADRESAS/assets/og.jpg">
   ```

3. Atidaryk puslapį telefone ir pereik žaidimą. Nuorodos peržiūrą patikrink [„Facebook“ įrankiu](https://developers.facebook.com/tools/debug/).

### Įkėlimas į kitą puslapį (iframe)

```html
<iframe src="https://TAVO-ADRESAS/" title="Kas užgesino eglutę?"
        allow="web-share; clipboard-write"
        style="width:100%;max-width:420px;height:720px;border:0"></iframe>
```

`allow` reikalingas mygtukui „Pasidalyti“. Jei naudoji `sandbox`, pridėk `allow-scripts allow-same-origin allow-downloads allow-popups`. Mygtukas dalijasi iframe viduje esančio puslapio adresu; kitą adresą gali nurodyti `shareUrl` faile `js/texts.js`.

## Po kiekvieno pakeitimo

Pakeitęs bet ką aplankuose `js/` ar `css/`, prieš įkeldamas paleisk `python3 tests/versija.py` ir įkelk ir `index.html`. Taip naršyklės iš karto paims naują kodą. Kitaip apie 10 minučių naujas puslapis gali susimaišyti su senu kodu, ir žaidimas neatsidarys.

## Kaip pakeisti tekstus

Visi žaidimo tekstai yra `js/texts.js`. Vietas `{lit}`, `{total}`, `{n}` palik: ten įrašomi skaičiai. Puslapio pavadinimas ir nuorodos peržiūros tekstai yra `index.html` viršuje.

## Kaip pakeisti logotipą

Dabar naudojamas `assets/jkm-logo.png`, paimtas iš jkm.ktu.edu. Norėdamas pakeisti:

1. Perrašyk šį failą arba įkelk naują, pvz., `assets/jkm-logo.svg`, ir įrašyk jo kelią į `logo` faile `js/texts.js`.
2. Perpiešk nuorodos paveikslėlį: `python3 tests/make_og.py`.

Logotipas rodomas ant šviesios plokštelės, todėl tinka tamsi versija. Jei failo nėra arba `logo` tuščias, rodomas tekstas „KTU JKM“. Atviruke logotipas yra ant sniego dešinėje apačioje; jei ten reikia kitos versijos, nurodyk ją `cardLogo`.

## Kur kas yra

| Failas | Kam skirtas |
| --- | --- |
| `js/levels.js` | Abiejų kelių lygių duomenys: laukas, lemputės, programos, sprendimai |
| `js/engine.js` | Variklis: grynos funkcijos, programos vykdymas, programos užrašymas Python kalba |
| `js/app.js` | Žaidimo eiga ir valdymas |
| `js/art.js`, `js/card.js`, `js/sound.js` | Piešiniai, atvirukas, garsai |
| `js/texts.js` | Tekstai ir nustatymai |

## Testai

- Variklis: atidaryk `tests/index.html` naršyklėje arba paleisk `node tests/engine.test.js`.
- Visas žaidimas tikroje naršyklėje, liečiant ir klaviatūra: `python3 tests/e2e.py` (reikia Python 3 ir „Chrome“). Ekrano nuotraukos atsiranda `tests/nuotraukos/`.
- Nuorodos paveikslėlis perpiešiamas komanda `python3 tests/make_og.py`.
