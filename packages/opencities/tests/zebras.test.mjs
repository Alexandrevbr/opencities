import assert from "node:assert/strict";
import test from "node:test";
import { markedEnds } from "../src/engine/explore/zebras.ts";
import * as THREE from "three";
import { checkStreet } from "../src/check.mjs";
import { streetsOf } from "../src/engine/explore/streets.ts";

const record = [0, 0, 50, 0, 12, 0.3];
const check = (zebras, roads) => checkStreet({ source: "OpenStreetMap", read: "2026-12-29", timeZone: "Europe/Paris", shops: [], zebras }, { center: [49, 1], reach: 1000 }, roads);

test("surveyed crossings must be on one distinct approach and inside the place", () => {
  for (const data of [undefined, [], [record], [[0, 0, 12, 0, 12.2, 0.1]]]) assert.deepEqual(check(data), []);
  for (const data of [null, {}, [null], [record.slice(1)], [record, [0, 0, 50, 0, 11, 0]], [[0, 0, 50, 0, 2, 0]], [[0, 0, 50, 0, 12, 2]], [[0, 0, 0, 0, 0, 0]], [[0, 0, 50, 0, 21, 0]], [[0, 0, 50, 0, NaN, 0]], [[0, 0, 1200, 0, 7, 0]], [[0, 0, 11, 0, 12, 0]]])
    assert.match(check(data)[0], /zebras/);
});

test("the checker refuses a stale or ambiguous arm even when the number of streets matches", () => {
  const approach = [6, 0, 0, 100, 0], other = [6, 100, 0, 0, 0];
  assert.deepEqual(check([record], [approach]), []);
  assert.deepEqual(check([record], [other]), []);
  assert.match(check([record], [[6, 0, 0, 101, 0]])[0], /zebras/);
  assert.match(check([record], [approach, other])[0], /zebras/);
  assert.match(check([record, [0, 0, 0, 50, 0, 11]], [approach, other])[0], /zebras/);
});

// Sample the same signed half-width and interpolated distance that the shader sees on the centerline.
function street({ reverse, width = 6, country = false, first = true } = {}) {
  const scene = new THREE.Scene();
  const arm = reverse ? [width, 100, 0, 0, 0] : [width, 0, 0, 100, 0];
  const roads = [[8, 100, -90, 100, 0, 100, 90], arm];
  if (first) roads.push([8, 0, -90, 0, 0, 0, 90]);
  const streets = streetsOf(scene, roads, [], () => 0, { defines: {}, uniforms: {} }, country);
  const road = scene.children.find((m) => m.renderOrder === 5.2);
  function paint() {
    streets.follow(28, 0, []);
    const { position: p, aRoad: r } = road.geometry.attributes, line = [];
    for (let i = 0; i < p.count; i++) {
      if (r.getX(i) === 0 && Math.abs(r.getY(i)) / 512 === width / 2)
        line.push({ x: road.position.x + p.getX(i) * road.scale.x, d: r.getZ(i) / 128, markings: r.getY(i) < 0 || width >= 6 });
    }
    line.sort((a, b) => a.x - b.x);
    const stripes = [], stops = [];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (!a.markings) continue;
      for (const [test, out] of [[2.5, stripes], [5.4, stops]]) {
        const t = (test - a.d) / (b.d - a.d);
        if (t >= 0 && t < 1) out.push(+(a.x + t * (b.x - a.x)).toFixed(2));
      }
    }
    return { stripes, stops };
  }
  return { streets, paint };
}

