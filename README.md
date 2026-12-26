# Podziemie

Mroczny roguelike fantasy w pixel arcie, w przeglądarce, z walką w czasie rzeczywistym. Na razie jedno piętro z losowo urządzonymi komnatami, 6 broni, 6 zaklęć, 12 artefaktów, awanse i trzy rodzaje wrogów.

## Jak zagrać

Otwórz dwuklikiem `dist/index.html`. Jeśli folderu `dist` nie ma (np. po pobraniu z Gita), zbuduj grę:

```
npm install
npm run build
```

## Sterowanie

| Klawisz | Działanie |
|---|---|
| WASD | ruch |
| Mysz, lewy przycisk | celowanie i atak; łuk przytrzymaj, aby napiąć |
| Spacja | unik, w jego trakcie nic Cię nie zrani |
| Q / E | zaklęcia; ładują się po oczyszczeniu komnat |
| F | weź przedmiot, otwórz skrzynię |
| 1 / 2 lub kółko | zmiana broni |
| Esc lub P | pauza |
| R | bomba |
| Tab | mapa (przytrzymaj) |
| O / M | pełny ekran / dźwięk |

## Praca nad grą

| Polecenie | Co robi |
|---|---|
| `npm run dev` | gra z podglądem zmian na żywo |
| `npm run build` | sprawdza typy i składa grę do jednego pliku |
| `npm test` | testy lochu, gotowych komnat, mapy, kolizji i szukania drogi |
| `npm run test:controls` | test klawiaturą i myszą w Chrome (po `build`) |
| `npm run test:relics` | sprawdza każdy artefakt i ulepszenie (po `build`) |
| `npm run test:gear` | sprawdza każdą broń i zaklęcie (po `build`) |
| `npm run test:rooms` | sprawdza beczki, bomby, kamienie, kolce, skrzynie, łupy i zbroję (po `build`) |
| `npm run test:balance` | porównuje siłę zaklęć albo broni (po `build`) |
| `npm run test:bot` | bot gra całe wyprawy i mierzy trudność (po `build`) |

## Struktura folderów

```
├── assets/
│   ├── sfx/         dźwięki w plikach WAV
│   └── gfx/         rysunki: props/ i items/ to gotowe, zrodla/ to arkusze z Gemini
├── docs/            opis gry, plan i budowa projektu
├── src/
│   ├── data/        liczby do balansu i wszystkie teksty
│   ├── world/       loch, kolizje, szukanie drogi
│   ├── game/        gracz, wrogowie, światło, efekty
│   ├── scenes/      ekrany gry
│   ├── ui/          ramki, mapa i okna interfejsu
│   ├── art/         rysunki i malowanie komnat
│   └── core/        losowość i odtwarzanie dźwięków
├── tests/
│   ├── unit/        testy logiki
│   └── browser/     testy gotowej gry w Chrome
├── tools/           skrypty wycinające rysunki z arkuszy
└── dist/            zbudowana gra (powstaje po `npm run build`, nie trafia do Gita)
```

Więcej:
- [Opis gry i plan](docs/opis-gry.md)
- [Budowa projektu i jak coś zmienić](docs/budowa-projektu.md)

Dźwięki, wyposażenie komnat i ikony powstały z pomocą Gemini. Czcionki Jersey 20 i Jacquard 24 są na licencji SIL Open Font License.
