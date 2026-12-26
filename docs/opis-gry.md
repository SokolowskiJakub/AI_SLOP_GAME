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

- Jedno piętro: start, siedem komnat z walką i komnata strażników ze schodami w dół.
- Drzwi zamykają się na czas walki. Po niej czasem coś wypada (patrz „Łupy po walce”).
- **Unik:** w jego trakcie nic nie rani bohatera. Kolejny dopiero po ponad sekundzie, więc trzeba go oszczędzać.

| Wróg | Jak walczy | Jak go pokonać |
|---|---|---|
| Szkielet | podchodzi i tnie | odskocz, gdy czerwony wycinek się wypełnia |
| Kultysta | trzyma dystans i rzuca kulami | każde trafienie przerywa mu zaklęcie |
| Ghul | szarżuje po linii prostej | zwab go w ścianę: ogłuszony dostaje o połowę więcej obrażeń |

Każdy atak wroga jest zapowiedziany wykrzyknikiem. Komnatę zasłania mgła: bohater widzi tylko najbliższe otoczenie i miejsca przy pochodniach, a dalej co najwyżej świecące oczy.

## Komnaty

Każde piętro ma 30 gotowych komnat, po pięć na motyw. W jednej wyprawie żadna się nie powtarza, a gra odbija je w poziomie lub pionie i losuje drobne różnice. Do wszystkich drzwi zawsze da się dojść bez bomby.

| Motyw | Co w nim stoi |
|---|---|
| Sala | filary i kamienne kręgi, beczki, dzbany |
| Magazyn | sterty skrzynek, regały, beczki prochu |
| Biblioteka | alejki regałów, świece |
| Krypta | sarkofagi, posągi, kości |
| Kaplica | ołtarze, posągi, koksowniki, ścieżki kolców |
| Ruiny | złamane filary, rumowiska, kolce |

| Światło | Jak wpływa na walkę |
|---|---|
| Oświetlona | palą się wszystkie pochodnie |
| Ciemna | pochodnie zgasły, a bohater widzi bliżej |
| Zamglona | pali się co druga pochodnia, a gęsta mgła zasłania także to, co blisko |

- **Do rozbicia:** beczki, skrzynki i dzbany pękają od jednego ciosu. Czasem wypadają z nich dusze, pół serca, pół zbroi, bomba lub klucz.
- **Beczka prochu:** po trafieniu syczy, a potem wybucha. Rani wszystkich, także bohatera, i odpala sąsiednie.
- **Kamienie:** kruszy je tylko wybuch beczki prochu albo bomby. W głazach z turkusowymi kryształami zawsze coś jest.
- **Schowki:** w niektórych komnatach widać łup zamknięty w kamieniach. Bez wybuchu się do niego nie dojdzie.
- **Bomba (R):** wybucha po chwili pod nogami i rani każdego, także bohatera. Wyprawę zaczyna się z jedną.
- **Kolce:** wyskakują chwilę po nadepnięciu. Można po nich przebiec albo zwabić na nie wrogów.
- **Drewniana skrzynia:** otwiera się po walce bez klucza. W środku są dusze, serca, zbroja, bomby, klucz albo ładunek dla zaklęć.
- **Okuta skrzynia:** jedna na piętro, wymaga klucza i daje wybór artefaktu. Jeden klucz na piętrze jest zawsze do zdobycia.

### Łupy po walce

Po oczyszczeniu komnaty w około 60% przypadków wypada jedna rzecz. Ulepszenie z koniczyną zwiększa tę szansę. Gdy bohaterowi zostały najwyżej półtora serca razem ze zbroją, na pewno wypada całe serce.

| Łup | Działanie |
|---|---|
| Pół serca, serce | leczy; przy pełnym zdrowiu zostaje na podłodze |
| Pół zbroi, zbroja | okuwa serca na pasku i pierwsza przyjmuje obrażenia; nie leczy i nie może jej być więcej niż serc |
| Klucz | do okutej skrzyni |
| Bomba | do kamieni, schowków i wrogów |
| Dusze | doświadczenie |

## Mapa

