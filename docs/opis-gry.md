# Opis gry i plan

## Założenia

| | |
|---|---|
| Gatunek | roguelike / RPG dla jednej osoby |
| Świat | mroczne fantasy, loch pod miastem |
| Widok i styl | z góry, pixel art |
| Walka | w czasie rzeczywistym, celowanie myszą |
| Bohater | jeden, styl gry zależy od znalezionej broni |
| Loch | losowo połączone komnaty |
| Długość udanej wyprawy | docelowo 20-30 minut |
| Po śmierci | wyprawa przepada, stałe ulepszenia zostają |
| Trudność | średnia: pierwsza wygrana po kilku lub kilkunastu próbach |
| Platforma | przeglądarka na komputerze, później być może itch.io |

## Co jest w prototypie

- Jedno piętro: start, pięć komnat z walką i komnata strażników ze schodami w dół.
- Drzwi zamykają się na czas walki. Po niej czasem wypada serce.
- **Miecz:** kombinacja trzech ciosów. Trzeci jest ciężki i ogłusza. Cięcie niszczy pociski wrogów.
- **Łuk:** im dłużej napięty, tym mocniejszy. W pełni napięty przebija wrogów na wylot. Zakładanie kolejnej strzały trwa; przedmioty z etapu 2 mają je przyspieszać.
- **Unik:** w jego trakcie nic nie rani bohatera. Kolejny dopiero po ponad sekundzie, więc trzeba go oszczędzać.

| Wróg | Jak walczy | Jak go pokonać |
|---|---|---|
| Szkielet | podchodzi i tnie | odskocz, gdy czerwony wycinek się wypełnia |
| Kultysta | trzyma dystans i rzuca kulami | każde trafienie przerywa mu zaklęcie |
| Ghul | szarżuje po linii prostej | zwab go w ścianę: ogłuszony dostaje o połowę więcej obrażeń |

Każdy atak wroga jest zapowiedziany wykrzyknikiem. Komnatę zasłania mgła: bohater widzi tylko najbliższe otoczenie i miejsca przy pochodniach, a dalej co najwyżej świecące oczy.

## Awanse

Z pokonanych wrogów wylatują dusze, które dają doświadczenie. Po awansie, gdy komnata jest już czysta, gracz wybiera jedno z trzech ulepszeń: więcej serc, mocniejszy lub szybszy miecz albo łuk, szybszy bieg, krótsza przerwa między unikami, dalszy wzrok lub większa szansa na serce.

## Artefakty

Dwie komnaty na piętrze, oznaczone na mapie turkusowym znakiem, mają skarb. Po walce wybiera się tam jeden z dwóch artefaktów.

| Artefakt | Efekt |
|---|---|
| Kieł ghula | co 10 pokonanych wrogów leczy pół serca |
| Popiół z lampy | ciężki cios i w pełni napięta strzała podpalają |
| Iskra dzwonu | co 5. trafienie razi piorunem pobliskich wrogów |
| Cierniowy płaszcz | unik rani wrogów po drodze |
| Potrójna cięciwa | dwie dodatkowe, słabsze strzały |
| Czaszka strażnika | pierwszy cios w komnacie nie rani |
| Oko kultysty | widać oczy wrogów z daleka, a ukryci we mgle dostają więcej obrażeń |
| Fiolka żółci | każde trafienie zatruwa |
| Trupi dzban | wróg ginący zatruty lub w ogniu wybucha |
| Kamień zemsty | więcej obrażeń przez chwilę po otrzymaniu ciosu |
| Pióro kruka | pierwszy atak po uniku zadaje podwójne obrażenia |
| Ostatni oddech | szybsze ataki przy jednym sercu lub mniej |

Najmocniejsze są połączenia, np. Fiolka żółci z Trupim dzbanem albo Cierniowy płaszcz z Piórem kruka.

## Plan

- [x] **Etap 1, prototyp:** ruch, unik, 2 bronie, 3 rodzaje wrogów, połączone komnaty
- [ ] **Etap 2, pełna wyprawa**
  - [x] awanse z wyborem 1 z 3 ulepszeń i 12 artefaktów
  - [ ] nowe bronie i zaklęcia
  - [ ] 3 piętra z bossami, nowi wrogowie, sklep, kolejne artefakty
- [ ] **Etap 3, obóz:** stałe ulepszenia, zapis postępu, fabuła, miejsce na postacie i dialogi
- [ ] **Etap 4, szlif:** balans, efekty, menu, dźwięki nowych wrogów i broni
