import type { ArtifactId } from '../data/artifacts';
import type { PropKind } from '../data/props';
import { ARTIFACT_PRICE, SHOP_WARES, WARES, type Ware } from '../data/shop';
import type { Rng } from '../core/rng';
import { onStand, type Room } from './dungeon';

/** Furniture of the shop. The counter always faces the viewer and stands away from the wall, so the way in may be on any side. */
export const SHOP: [PropKind, readonly [number, number][]][] = [
  ['keeper', [[14, 5]]], ['counter', [[13, 6]]], ['cheese', [[11, 6], [27, 3]]], ['lanterns', [[18, 6]]],
  ['junk', [[6, 2], [9, 2], [21, 2], [24, 2]]], ['barrel', [[2, 2], [27, 12]]], ['crate', [[3, 2], [2, 12], [26, 12]]], ['jar', [[3, 12], [27, 2]]],
];
/** Left tiles of the cushions: small things and artifacts take turns. */
const CUSHIONS = [4, 9, 14, 19, 24], CUSHION_ROW = 10;

/** Lays the goods on the cushions; too few artifacts leave a cushion empty. */
export function stockShop(rng: Rng, room: Room, artifacts: ArtifactId[]): void {
  const wares = rng.shuffle(Object.keys(WARES) as Ware[]).slice(0, SHOP_WARES), rare = [...artifacts];
  CUSHIONS.forEach((c, i) => {
    const stand = { kind: 'cushion' as const, c, r: CUSHION_ROW }, at = onStand(stand);
    room.props.push(stand);
    if (i % 2 === 0) { const kind = wares.pop()!; room.pickups.push({ kind, price: WARES[kind], ...at }); return; }
    const id = rare.shift();
    if (id) room.pickups.push({ kind: 'artifact', id, offer: false, price: rng.int(...ARTIFACT_PRICE), ...at });
  });
}
