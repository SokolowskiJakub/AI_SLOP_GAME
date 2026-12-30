import { SMALL, type ArtifactId } from '../data/artifacts';
import type { PropKind } from '../data/props';
import { ARTIFACT_PRICE, SHOP_ARTIFACTS, SHOP_WARES, SMALL_PRICE, WARES, type Ware } from '../data/shop';
import type { Rng } from '../core/rng';
import { onStand, type Room } from './dungeon';

/**
 * Furniture of the shop. The counter always faces the viewer and stands away from the wall, so the way in may be on any side.
 * What stands on the counter shares its tiles.
 */
export const SHOP: [PropKind, readonly [number, number][]][] = [
  ['keeper', [[14, 5]]], ['counter', [[13, 6]]], ['coinscales', [[13, 6]]], ['coinjar', [[16, 6]]], ['cheese', [[12, 6]]], ['lanterns', [[17, 6]]],
  ['coatrack', [[11, 4]]], ['drawerbed', [[18, 4]]], ['cheesetable', [[8, 5]]], ['swordbarrel', [[21, 5]]],
  ['junk', [[6, 2], [22, 2]]], ['shoplantern', [[11, 2], [18, 2]]], ['shopcrates', [[2, 2]]], ['barrel', [[4, 2]]], ['noticeboard', [[26, 2]]],
  ['grainsacks', [[25, 12]]], ['crate', [[2, 12], [27, 12]]], ['jar', [[3, 12], [28, 2]]],
];
/** Left tiles of the cushions: small things and artifacts take turns. For a regular customer there is one artifact more. */
const CUSHIONS = [4, 9, 14, 19, 24], MORE_CUSHIONS = [2, 7, 12, 16, 21, 26], CUSHION_ROW = 10;
const RARE = [1, 3], MORE_RARE = [1, 3, 4];

/** Lays the goods on the cushions; too few artifacts leave a cushion empty. */
export function stockShop(rng: Rng, room: Room, artifacts: ArtifactId[]): void {
  const wares = rng.shuffle(Object.keys(WARES) as Ware[]).slice(0, SHOP_WARES), rare = [...artifacts], more = artifacts.length > SHOP_ARTIFACTS;
  (more ? MORE_CUSHIONS : CUSHIONS).forEach((c, i) => {
    const stand = { kind: 'cushion' as const, c, r: CUSHION_ROW }, at = onStand(stand);
    room.props.push(stand);
    if (!(more ? MORE_RARE : RARE).includes(i)) { const kind = wares.pop()!; room.pickups.push({ kind, price: WARES[kind], ...at }); return; }
    const id = rare.shift();
    if (id) room.pickups.push({ kind: 'artifact', id, offer: false, price: rng.int(...(SMALL.includes(id) ? SMALL_PRICE : ARTIFACT_PRICE)), ...at });
  });
}
