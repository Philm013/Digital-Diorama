# Digital Diorama — Next Steps & Asset Integration Guide

As of November 2026. The figures below were measured on the code at that time; re-run the tools to refresh them.

## Where things stand

The code is now one source tree with a strong safety net, but only the build runs automatically: every other check is a script someone has to remember to run.

- All 64 model modules live in `src/assets/models`, grouped by the engine they are built on; the three animal rigs share one kit and the 31 water-world modules share another.
- The library has 347 catalog entries across 14 habitats, and the app ships 3.5 MB of JavaScript in 67 chunks.
- There are no unit tests. Behaviour is guarded by the scripts below, and `CLAUDE.md` in the repository says which to run for which change.

| Check | What a pass proves | Runs automatically |
| --- | --- | --- |
| `npm run build` | types check and the app builds | yes, on every push and pull request |
| `tools/fingerprint-check.mjs` | all 1,041 asset builds (347 assets × 3 graphics tiers) match a saved baseline; about 35 s | no |
| `tools/gait-check.mjs`, `herp-gait-check.mjs`, `bird-check.mjs` | animals' feet stay planted and nothing sinks into the ground; about 4 min, 2 min and 20 s | no |
| `tools/foodweb-check.mjs` | 70 who-eats-whom cases pass; it also lists each habitat's longest food chain and any animal with nothing to eat | no |
| `tools/ui-check.mjs`, `home-check.mjs`, `learn-check.mjs` | taps, panels, the Back button and 298 Ranger-training checks work on phone and desktop | no |

## Next steps for the app

Put the checks that already exist into CI first, then cut the startup download: both are cheap and protect everything that follows.

| Recommendation | Why | Effort | Priority |
| --- | --- | --- | --- |
| Run the fast checks on every pull request: the fingerprint compare against the target branch, the food-web check, the UI and Back-button checks | Only the build runs today, so a changed model or a broken panel merges unnoticed; the fingerprint diff also lists exactly which assets a change touched | Medium | High |
| Load the studio and Blockly only when they are needed (`React.lazy` for `Studio` and `CodePanel`) | The home screen downloads 2.45 MB of JavaScript, and 1.4 MB of it (three.js and Blockly) is only used inside a diorama | Small | High |
| Settle the licence of `plants/deciduous.mjs` | It is the only model with no licence in its header, and the oak, maple, aspen, willow and broadleaf trees are built with it | Small | High |
| Add a service worker that caches the app and its models | The app can be installed (it has a manifest) but has no service worker, so it cannot open without a network, which classroom Wi-Fi does not guarantee | Medium | High |
| Run the rig checks in CI when `src/assets/models/rigs/` changes, comparing with the target branch | Together they take about 6 minutes, too long for every pull request, and they are the only guard on feet and ground contact | Small | Medium |
| Add unit tests (Vitest) for the pure logic: the food web (move `tools/foodweb-cases.js` into them), ecosystem score and quests, unlocks, the Blockly compiler, saving and loading a project | These rules decide what students are told is right; today they are only checked end to end in a browser | Medium | Medium |
| Split the largest files along their seams: the mammal rig (4,033 lines: presets, measured tables, elephant, clips), the herp rig (2,676), `Engine.ts` (1,236), `landforms.ts` (1,169) | Smaller files are easier to review and to edit in the workbench, and the fingerprint check proves a split changes nothing | Medium | Medium |
| Lint the plain-JavaScript models (`no-undef`, `no-unused-vars` on `src/assets/models/**/*.mjs`) and describe the model contract in a `.d.ts` | TypeScript does not check the `.mjs` models, so a missing import or a dead helper is found only by luck | Small | Medium |
| An accessibility pass: keyboard routes to add, select and edit objects without the 3D view, labels on every control, contrast, readable info cards | The UI carries 43 `aria-label`s and most of the studio is reached through the canvas, which keyboard and screen-reader users cannot use | Medium | Medium |
| "Export all my dioramas" in one file, with a backup reminder | Work lives in one browser's storage: clearing site data or changing device loses it, and today each diorama downloads separately | Small | Medium |
| Share dioramas between devices, or a class gallery | Handing a diorama to a teacher means downloading and uploading a file; this needs decisions on accounts, storage and student privacy before any code | Large | Low |
| Translate the interface | Every string is written inline in English; moving them to message files would open other classroom languages | Large | Low |

