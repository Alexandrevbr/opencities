import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkPlace, checkStreet } from "../src/check.mjs";
import { solidsOf } from "../src/engine/pick.ts";
import { STYLES } from "../src/engine/styles.ts";
import { worldOf } from "../src/engine/explore/collide.ts";
import { roadsOf } from "../src/engine/explore/roads.ts";
import { streetsOf } from "../src/engine/explore/streets.ts";
import { thingsOf } from "../src/engine/explore/things.ts";
import { trimOf } from "../src/engine/explore/trim.ts";

const gate = ["w1", 0, 0, "w2", 3, 0], asphalt = [[0, 2, 3, 2, 3, 4, 0, 4]];
const aprons = [[0, 0, 0.19, 3, 0, 0.19, 0, 2, 0.03], [0, 2, 0.03, 3, 0, 0.19, 3, 2, 0.03]];
const check = (data) => checkStreet({ source: "OpenStreetMap", read: "2026-12-29", timeZone: "Europe/Paris", shops: [], ...data }, { center: [49, 1], reach: 1000, private: ["w42"] });
const ground = () => 0;

test("mapped gates need two different public corners in reach and cannot be duplicated in reverse", () => {
  assert.deepEqual(check({ yardGates: [gate] }), []);
  for (const row of [null, {}, "w1", gate.slice(0, -1), ["w42", 0, 0, "w1", 3, 0], ["w1", 0, 0, "w1", 3, 0], ["w1", 0, 0, "w2", 4, 0], ["w1", 0, 0, "w2", NaN, 0], ["w1", 2000, 0, "w2", 2003, 0]]) {
    assert.match(check({ yardGates: [row] })[0], /yardGates/);
  }
  assert.match(check({ yardGates: [gate, ["w2", 3, 0, "w1", 0, 0]] })[0], /yardGates/);
});

