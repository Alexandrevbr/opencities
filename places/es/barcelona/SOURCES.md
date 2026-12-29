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

## Sant Antoni and the Poble-sec side of the Paral·lel

Original shapes by enmarc4, MIT. Sources checked 2026-12-29.
[The Barcelona map](https://github.com/william-wei-zhu/opencities/blob/e069edf69531d069ddfbcda939faa3651b82eff7/places/es/barcelona/scene.json),
[building records](https://github.com/william-wei-zhu/opencities/blob/e069edf69531d069ddfbcda939faa3651b82eff7/places/es/barcelona/facts.json)
and [street data](https://github.com/william-wei-zhu/opencities/blob/e069edf69531d069ddfbcda939faa3651b82eff7/places/es/barcelona/street.json)
are the December 2026 OpenCities extract from OpenStreetMap contributors
(ODbL). Estimates are for drawing and are not proposed corrections to
OpenStreetMap.

### Mercat de Sant Antoni

The map gives w249401797 four long halls, short diagonal ends, an
octagonal crossing, raised roof strips and the small top lantern. The
building record identifies the historic hall by Antoni Rovira i Trias,
1882, and gives a top of 24.4 m. The drawing keeps the X across the
Eixample block. The colors, pier spacing, solid plinths and simple dark
panes are estimates. The narrow outline w1597140879 ran through one of
the halls and stood 18.5 m high on the map. A low stone line marks its
outer portions. No excavation or underground rooms are modelled.

### Two repeated landmarks and an open-air theatre

Run `node site/scripts/art/paral-lel.mjs` after rebuilding the city. The
[script](../../../site/scripts/art/paral-lel.mjs) builds the light models
and adds them to the map. It keeps both sides of the avenue under one
map id, and all three chimneys under another.

* **Xemeneies de la Fecsa** (r21213771). The map gives 72 m but drew
  only the middle stack. Three 7.5 by 5.5 m building parts in the open
  [INSPIRE data](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/public/data/buildings.binz)
  locate the three bases. Their centers are about 25 and 23 m apart.
  The brick taper, rims and plinth heights are estimates. The nearby
  sports ground has its own id and stays where it was.
* **Torres Venecianes** (r21193576). The existing stepped base and ledge
  give the proportions of the towers. The [pair of positions](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/pipeline/landmarks_list.py)
  from [OpenStreetMap](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/docs/credits/landmarks.md)
  locate the other tower. We kept the Barcelona map’s 47 m.
  The catalogue estimates 49 m. The two towers have the same silhouette. The colors,
  piers, openings and roof slopes are estimates.
* **Teatre Grec** (w216954154). The stage and bank of seats (w1094217603)
  were two overlapping blocks, each 24 m high. The stepped bank follows
  the bends and ends of the mapped outline. The existing terrain sets
  the lower edge. Fourteen broad tiers stand for the bank of seats. Their
  number and rise, the stage height and the colors are estimates.

### Other gaps

Run `node site/scripts/art/paral-lel-lots.mjs` after the two scripts
above. The [input rings](../../../site/scripts/art/paral-lel-lots.mjs)
come from the same open INSPIRE building parts as the street above.
These are small parcels missing from the drawing, next to other buildings
or a mapped shop. We excluded sites with substantial overlap with mapped
buildings, parks, trees or roads. The script checks if a more recent map
already occupies each site. The 29 remaining houses use 54 simple parts.
They have no OpenStreetMap building id in the scene. The builder's zero
id keeps them anonymous. No address or business is created.

### Street blocks on both sides of the avenue

We compared the mapped buildings across both neighbourhoods with the open
INSPIRE floor polygons. The [neighbourhood boundaries](https://github.com/martgnz/bcn-geodata/blob/82f880f29a3f861e514d12671713817d4a7df70b/barris/barris.geojson)
are from Ajuntament de Barcelona, CartoBCN, via martgnz/bcn-geodata
([CC BY and metadata](https://github.com/martgnz/bcn-geodata/blob/82f880f29a3f861e514d12671713817d4a7df70b/README.md)).
They were used to select the area only. Checked 2026-12-29.

In addition to Carrer de Salvà, 102 ordinary buildings in Sant Antoni
and 312 in el Poble-sec have stepped roofs here. These were single
blocks. Each keeps its original ground plan and maximum height. We used
the floor records to distinguish lower rear extensions, upper levels set
back from the street and internal courts. A sampled overlap of at least
91% with one parcel was required. Edges close to the mapped boundary
were aligned to it. We left uncertain matches unchanged. The city's own
palette and ordinary windows keep the change to shapes and materials.

Where OpenStreetMap provides an [address](about.json), the entry uses it.
Otherwise a nearby [street](road-facts.json) gives the vicinity. The
street does not imply a particular door or postal address. All shapes
here are estimates. No names have been added to the city records.

### Theatres and public buildings

The [mapped venues](street.json) locate the Victòria, Condal, Teatre
Apolo and Sala Apolo. We kept each building's upper volumes. A plain
canopy and dark entrance distinguish each foyer on Paral·lel and Nou de
la Rambla. Their heights, widths and colors are estimates. No names or
logos are drawn. The Lliure and Mercat de les Flors keep their different
[roof outlines](scene.json) and open spaces. We estimated the low caps
on the Lliure and the tiled ridge over the hall.

On Tapioles the outline of Santa Madrona locates the apse. The small
octagonal upper floor in the open INSPIRE data locates the bell tower.
The [record](facts.json) gives 14.2 m. We used that for the nave and
estimated 36 m to the top of a simple spire. The tabulated floors are
not a measurement of a church tower.

In Sant Antoni the library keeps its 7 m high passage to the garden.
The old factories, the Manso health centre and Casa Granell Manresa
use the same two sources for their shapes as the houses. The volume
and color changes on the Poble-sec side include Centre Albareda,
Sant Salvador d'Horta and Espai Bombers. Several small buildings by
the Grec and the pavilion by the fountains were tall blocks. We used
the floor counts to lower them. Roofs, openings and finishes are
estimates. The modern buildings use simple shapes throughout.

### From Plaça d'Espanya to Montjuïc

* The three arms of the [fountain](scene.json) were drawn as a solid
  21 m wall. The arms are low and only the centre reaches 21 m. The
  simple stone and bronze shapes omit the sculpture.
* The [Palau Nacional](facts.json) keeps the mapped outline and the two
  open courts. The INSPIRE parts locate the oval hall and the four
  corners of the main range. The [landmark list](https://github.com/orbitaloop/barcelona-3d/blob/01346e094c8f1eef24b234e7358be885624f82fe/pipeline/landmarks_list.py)
  suggests 58 m and the orientation of the building. We drew the hall,
  the stepped towers, the two lower domes and the main dome with plain
  sections. Their other dimensions, spacing and colors are estimates.
* On the hillside we kept the mapped heights of the archaeology museum,
  the chapel of Santa Madrona and the lighthouse. The small octagon
  locates the lantern on the lighthouse. Floor counts in the open
  survey separate the low wings of the Fundació Joan Miró from the high
  part by the avenue and the side block of the Palau Municipal d'Esports
  from its hall. We used simple volumes and estimated roof profiles.

OpenStreetMap and INSPIRE credits are given above. Checked 2026-12-29.

### Along the Ronda, Floridablanca, Calàbria and Rocafort

[The mapped entrances and venues](street.json) locate the Renoir cinema
on Floridablanca, a theatre door at the north end of the building on
Muntaner, and the former brewery at 41 Ronda de Sant Antoni. The point
for the brewery is just across the line between two plots. The
[address](about.json) places it at 41. The two adjacent fronts keep
separate roof lines. The mapped building at 2 Muntaner also contains
the venue marked at 4. We left the building record alone.

The [cinema record](facts.json) gives 25 m. The floor survey has one
level in the two parts of the hall. We kept the recorded height and a
plain upper wall. For Calàbria 66–78, Rocafort 42 and the buildings on
Vilamarí and Plaça de la Universitat, we kept the original overall
heights and used the open floor survey to locate lower sections.
Doors, canopies, openings and colors are estimates. Checked 2026-12-29.

### Ground floors

We used [street.json](street.json) to locate premises on both sides
of the Paral·lel. Each point used is inside one building, close to a
wall facing a [mapped street](road-facts.json). We checked that the
street and number agreed where we had both addresses. We left out
indoor and upper-level premises, uncertain matches and points too close
together. The notes in each file give the map ids of the points used.

This gives 112 shopfronts in Sant Antoni and 72 in el Poble-sec, on
164 buildings, in addition to the work on Carrer de Salvà. Forty are
on the stepped buildings above. A shop point is not a survey of a door.
We used plain rectangles and estimated their exact positions, widths,
heights and colors. No trade names or lettering are drawn. No shop
records were added or changed. Sources checked 2026-12-29.
