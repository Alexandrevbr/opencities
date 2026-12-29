import { Scene } from "three";
import { buildingGeometry } from "../engine/build.ts";
import { pavedOn, worldOf } from "../engine/explore/collide.ts";
import { streetsOf, mappedSidewalk } from "../engine/explore/streets.ts";
import { footingOf } from "../engine/footing.ts";
import { groundOf } from "../engine/hills.ts";
import { partGeometry } from "../engine/parts.ts";
import { roadFactsOf } from "../engine/road-facts.ts";
import { lookOf } from "../engine/styles.ts";

/** Survey the whole ledge, including both ends. A different floor
 * (a deck, pit or rail bank) is not evidence of a curb. */
export function sillAt(walk, front, x, z, endX, endZ, foot, story, prior, away = false) {
  const dx = endX - x, dz = endZ - z, len = Math.hypot(dx, dz);
  if (!(len > 0) || !Number.isFinite(len)) return prior;
  const ledge = front.inset - 0.09, bottom = foot + (front.sill - 0.09) * story;
  // Away from the entrance wall, only act if the narrowest pane
  // is cut at the same spot at three depths and stays at least 1.5 m high.
  if (away) {
    const inset = front.inset + 0.03;
    let cut = false;
    for (let i = 0; i <= 32; i++) {
      const t = inset + (1 - 2 * inset) * i / 32;
      cut = [0.001, 0.01, 0.03].every(depth => {
        const level = walk(x + dx * t - dz * depth / len, z + dz * t + dx * depth / len);
        return Number.isFinite(level) && level > foot + front.sill * story + 0.005;
      });
      if (cut) break;
    }
    if (!cut) return prior;
  }
  let high = -Infinity;
  // Sample the frame at the wall and the slope up to 25 cm out.
  // Keep the spacing below a centimeter even on wide bays.
  const span = 1 - 2 * ledge, pieces = Math.max(1, Math.ceil(len * span * 100));
  for (const depth of [0.001, 0.01, 0.03, 0.05, 0.1, 0.15, 0.25]) {
    for (let i = 0; i <= pieces; i++) {
      const t = ledge + span * i / pieces;
      const level = walk(x + dx * t - dz * depth / len, z + dz * t + dx * depth / len);
      if (!Number.isFinite(level)) return prior;
      high = Math.max(high, level);
    }
  }
  if (!prior && high <= bottom) return 0;
  // Leave two centimeters below the stone. Never lower the original design.
  const steps = Math.max(0, Math.ceil((high + 0.02 - bottom) / (0.005 * story)));
  return steps <= 40 && (0.82 - front.sill - 0.005 * steps) * story >= (away ? 1.5 : 1) ? steps : prior;
}

/** Street geometry arrives too late to set the windows in the viewer.
 * Prepare the few corrections on buildings with entrances alongside the tiles. */
export function prepareSills(place, data, rows, street, optional) {
  const look = lookOf(place);
  if (!look.front || !street || !data.doors || !data.roads?.length) return;
  const facts = place.mappedSidewalks && roadFactsOf(optional("road-facts.json"), data);
  if (place.mappedSidewalks && !facts) return;
  const ground = groundOf(data.hills), all = Object.create(null);
  let streets, world;
  function open() {
    const rails = optional("rails.json"), track = rails && footingOf(rails);
    world = worldOf([], pavedOn(ground, data.floors), data.decks ?? [], undefined, data.hills?.tunnels, data.hills?.pits, data.deckPaths, () => track);
    streets = streetsOf(new Scene(), data.roads, data.green ?? [], ground, { defines: {}, uniforms: {} }, !!look.country, data.hills?.pits);
    if (facts) {
      const quays = data.hills?.fine && place.mappedSidewalks.quays ? new Set(place.mappedSidewalks.quays) : undefined;
      streets.sidewalks(i => mappedSidewalk(quays, facts.road(i)));
    }
    if (street.asphalt) streets.surface(street.asphalt, street.aprons);
    if (street.zebras) streets.zebras(street.zebras);
    if (street.refuges?.length) streets.refuges(street.refuges);
    if (street.paths) streets.paths(street.paths);
  }
  const walk = (x, z) => {
    const base = world.floor(x, world.ground(x, z), z);
    return Math.abs(base - ground(x, z)) > 0.05 ? NaN : streets.floor(x, base, z);
  };
  try {
    for (const row of rows.values()) {
      if (!row.doors) continue;
      const survey = Object.create(null);
      for (const id of Object.keys(row.doors)) {
        survey[id] = (key, x, z, endX, endZ, foot, story, prior, away) => {
          if (!streets) open();
          streets.follow(x, z, []);
          const steps = sillAt(walk, look.front, x, z, endX, endZ, foot, story, prior, away);
          if (steps !== prior) (all[id] ??= {})[key] = steps;
        };
      }
      // Preserve the original building numbers, the source of the facade
      // styles, and whole groups of sections, which share one footing.
      const known = id => row.k?.[id] ?? 0;
      const flat = row.b.filter(([, id]) => survey[id]);
      if (flat.length) {
        const buildings = flat.map(([, ...b]) => b);
        buildingGeometry({ ...data, buildings, stadiums: [], doors: row.doors, sills: survey }, ground, known, look, flat.map(([n]) => n)).dispose();
      }
      const heavy = new Set((row.x ?? []).map(([group]) => group));
      const parts = [...row.p.filter(p => !heavy.has(p[8])), ...row.t];
      const groups = new Set(parts.filter(p => survey[p[9]]).map(p => p[8]));
      if (groups.size) partGeometry(parts.filter(p => groups.has(p[8])), known, ground, look, [], false, row.doors, survey).dispose();
    }
  } finally { streets?.dispose(); }
  if (!Object.keys(all).length) return;
  for (const row of rows.values()) {
    if (row.doors) for (const id of Object.keys(row.doors)) if (all[id]) (row.sills ??= {})[id] = all[id];
  }
  return all;
}
