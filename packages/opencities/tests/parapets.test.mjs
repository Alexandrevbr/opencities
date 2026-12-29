import assert from "node:assert/strict";
import { test } from "node:test";
import { checkModel } from "../src/check.mjs";
import { placeModel } from "../src/builder/models.mjs";
import { worldOf } from "../src/engine/explore/collide.ts";
import { solidsOf } from "../src/engine/pick.ts";

const center = [45, 0], ground = () => 3;
const corners = [-100, 0, -100, 200, 0, 0, 0, 0, 200, -200, 0, 0, 100, 300, -100];
const line = [-400, 900, 200, 400, 1100, 200, 95, 20, 45];
const model = {
  id: "hill-fort", name: "Hill Fort", building: "w1", by: "someone", at: [45.0001, 0], source: "https://example.org/hill-fort",
  license: "MIT", notes: "Simplified.", near: true, corners, faces: [["#cdc3b1", "stone", 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]], parapets: [line],
};
const check = (change) => checkModel({ ...model, ...change }, "hill-fort.json", { center, reach: 1000, outlines: new Map([["w1", []]]) });
const solids = (m, all = true) => solidsOf({ buildings: [], models: [placeModel(m, center, ground)] }, ground, all);
const walk = (roof = () => 13) => worldOf(solids(model), ground, [], roof);

test("only detailed buildings with valid, bounded parapets can supply walking edges", () => {
  assert.deepEqual(check({}), []);
  for (const change of [{ near: false }, { open: true }, { parapets: [] }, { parapets: [null] }, { parapets: [line.slice(1)] }, { parapets: Array(257).fill(line) }]) {
    assert.match(check(change).join(" "), /parapets/);
  }
  for (const [i, v] of [[0, 100000], [1, -3], [3, -400], [4, 9000], [5, 1.01], [6, 301], [7, 0], [8, 201]]) {
    assert.match(check({ parapets: [line.with(i, v)] }).join(" "), /parapets/);
  }
});

test("roof edges follow the model origin and are absent from tap targets", () => {
  assert.equal(solids(model, false)[0].parapets, undefined);
  const [wall] = solids(model)[0].parapets;
  assert.deepEqual(wall, { x: -4, y: 12, z: -13.1, dx: 8, dy: 2, dz: 0, height: .95, half: .2, limit: .45 });
  assert.equal(solids({ ...model, parapets: undefined })[0].parapets, undefined);
});

test("approaching from either side slides along a parapet but leaves the narrow walk usable", () => {
  const w = walk();
  for (const side of [-1, 1]) {
    const p = { x: 0, y: 13, z: -13.1 + side * .1 };
    assert.ok(w.push(p, .35, 1.8));
    assert.equal(p.x, 0);
    assert.ok(Math.abs(p.z + 13.1 - side * .45) < 1e-8);
    assert.equal(w.push(p, .35, 1.8), false);
  }
  const exact = { x: 0, y: 13, z: -13.1 };
  assert.ok(w.push(exact, .35, 1.8));
  assert.ok(Math.abs(exact.z + 13.1) > .44);
  assert.equal(w.push({ x: 4.5, y: 13, z: -13.1 }, .35, 1.8), false);
});

test("the top and bottom of the edge slope together, leaving room above and underneath", () => {
  const w = walk(() => 3);
  assert.equal(w.push({ x: -3, y: 13.3, z: -13 }, .35, 1.8), false);
  assert.equal(w.push({ x: 3, y: 13.3, z: -13 }, .35, 1.8), true);
  assert.equal(w.push({ x: 3, y: 11, z: -13 }, .35, 1.8), false);
  assert.equal(w.push({ x: -3, y: 11, z: -13 }, .35, 1.8), true);
});

test("the simplified coping cannot lift a walker onto the wall or lower an airborne visitor", () => {
  const w = walk(() => 14.05);
  assert.equal(w.floor(0, 13, -12.55), 13);
  assert.equal(w.floor(0, 13, -10), 14.05);
  assert.equal(w.floor(0, 15, -12.55), 14.05);
  assert.equal(worldOf(solids({ ...model, parapets: undefined }), ground, [], () => 14.05).floor(0, 13, -12.55), 14.05);
});
