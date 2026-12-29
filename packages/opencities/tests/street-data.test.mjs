import assert from "node:assert/strict";
import { test } from "node:test";
import { liftedFrom, shopsFrom } from "../src/builder/street.mjs";
import { checkStreet } from "../src/check.mjs";

test("street paths need four lists of valid shapes and any sett counts must fit their lists", () => {
  const check = (paths) => checkStreet({ source: "OpenStreetMap", read: "2026-12-28", shops: [], paths }, { center: [49, 1], reach: 1000 });
  const paths = { walk: [[4.5, 0, 0, 20, 0]], plazas: [[0, 0, 0, 10, 10, 0]], cycles: [[2.2, 0, -4, 20, -4]], blue: [] };
  assert.deepEqual(check(), []);
  assert.deepEqual(check(paths), []);
  assert.deepEqual(check({ ...paths, setts: [1, 0] }), []);
  for (const key of Object.keys(paths)) assert.match(check({ ...paths, [key]: undefined })[0], /paths/);
  for (const bad of [{ walk: [[0, 0, 0, 20, 0]] }, { plazas: [[0, 0, 0, 10]] }, { blue: [[2, 0, 0, 10, 0, 8]] }, { cycles: [[2, 0.5, 0, 20, 0]] }, { walk: [[4, 0, 0, 9000, 0]] }]) {
    assert.match(check({ ...paths, ...bad })[0], /paths/);
  }
  for (const setts of [null, [1], [1, 0, 0], [0.5, 0], [0, -1], [2, 0], [0, 2]]) assert.match(check({ ...paths, setts })[0], /setts/);
});

test("only buildings that really stand above the street are raised", () => {
  const b = (id, tags) => ({ type: "way", id, tags: { building: "yes", ...tags } });
  const { raised, buried } = liftedFrom([b(1, { layer: "1", building: "government" }), b(2, { layer: "3", building: "train_station" }), b(3, { building: "bridge" }), b(4, { min_height: "6" }), b(5, { "building:min_level": "2" }), b(6, { min_height: "1" }), b(7, { location: "underground" })]);
  assert.deepEqual(raised, { w2: 0, w3: "bridge", w4: 6, w5: 6.8 });
  assert.deepEqual(buried, ["w7"]);
});

test("shops keep what the map says and drop what is gone", () => {
  const at = { lat: 41.88, lon: -87.63 }, shops = shopsFrom([
    { type: "node", id: 1, ...at, tags: { name: "A", amenity: "cafe", website: "example.com", opening_hours: "24/7" } }, { type: "way", id: 2, center: at, tags: { name: "A", shop: "coffee" } },
    { type: "node", id: 3, ...at, tags: { name: "B", shop: "vacant" } }, { type: "node", id: 4, ...at, tags: { name: "C", "disused:shop": "yes", shop: "shoes" } }, { type: "node", id: 5, ...at, tags: { name: "D", shop: "books", website: "https://www.yelp.com/d" } },
  ]);
  assert.deepEqual(shops.map((s) => [s.id, s.kind, s.website]), [["n1", "cafe", "https://example.com/"], ["n5", "books", undefined]]);
});


test("mapped doors use finite scene meters and distinct positions on permitted buildings", () => {
  const check = (doors) => checkStreet({ source: "OpenStreetMap", read: "2026-12-29", timeZone: "Europe/Paris", shops: [], doors },
    { center: [49, 1], reach: 1000, private: ["w42"] });
  const door = ["w12", -11.2, 1.625];
  assert.deepEqual(check([door, ["w12", -5, 1.625]]), []);
  assert.deepEqual(check(undefined), []);
  for (const row of [null, {}, "w12", ["w42", 1, 2], ["wrong", 1, 2], ["w12", Infinity, 4], ["w12", 2000, 4], [...door, 1]]) {
    assert.match(check([row])[0], /doors/);
  }
  assert.match(check([door, door])[0], /doors/);
  assert.match(check(null)[0], /doors/);
});

test("entrance surrounds cover the door once and stay below signs", () => {
  const door = ["w12", 8, 2], surround = [...door, -1.4, 0.81, 2.91];
  const check = (doors) => checkStreet({ source: "OpenStreetMap", read: "2026-12-29", timeZone: "Europe/Paris", shops: [], doors }, { center: [49, 1], reach: 1000 });
  assert.deepEqual(check([surround]), []);
  assert.deepEqual(check([[...door, -0.81, 1.48, 2.5]]), []);
  assert.match(check([[...door, -0.81, 1.48, 2.49]])[0], /doors/);
  assert.match(check([door, surround])[0], /doors/);
  for (const dims of [[0.81, -0.81, 2.68], [-1.6, 0.9, 2.8], [-0.81, 0.81, 1], [-0.85, 0.85, 3.2]]) {
    assert.match(check([[...door, ...dims]])[0], /doors/);
  }
});