## Next steps for the assets

Make the small animals move and the plants lighter first: 39 of the 68 Wildform animals have no moving legs or wings, and 27 assets exceed 25,000 triangles even at the low graphics tier.

| Recommendation | Why | Effort | Priority |
| --- | --- | --- | --- |
| Give Wildform's walking and flying animals moving legs and wings, starting with the 11 in the example dioramas: bumblebee, honeybee, ladybird, firefly, dragonfly, tarantula, blue crab, lobster, horseshoe crab, scorpion, cricket | 34 crawlers and hoppers glide along with a body bob, and 5 insects fly without beating their wings: Wildform's `getRig` gives wings only to butterflies and moths. The engine already swings any pivot named as a leg or wing | Medium | High |
| Set a triangle budget per graphics tier, enforce it in a check, and give the heaviest plants and groves lighter low and medium tiers | The median asset is 6,480 triangles at the low tier, but the garden's boxwood topiary is 114,000 even there; its hydrangea, marigolds and geranium reach 109,000 to 146,000 at high, and a birch grove 178,000 | Medium | High |
| Add an asset check for the 228 assets the rig checks skip: build each at every tier and test that it rests on the ground, is near its real size (`realLength`, `info.size`), has no broken triangles and fits the budget | The gait, herp and bird checks cover only the 119 rigged animals; nothing tests that a rock, plant, prop or Wildform animal stands on the ground or is the right size | Small | High |
| Review every species against its photo, family by family, starting with the animals in the example dioramas | 287 of the 292 species have a photo; the workbench lays it over the 3D view (opacity, move, flip) and saves fixes to `tuning.json`, so a review ends in a fix | Large | Medium |
| Bring back the removed water-world modules that fill habitat gaps: waterfall and mountain brook (mountain), beaver dam (wetland), glacier tongue (tundra), sea-cliff arch (shore) | The terrain can carve a river, but the library has none of these; the modules are at commit `f73ad3b` and run as they are (MIT) | Small | Medium |
| Add range maps for the 156 species without one | The media script takes range maps only from Wikidata, which has none for them; a fallback, such as a map of iNaturalist records saved with the photos, would fill the gap | Medium | Medium |
| Fold settled `tuning.json` overrides into the presets they change | 9 assets carry overrides, so their module defaults no longer match what the app shows; the fingerprint compare proves a fold changes nothing | Small | Low |
| Find images for the 5 microscopic species without a photo: brush-head, little-jaw animal, symbion, dicyemid, orthonectid | The media script found no openly licensed photo, so their cards show none; a hand-picked micrograph or a labelled drawing would do | Small | Low |

Determinism needs no work: every model builds its geometry from seeded generators, and the only `Math.random` calls (tide pool, marsh, SPS coral) time ripples and a startle. The one licence question, `deciduous.mjs`, is in the app list above.

## How to add a new asset

An asset is a model module plus one catalog entry: the loader, library card, inspector controls and thumbnail all follow from those two. Most new species need no new file at all.

**1. Choose the route.**

| Adding | Where it goes | What to write |
| --- | --- | --- |
| A mammal | the mammal rig | a preset in `SPECIES_DEFS` with `ref: REF.<table>`, tuned with `refLen`, `refDepth`, `refW`, `refNeck`, `foreBulkR`, `hindBulkR` (or a new measured `REF` table); a row in `data-mammals.ts` |
| A bird | the bird rig | a preset in its `SPECIES` from field-guide measurements (`M`); a row in `data-birds.ts` |
| A reptile or amphibian | the herp rig | a preset in its `SPECIES` on one of the four body plans (lizard-like, snake, turtle, frog); a row in `data-reptiles.ts` |
| An invertebrate, fish or microscopic animal | Wildform | a plan in `wildform/species.ts` and a `WILDFORM_AUG` row in `data-wildform.ts`; a plan without that row is left out of the catalog |
| A relative of an existing species | that species' module | a `specOverride` on its preset, deep-merged (in `catalog.ts`, `data-remap.ts` or `tuning.json`) |
| A tree or herb | the flora library | a species in `flora/trees.ts` or `herbs.ts` and an `FL(...)` or `HB(...)` line in `catalog.ts` |
| Water, weather, boats, buildings | water-world | a module in `models/water/` that imports from `water/kit.mjs` |
| Anything else | a new module | the folder of the engine it builds on, or self-contained in `beach/`, `aquarium/`, `plants/` or `rocks/`; `modules.ts` picks up a new file there by itself |