Mała mapa wisi w prawym górnym rogu, a przytrzymany Tab pokazuje dużą z legendą. Widać na niej odwiedzone komnaty i te za ich drzwiami: wejście, strażników, komnaty z artefaktem, zaklęciem lub bronią. W odwiedzonych komnatach widać też zamknięte skrzynie i rzeczy zostawione na podłodze.

## Bronie

Bohater zaczyna z mieczem i w pierwszej komnacie wybiera drugą broń z trzech wylosowanych. Nosi najwyżej dwie: trzecia zastępuje tę trzymaną, która zostaje na podłodze. Kolejna broń bywa nagrodą za komnatę.

| Broń | Styl gry |
|---|---|
| Miecz | seria trzech ciosów, trzeci ogłusza |
| Topór | powolny, bardzo szeroki zamach; każdy cios ogłusza |
| Sztylety | szybkie i krótkie; podwójne obrażenia, gdy wróg szykuje cios, jest ogłuszony lub zamrożony |
| Włócznia | daleki sztych, który przebija wszystkich w linii |
| Łuk | im dłużej napięty, tym mocniejszy; pełny naciąg przebija wrogów |
| Kostur | pociski skręcają do celu, a zaklęcia rzucone z kosturem w dłoni są mocniejsze |

Cięcia i pchnięcia niszczą pociski wrogów.

## Zaklęcia

Dwie komnaty na piętrze pozwalają wybrać jedno z dwóch zaklęć. Mieszczą się dwa naraz, pod Q i E.

Zaklęcia nie odnawiają się z czasem. Rzut zużywa wszystkie ładunki, a każda oczyszczona komnata oddaje po jednym obu zaklęciom. Mocniejsze zaklęcie potrzebuje więcej komnat. Nowe zaklęcie jest od razu naładowane, a poza walką nie da się go rzucić, żeby nie zmarnować ładunków.

| Zaklęcie | Komnaty | Działanie |
|---|---|---|
| Krok cienia | 1 | skok do kursora; cień, który zostaje, wybucha |
| Zew umarłych | 1 | duchy same szukają wrogów, także przez ściany |
| Kula ognia | 2 | wielki wybuch, który podpala wszystkich wokół |
| Tarcza dusz | 2 | przez kilka sekund zatrzymuje każdy cios i odrzuca wrogów |
| Oddech zimy | 3 | mróz trzyma wszystkich wrogów, także tych z kolejnej fali; zamrożeni dostają podwójne obrażenia |
| Gniew burzy | 3 | burza przez kilka sekund sama razi wrogów w całej komnacie |

## Awanse

Z pokonanych wrogów wylatują dusze, które dają doświadczenie. Po awansie, gdy komnata jest już czysta, gracz wybiera jedno z trzech ulepszeń: więcej serc, mocniejsza lub szybsza broń, szybszy bieg, krótsza przerwa między unikami, dalszy wzrok, większa szansa na łup po walce, mocniejsze zaklęcia albo szansa na rzut bez zużycia ładunków. Gra proponuje tylko to, z czego bohater ma pożytek.

## Artefakty

Po walce w komnacie ze skarbem wybiera się jeden z dwóch artefaktów. Drugi taki wybór czeka w okutej skrzyni. Znak na mapie zdradza, jaka nagroda czeka za drzwiami.

