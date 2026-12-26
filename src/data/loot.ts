/** Co i jak często wypada. Szanse od 0 do 1, wagi względem siebie. Życie i zbroja liczone w połówkach serc. */

/** Rzeczy, które podnosi się samym wejściem na nie. */
export type Loose = 'halfHeart' | 'heart' | 'halfArmor' | 'armor' | 'key';
/** Rysunki, które nazywają się inaczej niż rzecz. */
export const LOOSE_ART: Partial<Record<Loose, string>> = { halfHeart: 'heartHalf', halfArmor: 'armorHalf' };
export const HEALS: Partial<Record<Loose, number>> = { halfHeart: 1, heart: 2 };
/** Zbroja nakłada się na serca i pierwsza przyjmuje ciosy. Nie leczy i nie da się jej mieć więcej niż serc. */
export const ARMORS: Partial<Record<Loose, number>> = { halfArmor: 1, armor: 2 };

/** Drop po oczyszczeniu komnaty: najpierw szansa, że cokolwiek wypadnie, potem losowanie wagami. */
export const CLEAR_CHANCE = 0.6;
export const CLEAR_LOOT: Record<Loose | 'souls', number> = { halfHeart: 5, heart: 2, halfArmor: 3, armor: 1, key: 2, souls: 3 };
export const CLEAR_SOULS = 4;
/** Przy tylu połówkach serc i zbroi razem albo mniej po walce na pewno wypada całe serce. */
export const PITY_HP = 3;

/** Z rozbitej beczki, skrzynki lub dzbana. Reszta szans to nic. */
export const BREAK_LOOT: Partial<Record<Loose | 'souls', number>> = { souls: 0.14, halfHeart: 0.05, key: 0.03, halfArmor: 0.02 };

/** Zawartość drewnianej skrzyni; wagi. Okuta skrzynia zawsze daje wybór artefaktu. */
export const CHEST_LOOT = { souls: 3, hearts: 3, armor: 2, key: 2, charge: 2 };
export const CHEST_SOULS = 6;
