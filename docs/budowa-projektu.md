# Budowa projektu

Gra jest napisana w TypeScripcie na silniku Phaser 4. Vite składa ją do jednego pliku `dist/index.html`, który działa bez serwera. Postacie, mury i ramki interfejsu rysuje kod przy starcie, a wyposażenie komnat i ikony przedmiotów pochodzą z plików PNG. Obrazy i dźwięki z `assets/` są wbudowane w plik gry.

## Co gdzie jest

| Folder | Zawartość |
|---|---|
| `src/data/` | liczby (`balance.ts`), teksty (`texts.ts`), bronie (`weapons.ts`), zaklęcia (`spells.ts`), ulepszenia (`upgrades.ts`) i artefakty (`artifacts.ts`), łupy (`loot.ts`), wyposażenie i motywy komnat (`props.ts`). Tu zmienia się grę bez programowania |
| `src/world/` | generator lochu (`dungeon.ts`), siatka komnaty, gotowe komnaty (`rooms.ts`), kolizje i szukanie drogi (`grid.ts`), stan mapy (`map.ts`). Bez grafiki, więc łatwo to testować |
| `src/game/` | gracz, zaklęcia, wrogowie, wyposażenie komnat, światło, cząsteczki |
| `src/scenes/` | ekrany: tytułowy, gra i pasek interfejsu (`HudScene.ts`) |
| `src/ui/` | ramki (`frames.ts`), dopasowanie ikon (`icons.ts`), mapa (`MapView.ts`) i okna: pauza, awans, duża mapa, koniec wyprawy (`windows.ts`) |
| `src/art/` | paleta, rysunki postaci, malowanie komnat |
| `src/core/` | generator losowy z ziarnem i odtwarzanie dźwięków |
| `assets/sfx/` | dźwięki WAV; nazwa pliku to nazwa dźwięku w kodzie |
| `assets/gfx/` | `zrodla/` to arkusze z Gemini, `props/` (wyposażenie) i `items/` (przedmioty, serca, ulepszenia) to wycięte z nich rysunki; nazwa pliku to klucz tekstury |
| `tools/` | `wytnij-komnaty.py` robi `props/`, a `wytnij-ikony.py` robi `items/`; `rysuj-kamienie.py` rysuje kamienie i bombę; wspólne funkcje są w `arkusz.py` (Python z biblioteką Pillow) |
| `tests/unit/` | szybkie testy logiki lochu |
| `tests/browser/` | testy gotowej gry w Chrome i bot mierzący trudność |

## Jak to działa

1. `src/main.ts` ładuje czcionki i uruchamia Phasera.
2. `TitleScene` tworzy wszystkie tekstury i czeka na kliknięcie.
3. `GameScene` losuje loch i prowadzi rozgrywkę. `HudScene` działa równolegle nad nią i tylko odczytuje jej stan.
4. W każdej klatce `GameScene.simulate` porusza kolejno graczem, wrogami i pociskami, a `drawWorld` odświeża światło.

Obraz ma 1920x1080: górne 120 pikseli to interfejs, pod nim komnata 480x240 w skali 4x. Pozycja postaci to punkt przy jej stopach.

## Jak coś zmienić

**Trudność:** popraw liczby w `src/data/balance.ts`, zbuduj grę i uruchom bota.

**Rysunek postaci:** zmień znaki w `src/art/sprites.ts`. Każdy znak to kolor z `palette.ts`, spacja to przezroczystość. Czarny kontur dorysowuje się sam.

**Rysunek z pliku:** wrzuć PNG do `assets/gfx/props/` albo `items/`. Zastąpi rysunek z kodu o tej samej nazwie. Pliki mają podwójną gęstość: 2 piksele rysunku na 1 piksel świata, czyli kafel to 32x32. Całe arkusze wycina się od nowa poleceniami `python tools/wytnij-komnaty.py` i `python tools/wytnij-ikony.py`; rozmiary są w tabelach `SHEET` w tych skryptach.