| Artefakt | Efekt |
|---|---|
| Kieł ghula | co 10 pokonanych wrogów leczy pół serca |
| Popiół z lampy | ciężkie ciosy, w pełni napięte strzały i zaklęcia podpalają |
| Iskra dzwonu | co 5. trafienie razi piorunem pobliskich wrogów |
| Cierniowy płaszcz | unik rani wrogów po drodze |
| Potrójna cięciwa | łuk i kostur wypuszczają dwa dodatkowe, słabsze pociski |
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
  - [x] 6 broni i 6 zaklęć ładowanych za oczyszczone komnaty
  - [x] komnaty: 30 gotowych na 1. piętro, 6 motywów, 3 rodzaje światła, skrzynie, klucze, beczki prochu i kolce
  - [x] łupy po walce: połówki serc i zbroja nakładana na serca
  - [x] bomby, kamienie do wysadzenia i schowki
  - [x] interfejs: pasek, okno pauzy ze statystykami i ulepszeniami, paski zdrowia wrogów, mapa z rodzajami komnat i zostawionymi rzeczami
  - [ ] **3 piętra z bossami**
    - arena bossa z własnym wyglądem i inną bramą
    - po bossie losowe nagrody do wyboru: ulepszenia wyraźnie mocniejsze niż z awansów oraz przemiany broni
    - 17 przemian opisanych niżej
    - nowi wrogowie, kolejne artefakty
    - po 30 nowych komnat na 2. i 3. piętro
    - **ukryte komnaty:** wejście odsłania bomba (propozycja)
    - **sklep:** kupowanie serc, zbroi, kluczy i przedmiotów; do ustalenia waluta (propozycja: złote monety, bo dusze to doświadczenie)
    - **wiedźma:** losowa szansa na jej komnatę po bossie, najwcześniej na 2. piętrze. Daje silne przedmioty za utratę serc albo przykre klątwy. Można wziąć wszystkie
    - **kleryk:** ta sama szansa zamiast wiedźmy. Pokazuje kilka darmowych przedmiotów, można wziąć tylko jeden
- [ ] **Etap 3, obóz:** stałe ulepszenia, zapis postępu, fabuła, miejsce na postacie i dialogi
- [ ] **Etap 4, wydanie**
  - dopracowana grafika: nowy wygląd bohatera i pełne animacje (bieg, atak, unik, trafienie, śmierć)
  - menu główne, ikona i lepsza nazwa gry
  - gra po angielsku, z polskim do wyboru
  - balans, efekty, dźwięki nowych wrogów

### Przemiany broni (nagroda po bossie)

Losowe do wyboru, każda z zaletą i wadą. Liczby są wyjściowe, do sprawdzenia skryptem `npm run test:balance`.

| Przemiana | Dla | Zaleta | Wada |
|---|---|---|---|
| Wir | broń biała | ostatni cios serii tnie dookoła, 360 stopni | seria wolniejsza o 25% |
| Ostrze olbrzyma | broń biała | zamach i zasięg większe o 40% | ciosy wolniejsze o 20% |
| Fala uderzeniowa | broń biała | ciężki cios wysyła falę przez komnatę | sam cios zadaje o 30% mniej |
| Krwawa stal | broń biała | o 60% więcej obrażeń | każdy otrzymany cios zabiera pół serca więcej |
| Łowcy dusz | łuk, kostur | pociski same skręcają do wrogów | strzały wolniejsze o 35% |
| Rykoszet | łuk, kostur | pociski odbijają się 3 razy od ścian i wrogów | o 25% mniej obrażeń |
| Wybuchowe groty | łuk, kostur | każdy pocisk wybucha i rani wszystkich wokół | wybuch z bliska rani też bohatera |
| Wachlarz | łuk, kostur | 5 pocisków naraz | tylko krótki dystans |
| Wampiryzm | każda | co 15 trafień leczy pół serca | po walce nie wypadają serca |
| Echo | każda | duch powtarza każdy atak za połowę obrażeń | ataki wolniejsze o 20% |
| Szklana kosa | każda | podwójne obrażenia | najwyżej 3 serca |
| Łańcuch piorunów | każda | trafienia przeskakują na sąsiednich wrogów | broń nie odrzuca wrogów |
| Tnący unik | każda | unik zadaje pełne obrażenia broni po drodze | przerwa między unikami dłuższa o 40% |
| Krok przez pustkę | każda | unik to natychmiastowy teleport | krótszy dystans, 1/2 do 3/4 zwykłego uniku |
| Ognisty ślad | każda | unik zostawia płonącą ścieżkę | ogień rani też bohatera |
| Głodna magia | każda | co 20 trafień oddaje ładunek zaklęciom | broń zadaje o 15% mniej |
| Szał | każda | każdy zabity przyspiesza ataki o 10% do końca komnaty | każda komnata zaczyna się o 20% wolniej |

Pomysły do rozważenia: przedmioty, które doładowują zaklęcia bez czyszczenia komnaty.
