import type { EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import type { Enemy } from '../Enemy';
import { Anchorman } from './Anchorman';
import { Bellowsman } from './Bellowsman';
import { BoneRoller } from './BoneRoller';
import { Armless, Headless } from './Failed';
import { FallingBell } from './FallingBell';
import { FlyingBook } from './FlyingBook';
import { Grinder } from './Grinder';
import { Jellyfish } from './Jellyfish';
import { Lamplighter } from './Lamplighter';
import { Librarian } from './Librarian';
import { Apprentice, Casting } from './Metal';
import { Meltpot } from './Meltpot';
import { Mourner } from './Mourner';
import { Smith } from './Smith';
import { TombMoth } from './TombMoth';

/** Enemies with ways of their own; the others are described in Enemy.ts. */
export const OWN_WAYS: Partial<Record<EnemyKind, new (g: GameScene, kind: EnemyKind, x: number, y: number) => Enemy>> = {
  flyingbook: FlyingBook,
  librarian: Librarian,
  mourner: Mourner,
  lamplighter: Lamplighter,
  boneroller: BoneRoller,
  tombmoth: TombMoth,
  jellyfish: Jellyfish,
  anchorman: Anchorman,
  bellowsman: Bellowsman,
  casting: Casting,
  fallingbell: FallingBell,
  grinder: Grinder,
  smith: Smith,
  meltpot: Meltpot,
  apprentice: Apprentice,
  armless: Armless,
  headless: Headless,
};
