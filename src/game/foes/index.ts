import type { EnemyKind } from '../../data/balance';
import type { GameScene } from '../../scenes/GameScene';
import type { Enemy } from '../Enemy';
import { Anchorman } from './Anchorman';
import { BoneRoller } from './BoneRoller';
import { FlyingBook } from './FlyingBook';
import { Jellyfish } from './Jellyfish';
import { Lamplighter } from './Lamplighter';
import { Librarian } from './Librarian';
import { Mourner } from './Mourner';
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
};
