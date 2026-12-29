import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { streetsOf } from "../src/engine/explore/streets.ts";
import { carriesMedian, coverCrests } from "../src/engine/explore/road-crest.ts";

const median = [40, -1, 40, 1, 8, 8, "median"];
function street(t, { row = median, rise = .04, quay = false, country = false, bands = false, reverse = false, regular = false, profile, pits = [] } = {}) {
  // At 55 m, the usual 54 m sample is within 2% of the end. This leaves
  // a four metre chord across the crest centred at 53 m.
  const scene = new THREE.Scene(), road = reverse ? [10, 110, 0, 0, 0] : [10, 0, 0, 110, 0];
  const peak = regular ? 31.5 : 53;
  const ground = (x, z) => .01 * z + (profile ? profile(z) : rise) * Math.max(0, 1 - Math.abs((reverse ? 55 - x : x) - peak) / (regular ? 1.5 : 2));
  const streets = streetsOf(scene, [road], [], ground, { defines: {}, uniforms: {} }, country, pits);
  t.after(() => streets.dispose());
  if (quay) streets.sidewalks(() => ({ quay }));
  if (bands) streets.zebras([[0, 0, 55, 0, 8, 0, [1, 0]]]);
  streets.refuges(row ? [row] : []);
  streets.follow(25, 0, []);
  const [curb, roadMesh] = scene.children;
  const { geometry } = roadMesh;
  const count = geometry.attributes.position.count;
  for (const a of Object.values(geometry.attributes)) {
    assert.equal(a.count, count);
    assert.ok(a.array.every(Number.isFinite));
  }
  assert.ok(geometry.index.array.every(i => i < count));
  const section = mesh => {
    const { position: p, aAlong, aRoad } = mesh.geometry.attributes;
    const points = [];
    for (let i = 0; i < p.count; i++) if (aAlong.getX(i) === peak) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).multiply(mesh.scale).add(mesh.position);
      points.push([v.x, v.z, v.y - ground(v.x, v.z), aRoad.getX(i) / 512]);
    }
    return points;
  };
  return { streets, road: () => section(roadMesh), sidewalk: () => section(curb) };
}

test("a long step over a crest on a divided street keeps paint, curbs and asphalt together", t => {
  for (const reverse of [false, true]) {
    const { streets, road, sidewalk } = street(t, { reverse });
    assert.equal(road().length, 7);
    assert.deepEqual(sidewalk(), []);
    for (const [x, z, y, across] of road()) {
      assert.equal(x, reverse ? 2 : 53);
      assert.ok(Math.abs(y - .03) < .0011);
      assert.ok(across === (reverse ? z : -z));
      assert.ok(Math.abs(z) < 5);
    }
    const before = road();
    streets.follow(500, 500, []);
    streets.follow(50, 0, []);
    assert.deepEqual(road(), before);
    streets.refuges([]);
    streets.follow(50, 0, []);
    assert.deepEqual(road(), []);
  }
});

test("a valley, a large break, a quay or an unrelated island leaves the existing road grid alone", t => {
  for (const options of [{ rise: -.04 }, { rise: .02 }, { rise: .15 }, { quay: true }, { country: true },
    { bands: true }, { row: null }, { row: [40, -1, 40, 1, 8, 8, 2] }, { row: [40, 7, 40, 9, 8, 8, "median"] }]) {
    const { road, sidewalk } = street(t, options);
    assert.deepEqual(road(), [], JSON.stringify(options));
    assert.deepEqual(sidewalk(), [], JSON.stringify(options));
  }
});

test("a full crest between regular samples keeps the gutter and both curbs joined", t => {
  for (const reverse of [false, true]) {
    const { road, sidewalk, streets } = street(t, { regular: true, reverse });
    const asphalt = road(), curb = sidewalk();
    assert.equal(asphalt.length, 5);
    assert.equal(curb.length, 8);
    for (const [x, z, y, across] of asphalt) {
      assert.equal(x, reverse ? 23.5 : 31.5);
      assert.ok(Math.abs(y - .03) < .0011);
      assert.ok(across === (reverse ? z : -z));
      if (Math.abs(z) !== 5) continue;
      const edge = curb.filter(c => c[0] === x && c[1] === z);
      assert.equal(edge.length, 2);
      assert.ok(edge.some(c => c[2] === y));
      assert.ok(edge.some(c => Math.abs(c[2] - y - .16) < .0011));
    }
    streets.follow(500, 500, []);
    streets.follow(25, 0, []);
    assert.deepEqual(road(), asphalt);
    assert.deepEqual(sidewalk(), curb);
  }
});

test("a regular section needs a continuous crest clear of cuts and surveyed approaches", t => {
  const pit = { edge: [[31, 4], [32, 4], [32, 6], [31, 6]], floor: [] };
  for (const options of [{ row: null }, { bands: true }, { country: true }, { quay: true }, { rise: .02 },
    { pits: [pit] }, { profile: z => z < 0 ? 0 : .04 }, { profile: z => z > 0 ? .15 : .04 },
    { profile: z => z ? .04 : -.04 }, { profile: z => z < -5 ? -.2 : .04 }]) {
    const { road, sidewalk } = street(t, { ...options, regular: true });
    assert.deepEqual(road(), []);
    assert.deepEqual(sidewalk(), []);
  }
});

test("an island in the box of a diagonal road can belong to a different street", () => {
  const diagonal = [10, 0, 0, 100, -100], line = [{ x: 0, y: 0 }, { x: 50, y: -50 }];
  assert.equal(carriesMedian([[30, 29, 30, 31, 8, 8, "median"]], diagonal, line), true);
  assert.equal(carriesMedian([[30, 9, 30, 11, 8, 8, "median"]], diagonal, line), false);
});

test("splitting any of the three long edges preserves winding, area and shared vertices", () => {
  for (let mask = 0; mask < 8; mask++) {
    const position = [0,.03,0, 0,.03,2, 4,.03,0, 4,.03,2], index = [0,1,2, 2,1,3];
    const road = [0,-1,1,99, 0,1,1,99, 4,-1,1,99, 4,1,1,99];
    const surface = { position, index, road, lie: Array(12).fill(0), way: Array(12).fill(0) };
    coverCrests(surface, 0, (x, z) => mask & (1 << z) ? .04 : 0, () => true);
    assert.equal(position.length / 3, 4 + [1, 2, 4].filter(bit => mask & bit).length);
    let total = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map(k => new THREE.Vector3().fromArray(position, 3 * k));
      const area = b.sub(a).cross(c.sub(a)).y / 2;
      assert.ok(area > 0);
      total += area;
    }
    assert.equal(total, 8);
  }
});