**2. Write the module to the contract.**

- Export `createAsset(params)`, returning a three.js object, and `params`: a schema whose entries are `{ type: 'range' | 'choice' | 'toggle' | 'color' | 'text', default, min, max, step, unit, options, label, describe, group }`. The inspector builds its controls from it.
- Build at real size in metres, facing +Z, resting on y = 0. The builder magnifies small animals for display by itself, so do not enlarge them in the module.
- Name moving parts for what they do and list them in an exported `rig` (`{ axis, range: [min°, max°] }`). The engine swings `leg…`, `thigh…` and `arm…` pivots with the gait, flaps `…wing…` in flight, sways `…tail…`, turns `head` and `neck`, and opens `jaw` and `valve`. Skinned rigs export `createClips` and `setPose` instead.
- Scenery that moves sets `userData.update(t)` and `userData.setNight(k)` on its root, and the engine calls them every frame. Its family must be in the builder's `UNIQUE` set, because cloned objects would share those closures.
- Keep it plain three.js: no DOM, no network and no `Math.random` for geometry. Take randomness from the kit's seeded generators with a `seed` param, so a saved diorama rebuilds the same.
- Import shared helpers from the family's `kit.mjs` rather than copying them. Helpers that read the module's own tables come from `bindModule({ …, params: () => params })`.
- State the licence in the header: CC0 for the rigs, Wildform and flora; MIT for water-world, beach, aquarium and rocks.

**3. Add the catalog entry** with `add({...})` in `src/assets/catalog.ts` (or a row in the matching `data-*.ts` table).

| Field | What it does |
| --- | --- |
| `id` | `<family>/<name>`; saved dioramas, journals and `tuning.json` store it, so it never changes |
| `name`, `emoji`, `category`, `group` | the library card, its shelf and its sub-group |
| `family`, `path` | the module (`P.water('lighthouse')`, `P.mammal`…) and the family, which picks quality rules, caching and the workbench's source view |
| `params`, `hidden` | the build params, and the ones the inspector does not show (species, rig mode, merge flags) |
| `loco`, `speed` | how the engine moves it (walk, fly, swim, slither, hop, crawl, sessile or scenery) and its cruising speed in m/s |
| `biomes` | the habitats whose library offers it; an empty list means every habitat |
| `info` | the species card and food web: scientific name, taxonomy, `diet`, `tags`, `eats`, habitat, status, fact, size |
| `yaw`, `lift`, `water` | a turn that makes the model face +Z; height above the ground (flyers) or below the surface (swimmers); surface, column or bed |
| `realLength`, `mass` | real length in metres, shown in the workbench and used to estimate mass when `MASS` in `data-diet.ts` has none; mass decides who can catch whom |
| `scale` | a fixed display scale instead of the automatic magnification |
| `seasonal`, `base`, `stripWater` | rebuilt when the season changes; usable as a diorama's base tile; drops the model's own water so it floats in the diorama's |

`living` is set from the category. `heavy` is set on some trees, but nothing reads it: leave it off, and delete it.

**4. Connect it to the rest of the app.**

- Food web: write the diet in `info.eats` as food words from `FOOD_LABEL` in `foodweb.ts` (`insect`, `seeds`, `small-mammal`…) or exact asset ids, and what it counts as in `info.tags`. Class and mass add size kinds by themselves.
- Habitats: to place it in an example diorama, add a placement to the template in `src/biomes/templates.ts`: `{ asset, at: [x, z] }` or a scatter `{ asset, count, area: [x, z, radius], where: 'dry' }`, with `params`, `scale`, `name`, a guide `note`, and `skipOnLow` for heavy pieces.
- Media: `node tools/fetch-species-media.mjs --only <id>` fetches an openly licensed photo, range map and description into `public/species/` and rewrites `CREDITS.md`. Pin a better pick in the script's `PIN` table.
- Graphics tiers: if the module has detail controls, add its family to `qualityParams` in `builder.ts` so the low and medium tiers build lighter.
- Seasons: a model that changes with the season needs a case in `seasonParams` in `Engine.ts`. Those params are applied at build time and never saved.
- Tuning: `npm run workbench` shows the model beside its photo and source. Saving writes per-asset overrides to `tuning.json`, or the module itself, which hot-swaps.
- Thumbnails: bump `VERSION` in `src/ui/thumbs3d.ts` when a shape changes, or devices keep showing the old library pictures.