**Znak na mapie:** narysuj go w `MAP_GLYPHS` w `src/art/sprites.ts`, a warunek pokazania dopisz w `src/world/map.ts`.

**Dźwięk:** zastąp plik w `assets/sfx/`, zachowując nazwę, i zbuduj grę. Głośność poszczególnych dźwięków jest w `src/core/sfx.ts`. Dźwięki z polem `fallback` czekają na własny plik i do tego czasu używają zastępczego.

**Nowa komnata:** dopisz plan w `src/world/rooms.ts`. Każdy znak to jeden kafel, a legenda jest na górze pliku. `npm test` sprawdzi, czy da się przejść między wszystkimi drzwiami, czy nic nie jest odcięte i czy plan różni się od pozostałych.

**Nowa rzecz w komnacie:** wpis w `PropKind` i `PROPS` (`props.ts`), rysunek i znak w `SYMBOLS` (`dungeon.ts`). Zachowanie przy trafieniu i nadepnięciu jest w `src/game/Props.ts`.

**Łupy:** szanse i wagi są w `src/data/loot.ts`.

**Nowy wróg:**
1. nazwa w `EnemyKind` i liczby w `ENEMIES` (`balance.ts`)
2. rysunek w `sprites.ts` i jego rejestracja w `createTextures` (`textures.ts`)
3. zachowanie i wpis w `LOOK` (`Enemy.ts`)
4. dodanie do puli w `makeWaves` (`dungeon.ts`)

**Nowy artefakt:**
1. identyfikator i liczby w `artifacts.ts`, nazwa i opis w `texts.ts`, rysunek o tym samym kluczu w `ITEMS` (`sprites.ts`)
2. działanie: efekty trafień w `Player.strike`, efekty śmierci wroga w `GameScene.onEnemyKilled`
3. sprawdzenie w `tests/browser/relics.mjs`

**Nowe ulepszenie:** wpis w `UPGRADES` (`upgrades.ts`) oraz nazwa i opis w `texts.ts`.

**Nowa broń:**
1. identyfikator w `WeaponId` i liczby w `weapons.ts`; broń biała to tylko dane, bo zamach i pchnięcie już działają
2. nazwa i opis w `texts.ts`, rysunek o tym samym kluczu w `ITEMS` (`sprites.ts`), dźwięk w `Player.releaseSwing`
3. zupełnie nowy sposób ataku: kolejna metoda `update...` w `Player.ts`
4. sprawdzenie w `tests/browser/gear.mjs`

**Nowe zaklęcie:**
1. liczby w `spells.ts`, w tym `rooms`, czyli ile komnat trwa ładowanie; nazwa i opis w `texts.ts`, rysunek w `ITEMS`
2. działanie w `castSpell` (`src/game/spells.ts`)
3. sprawdzenie w `gear.mjs` i porównanie siły w `balance.mjs`

## Bot

```
npm run build
npm run test:bot -- 0.4 1 20 sword
```

Kolejne wartości to: skuteczność uników (0-1), pierwsze ziarno lochu, czas pracy w sekundach i broń (nazwa z `weapons.ts`). Bot celuje idealnie, więc człowiekowi będzie trudniej niż jemu.

## Balans zaklęć i broni

```
npm run test:balance -- spells 100
npm run test:balance -- weapons 60
```

Ten sam bot przechodzi te same lochy z każdym zaklęciem albo bronią z osobna. Wynik to połówki serc i sekundy walki zaoszczędzone na jednym piętrze względem samego miecza. Zaklęcia powinny dawać podobny zysk; jeśli któreś odstaje, popraw jego liczby albo `rooms` w `spells.ts`. Przy broniach pamiętaj, że bot celuje idealnie i nie zna sztuczek, np. nie czeka ze sztyletami na odsłoniętego wroga.
