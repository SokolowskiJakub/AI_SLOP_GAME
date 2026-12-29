import { describe, expect, it } from 'vitest';
import { Aiming, FAR } from '../../src/game/aiming';

const me = { x: 200, y: 100 }, all = () => true;
const mark = (angle: number, distance: number) => ({ x: me.x + Math.cos(angle) * distance, y: me.y + Math.sin(angle) * distance, radius: 5 });
const RIGHT = { x: 1, y: 0 }, UP = { x: 0, y: -1 }, BOTH = { x: 1, y: -1 }, FRAME = 1 / 60;

describe('aiming without a mouse', () => {
  it('points straight ahead when nobody is there', () => {
    const aiming = new Aiming();
    aiming.turn(FRAME, UP, null);
    expect(aiming.at(me, [], all)).toEqual({ x: 200, y: 100 - FAR });
  });

  it('leans towards an enemy near the direction, and in eight directions reaches everybody', () => {
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2, eighth = (Math.round(angle / (Math.PI / 4)) * Math.PI) / 4, foe = mark(angle, 120), aiming = new Aiming();
      aiming.turn(FRAME, { x: Math.round(Math.cos(eighth)), y: Math.round(Math.sin(eighth)) }, null);
      expect(aiming.at(me, [foe], all), `${i}`).toEqual({ x: foe.x, y: foe.y });
    }
  });

  it('leaves alone those who stand elsewhere or cannot be seen', () => {
    const aiming = new Aiming(), ahead = { x: 200 + FAR, y: 100 };
    aiming.turn(FRAME, RIGHT, null);
    expect(aiming.at(me, [mark(Math.PI / 3, 60), mark(Math.PI, 20)], all)).toEqual(ahead);
    expect(aiming.at(me, [mark(0.1, 60)], () => false)).toEqual(ahead);
  });

  it('picks the closest of several, and a stick gets less help than the arrows', () => {
    const near = mark(0.2, 50), far = mark(0, 150), aiming = new Aiming(), stick = new Aiming();
    aiming.turn(FRAME, RIGHT, null);
    expect(aiming.at(me, [far, near], all)).toEqual({ x: near.x, y: near.y });
    stick.turn(FRAME, RIGHT, null, true);
    expect(stick.at(me, [mark(0.4, 120)], all)).toEqual({ x: 200 + FAR, y: 100 });
  });

  it('keeps a diagonal when one of its keys goes up a moment earlier', () => {
    const aiming = new Aiming();
    aiming.turn(FRAME, BOTH, null);
    aiming.turn(FRAME, RIGHT, null);
    aiming.turn(FRAME, RIGHT, null);
    aiming.turn(FRAME, null, null);
    const { x, y } = aiming.at(me, [], all);
    expect(x - me.x).toBeCloseTo(me.y - y);
    // Held longer, one key means what it says
    aiming.turn(FRAME, BOTH, null);
    for (let i = 0; i < 6; i++) aiming.turn(FRAME, RIGHT, null);
    expect(aiming.at(me, [], all)).toEqual({ x: 200 + FAR, y: 100 });
  });

  it('looks where the hero walks, but not right after an attack', () => {
    const aiming = new Aiming();
    aiming.turn(FRAME, RIGHT, UP);
    aiming.turn(FRAME, null, UP);
    expect(aiming.at(me, [], all).x).toBe(200 + FAR);
    for (let i = 0; i < 15; i++) aiming.turn(FRAME, null, UP);
    expect(aiming.at(me, [], all)).toEqual({ x: 200, y: 100 - FAR });
    // Standing still changes nothing
    aiming.turn(FRAME, null, null);
    expect(aiming.at(me, [], all)).toEqual({ x: 200, y: 100 - FAR });
  });
});
