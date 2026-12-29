import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector2 } from "three";
import { buildingGeometry } from "../src/engine/build.ts";
import { compact } from "../src/engine/corners.ts";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { packRows, unpackRows } from "../src/engine/pack.ts";
import { partGeometry, partSteps, windowRows } from "../src/engine/parts.ts";
import { cut } from "../src/engine/squares.ts";

const look = { front: { bay: 3, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const house = [12, 0, 0, 0, 0, 4, "", "", 1, "w1", 0, 0, 24, 0, 24, 12, 0, 12];
const flat = () => 0, known = () => 1;
const walls = (doors, part = house, ground = flat, kind = known) => partGeometry([part], kind, ground, look, [], true, doors);
const straight = (doors) => buildingGeometry({ buildings: [["w1", 12, ...house.slice(10)]], stadiums: [], doors }, flat, known, look, [1], false, true);
const panels = (geometry) => {
  const { position: p, aWall: w, aTurn: turn } = geometry.attributes, out = [];
  for (let i = 0; i < geometry.index.count; i += 3) {
    const [a, b, c] = geometry.index.array.subarray(i, i + 3);
    if (turn.getZ(a) < 0.99 || w.getY(a) || w.getY(b) || w.getY(c) <= 0) continue;
    const flags = turn.array[a * 4 + 3];
    for (const j of [b, c]) assert.equal(turn.array[j * 4 + 3], flags);
    out.push([p.getX(a), p.getX(b), w.getX(a), w.getX(b), flags]);
  }
  return out;
};

test("a mapped doorway replaces only the first row of the bays its frame meets, on both kinds of house", () => {
  for (const draw of [walls, straight]) {
    const clear = [[0, 12, 0, 4, 8]];
    assert.deepEqual(panels(draw()), clear);
    assert.deepEqual(panels(draw({ w1: [[2, -6], [6, 0.03], [-2, 0]], w2: [[3, 0]] })), clear);
    assert.deepEqual(panels(draw({ w1: [[1.5, 0], [10.5, 0]] })), [[0, 3, 0, 1, 40], [3, 9, 1, 3, 8], [9, 12, 3, 4, 40]]);
    assert.deepEqual(panels(draw({ w1: [[6, 0.01]] })), [[0, 3, 0, 1, 8], [3, 9, 1, 3, 40], [9, 12, 3, 4, 8]]);
  }
});

test("a partial bay keeps its fractional start, including when a door spans the next bay", () => {
  const a = new Vector2(0, 0), b = new Vector2(0, 4);
  const runs = (z) => windowRows(a, b, 4, 3.25, 4.5, 0.27, [[0, z]]);
  assert.deepEqual(runs(-1.3), [{ end: 0.75, skip: 1 }, { end: 1.25, skip: 0 }]);
  assert.deepEqual(runs(-2.4), [{ end: 1.25, skip: 1 }]);
  assert.equal(runs(3), undefined);
});

test("a door cannot revive a buried floor or change glass, upper wings, shops or contributed walls", () => {
  const doors = { w1: [[7.5, 0]] };
  for (const part of [house.with(1, 3), house.with(5, 1), house.with(8, CONTRIBUTED), house.with(0, 25)]) {
    assert.deepEqual(walls(doors, part).attributes.aTurn.array, walls(undefined, part).attributes.aTurn.array);
  }
  assert.deepEqual(walls(doors, house, flat, () => 3).attributes.aTurn.array, walls(undefined, house, flat, () => 3).attributes.aTurn.array);
  const hill = (x) => x === 12 ? 1 : x < 3 ? 0 : x < 9 ? 4.6 : 1;
  assert.deepEqual(panels(walls(doors, house.with(0, 16), hill)), panels(walls(undefined, house.with(0, 16), hill)));
});

test("a square brings only the doors on its own buildings, in packed and fallback maps", () => {
  const doors = { w1: [[6, 0]], w2: [[-3000, 0]], w3: [[0, 0]] };
  const buildings = [["w2", 12, -6000, 0, -5976, 0, -5976, 12, -6000, 12]];
  const { rows, base } = cut({ parts: [house], buildings, stadiums: [], doors }, [47.47, -0.55]);
  assert.equal(base.doors, undefined);
  assert.equal(rows.size, 2);
  for (const r of rows.values()) {
    const id = r.p.length ? "w1" : "w2";
    assert.deepEqual(r.doors, { [id]: doors[id] });
    assert.deepEqual(unpackRows(JSON.parse(JSON.stringify(packRows(r)))), r);
  }
});

test("an interrupted build and its rebuild keep all entrance flags after packing", () => {
  const parts = Array.from({ length: 270 }, (_, i) => house.with(8, i).with(9, "w" + i));
  const doors = { w1: [[1.5, 0]], w266: [[6, 0]] };
  const args = [parts, known, flat, look];
  const direct = compact(partGeometry(...args, [], false, doors)), jobs = partSteps(...args, true, doors);
  for (const work of jobs.prepare) work();
  for (const g of [jobs.make(), jobs.make()]) {
    assert.deepEqual(g.index.array, direct.index.array);
    for (const [k, attr] of Object.entries(direct.attributes)) assert.deepEqual(g.attributes[k].array, attr.array);
    assert.ok(panels(g).some((p) => p[4] === 40));
  }
});
