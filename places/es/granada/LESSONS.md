# What Granada taught us

- **OpenStreetMap draws every tower of the Alhambra, with a height of 10 or 12 m that stands for "unknown".** The palaces have no height at all, so they came out as white blocks of flats. Each one has a simple shape of its own now, on its mapped outline.
- **A published height can be measured from the foot of a cliff.** The 45 m of the Torre de Comares only fit from the foot of its north wall, 6.6 m below the average ground around it. Compare the ground under a tower's corners before using such a number.
- **The cathedral's bell tower is a building of its own** on the map (`w438126631`), not a part of the cathedral. Check for that before you draw one.
- **"One floor" in a church is one tall nave.** Nineteen churches came out 4 to 7 m high. `trueFloors` with `null` in `builder/cities/es-granada.mjs` gives them the usual height for their size. The same will be needed in other Spanish cities.
- **Still to do:** the Sierra Nevada behind the city has no snow and little of its real height in the view, the bell towers of the other churches are missing, and the towers along the eastern wall of the Alhambra are plain.
