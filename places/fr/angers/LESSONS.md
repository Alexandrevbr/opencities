# Angers

## Working from the survey

Keep the fine patches in `fr-angers.mjs` under the castle and cathedral. A 16 m cell can span courtyard and moat. Sample the ground every metre and refine steep banks to seat the towers. The castle uses absolute elevations. Rebuild terrain first.

The cathedral nave had a temporary cover in the surface survey. The transept gives a better guide to its roof pitch. At Saint-Jean the 10.8 m map height is close to the eaves. The east finial reaches 27 m. Across La Doutre, applying the full tower heights to the two neighbouring churches made a wall along the skyline. Their nave roofs are both around 27 m high.

## Rebuilding the models

Use Geofabrik’s Pays de la Loire extract. Keep `buildings/`, style and tour when refreshing.

```sh
npm run new -- "Angers, Pays de la Loire" --at "47.47135,-0.55770" --reach 4350 --most 44200 --extract .cache/pdl.osm.pbf
node site/scripts/art/angers-chateau.mjs places/fr/angers
node site/scripts/art/angers-cathedrale.mjs places/fr/angers
node site/scripts/art/angers-theatre.mjs places/fr/angers
node site/scripts/art/angers-hopital.mjs places/fr/angers
node site/scripts/art/angers-adam.mjs places/fr/angers
node site/scripts/art/angers-stade.mjs
node site/scripts/art/angers-verdun.mjs
node site/scripts/art/angers-statues.mjs places/fr/angers
node site/scripts/art/angers-mail.mjs places/fr/angers
node site/scripts/art/angers-roofs.mjs places/fr/angers .cache/pdl.osm.pbf
node site/scripts/art/angers-survey.mjs places/fr/angers .cache/pdl.osm.pbf
npm run roads -- places/fr/angers --extract .cache/pdl.osm.pbf
node site/scripts/art/angers-ponts-maine.mjs places/fr/angers
node site/scripts/art/angers-rails.mjs places/fr/angers .cache/pdl.osm.pbf
node site/scripts/art/angers-quais.mjs places/fr/angers
node site/scripts/art/angers-ponts-tram.mjs places/fr/angers .cache/pdl.osm.pbf
node site/scripts/art/angers-trees.mjs places/fr/angers .cache/pdl.osm.pbf
```

Check the OSM IDs before a refresh. The castle is the historic site `r6370229`. Its other outline `r6370230` and the buildings inside it are in the model's replacement list. The stadium is a single leisure area `w302691255` with separate buildings for the stands. The centre of the pitch provides a stable anchor for the four roofs.

Run the roads step after importing Pont de Verdun so that traffic follows its surveyed deck and the generic supports disappear. The city archives count eight openings. The hydraulic report counts eight piers. The drawing follows the archives for the openings and uses the report for the pier dimensions. See [the sources and remaining estimates](SOURCES.md).

## Measuring gables

After importing the landmarks, run the roof survey before rebuilding the roads. Use the same extract as the base map. The survey uses the longest wall and the projected extents the renderer sees, so it can also recognise a ridge across the short side. Roof shapes already specified in the extract, grouped buildings and individual edits take priority. The procedure and acceptance thresholds are in [SOURCES.md](SOURCES.md). Run it on a fresh city build to compare counts.

## Railways and tram platforms

Run `angers-rails.mjs` after the roads. It restores the two shared bridge decks, builds the mainline railway and adds low platforms along the mapped Irigo edges. The tram survey locates the decks and 82 platforms. Street trams and their tracks are not rendered.

## Roof survey and trees

The second survey covers the full sector. Use a fresh build for the two roof passes. When only colour changes, preserve the hipped roof that the viewer would have drawn. Use the same version of the IGN rasters throughout. The original ground grid is reused across tile boundaries.

Use plain walls on outbuildings and shelters tagged `building=roof`, `carport`, `garage`, `garages`, `shed`, `service`, `hut`, `greenhouse`, `barn` or `wall=no`. Keep the original base and roof profile. A raised roof on its own would float above the ground.

Run the tree pass once. Mapped trees come first. Keep order, shape and OSM heights. Check inferred trunks against tracks and water. At the western path, append only where low returns coincide with a treetop. Test both views against walls.

## Southern roof measurements

