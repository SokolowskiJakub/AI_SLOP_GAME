import { ART, type ArtifactId } from './artifacts';
import { SPELLS, type SpellId } from './spells';
import { UP, type UpgradeId } from './upgrades';
import { WEAPONS, type WeaponId } from './weapons';

const pct = (v: number): string => `${Math.round(v * 100)}%`;
/** Koszt zaklęcia w komnatach. */
const cost = (id: SpellId): string => `Ładowanie: ${SPELLS[id].rooms} ${SPELLS[id].rooms === 1 ? 'komnata' : 'komnaty'}`;
const dec = (v: number): string => String(v).replace('.', ',');

/** Wszystkie teksty gry w jednym miejscu, żeby łatwo rozbudować fabułę lub dodać język. */
export const T = {
  title: 'Podziemie',
  intro: [
    'Dzwon pod miastem milczał od stu lat.',
    'Tej nocy znów uderzył, a studnie wyschły do dna.',
    'Ktoś musi zejść i sprawdzić, co się obudziło.',
  ],
  start: 'Kliknij, aby zejść w głąb',
  controls: [
    ['WASD', 'ruch'],
    ['Mysz', 'celowanie'],
    ['Lewy przycisk', 'atak'],
    ['Spacja', 'unik'],
    ['Q / E', 'zaklęcia'],
    ['F', 'weź przedmiot'],
    ['1 / 2 lub kółko', 'zmiana broni'],
    ['Esc lub P', 'pauza'],
    ['O', 'pełny ekran'],
    ['M', 'dźwięk'],
  ],
  hints: {
    move: 'WASD: ruch     Spacja: unik',
    weapon: 'Zmiana broni: 1, 2 lub kółko myszy',
    spell: (key: string) => `Rzuć w walce klawiszem ${key}. Ładunki wracają po oczyszczeniu komnat`,
    spellInFight: 'Zaklęcia działają tylko w walce',
  },
  finalRoom: 'Strażnicy zejścia',
  stairsOpen: 'Zejście stoi otworem',
  paused: 'Pauza',
  pausedHint: 'Esc lub P: wróć do gry',
  dead: 'Ciemność wygrała',
  won: 'Schody prowadzą głębiej',
  wonNote: 'To koniec prototypu. Dalsze piętra dopiero powstaną.',
  again: 'Enter: kolejna wyprawa',
  stats: { time: 'Czas', kills: 'Pokonani', rooms: 'Komnaty', damage: 'Utracone serca' },
  level: 'Poziom',
  levelUp: 'Awans',
  levelUpHint: 'Wybierz ulepszenie: klawisz 1, 2, 3 lub mysz',
  chooseOne: 'Możesz wziąć tylko jedno',
  take: 'F: weź',
  swapWeapon: (name: string) => `F: zamień, zostawisz: ${name}`,
  swapSpell: 'Q lub E: zamień to zaklęcie',
  controlsTitle: 'Sterowanie',
  gearTitle: 'Broń i zaklęcia',
  artifactsTitle: 'Artefakty',
  noArtifacts: 'Jeszcze żadnych',
  upgrades: {
    vigor: ['Krzepa', 'Jedno serce więcej, od razu pełne'],
    blade: ['Ostrzejsza stal', `Broń biała zadaje o ${pct(UP.blade)} więcej obrażeń`],
    swift: ['Lekkie ostrze', `Broń biała uderza o ${pct(UP.swift)} szybciej`],
    grip: ['Pewna ręka', `Łuk i kostur strzelają o ${pct(UP.grip)} szybciej`],
    tip: ['Celne oko', `Łuk i kostur zadają o ${pct(UP.tip)} więcej obrażeń`],
    boots: ['Miękkie buty', `Bieg szybszy o ${pct(UP.boots)}`],
    cape: ['Krótszy płaszcz', `Przerwa między unikami krótsza o ${pct(UP.cape)}`],
    lantern: ['Jaśniejsza lampa', `Mgła odsuwa się o ${pct(UP.lantern)} dalej`],
    clover: ['Łut szczęścia', `Szansa na serce po walce większa o ${pct(UP.clover)}`],
    focus: ['Skupienie', `Masz ${pct(UP.focus)} szans, że zaklęcie nie zużyje ładunków`],
    power: ['Potęga', `Zaklęcia zadają o ${pct(UP.power)} więcej obrażeń`],
  } as Record<UpgradeId, [string, string]>,
  artifacts: {
    fang: ['Kieł ghula', `Co ${ART.fangKills} pokonanych wrogów leczy pół serca`],
    ember: ['Popiół z lampy', 'Ciężkie ciosy, pełne naciągi łuku i zaklęcia ofensywne podpalają'],
    spark: ['Iskra dzwonu', `Co ${ART.sparkEvery}. trafienie razi piorunem pobliskich wrogów`],
    thorns: ['Cierniowy płaszcz', 'Unik rani wrogów, przez których przelatujesz'],
    split: ['Potrójna cięciwa', 'Łuk i kostur wypuszczają dwa dodatkowe, słabsze pociski'],
    guard: ['Czaszka strażnika', 'Pierwszy cios w każdej komnacie nie robi ci krzywdy'],
    eye: ['Oko kultysty', `Widzisz oczy wrogów z daleka. Ukryci we mgle dostają o ${pct(ART.eyeBonus)} więcej obrażeń`],
    bile: ['Fiolka żółci', 'Każde trafienie zatruwa'],
    urn: ['Trupi dzban', 'Wróg, który ginie zatruty lub w ogniu, wybucha'],
    vengeance: ['Kamień zemsty', `Po otrzymaniu ciosu przez ${ART.vengeanceTime} s zadajesz o ${pct(ART.vengeanceBonus)} więcej obrażeń`],
    feather: ['Pióro kruka', `Pierwszy atak do ${dec(ART.featherTime)} s po uniku zadaje podwójne obrażenia`],
    breath: ['Ostatni oddech', `Z jednym sercem lub mniej atakujesz o ${pct(ART.breathSpeed)} szybciej`],
  } as Record<ArtifactId, [string, string]>,
  weapons: {
    sword: ['Miecz', 'Trzeci cios serii ogłusza'],
    axe: ['Topór', 'Powolny, szeroki zamach. Każdy cios ogłusza'],
    daggers: ['Sztylety', `Szybkie i krótkie. ${WEAPONS.daggers.ambush}x obrażenia, gdy wróg szykuje cios`],
    spear: ['Włócznia', 'Daleki sztych, przebija wszystkich w linii'],
    bow: ['Łuk', 'Przytrzymaj atak. Pełny naciąg przebija wrogów'],
    staff: ['Kostur', `Pociski skręcają do celu. Trzymany w dłoni wzmacnia zaklęcia o ${pct(WEAPONS.staff.spellPower)}`],
  } as Record<WeaponId, [string, string]>,
  spells: {
    fireball: ['Kula ognia', `Wielki wybuch, który podpala wszystkich wokół.\n${cost('fireball')}`],
    frost: ['Oddech zimy', `Mróz trzyma wszystkich wrogów przez ${SPELLS.frost.freeze} s. Zamrożeni dostają podwójne obrażenia.\n${cost('frost')}`],
    storm: ['Gniew burzy', `Przez ${SPELLS.storm.time} s pioruny same rażą wrogów, także we mgle.\n${cost('storm')}`],
    ward: ['Tarcza dusz', `Przez ${SPELLS.ward.time} s zatrzymuje każdy cios i odrzuca wrogów.\n${cost('ward')}`],
    blink: ['Krok cienia', `Skok w miejsce kursora. Cień, który zostaje, wybucha.\n${cost('blink')}`],
    spirits: ['Zew umarłych', `${SPELLS.spirits.count} duchy same szukają wrogów, przez ściany.\n${cost('spirits')}`],
  } as Record<SpellId, [string, string]>,
  soundOn: 'Dźwięk włączony',
  soundOff: 'Dźwięk wyłączony',
};
