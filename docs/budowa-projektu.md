# Budowa projektu

Gra jest napisana w TypeScripcie na silniku Phaser 4. Vite składa ją do jednego pliku `dist/index.html`, który działa bez serwera. Nie ma plików graficznych: rysunki powstają w kodzie przy starcie. Dźwięki z `assets/sfx/` są wbudowane w plik gry.

## Co gdzie jest

| Folder | Zawartość |
|---|---|
| `src/data/` | liczby (`balance.ts`) i teksty (`texts.ts`), ulepszenia (`upgrades.ts`) i artefakty (`artifacts.ts`). Tu zmienia się grę bez programowania |
| `src/world/` | generator lochu (`dungeon.ts`), siatka komnaty, kolizje i szukanie drogi (`grid.ts`). Bez grafiki, więc łatwo to testować |
| `src/game/` | gracz, wrogowie, światło, cząsteczki |
| `src/scenes/` | ekrany: tytułowy, gra, interfejs z mapą i pauzą |
| `src/art/` | paleta, rysunki postaci, malowanie komnat |
| `src/core/` | generator losowy z ziarnem i odtwarzanie dźwięków |
| `assets/sfx/` | dźwięki WAV; nazwa pliku to nazwa dźwięku w kodzie |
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

**Dźwięk:** zastąp plik w `assets/sfx/`, zachowując nazwę, i zbuduj grę. Głośność poszczególnych dźwięków jest w `src/core/sfx.ts`. Dźwięki z polem `fallback` czekają na własny plik i do tego czasu używają zastępczego.

**Układ komnaty:** dopisz pozycję do `LAYOUTS` w `src/world/dungeon.ts`. Podajesz lewą górną ćwiartkę, reszta powstaje przez odbicie. Testy sprawdzą, czy da się wszędzie dojść.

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
1. nazwa w `WeaponId` i zachowanie w `Player.ts`
2. liczby w `balance.ts`, nazwa w `texts.ts`, rysunek w `ITEMS` (`sprites.ts`)
3. miejsce na pasku w `SLOTS` (`HudScene.ts`) i klawisz w `readInput` (`GameScene.ts`)
4. sposób zdobycia, np. jako `PickupKind` (`dungeon.ts`)

## Bot

```
npm run build
npm run test:bot -- 0.4 1 20 sword
```

Kolejne wartości to: skuteczność uników (0-1), pierwsze ziarno lochu, czas pracy w sekundach i broń (`sword` lub `bow`). Bot celuje idealnie, więc człowiekowi będzie trudniej niż jemu.