| Plan | East, north (m) | Surface − ground (m NGF) | Roof levels (m) |
| --- | --- | --- | --- |
| [Maison médicale des spécialistes](https://www.openstreetmap.org/way/125991708) | 435480, 6712138 | 50.466 − 36.997 | 10.9, 13.5 |
| [Le Puits d'Émerveille](https://www.openstreetmap.org/way/125997479) | 435358, 6712192 | 43.775 − 39.020 | 3.4, 4.8 |
| [Résidence La Fayette III](https://www.openstreetmap.org/way/126908191) | 432329, 6712740 | 60.054 − 41.809 | 12.5, 15.5, 18.2 |
| [IRM/Scanner](https://www.openstreetmap.org/way/126914089) | 433328, 6711007 | 41.561 − 37.063 | 3.1, 4.5 |
| [Résidence Le Noailles](https://www.openstreetmap.org/way/126917015) | 432431, 6712809 | 61.308 − 41.326 | 16.4, 20.0 |
| [Fragonard](https://www.openstreetmap.org/way/126918695) | 431787, 6711271 | 46.214 − 27.318 | 13.6, 16.2, 18.9 |
| [Athéna](https://www.openstreetmap.org/way/126919612) | 431924, 6711342 | 72.197 − 28.547 | 40.8, 43.6 |
| [Fragonard](https://www.openstreetmap.org/way/126919922) | 431822, 6711222 | 48.824 − 27.337 | 13.5, 16.2, 18.9, 21.5 |
| [Résidence La Fayette II](https://www.openstreetmap.org/way/126921141) | 432320, 6712797 | 60.234 − 42.281 | 12.6, 15.5, 18.0 |
| [Résidence du Bon Repos](https://www.openstreetmap.org/way/126922101) | 433092, 6711861 | 59.007 − 36.874 | 19.6, 22.1 |
| [CPAM des Pays de la Loire](https://www.openstreetmap.org/way/126922309) | 433489, 6713524 | 66.562 − 37.595 | 2.0, 7.5, 10.6, 25.8, 29.0 |
| [Résidence du Bon Repos](https://www.openstreetmap.org/way/126922481) | 433052, 6711850 | 55.993 − 36.699 | 16.6, 19.3 |
| [Résidence La Fayette V](https://www.openstreetmap.org/way/126922839) | 432437, 6712750 | 59.165 − 41.003 | 11.6, 14.5, 18.2 |
| [Résidence le Washington](https://www.openstreetmap.org/way/126922963) | 432397, 6712874 | 61.381 − 43.090 | 3.8, 11.9, 14.6, 18.3 |
| [Pôle de consultations Tassigny](https://www.openstreetmap.org/way/126923096) | 433443, 6711149 | 51.511 − 36.164 | 13.2, 15.3 |
| [Espace Frédéric Mistral](https://www.openstreetmap.org/way/126923240) | 431577, 6711099 | 46.674 − 29.070 | 3.8, 15.2, 17.6 |
| [Artémis](https://www.openstreetmap.org/way/126923271) | 431833, 6711318 | 71.922 − 28.647 | 40.5, 43.3 |
| [Les Maulévries](https://www.openstreetmap.org/way/126923306) | 433014, 6711296 | 49.127 − 31.786 | 6.6, 14.1, 17.3 |
| [Agathides](https://www.openstreetmap.org/way/126923313) | 431884, 6711278 | 72.022 − 28.534 | 40.8, 42.4, 43.5 |
| [Bâtiment Chanoine Jeanneteau (I)](https://www.openstreetmap.org/way/126923473) | 432940, 6712834 | 64.054 − 41.884 | 4.9, 6.0, 14.2, 16.4, 22.2 |
| [Agence de l'environnement et de la maîtrise de l'énergie](https://www.openstreetmap.org/way/126924254) | 428771, 6712526 | 60.180 − 46.857 | 8.0, 11.2, 13.3 |
| [Résidence Georges Bizet](https://www.openstreetmap.org/way/126924357) | 432880, 6712369 | 62.412 − 36.473 | 10.0, 12.7, 21.2, 23.8, 25.9 |
| [Centre Jean Vilar](https://www.openstreetmap.org/way/126935674) | 431541, 6711030 | 39.533 − 28.354 | 4.8, 6.8, 8.2, 10.5, 11.2 |
| [Orange](https://www.openstreetmap.org/way/126935995) | 428858, 6714048 | 58.590 − 50.624 | 5.3, 7.0, 8.0 |
| [Orange, Direction Régionale](https://www.openstreetmap.org/way/126953282) | 432958, 6711457 | 54.790 − 34.218 | 6.0, 7.8, 14.9, 18.6, 20.6 |
| [Résidence de la chambre aux deniers](https://www.openstreetmap.org/way/126953350) | 428799, 6713356 | 53.160 − 34.099 | 2.6, 10.8, 13.5, 16.8, 19.1 |
| [Résidence de La Morellerie](https://www.openstreetmap.org/way/126958216) | 432996, 6711857 | 58.285 − 36.298 | 1.8, 20.2, 22.0 |
| [Bâtiment Jean Ladrière (N)](https://www.openstreetmap.org/way/126960371) | 432854, 6712812 | 62.243 − 39.689 | 6.3, 12.7, 15.9, 19.2, 22.6 |
| [Résidence Bon Repos](https://www.openstreetmap.org/way/126965882) | 432982, 6711964 | 58.628 − 36.553 | 19.9, 22.1 |
| [Central téléphonique](https://www.openstreetmap.org/way/126969638) | 432888, 6711528 | 42.675 − 34.008 | 5.2, 7.0, 8.7 |
| [Caisse Nationale d'Assurance Maladie](https://www.openstreetmap.org/way/273059077) | 432826, 6710952 | 44.819 − 31.173 | 10.4, 11.7, 13.6 |
| [Centre ophtalmologique Saint-Joseph](https://www.openstreetmap.org/way/633889429) | 435515, 6712072 | 44.720 − 37.386 | 6.5, 7.3 |
| [Maison médicale des spécialistes](https://www.openstreetmap.org/way/633889430) | 435464, 6712112 | 49.001 − 37.023 | 7.3, 10.9, 12.0 |
| [Bâtiment I](https://www.openstreetmap.org/way/758198732) | 433110, 6713262 | 64.962 − 43.815 | 6.5, 12.8, 16.2, 21.1 |
| [Bâtiment H](https://www.openstreetmap.org/way/758198733) | 433071, 6713258 | 62.932 − 45.253 | 8.0, 11.4, 17.7 |
| [Résidence Carré Mareau](https://www.openstreetmap.org/way/759383609) | 432124, 6712553 | 51.484 − 41.818 | 8.6, 9.7 |
| [Crous(S)pace’Rabelais](https://www.openstreetmap.org/way/904861515) | 432874, 6712865 | 50.333 − 41.516 | 7.6, 8.8 |
| [Bâtiment Maine](https://www.openstreetmap.org/way/917162219) | 432833, 6710861 | 45.348 − 31.233 | 7.3, 11.1, 14.1 |
| [Centre de soins de suite Saint-Claude](https://www.openstreetmap.org/way/964983009) | 435415, 6712158 | 57.215 − 38.090 | 16.2, 17.4, 19.1 |
| [Bâtiment Sarthe](https://www.openstreetmap.org/way/968243478) | 432903, 6710888 | 46.011 − 32.036 | 11.4, 14.0 |
| [Bâtiment Layon](https://www.openstreetmap.org/way/968908548) | 433070, 6710818 | 43.478 − 33.071 | 7.6, 10.4 |
| [Bâtiment Authion](https://www.openstreetmap.org/way/968908549) | 433085, 6710796 | 43.100 − 32.800 | 7.3, 10.3 |
| [Bâtiment Oudon](https://www.openstreetmap.org/way/968908550) | 433111, 6710751 | 45.421 − 32.279 | 8.0, 11.7, 13.1 |
| [Bâtiment Aubance](https://www.openstreetmap.org/way/968908551) | 433052, 6710859 | 43.472 − 33.339 | 7.8, 10.1 |
| [Bâtiment Mayenne](https://www.openstreetmap.org/way/968908552) | 432962, 6710902 | 47.296 − 32.580 | 11.4, 12.8, 14.7 |
| [Espace Arobase](https://www.openstreetmap.org/way/976647069) | 432987, 6711355 | 49.482 − 31.766 | 14.1, 17.7 |
| [Bâtiment F](https://www.openstreetmap.org/way/1180071392) | 431951, 6712091 | 46.560 − 34.170 | 3.9, 7.3, 9.2, 12.4 |
| [Bâtiment C](https://www.openstreetmap.org/way/1180071394) | 431889, 6712042 | 47.822 − 33.643 | 11.5, 14.2 |
| [Ehpad Les Plaines](https://www.openstreetmap.org/way/1245605695) | 435913, 6711611 | 49.797 − 35.852 | 3.8, 7.0, 10.7, 11.6, 13.9 |
| [Institut du cœur](https://www.openstreetmap.org/way/1315929154) | 435299, 6712034 | 57.862 − 38.399 | 7.8, 11.7, 15.4, 18.2, 19.5 |

## Fountains, bandstand and platform shelters

Checked 2026-12-28. Original models by Alexandrevbr, CC BY 4.0. OpenStreetMap contributors (ODbL), IGN LiDAR HD MNS/MNT (Licence Ouverte 2.0) and the existing architectural references in SOURCES.md also apply here. Regenerate the station shelters after the railway so that the canopy heights follow the track profiles.

- The [Jardin du Mail](https://www.angers.fr/vivre-a-angers/la-nature-a-angers/les-parcs-et-jardins-publics/patrimoine/parcs-et-jardins/jardin-du-mail/index.html) has a twelve-sided bandstand. [OSM 162295597](https://www.openstreetmap.org/way/162295597) gives the eaves and the IGN surface at its centre is 52.25 m over ground at 42.70 m. The [city's history of the fountain](https://www.angers.fr/fileadmin/user_upload/10maa_fontaine_imp.pdf#page=2) describes the two bowls, two statue groups and height of 7 m. The [fountain](https://www.openstreetmap.org/node/7874993446) sits in a [basin](https://www.openstreetmap.org/way/162295609) with a 21 m radius. The [Ralliement basin](https://www.openstreetmap.org/way/193089523) measures 13.4 by 6 m. The [city](https://www.angers.fr/l-action-municipale/transition-ecologique-et-developpement-durable/usage-de-l-eau-en-periode-de-secheresse/index.html) mentions restrictions on its use. The simulated jets have no connection to the water supply.
- References only, no pictures copied into the models. [Mith, bandstand](https://commons.wikimedia.org/wiki/File:Kiosque_%C3%A0_musique_du_Mail,_Angers.jpg) and [Émeric, square](https://commons.wikimedia.org/wiki/File:Angers_-_Place_du_Ralliement.jpg) (CC BY-SA 3.0), [Fab5669, fountain](https://commons.wikimedia.org/wiki/File:Angers_-_jardin_du_Mail_02.jpg) and [GO69, garden](https://commons.wikimedia.org/wiki/File:Angers_(49)_Fontaine_du_Mail.jpg) (CC0). Folds, lighting, ironwork and water levels are estimates.
- Saint-Laud has [southern](https://www.openstreetmap.org/way/611770186), [middle](https://www.openstreetmap.org/way/611770187) and [northern](https://www.openstreetmap.org/way/611770188) shelters. IGN surface heights over ground of 3.4 to 3.6 m near the centre lines. Follow the rendered track levels to clear the sloping platforms. The three simple roof planes, skylights, supports and lamps are schematic.
- Castle pole positions follow [the first](https://www.openstreetmap.org/node/9579281945) and [second](https://www.openstreetmap.org/node/9579281946) towers of the town gate and [the tower by the river](https://www.openstreetmap.org/node/9579281947). Pole heights, schist relief and flowers, rose window colours and leadwork, timber corbels, bridge mouldings and lamps are illustrative. The existing bridge deck and centre line stay unchanged.

## Two shared tram bridges

Checked 2026-12-28. The [Confluences outline](https://www.openstreetmap.org/way/620138602) and [Arts et Métiers outline](https://www.openstreetmap.org/way/676297076) come from © OpenStreetMap contributors, ODbL 1.0, via the same Pays de la Loire extract as the trams. The deck profiles reuse the IGN LiDAR HD elevations in SOURCES.md. Original structural sections by Alexandrevbr, CC BY 4.0. Keep these recent bridges schematic. The artwork and architectural details are omitted.

- **Pont Confluences.** The [AFGC engineering paper, pp. 1–4](https://www.afgc.asso.fr/app/uploads/2009/12/11-Pont-sur-la-Maine-a-Angers-VF.pdf) distinguishes the five spans of 161, 32, 40, 35 and 25 m from the 149 m between the feet of the arch. The crown rises 12.30 m above the road. The [AFGC site visit](https://www.afgc.asso.fr/app/uploads/2011/06/04-Pont-tramway-Angers.pdf#page=4) gives the 98 m radius and 1.22 m depth of the steel box. Set the arch between the two tracks, where their common axis moves north of the simplified path. Keep the 5 m spacing of the hangers. The 18.10 m box sits beneath the existing 20 m walking and cycling surface. The transition to the concrete feet, anchorage positions, pier widths at ground level, colours and hanger angles are estimates. There is no pier in the navigable channel.
- **Pont des Arts et Métiers.** The [public works notice](https://fr.openprocurements.com/tender/2017-construction-d-un-ouvrage-d-art-pour-le-franchissement-de-la-maine-dans-le-cadre-du-projet-de-r/) gives spans of 39.70, 58 and 37.50 m between bearings, girders 1.10 to 1.65 m deep and two 3 m paths. The [city](https://www.angers.fr/l-action-municipale/ville-en-mouvement/angers-coeur-de-maine/centre-ville-maine/index.html) rounds the length to 130 m. Preserve the middle span within the 132.56 m shared path by trimming the same distance at both ends. The two tapered piers each carry four [steel struts](https://www.anjouloireterritoire.fr/operation/centre-ville-maine). The section of the piers, brace angles and colours are estimated. Keep the 15 m deck and approach heights unchanged.

After rebuilding roads, run these two commands in order. The second uses the same extract to centre the Confluences arch and check both bridge widths against the track alignments.

```sh
node site/scripts/art/angers-rails.mjs places/fr/angers .cache/pdl.osm.pbf
node site/scripts/art/angers-ponts-tram.mjs places/fr/angers .cache/pdl.osm.pbf
```

## Road bridges and former rail crossings on the Maine

Checked 2026-12-28. Original models by Alexandrevbr (CC BY 4.0). Run `node site/scripts/art/angers-ponts-maine.mjs places/fr/angers` after rebuilding the roads. Reapply the other bridge scripts if needed, then rebuild the tram survey. Keep the road endpoints, horizontal alignment, widths and order fixed so the street survey still matches. The script replaces generic intermediate supports on those carriageways and reuses the map’s surfaces and curbs. The two sides of a divided road keep their own approach levels. The outer spans ease into existing road junctions, so the end heights can differ from the survey. This is most visible at Haute-Chaîne and Pruniers.

The plan follows the [regional OSM extract](https://download.geofabrik.de/europe/france/pays-de-la-loire.html), © [OpenStreetMap contributors][ref-odbl] under ODbL 1.0. Elevations come from [IGN LiDAR HD MNS][ref-mns] on the same half-metre Lambert 93 grid as the roofs. For each station, take the median of seven surface samples at one-metre intervals across the carriageway to exclude most traffic, handrails and poles. Heights below are in metres NGF. The main structural reference is [SCE, Étude hydraulique du comportement de la Maine, pp. 5–6](https://www.angersloiremetropole.fr/fileadmin/user_upload/etude_hydraulique_saint_serge_-_rapport_final.pdf#page=5).

- [Basse-Chaîne](https://www.openstreetmap.org/way/629103823) rises from 25.46 to 25.94 and falls to 24.39. The 124 m crossing has two masonry piers, 18.5 by 1.3 m. The [structural description](https://fr.wikipedia.org/wiki/Pont_de_la_Basse-Cha%C3%AEne#Caract%C3%A9ristiques) gives eight reinforced concrete beams per span and schist facing. The OSM outline widens at both ends. Include the approach up to the first split and place lamp standards at the repeated projections.
- [Haute-Chaîne](https://www.openstreetmap.org/way/629098650) peaks at 23.71. The two 17.12 by 2.50 m piers stand on 18.12 by 3.50 m footings. The [bridge record](https://fr.wikipedia.org/wiki/Pont_de_la_Haute-Cha%C3%AEne) and the study agree on three spans.
- [Jean-Moulin](https://www.openstreetmap.org/way/629275889) drops from 26.42 to 24.45. Two 13 by 2.4 m river piers support the main deck. Keep the forked approach outside the custom deck.
- [Atlantique](https://www.openstreetmap.org/way/629273049) has two 3 m piers in the river. Both carriageways are close to 26 m at mid-span. Model their common extent and retain their distinct slopes near the abutments.
- [Viaduc de la Maine](https://www.openstreetmap.org/way/629274949) curves and climbs from about 29.4 to 34.5. Follow the centre between the two lanes. [Infociments](https://www.infociments.fr/sites/default/files/article/fichier/CM-OA-2007_0.pdf#page=31) gives seven 63 m middle spans and 44 m end spans. The two river supports are about 12 by 3 m in the SCE report. See also the [metropolitan project description](https://www.angersloiremetropole.fr/fileadmin/plugin/tx_dcddownloads/metropole-5.pdf#page=16) for the side screens.
- [Segré](https://www.openstreetmap.org/way/454902294) has a central pier of 12.5 by 4 m. The former rail bridge now carries a [path](https://www.openstreetmap.org/way/44358673). The [metropolitan plans](https://presse.angers.fr/private/uploads/piecesjointes/boucles-vertes-ponts-de-segre-et-paperie.pdf#page=4) show an 8 m timber walkway. Fit its floor at 23 m and truss tops near 28.3 m. Use the mapped 130 m between path ends including approaches around the 120 m river crossing.
- [Pruniers](https://www.openstreetmap.org/way/629107579) has a narrow steel cage spanning three bays. The [departmental survey](https://www.maine-et-loire.fr/espace-presse/communique-de-presse/le-departement-va-investir-12-meur-pour-des-travaux-de-rehabilitation-et-de-valorisation-du-pont-de-pruniers) gives a width of 4 m, height of 6 m, centre span of 58.2 m and two outer spans of 46.6 m. The centre of the deck is at 25.36 m. The outer trusses follow the scanned deck all the way to the abutments. At either end a short estimated ramp carries the path across the low bank to the terrain grid. The mapped path carries walkers, and the model supplies its visible deck.

Pier stationing and nose profiles, structural depths and girder spacing, bearing pads, truss subdivisions, finishes, lamps and railings are approximate. The low-detail shapes omit balusters and small fittings. The traffic surfaces remain separate from the decorative parts.

### Approaches to the Viaduc de la Maine

Checked 2026-12-29. Run `node site/scripts/art/angers-ponts-maine.mjs places/fr/angers --viaduc` to rebuild both visual models on the fitted terrain. Set the paired ends of the A11 carriageways and their three short landings before blending the 30 m transitions. Otherwise the deck drops to the smoothed terrain at its last vertex. Use the median IGN LiDAR HD surface within 1.55 m of each end and verify it against the ground. Keep the lower road clear when fitting the embankment.

With alternating metre cells held back for checks, mean absolute error over 657 deck samples fell from 62 to 10 cm. The largest apparent discrepancy of 5.12 m lies two metres off the road axis. The raw surface dips from 29.71 to 20.91 m and rises back to 29.80 m in a few metres. Keep the deck continuous. All 219 checks along the axis fall within 21 cm. At the three joins both copies of each vertex agree. The steepest segment changed from 11.52% to 1.29%. On the surrounding banks, leave at least eight metres around the joints unchanged. Limit the rise between neighbouring 2 m grid points to 1.6 m or the existing rise if greater, including diagonal edges across cell boundaries.

### Separate profiles for Pont de l’Atlantique

Checked 2026-12-29. Use `node site/scripts/art/angers-ponts-maine.mjs places/fr/angers --atlantique` to rebuild only this crossing. The full command also applies the correction. The two road lines retain their plan, widths, traffic direction and order from © [OpenStreetMap contributors][ref-odbl], ODbL 1.0, [bridge outline](https://www.openstreetmap.org/way/629273049).

Compare the [IGN LiDAR HD MNS][ref-mns] surface with the [MNT][ref-mnt] terrain, Licence Ouverte 2.0. The surveys use the same half-metre Lambert 93 grid as the roofs. At each mapped bend and each end, take the median of seven samples set a metre apart across the road. On the southern carriageway, the eastern and western ends of the mapped bridge still stand over the banks. The surface is 26.47 m and 25.73 m NGF where the ground beneath reads about 20.0 m and 22.6 m. Interpolating from that ground into the first span had created slopes of 18.3% and 11.6%.

`angers-atlantique.mjs` fits four road sections independently, including the two short extensions of the northern carriageway. The terrain carries the landward approaches on the same two-metre grid as other detailed parts of Angers. The flare of each embankment, the median cover and the transition back to ordinary ground are estimates. Check both carriageways, both kerbs and the southeast slip road after a road or terrain rebuild. The mean profile in the model describes the median, so it cannot stand in for either traffic line.

## Checking the tour

Saint-Maurice and the Grand Théâtre are only 189 m apart. The third stop takes visitors farther east to the Maison Bleue on boulevard Foch. The Grand Théâtre remains clickable.

### Maison Bleue, rue d’Alsace and boulevard Foch

Checked 2026-12-29. Start with [way 126911720](https://www.openstreetmap.org/way/126911720), © OpenStreetMap contributors, ODbL 1.0, from the local Pays de la Loire extract. Take the longest edge along rue d’Alsace as the direction of the building. In the 50 cm [IGN LiDAR HD MNS][ref-mns] and [MNT][ref-mnt] grids (Lambert 93, Licence Ouverte 2.0), 2,602 cell centres fall within the outline. Median terrain is 45.425 m NGF. Most of the roof stands 27.1 m above that level, two rear volumes reach about 31 m and several high returns on a narrow projection reach 79.5 m NGF.

The [heritage record](https://pop.culture.gouv.fr/notice/merimee/PA49000016) counts eight occupied levels. The [city guide](https://www.angers.fr/vivre-a-angers/culture/patrimoine/angers-patrimoine/ressources/fiches-patrimoine/laissez-vous-conter-la-maison-bleue/index.html) shows the setbacks at the top. Keep the main block and the stepped silhouette in plain colours. The model uses one main block, three stepped levels and one plain rooftop block. The setbacks are approximate. Leave out façade ornament and projecting details.

### Stade Raymond-Kopa

Checked 2026-12-29. The pitch in [OSM](https://www.openstreetmap.org/way/31053176) points at [Colombier](https://www.openstreetmap.org/way/126965398) to the east-southeast. The pitch's local X axis is 22.57° south of east. [Coubertin](https://www.openstreetmap.org/way/126928744) faces it, [Saint-Léonard](https://www.openstreetmap.org/way/1087565578) is to the north and [Jean-Bouin](https://www.openstreetmap.org/way/302691256) to the south. Use the same simple terraces and four measured roof planes in the distant and close views. Keep the stands free of lettering, logos and individual fittings. Refresh both close views with `node site/scripts/art/angers-stade.mjs --near-only places/fr/angers`.

## Checking the ordinary roofs, ground and trees

2026-12-29. Check [IGN LiDAR HD surface][ref-mns], [ground][ref-mnt], BD TOPO, BD ORTHO and OSM (SOURCES.md). Sample the 50 cm Lambert-93 pixel centres. Nearby checks are correlated.

- Map eaves can be mistaken for ridges. Shoot vertical rays at roof triangles including recessed decks. Preserve materials, positions and explicit heights and shapes. For 742 ordinary roofs, hold out metre blocks from fitting and selection. Two passes reduced mean vertical error from 1.34 to 0.22 m (41,917 pixels) and 1.90 to 0.21 m (27,847 pixels).
- In broad fits retain the 402 original fine cells. Adjust coarse nodes up to 80 cm clear of buildings, roads, water and decks. Compare curvature to the plane through surveyed corners and taper into straight edges. The 6,561 nodes and 2,297 extra fine cells reduce mean absolute error from 45 to 29 cm over 1,053,848 checks.
- Keep mapped trunks and explicit heights. Check roof gardens by layer. Move inferred crowns only where elevation and green pixels agree. Shifting 14,689 by up to 2 m increased support across 60,000 inferred trees from 84.8% to 93.1%. Trunks remain estimated. Replace 48 generic heights at mapped trunks with the 85th percentile of sunlit foliage within 1.65 m.

### Large elevation discrepancies

Checked 2026-12-29. A BD TOPO object can contain multiple [OSM][ref-odbl] footprints at different heights. For w1136730711 and w702065578 use the local IGN LiDAR HD roof returns over the shelters instead of the adjacent blocks. Both roofs are about 2.5 m above the rendered ground. The same applies to the garage row w126940016. For w126973520 the low elevation belongs to an annex. Both surveys agree on five levels for the main building. Keep the recorded hipped slate roof, with eaves at 15 m and ridge at 18 m. These four decisions use 1,882 interior pixels as evidence. They are separate from the held-out tests of ordinary roofs.

### Checking the approaches, ordinary gables and houseboats

Checked 2026-12-29. Use the same OSM regional extract, IGN LiDAR HD MNS and MNT and BD ORTHO as above.

- For the A87 east of the centre, fit all 20 connected road sections together. Sample bare earth on embankments and the surface on elevated pavement. Mask the upper road when measuring the one below it. On 1,969 checks from alternate metre squares, the mean absolute discrepancy went from 3.55 m to 0.13 m. Check the full triangle intersections, including kerbs and supports. The seven southern overlaps have at least 4.56 m of headroom. The low crossing on [rue de la Foucaudière](https://www.openstreetmap.org/way/193308918) is [one lane](https://www.openstreetmap.org/way/193308920) with a 2.60 m limit. The model provides at least 2.75 m along a 3.50 m corridor centred 75 cm northwest of the road axis. The old abutments still reach into the edges of the 6 m road stroke.
- On 568 more pitched roofs, preserve the existing shape. Try the other ridge direction only on gables without a recorded direction. Check projected area with the eaves overhang disabled, then check the rendered triangles with it enabled. Reject folded hips. On another 36 roofs, including 15 shelters and 6 greenhouses, check whether a larger height record belongs to an adjoining block. For example, [this greenhouse](https://www.openstreetmap.org/way/684561722) rises about 3 m above ground. Across all 604 buildings, 51,130 held-out surface pixels give a mean absolute error of 2.26 m before and 0.21 m after. These are local checks from the same survey.
- A through street can lose the shared vertex of a T junction during simplification. Keep the vertex if all three arms have mapped zebra crossings, then regenerate the road facts from the same extract. On eight junctions including [place Grégoire Bordillon](https://www.openstreetmap.org/node/627667463), all 24 crossing nodes are within 0.86 m of the painted regions in the street mesh.
- For a houseboat, check that the outline really sits on the water. A bright cabin in BD ORTHO can be absent in the surface grid from another date. Use the local water level and record any estimated freeboard or cabin height in the building notes.
- At Berges de Maine, refine the five terrain squares under the low tram platforms before running `angers-rails.mjs` again. Check both measured alignments, the edges of the asphalt and both platforms. Only the elevations on platform 18 change after rebuilding. Project 161 points on each platform edge onto the OSM tracks. The 322 model heights have a mean absolute difference of 1.93 cm from the same IGN ground survey used to fit the grid.
- The [first](https://www.openstreetmap.org/way/986864263) and [second](https://www.openstreetmap.org/way/986864264) A11 decks cross the route de Briollay at an angle. Fit the eight linked road sections to the IGN grids together. The engine draws square abutments. Carry the slabs farther along the same axes to keep the 9 m road below clear, then regenerate the street data and check the rails. The five ground joins differ by at most 7.5 cm. On 830 checks at the original stations, mean absolute elevation error fell from 2.43 to 0.11 m. The largest residual is 3.07 m. Keep the checks on the full width under each deck.

## Second survey of roofs and streets

- On 471 additional simple roofs, use the median of the measured surface after allowing for the slope on each side. Compare the actual rendered triangles with a separate set of 1 m cells on both slopes. The absolute vertical error averaged 0.652 m before and 0.159 m after over 35,110 withheld pixels. Of these, 12,885 pixels also fall outside the initial roof sampling grid. All results are from the same IGN survey.
- A long greenhouse can have two parallel crests. Split the footprint across the short dimension and use the same coordinates on each side of a joint. Check the cross section, projected area, and triangles after the site packs and reloads the square. For eight greenhouses the mean error on 7,588 withheld pixels fell from 1.561 m to 0.149 m. The largest remaining errors are at the edge of way 564155529.
- For a mapped open carport or shelter, verify a low, level return and no conflicting use or nearby wall. Use an arcade slab with an underside, shared footing and estimated posts inside the plan. Check against the highest ground. The 44 shelters leave 52 paths for an avatar 1.80 m tall with 0.30 m radius.
- Add a through-road vertex only when it was shared in the map data and the pedestrian markings are supported on every main leg. Check the painted polygons and the kerbs after rebuilding. Of 102 crossings at 28 junctions, 96 lie within a metre of the corresponding painted region and the other six within 1.35 m.
- An embankment can pass above a low road if the bare-earth grid kept part of the interchange. Check the full lane below the slabs, the abutments, and the continuous height along the crossing road. Across 1,583 stations on 25 linked sections, the mean elevation error against the local IGN grids fell from 2.117 m to 0.128 m. Rebuild the rails and verify their alignment afterwards.

### Plans and measured features

- Keep both ridges on [126941429](https://www.openstreetmap.org/way/126941429), [564155529](https://www.openstreetmap.org/way/564155529) and the long rows [625816793](https://www.openstreetmap.org/way/625816793), [625816794](https://www.openstreetmap.org/way/625816794), [625816795](https://www.openstreetmap.org/way/625816795), [625816796](https://www.openstreetmap.org/way/625816796), [625816797](https://www.openstreetmap.org/way/625816797) and [625816798](https://www.openstreetmap.org/way/625816798). The greenhouse sides remain plain. Their transparency cannot be inferred from above.
- The [open shelter](https://www.openstreetmap.org/way/126940545) and [carports](https://www.openstreetmap.org/way/126941130) use the OSM footprint and a measured roof level. Under [a partly obscured roof](https://www.openstreetmap.org/way/126941395), extend the visible level into the shaded end as an estimate. Slab thickness, post spacing and sections are schematic.
- Retain junctions such as [Rue Bressigny](https://www.openstreetmap.org/node/1406245663) where the extract records marked crossings on all main arms, including [this one](https://www.openstreetmap.org/node/6792888911).
- Check both [A11 decks](https://www.openstreetmap.org/way/142270693) [at the western crossing](https://www.openstreetmap.org/way/142270699) against the [road below](https://www.openstreetmap.org/way/142270766). On [Boulevard Charles Barangé](https://www.openstreetmap.org/way/854695523), include the [other carriageway](https://www.openstreetmap.org/way/854695526) and [Promenade de la Baumette](https://www.openstreetmap.org/way/25038002). Check the [Briollay slip road](https://www.openstreetmap.org/way/565956791) across the entire merge.
- At the mouth of slip road 288, compare the visible road with the avatar floor. The engine rounds deck ends for collision. Lowering just the first point by 3.5 cm reduces the centreline step sampled every 25 cm from 9.93 to 6.43 cm. The largest remaining off-centre step in the same transects is 13.76 cm.
- Use mapped sidewalks where the extract records each side. The extract covers 714 road sections, with one or both sides explicitly absent on 478. Check the road surface and approaches again. The paving mesh can still interpolate over a height change on a steep slope.
- For 17 more isolated crowns, require tall returns around and near the trunk, clear of bridges, water and buildings. Keep positions, types and all 279 tagged heights. Against the 85th percentile on the reserved third of pixels the mean error fell from 3.41 to 0.15 m.

### Long greenhouse rows and ordinary roof profiles

2026-12-29, same OSM and IGN sources. For 198 roofs, check pitches and deck inset at both ends and sides. Reject mixed heights or eaves too low for the recorded floors. Mean absolute error on 12,859 reserved pixels from the same flight fell from 1.18 to 0.19 m.

Count 15 ridges on [136535207](https://www.openstreetmap.org/way/136535207) and 43 on [625816800](https://www.openstreetmap.org/way/625816800). Check spacing on photo strips and grid. Follow the site slope. Use local heights for BD TOPO buildings BATIMENT0000000313857788 and BATIMENT0000000011388982. Roof colors estimated, walls opaque.
- [136532296](https://www.openstreetmap.org/way/136532296) follows the 2025-01-14 IGN scan (tile 0430-6711), the 20 cm BD ORTHO image of 2025-05-15 and BD TOPO BATIMENT0000000313857787. Leave the west end of its 2011 cadastral outline open. Both the photo and the height grid show bare ground there. The roof on the rest has 11 ridges. [136532324](https://www.openstreetmap.org/way/136532324) has four asymmetric profiles and 15 narrower ones.

### Ground beneath the railway and streets

Checked 2026-12-29. At the Baumette underpass ([south](https://www.openstreetmap.org/way/47379615) and [north](https://www.openstreetmap.org/way/119089156)), check each 8.5 m carriageway across its width. The default 14 m strips overlap. Fit the low road to the MNT and both open approaches. In `angers-rails.mjs`, split the bank at two existing bends so its ends do not block the sidewalk. The 1,496 track segments and the train paths stay in place.
- Elsewhere fit the 16 m grid only beside open roads clear of buildings, water, railways and bridges. Check grades along both lanes and keep the original height wherever a new slope above 8% would appear.
- Use the OSM widths over complete segments, including [Place Molière](https://www.openstreetmap.org/way/353185423) and [Rue du Temple](https://www.openstreetmap.org/way/1474658806). Restore the shared points near [Franklin](https://www.openstreetmap.org/node/603116344) and [Frémur](https://www.openstreetmap.org/node/13094276899). Keep the mapped bend and check all seven crossings at street level.

[ref-mns]: https://www.data.gouv.fr/datasets/mns-lidar-hd
[ref-mnt]: https://www.data.gouv.fr/datasets/mnt-lidar-hd
[ref-odbl]: https://www.openstreetmap.org/copyright

### Street survey

2026-12-29. At Frémur, test vertical clusters and trunk flares against paving. On Strasbourg, 76 trees moved. Omit [5790686684](https://www.openstreetmap.org/node/5790686684), bare in both IGN surveys. Seven positions have weak lower returns. Paired curbs give median widths of 8.65 and 8.75 m. Preserve through traffic on roads 1028, 3428 and 5299. Test entrances against walls, signs, paths and glass. Clip grass around paths, holes and obstacles.

At the Frémur bend (w119068516) fit both curbs with vertices 16 and 20. Leave room around the lamp. Reordering 20 mapped trees changes local variants only. Check all three trunk meshes and streamed trees separately. Keep lintels under sills. Estimate gate leaves, finish and state at mapped corners w667932051. Clip asphalt to obstacles and terrain facets. Share edge vertices on both sides of the IGN apron and use the same height for walking.

2026-12-29. Between towers 14 and 13 from the Moulin, bury the rock toe. Check the ditch at both ends of the sloping wall.

Fit simple wings to class 6 returns at least 80 cm inside the footprint. Reserve metre blocks or a separate strip. Split w126921671 at corners 3 and 16 (zero based). Check the shared base and the 1 m roof recess of r1720371 and w126945455. At w134825583, taper four 2 m grids over 3 m to join the coarse edge. Gate widths remain estimates.

Tower 13. Keep 2 m terrain clear above the toe. Shoulder near 40 m NGF. Fit shaft and deck separately. Check both wall walk gaps, deck overlap and radial cuts on all three meshes. Check grass against trunks. Check both wall types for glass behind doors. Trim panels above paving.

Check both slopes. Test mapped rows at the 18 cm plinth. Keep the court at w126945443.

Fit six triangles per 16 m vertex. Check intervening IGN samples. Protect streets and buildings.

At Traquette, check stripes on both flight lines. Two crossings moved after mapping. Test car bodies and kerb heights across both refuges.

The west deck spans curtain 1. Test its 1.5 m strip with horizontal rays. Separate shaft and crown materials to clear distant openings. Miter the parapet at the gallery roof. Test the SW walk at ±75 cm. Fit full sill width and depth to paving. At tower 4 keep the 84 cm joint and test side steps up to 25 cm. Check tower 5 from afar. At tower 7 share five deck slopes with both wall faces and parapet bases. Load lane guides with the map so late paving cannot shift cars.