**5. Keep saved work loading.**

- Never rename or reuse an asset id. To move a species to a better engine, remap it in `data-remap.ts`: its id stays.
- A placed object saves only the params someone changed, and each build merges them over the catalog's params and the module's defaults. Never rename a param or change what its values mean; add a new one whose default keeps the old look.
- Changing a default changes every saved diorama that left it alone. The fingerprint compare lists each asset a change touches, so check that list before merging.

## New-asset checklist

Run these before merging any asset change. The fingerprint compare comes first, because the list of assets it reports tells you which other checks apply.

**Before you start**

- [ ] Save a baseline: `node tools/fingerprint-check.mjs --save /tmp/before.json`
- [ ] Before a mammal or herp rig change, also save a gait baseline: `node tools/gait-check.mjs --save /tmp/gait.json` or `node tools/herp-gait-check.mjs --save /tmp/herp.json`

**Every asset change**

- [ ] `npm run typecheck` and `npm run build` pass
- [ ] `node tools/fingerprint-check.mjs --compare /tmp/before.json` lists only the assets you meant to change or add, with no `ERROR` lines
- [ ] Look at it at every tier: `node tools/review-assets.mjs --query "ids=<id>" --out shots/check` or `node tools/workbench.mjs sheet --ids <id> --out shots/wb`
- [ ] In the workbench it faces +Z, rests on the ground and is close to its real size; a species matches its photo in the overlay
- [ ] Its triangle count at each tier is in line with similar assets: the saved fingerprint file records `tris` for every build
- [ ] The thumbnail `VERSION` in `src/ui/thumbs3d.ts` is bumped if any shape changed
- [ ] No asset id was renamed or reused, and no param was renamed or given a new meaning
- [ ] Comments describe the code as it is, values are edited in place, and no dead helper is left behind

A dropped no-op key in a `specOverride` changes only `userData.params` in the compare; check which parts differ before deciding a difference matters.

**When it applies**

- [ ] Mammal rig: `node tools/gait-check.mjs --compare /tmp/gait.json` (about 4 minutes; `--only horse,lion` for a few)
- [ ] Herp rig: `node tools/herp-gait-check.mjs --compare /tmp/herp.json`
- [ ] Bird rig: `node tools/bird-check.mjs`
- [ ] A living thing: `node tools/foodweb-check.mjs` passes, and the species is not on its list of animals with nothing to eat
- [ ] A species: `node tools/fetch-species-media.mjs --only <id>` found a photo, and `public/species/CREDITS.md` lists it
- [ ] A new module: its header states the licence, and it imports from its family's `kit.mjs` instead of copying helpers
- [ ] A habitat placement: the example diorama opens and runs smoothly at the low tier; run `node tools/learn-check.mjs --out shots/learn-check --suite first,tips,more` if a lesson uses that habitat
- [ ] A library or panel change: `node tools/ui-check.mjs --out shots/ui-check` and `node tools/home-check.mjs --out shots/home-check`

## Suggested sequence

Work in four phases, checks first: each phase makes the next one safe to change.

| Phase | App | Assets |
| --- | --- | --- |
| 1 · Guard: checks on every change | Fast checks on each pull request; rig checks when a rig changes; settle the `deciduous.mjs` licence | Asset check (ground and size); a triangle budget per tier |
| 2 · Classroom-ready: fast, offline, backed up | Lazy-load the studio and Blockly; a service worker for offline use; export all dioramas in one file | Lighter plants and groves |
| 3 · Raise quality: moving animals, tests | Unit tests for the pure logic; lint the `.mjs` models; split the largest files | Legs and wings for Wildform; photo review, family by family; fold `tuning.json` into presets |
| 4 · Widen the reach: more learners, habitats | Accessibility pass; class gallery or sharing; translated interface | Restore water-world modules; range maps for 156 species; images for 5 microscopic species |

Within a phase, the app and asset tracks do not depend on each other, so two people can work them side by side.