for (const reverse of [false, true]) {
  test(`one mapped end replaces just its paint and curb, including after reload (reverse=${reverse})`, () => {
    const { streets, paint } = street({ reverse });
    const auto = { stripes: [6.5, 43.5], stops: [9.4, 40.6] };
    assert.deepEqual(paint(), auto);
    assert.ok(streets.floor(12, 0, 3.6) > 0.18);
    streets.zebras([record]);
    const measured = { stripes: [12, 43.5], stops: [14.9, 40.6] };
    assert.deepEqual(paint(), measured);
    assert.ok(streets.floor(12, 0, 3.6) < 0.04);
    streets.follow(450, 450, []);
    assert.deepEqual(paint(), measured);
    streets.zebras([[0, 0, 49.5, 0, 11, 0]]);
    assert.deepEqual(paint(), auto);
    streets.dispose();
    const narrow = street({ reverse, width: 5 });
    assert.deepEqual(narrow.paint(), { stripes: [], stops: [] });
    narrow.streets.zebras([record]);
    assert.deepEqual(narrow.paint(), { stripes: [12], stops: [14.9] });
    assert.ok(narrow.streets.floor(43.5, 0, 3.1) < 0.04);
    // Marking the far end separately must keep the original measurement.
    const otherEnd = [50, 0, 0, 0, 41, 0];
    narrow.streets.zebras([record, otherEnd]);
    assert.deepEqual(narrow.paint(), { stripes: [12, 41], stops: [14.9, 38.1] });
    narrow.streets.zebras([otherEnd]);
    assert.deepEqual(narrow.paint(), { stripes: [41], stops: [38.1] });
    narrow.streets.dispose();
  });
}

test("a mapped crossing at a split road survives a missing junction vertex, and country roads stay unmarked", () => {
  const { streets, paint } = street({ first: false });
  assert.deepEqual(paint(), { stripes: [43.5], stops: [40.6] });
  streets.zebras([record]);
  assert.deepEqual(paint(), { stripes: [12, 43.5], stops: [14.9, 40.6] });
  streets.dispose();
  const country = street({ country: true });
  country.streets.zebras([record]);
  assert.deepEqual(country.paint(), { stripes: [], stops: [] });
  country.streets.dispose();
});

test("a crossing past a bend tracks the second segment and rejects a changed course", () => {
  const road = [5, 0, 0, 20, 0, 20, -40], back = [5, 20, -40, 20, 0, 0, 0];
  const mark = [0, 0, 10, 0, 10, 5, 10, 20];
  for (const [arm, end] of [[road, "first"], [back, "last"]]) {
    assert.deepEqual(check([mark], [arm]), []);
    assert.deepEqual(markedEnds([arm], [mark]).get(arm), { [end]: 12.5 });
    for (const bad of [mark.slice(0, 7), [...mark.slice(0, 6), 10, 30], [0, 0, 10, 0, 10, -5, 10, 20],
      [0, 0, 10, 0, 10, 11, 10, 20], [0, 0, 10, 0, 11, 5, 10, 20]])
      assert.match(check([bad], [arm])[0], /zebras/);
  }
  assert.equal(markedEnds([[5, 0, 0, 20, 0]], [mark]).size, 0);
});

test("paint intervals and offsets are bounded and follow the direction away from the junction", () => {
  const pattern = [1.015, .05], row = [...record, pattern];
  for (const bad of [[1], [1, -.51], [0, 0], ["1", 0], [1, NaN], [1, 0, 0]]) assert.match(check([[...record, bad]])[0], /zebras/);
  for (const reverse of [false, true]) {
    const road = reverse ? [5, 100, 0, 0, 0] : [5, 0, 0, 100, 0];
    assert.deepEqual(check([row], [road]), []);
    const scene = new THREE.Scene();
    const streets = streetsOf(scene, [road], [], () => 0, { defines: {}, uniforms: {} });
    const m = scene.children.find(q=>q.renderOrder === 5.2);
    streets.follow(0,0,[]);
    assert.equal(m.geometry.attributes.aBand, undefined);
    streets.zebras([row]);
    streets.follow(0,0,[]);
    const { aBand, position } = m.geometry.attributes;
    assert.equal(aBand.count, position.count);
    let sample = 0;
    for (let i=0; i<position.count; i++) {
      const x = m.position.x + position.getX(i) * m.scale.x;
      if (x > 10 && x < 14) {
        sample++;
        assert.equal(aBand.getX(i), 1015);
        assert.equal(aBand.getY(i), reverse ? -50 : 50);
      } else if (x > 30) assert.equal(aBand.getX(i), 0);
    }
    assert.ok(sample > 0);
    streets.zebras([record]);
    streets.follow(0,0,[]);
    assert.equal(m.geometry.attributes.aBand, undefined);
    assert.equal(m.material.defines.SURVEYED_BANDS, undefined);
    streets.dispose();
  }
});
