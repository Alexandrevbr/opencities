import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { addStreet, requireStreetGrid } from "../src/builder/street.mjs";

const place = { center: [-33.861, 151.2153], reach: 3000 };
const survey = {
  doors: [["w1", -5, 0]],
  zebras: [[0, 0, 20, 0, 7, 0]],
  refuges: [[7, 2, 7, 4, 5, 6, 3]],
  yardGates: [["w1", 0, 0, "w2", 3, 0]],
  asphalt: [[0, 2, 3, 2, 3, 4, 0, 4]],
  aprons: [[0, 0, 0.19, 3, 0, 0.19, 0, 2, 0.03]],
};

function city(t) {
  const folder = mkdtempSync(join(tmpdir(), "opencities-survey-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const write = (name, data) => writeFileSync(join(folder, name + ".json"), JSON.stringify(data));
  const read = () => JSON.parse(readFileSync(join(folder, "street.json"), "utf8"));
  return { folder, write, read };
}

test("rebuilding cannot move a street survey to the wrong side of town", (t) => {
  const { folder, write, read } = city(t);
  for (const [field, rows] of Object.entries(survey)) {
    write("street", { [field]: rows });
    requireStreetGrid(folder, place, [...place.center], place.reach);
    for (const center of [[-33.86, 151.2153], [-33.861, 151.21531]]) {
      assert.throws(() => requireStreetGrid(folder, place, center, place.reach), /--at=-33\.861,151\.2153 --reach 3000/);
    }
    assert.throws(() => requireStreetGrid(folder, place, place.center, 1500), /survey/);
    assert.deepEqual(read(), { [field]: rows });
  }
});

test("larger maps keep entrances but the paving needs to fit the new terrain grid", (t) => {
  const { folder, write } = city(t);
  write("street", { doors: survey.doors, yardGates: survey.yardGates });
  requireStreetGrid(folder, place, place.center, 4000);
  write("street", survey);
  assert.throws(() => requireStreetGrid(folder, place, place.center, 4000), /survey/);
  assert.throws(() => requireStreetGrid(folder, null, place.center, 3000), /place.json/);
});

test("only surveys restrict the map, not regenerated paths or empty lists", (t) => {
  const { folder, write } = city(t);
  requireStreetGrid(folder, null, place.center, 3000);
  write("street", { paths: { walk: [[3, 0, 0, 2, 0]] }, shops: [], doors: [], yardGates: [], asphalt: [], aprons: [] });
  requireStreetGrid(folder, place, [12, 34], 2000);
});

test("street refresh keeps the survey and flags slopes to review when a gate loses a wall", async (t) => {
  const { folder, write, read } = city(t), extract = join(folder, "empty.osm.pbf");
  writeFileSync(extract, "");
  const walls = [["w1", 10, -20, 0, 0, 0, 0, 20, -20, 20], ["w2", 10, 6, 0, 26, 0, 26, 20, 6, 20]];
  for (const [buildings, hidden] of [[walls, []], [walls.slice(0, 1), []], [walls, ["w1"]]]) {
    write("place", { ...place, private: hidden });
    write("scene", { reach: place.reach, buildings });
    write("street", survey);
    const log = [];
    await addStreet(folder, (s) => log.push(s), { extract });
    const street = read(), missing = buildings.length < 2 || hidden.length > 0;
    assert.deepEqual(street.shops, []);
    assert.deepEqual(street.doors, hidden.length ? [] : survey.doors);
    assert.deepEqual(street.yardGates, missing ? [] : survey.yardGates);
    assert.deepEqual(street.asphalt, survey.asphalt);
    assert.deepEqual(street.aprons, survey.aprons);
    assert.deepEqual(street.zebras, survey.zebras);
    assert.deepEqual(street.refuges, survey.refuges);
    assert.equal(log.some((line) => /gate was removed/.test(line)), missing);
  }
});
