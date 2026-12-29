import assert from "node:assert/strict";
import test from "node:test";
import { placement, spotOf } from "../src/engine/lanes.ts";
import { aroundRefuges } from "../src/engine/explore/refuges.ts";
import * as THREE from "three";
import { checkStreet } from "../src/check.mjs";
import { streetsOf } from "../src/engine/explore/streets.ts";

const record = [0, -1, 0, 1, 4, 9, 3];
const check = (refuges) => checkStreet({ source: "OpenStreetMap", timeZone: "Europe/Paris", read: "2026-12-29", shops: [], refuges }, { center: [48, 0], reach: 1000 });
test("refuges need two different kerbs and enough room for the crossing and the rounded ends", () => {
  for (const data of [undefined, [], [record]]) assert.deepEqual(check(data), []);
  for (const data of [null, {}, [null], [record.slice(1)], [record, record], [record, [0, 1, 0, -1, 9, 4, 3]],
    [[0, 0, 0, 0, 4, 9, 3]], [[0, 0, 0, 8, 8, 9, 3]], [[0, 0, 0, 2, 2, 7, 3]],
    [[0, 0, 0, 2, 9, 7, 0]], [[0, 0, 0, 2, 9, 45, 2]], [[0, 0, 0, 2, 9, NaN, 2]], [[1111, 0, 1111, 2, 5, 6, 2]]])
    assert.match(check(data)[0], /refuges/);
});

function trial(t) {
  const scene = new THREE.Scene();
  const ground = (x, z) => .025 * x - .012 * z;
  const streets = streetsOf(scene, [[10, -70, 0, 70, 0]], [], ground, { defines: {}, uniforms: {} });
  const lift = (x, z) => streets.floor(x, ground(x, z), z) - ground(x, z);
  const island = () => scene.children.find(m => m.renderOrder === 5.35);
  t.after(() => { streets.dispose(); assert.equal(scene.children.length, 0); });
  return { streets, lift, island };
}
const near = (a,b) => assert.ok(Math.abs(a-b) < .003, a + " vs " + b);

test("two lowered kerbs meet across a slope, with a higher stone nose at either end", (t) => {
  const { streets, lift, island } = trial(t);
  streets.follow(0, 0, []);
  assert.equal(island(), undefined);
  streets.refuges([record]);
  assert.ok(streets.follow(0, 0, []));
  assert.equal(island().material, streets.materials()[0]);
  for (let j = -19; j <= 19; j++) for (const x of [-1.49, 0, 1.49]) near(lift(x, j / 20), .05);
  for (const x of [-8.9, -4, 3, 3.9]) near(lift(x, 0), .14);
  for (const [x, z] of [[-9.1, 0], [4.1, 0], [0, 1.05], [3.9, .8]]) near(lift(x,z), 0);
  near(lift(1.875, 0), .095);
  assert.equal(streets.floor(3, 5, 0), 5);
});

test("paths and a late, rotated refuge keep their own buffer layouts and floor cells", (t) => {
  const { streets, lift, island } = trial(t);
  streets.refuges([[.8, -.6, -.8, .6, 4, 9, 3]]);
  streets.follow(600, 0, []);
  assert.equal(island(), undefined);
  streets.follow(0, 0, []);
  streets.paths({ walk: [], cycles: [], blue: [], plazas: [] });
  streets.follow(0, 0, []);
  const m = island();
  for (const attr of Object.values(m.geometry.attributes)) {
    assert.equal(attr.count, m.geometry.attributes.position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.equal(m.geometry.attributes.aRoad.itemSize, 3);
  assert.ok(m.geometry.index.array.every(i => i < m.geometry.attributes.position.count));
  near(lift(0, 0), .05);
  near(lift(-1.8, -2.4), .14);
  streets.follow(500, 500, []);
  assert.equal(m.visible, false);
  near(lift(0, 0), 0);
  streets.follow(0, 0, []);
  assert.equal(island(), m);
  assert.equal(m.visible, true);
  near(lift(0, 0), .05);
  streets.refuges([]);
  streets.follow(0, 0, []);
  near(lift(0, 0), 0);
});

test("on a divided road only the inside lane eases away and returns, without shifting a stop", () => {
  const car = { points: [{ x:-80, y:0 }, { x:80, y:0 }], lengths:[160], total:160, at:0, speed:8, now:8, route:0, lane:1, offset:3.4, kind:0, seed:0, rolled:0, brake:0 };
  const detour = aroundRefuges([[0, 2, 0, 4, 6, 8, 3, true]]);
  function track(c) {
    const p = spotOf(c), place = placement([c], () => 0, false, detour);
    return x => { c.at = 80 + x; place(0, p, 0); near(p.x, x); return p.z; };
  }
  const inside = track(car);
  near(inside(-60), 3.4);
  for (let x = -8; x <= 6; x += .25) assert.ok(inside(x) < .3);
  near(inside(60), 3.4);
  for (const offset of [1.75, 2.25, 2.75, 3.4]) {
    const lane = track({ ...car, offset });
    near(lane(-60), offset);
    near(lane(0), .2);
    near(lane(60), offset);
  }
  near(track({ ...car, lane:-1 })(0), -3.4);
  near(track({ ...car, lane:undefined })(0), 3.4);
  near(track({ ...car, heights:[5,5] })(0), 3.4);
  const other = track({ ...car, points:[{ x:-80, y:12 },{ x:80, y:12 }] });
  near(other(0), -8.6);
});

test("a solid median has no lowered crossing and keeps both rounded tips", (t) => {
  const block = [0, -1, 0, 1, 1.21, 7, "median"];
  assert.deepEqual(check([block]), []);
  for (const bad of [[...block, true], [...block, false], [0, -1, 0, 1, 1, 7, "median"],
    [0, -1, 0, 1, 4, 7, "unknown"], [0, -1, 0, 1, 4, 7, "2"]])
    assert.match(check([bad])[0], /refuges/);
  const { streets, lift, island } = trial(t);
  streets.refuges([block]);
  streets.follow(0, 0, []);
  for (const x of [-6.9, -3, -1, 0, .5, 1.1]) near(lift(x, 0), .14);
  for (const x of [-7.1, 1.4]) near(lift(x, 0), 0);
  near(lift(1, .9), 0);
  const g = island().geometry;
  assert.ok(g.index.array.every(i => i < g.attributes.position.count));
  for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
});