test("the place checker passes private homes to both street entrance checks", (t) => {
  // checkPlace also reads sibling places. npm runs this file from the workspace package.
  const cwd = process.cwd();
  process.chdir(join(import.meta.dirname, "../../.."));
  t.after(() => process.chdir(cwd));
  const folder = mkdtempSync(join(tmpdir(), "opencities-yard-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const write = (name, data) => writeFileSync(join(folder, name + ".json"), JSON.stringify(data));
  write("scene", { reach: 1000, buildings: [], roads: [] });
  write("street", { source: "OpenStreetMap", read: "2026-12-29", timeZone: "Europe/Paris", shops: [], doors: [["w1", 0, 0]], yardGates: [gate] });
  const errors = (id) => {
    write("place", { id: "fr/example", center: [49, 1], kind: "city", style: "city", private: [id] });
    return checkPlace(folder).bad.filter((m) => m.startsWith("street.json:"));
  };
  assert.deepEqual(errors("w3"), []);
  assert.match(errors("w2").join(), /yardGates/);
  const both = errors("w1");
  assert.ok(both.some((m) => m.includes("doors")) && both.some((m) => m.includes("yardGates")));
});

test("asphalt follows the ground except for short, low and nondegenerate aprons", () => {
  assert.deepEqual(check({ asphalt, aprons }), []);
  for (const shape of [null, [0, 0, 1, 0], [1, 0, 2, 0, 3, 0], [0, 0, 1, 0, 0, 2, 0, 0], [0, 1, 4, 1, 5, Infinity], [1, 2, 4, 1, 30, 2]]) {
    assert.match(check({ asphalt: [shape] })[0], /asphalt/);
  }
  assert.match(check({ aprons })[0], /aprons/);
  for (const bad of [null, [0, 0, 0.2], [0, 0, 0.1, 1, 0, 0.1, 2, 0, 0.2], [0, 0, 0.19, 3, 0, 0.19, 0, 2, 1]]) assert.match(check({ asphalt, aprons: [bad] })[0], /aprons/);
});

function yard(reverse = false) {
  const scene = new THREE.Scene(), roads = roadsOf([]), things = thingsOf(ground, roads);
  const a = ["w1", 8, 0, 0, -10, 0, -10, -12, 0, -12];
  const b = ["w2", 8, 6, 0, 6, -12, 16, -12, 16, 0];
  const walls = solidsOf({ buildings: [a, b] }, ground, true);
  if (reverse) for (const wall of walls) wall.ring.reverse();
  const world = worldOf(walls, ground, []), trim = trimOf(scene, world, roads, STYLES.city, {}, true);
  const follow = (x = 1.5) => trim.follow(new THREE.Vector3(x, 1.5, -4), walls);
  const collides = (x, z) => things.push({ x, z, y: 0 }, 0.35, 1.8);
  return { trim, walls, mesh: scene.children[0], things, follow, collides };
}

test("both open leaves stay at the walls on mobile and the center is clear in either winding", () => {
  for (const reverse of [false, true]) {
    const { trim, mesh, things, follow, collides } = yard(reverse);
    follow();
    assert.equal(mesh.count, 0);
    trim.yards([gate], things.yards);
    follow();
    assert.equal(mesh.count, 14);
    for (let k = 0; k < mesh.count; k++) {
      const m = new THREE.Matrix4();
      mesh.getMatrixAt(k, m);
      assert.ok(m.elements[12] < 0.3 || m.elements[12] > 2.7);
      assert.ok(m.elements[14] > 0);
    }
    things.hedge([{ x: 8, z: 0, r: 0.3, tall: 1.5 }]);
    assert.ok(collides(0.16, 1) && collides(2.84, 0.6));
    for (let j = -12; j <= 30; j++) assert.equal(collides(1.5, j / 10), false);
    follow(200);
    assert.equal(mesh.count, 0);
    assert.ok(!collides(0.16, 1) && collides(8, 0));
    follow();
    trim.dispose();
    assert.ok(!collides(2.84, 0.6) && collides(8, 0));
  }
});

test("no orphaned leaf or invisible gate when a wall moves, disappears or gets its own model", () => {
  const { trim, mesh, things, follow, collides, walls } = yard();
  for (const row of [["w1", 0, 0, "w2", 3.2, 0], ["w1", 0, 0, "w3", 3, 0], ["w2", 3, 0, "w1", 0, 0], gate]) {
    if (row === gate) walls[1].contributed = true;
    trim.yards([row], things.yards);
    follow();
    assert.equal(mesh.count, 0);
    assert.equal(collides(0.16, 1), false);
  }
  trim.dispose();
});

test("the asphalt mesh has no lane marks and a sloping apron uses its packed heights for walking", () => {
  const scene = new THREE.Scene(), streets = streetsOf(scene, [], [], ground, { defines: {}, uniforms: {} });
  streets.follow(0, 0, []);
  assert.equal(streets.floor(1.5, 0, 1), 0);
  streets.surface(asphalt, aprons);
  streets.follow(0, 0, []);
  const mesh = scene.children.find((m) => m.material.uniforms.uWalk.value === 0);
  assert.equal(mesh.geometry.index.count, 12);
  const attr = mesh.geometry.getAttribute("aRoad");
  for (let i = 0; i < attr.count; i++) {
    assert.equal(attr.getY(i) / 512, 2);
    assert.equal(attr.getZ(i) / 128, 99);
  }
  for (let j = 0; j <= 20; j++) assert.ok(Math.abs(streets.floor(1.5, 0, j / 10) - (0.19 - j * 0.008)) < 0.001);
  assert.equal(streets.floor(1.5, 3, 1), 3);
  assert.equal(streets.floor(1.5, 0, 3), 0);
  streets.follow(500, 300, []);
  assert.equal(mesh.geometry.index.count, 0);
  assert.equal(streets.floor(1.5, 0, 1), 0);
  streets.follow(0, 0, []);
  assert.ok(streets.floor(1.5, 0, 1) > 0.1);
  streets.surface(asphalt);
  streets.follow(0, 0, []);
  assert.equal(streets.floor(1.5, 0, 1), 0);
  streets.dispose();
  assert.equal(scene.children.length, 0);
});

test("the asphalt of a rounded corner never becomes a raised apron", () => {
  const roads = [[8, -80, 0, 80, 0], [6, 0, 0, 0, 80]];
  const streets = streetsOf(new THREE.Scene(), roads, [], ground, { defines: {}, uniforms: {} });
  for (const withApron of [false, true, false]) {
    if (withApron) streets.surface(asphalt, aprons);
    streets.follow(0, 0, []);
    assert.equal(streets.floor(3.2, 0, -4.2), 0);
    assert.equal(streets.floor(3.5, 0, -4.5), 0.19);
    assert.ok(Math.abs(streets.floor(1.5, 0, 1) - (withApron ? 0.11 : 0)) < 0.001);
    streets.surface(asphalt);
  }
  streets.dispose();
});
