# El Molino, Plaça de la Bella Dorita and the steps on Carrer de Salvà

Original models by enmarc4, MIT. Run [poble-sec.mjs](../../../site/scripts/art/poble-sec.mjs) from the repository root on the original Barcelona map. References checked on 2026-12-28.

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, provide the outlines, level count and locations below. Elevations come from the existing Barcelona terrain.

## El Molino

The [building outline and eight levels](https://www.openstreetmap.org/way/1276469501) give an estimated overall height of 27.5 m. The [city heritage catalogue](https://ajuntament.barcelona.cat/informaciourbanistica/cerca/ca/fitxa/1852/--/--/cp/) lists the theatre at level B. The [architects’ association](https://www.arquitecturacatalana.cat/ca/obres/el-molino) credits Manuel Joaquim Raspall with the 1910 theatre and Josep Alemany i Juvé with the mill added in 1929. The [2006–2010 renovation](https://www.arquitecturacatalana.cat/ca/obres/reforma-del-molino) is represented by a plain upper block.

The [Catalan architectural inventory](https://invarquit.cultura.gencat.cat/card/42518) gives the 6 m setback and describes three doors between four dark columns. Simple rectangles mark the entrances on the lower block. Four bars on a hub represent the sails. The 11.9 m lower roof, colors and proportions are estimates. [Enric’s view from the square](https://commons.wikimedia.org/wiki/File:755_El_Molino,_c._Vila_i_Vil%C3%A0_99_-_pl._Bella_Dorita_(Barcelona).jpg) (CC BY-SA 4.0) helped check the orientation of the sails. No photograph is included.

## Plaça de la Bella Dorita

The [local extract](https://api.openstreetmap.org/api/0.6/map?bbox=2.1655,41.3739,2.1679,41.3752) gives the [square](https://www.openstreetmap.org/way/136363076), [drinking fountain](https://www.openstreetmap.org/node/5001908962) and cycle parking for [ten](https://www.openstreetmap.org/node/6933487706) and [eight](https://www.openstreetmap.org/node/13250811821) bicycles. The paving is simplified. Furniture design and the spacing of individual stands are estimates.

## Carrer de Salvà

The [steps to Passeig de l’Exposició](https://www.openstreetmap.org/way/753439997) follow the mapped route with handrails. The width, finish and spacing of the posts are estimates. The number of treads follows the change in ground height, with a target rise of 16 cm per step.

## Carrer de Salvà footprints

OpenStreetMap contributors, ODbL. Checked 2026-12-29. The December 2026
Barcelona map keeps 44,200 buildings. Six mapped houses on this street
were below the cut. After rebuilding the city, run
`node site/scripts/art/salva-infill.mjs` from the repository root.
It restores only outlines that are still missing and keeps the original
building order. The [six outlines and level counts](../../../site/scripts/art/salva-infill.mjs)
come from the `missing` rows of the earlier OpenStreetMap survey of this street.

| Number | OpenStreetMap element |
| --- | --- |
| 13 | [r17519377](https://www.openstreetmap.org/relation/17519377) |
| 79 | [w1276474469](https://www.openstreetmap.org/way/1276474469) |
| 81 | [w1276474502](https://www.openstreetmap.org/way/1276474502) |
| 90 | [w1278066409](https://www.openstreetmap.org/way/1278066409) |
| 91 | [w1276474501](https://www.openstreetmap.org/way/1276474501) |
| 92 | [w1278066418](https://www.openstreetmap.org/way/1278066418) |

### Street walls, roofs and openings

The [91 mapped entrances](https://github.com/enmarc4/opencities/blob/417bef94fded41b919e1abb0e4bbfa92b244f2f0/site/scripts/art/salva.json#L2-L94)
refer to 90 building outlines. Numbers 23 and 25 share one. Only the
entrance coordinates and the six missing footprints from this survey are
used here. No photographs, tracings, descriptions of individual doors
or business signs are used. The existing [street data](street.json)
locate shops. A few have a plain dark opening on the street. OpenCities
draws the windows. The position of a doorway comes from the entrance,
but its size, the plaster, stone and roof colors are estimates.

The [open building parts](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/public/data/buildings.binz)
from the Dirección General del Catastro INSPIRE building dataset,
December 2026, are used for changes of level and setbacks. The data are
available through orbitaloop/barcelona-3d. See the [credits](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/docs/credits/city.md),
[file format](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/docs/DATA.md)
and [height estimation](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/pipeline/buildings.py).
These are transformed open data. This map is neither cadastral cartography
nor official cadastral information. We estimate heights from the floor
counts using OpenCities' 3.4 m per level and 0.6 m for the roof, with small
adjustments for different parts. These are not measurements. Sources checked
2026-12-29.

* **13** has a frontage about 12 m wide. The four-level middle section
  is about 4.7 m wide. Both two-level flanks step down to the one-level
  rear. The small side recess stays open. The plain doorway is just left
  of the middle of the street wall. A shallow horizontal band suggests
  the old front.
* **17** has five floors facing the street, a small light well and a
  single-storey extension.
* **19** steps up from six levels to seven behind the street line, then
  down again at the rear.
* **20** is a six-level block with a two-level rear wing. Its street wall
  has plain windows and a simple doorway.
