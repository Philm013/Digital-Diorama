# CLAUDE.md

Digital Diorama is a browser app (React 19 + three.js + Blockly, built with Vite) where students build, explore, code
and present 3D habitat dioramas. Every 3D model is a module of code; there are no model files. (Nearly all are
procedural; those in `models/studio/` were made in Model Maker Studio and carry their shapes packed inside. The
pictures in the tree are materials, photographed or generated, photographs of leaves and species, and small pictures of
the library's pieces and the habitats.) The README describes the features for teachers and students; this file is for working on the code.

## Commands

```bash
npm install                 # once
npm run dev                 # dev server (also on the LAN); the app is index.html
npm run workbench           # dev server opening workbench.html, the animal workbench
npm run typecheck           # tsc --noEmit (strict, noUnusedLocals/Parameters)
npm run build               # typecheck + production build into dist/ (static, relative paths)
```

There is no unit-test runner; the checks are scripts in `tools/` (see Verification). Pushes to `main` deploy to GitHub
Pages (`.github/workflows/pages.yml`); pull requests run the same build as a check.

## Layout

```
world-engine/          this app's copy of the World Engine: everything that makes a world, shared with other apps
  src/core/            document types, size steps, utilities (math.ts holds those that need no three.js, for workers), the
                       uniforms all shaders share (air, wind, sea, film), pace.ts (fewer pixels on a slow device)
  src/land/            Terrain (heights, paint, water levels), terrain generation, the shapes of water lands, sea floors
                       and the headland, ground types and how they meet, landform stamps, area shapes, the cut sides
                       (strata.ts), a land laid round what stands there (seat.ts), height probe
  src/edit/            the land tools: LandEditor, Gardener (planting), Strokes (brushes), edits.ts (a landscape told as a
                       list of edits), host.ts (what they ask of an app; here the Engine)
  src/cover/           Planting (trees, plants, rocks and corals by the hundred, far ones as pictures); grass, flowers,
                       pebbles and shells scattered by the kind of ground
  src/water/           RealWater (deep water: waves, streams, surf, rings, light on the bed) and its parts, falls, spray,
                       looks.ts (kinds of water), Water (the plain surface at low quality and in headsets)
  src/sky/             sky, clouds, rain and snow, surface.ts (what weather does to every material), forecast.ts (a day of
                       weather), mist, smoke and fireflies
  src/world/           Scenery (land, water, sky, light and plants, drawn through Stage), Places and placed.ts (where and
                       how high things stand), Transit (trains and cars seen going along their ways), World (a whole
                       world for a simple app; not used here)
  src/materials/       1,415 materials, photographed (photographs.mjs) or generated (made.mjs): how a surface wears one
                       (dress.mjs), finding one (find.mjs), what is on the graphics card (photos.mjs, textures.mjs), the
                       generators and the worker that runs them (generators.mjs, maker.mjs), hiding a tile's repeat
                       (spread.mjs, untile.mjs), the trees' photographed leaves
  src/backdrop/        the frame styles and the painted backdrop: backdrops.ts (scenes), backdropPainter.ts (paints
                       them, in a worker)
  src/motion/          legIK.ts (plants a rigged mammal's feet and fits it to the ground), turnBlend.ts, drivers.ts
                       (wheels, rotors, doors, what the wind turns), life.ts (what a model does by itself), traffic.ts
                       (where the trains and cars of a large environment are on its rails and roads)
  src/biomes/          the 16 habitat templates (templates.ts), what grows on each kind of ground (gardens.ts), what lays
                       their plants and animals out (populate.ts), whole new worlds (make.ts), the habitats' pictures
  src/region/          large environments made from a plan: the land (shape.ts, drainage.ts), roads and villages (settle.ts),
                       railways (railway.ts), places of work (works.ts, siting.ts), the 19 countries (places.ts), the
                       review (review.ts), a worker
  src/assets/          what the library holds and how it is built
    catalog.ts         every library entry (AssetDef): id, module path, params, biomes, taxonomy, diet, food tags
    data-*.ts          its tables: species (mammals, birds, reptiles, Wildform, reef), structures, vehicles and robots, works
                       (machines and plants that stand in one place), furniture, geology, diets and body masses, remaps
    foodweb.ts         who eats whom; used by the food web, health score, quests, tours and code blocks
    find.ts settings.ts   the library's search; which settings of a piece are shown, and in which words
    modules.ts         lazy loaders and MODULE_PATHS for the model modules
    builder.ts         quality tiers, prototype cache and cloning, exhibit scale, consolidation, rig discovery
    saved.ts           puts the settings of older dioramas in the terms of the models that read them
    thumbs/ sizes.json a picture and the bounding box of every entry, written by the engine's tools/assets.mjs
    tuning.json        per-asset param overrides written by the workbench
    models/            the procedural generators, grouped by the engine they are built on
      rigs/            the mammals (mammals/animals.mjs grows and poses them, mammal-rig.mjs makes them models); bird-rig,
                       herp-rig, fish-rig, bug-rig, sea-rig + kit.mjs (the sweep engine these share)
      wildform/        wildform.mjs (body-plan engine) + species.ts (its species plans)
      structures/      building parts, the plans that put them together (plans/), and what they share (lib/)
      vehicles/ furniture/ geology/ garden/ weather/   each on a kit.mjs of its own
      industry/ depot/ robots/   machines, trailers and robots, each on a kit.mjs of its own; assembly.mjs puts them
                       together from their parts and moves their joints
      studio/          vehicles made in Model Maker Studio, packed by the engine's tools/bakes.mjs; kit.mjs unpacks them
      water/           water-world tiles, props, flocks, weather + kit.mjs (the shared library)
      beach/ aquarium/ plants/ rocks/ sky/ added/   self-contained modules
      flora/ builtin/ proc/             TypeScript models on a vertex-coloured geometry kit (proc/kit.ts)
  engine.json sync.mjs which version of the engine this is, and the tool that moves changes to and from it
src/engine/            the app's three.js side: Engine (renderer, camera, actors, undo), Actor, Placing (what stands on
                       what), Nearby (far buildings and animals drawn simply), walk, XR, roam
src/library.ts         what the library offers here: the engine's assets but those that are `armed`
src/biomes/            the factory that turns a habitat template into a diorama document (labels, notes, scripts); region.ts does
                       the same for a large environment, and lays its land out again when its plan changes; home.ts tells
                       who is at home in a diorama: in its habitat, or in the country of a large environment
src/code/              Blockly blocks, compiler, runtime, sound
src/game/ src/learn/   progress, quests, unlocks; Ranger training lessons
src/foodfight/         Food Fight: deck, the turn engine, Wild Cards, bots, recap pacing (all plain TypeScript, no DOM),
                       the session hook, PeerJS rooms (net.ts) and the 3D stage (stage3d.ts)
src/storage/           projects in IndexedDB
src/ui/                React UI (home, studio, panels, journal, coach; region/ is the world builder and the studio's world map;
                       foodfight/ is the match's lobby, HUD and results)
src/workbench/         the animal workbench (dev only) and its Vite plugin (devServer.ts)
src/review/            review.html, the asset review harness
tools/                 checks and scripts
public/species/        photos, range maps, media.json and CREDITS.md (written by tools/fetch-species-media.mjs)
```

The split: `world-engine/` knows nothing about this app (no React, no Blockly, no labels or lessons), and the app
imports it as `world-engine/<folder>/<file>`. Inside it, anything under `src/assets/models/` builds a 3D object;
everything else in `src/assets/` describes the library and assembles models. Model modules are plain three.js (no DOM),
so they also run in Node, which the rig checks and the fingerprint check rely on.

## The World Engine copy

The engine lives in the World-Engine-Assets repository, in `engine/`; this repository carries its source so that the app
builds on its own and the workbench can edit models in place. Edit it here like any other code, then hand the change
back, so the other apps get it too:

```bash
npm run engine:check        # what differs from the version engine.json records (nothing is written)
npm run engine:push -- <path to World-Engine-Assets/engine>    # this copy's edits → the engine
npm run engine:pull -- <path to World-Engine-Assets/engine>    # a newer engine → this copy
```

Neither overwrites a file that changed on both sides; it names the file and stops. Relative imports inside the engine
carry their extension (`'../core/util.ts'`), because the engine is also compiled to plain browser modules for apps
without a bundler (Model Maker Studio runs that form). For the same reason a worker imports nothing that needs three.js:
a page's import map does not reach it.

The engine's repository has its guides (`docs/worlds.md`, `docs/assets.md`, `docs/materials.md`), unit tests (`npm run
build && npm test`), a small app of its own (`npm run dev`, tested by `npm run test:demo`), and the tools that add
assets and materials and draw the library's and the habitats' pictures. Run its tests after a change to the engine.

## How models plug in

- A model module exports `createAsset(params)` and a `params` schema (the inspector's controls are generated from it);
  most also export `rig`, `COLORWAYS`, and rigs `createClips` / `setPose`. A module whose settings depend on each other
  exports `getRelevantParams(values)`, those that do something now, or `getSchema(params)`. What moves or shines by
  itself carries `userData.update(t)` and `userData.setNight(k)`, which the engine calls every frame.
- It stands on `y = 0`, in metres, and faces +z (or its entry says how it is turned, `yaw`). `y = 0` is the ground: what
  is rooted reaches below it (foundations 1.3 m, the legs of bridges 2.4 m, trees up to 0.8 m), so that it stands on a
  slope without a gap.
- A catalog entry points at a module with `path` (from `MODULE_PATHS`, e.g. `P.water('lighthouse')`) and gives its
  params. It also says where the thing belongs: `rests` (`'top'` of something, on a `'wall'`, under a `'ceiling'`),
  `spans` (it rests on its banks), `water` (it floats, or lives in the water or on its bed). `modules.ts` globs the
  model folders, so a new file in one of them is loadable at once; a family's `kit.mjs` is excluded from the globs
  because it is a library, not a model.
- Shared code lives in the family's `kit.mjs`; a module imports only what it uses. Helpers that read a module's own
  tables (its BASE colour zones, COLORWAYS, params schema, rig) come from `bindModule({...})`, which the module calls
  once with its tables; `params` and `rig` are passed as getters (`params: () => params`) so they can be defined
  further down the file.
- Asset ids (`mammal/lion`, `water/fish-school`, …) are stored in saved dioramas, journals and tuning.json: never
  rename one. Paths and file names can change freely. Kinds of ground are stored by their number: add new ones at the
  end of `GROUND_TYPES`. A setting that gets another name is translated in `saved.ts`.
- The realistic look (`env.look`): a model names the materials of the library that its surfaces wear, by
  `dress(material, { id }, { look: LOOK })` or, in a module of its own, `material.userData.photo`; a module on the water
  or the weather kit says what its colour zones are made of (`MADE`). Its colours are those of the drawn look, and tint
  the picture. An animal's coat goes by its body plan, or by `pelt` or `skin` in its preset; with `where`, a coat leaves
  bare what its painter made smooth (eyes, horn, noses, bills, claws). A material's shader is also patched for the
  weather when a model joins the scenery (`weathered` in `sky/surface.ts`), so a patch of its own must leave three.js's
  chunks for the normal maps, the end of the lights and the opaque colour in place, and a material is copied with
  `cloneMaterial` (three.js's `clone()` drops patches).
- Species presets: a mammal is a line in `SPECIES` (`animals.mjs`) that says how it differs from its body plan, in
  shares of its shoulder height; the bird rig lays its species out from field-guide measurements (`M`); the herp rig
  from measured tables per body plan. A bird's `specOverride` deep-merges changes onto a preset, which is how related
  species share one (data-remap.ts, catalog.ts, tuning.json).
- Feet on the ground: the mammal rig's clips walk on flat ground. Its gait and turning clips carry each leg's stance
  (`userData.feet`: the phases its foot touches down and lifts) and its assets their legs (`userData.legs`: bones,
  joints at rest, soles, how the clips solve them); from these the Actor plants the feet while they bear weight, steps
  the ones the clips leave behind, and fits the body and each foot to the ground under it
  (`world-engine/src/motion/legIK.ts`). Other walkers lie along the slope under them.

## Conventions

- **Comments describe the code as it is.** No changelogs, no "revision N", no "it was X, now Y", no "used to" or
  "no longer". Git holds the history; put the story of a change in its commit message. Do explain why the code is
  the way it is when that is not obvious (a measurement, a constraint, a failure the design avoids), in the present
  tense: "the curl is built in world axes, so it wraps the ear however the head is pitched".
- **Edit values in place.** Never tune a preset by appending a second `headLen:` (or any key) to the same object
  literal; an object literal sets each key once. Remove settings nothing reads instead of leaving them.
- **Delete dead code.** Unused modules, branches and helpers go; git keeps them (see Removed material).
- Model code is deterministic where it can be: use the seeded generators in the kits (`rng`, `mulberry`, `hash*`),
  not `Math.random`, for geometry.
- Keep each family's shared code in its `kit.mjs`; do not copy helpers into modules.
- Style: match the surrounding code (dense, long lines up to about 120 columns, two-space indent, single quotes).
  There is no formatter or linter; `npm run typecheck` is the gate for TypeScript.
- When a model's shape changes, draw its library picture again (`tools/assets.mjs pictures --only <id>` in the World
  Engine's repository, with `--into` this copy; see the engine's `docs/assets.md`).
- The workbench's dev server writes only under `world-engine/src/assets/` and only for requests from this machine.
  Saving a model module there hot-swaps it; saving a `kit.mjs` or the mammals' `animals.mjs` reloads the page (other
  modules import it).

## Verification

Run the checks that match the change; every browser-based tool starts its own Vite server (`tools/dev-server.mjs`: on a
free port, stopped with the tool) and uses the Playwright Chromium installed on the machine.

| Change | Run |
|---|---|
| anything | `npm run typecheck`, `npm run build` |
| the engine | its own tests, in its repository after `npm run engine:push`: `npm run build && npm test` |
| land, ground, water, sky, plants, or any shader of theirs | look at it in every quality and both looks, as each has shaders of its own: `node tools/shoot.mjs --out shots --paths "?harness=1&biome=reef&q=low,?harness=1&biome=forest&q=medium&real=1"` (`land=`, `starter=1`, `time=`, `season=`, `weather=`, `look=x,y,z,tx,ty,tz` and more: `src/harness.tsx`) |
| land tools, planting, placing things | `node tools/learn-check.mjs --suite more --lessons landforms,paint,plant,sculpt,area,seafloor` |
| a refactor of models, kits or the builder that should change nothing | `node tools/fingerprint-check.mjs --save /tmp/before.json` before, `--compare /tmp/before.json` after |
| a model change meant to change shapes | the fingerprint compare (it lists what changed), then look: `node tools/review-assets.mjs --query "ids=<id>,<id>" --out shots/check` or workbench sheets (`node tools/workbench.mjs sheet --ids <id> --out shots/wb`); draw the library picture again; for a building or a part of one, `node tools/assets.mjs hanging --only <id>` in the engine's repository finds what touches nothing |
| mammal rig | `node tools/gait-check.mjs --save /tmp/gait.json` before, `--compare` after (all 171 in ≈25 s; `--only horse,lion` for a few) |
| mammal turning clips, or how the Actor steers and blends them (`Actor.steerTo`, `world-engine/src/motion/turnBlend.ts`) | `node tools/turn-check.mjs --save /tmp/turn.json` before, `--compare` after (all in ≈20 s): planted feet through pivots and curves |
| how the Actor places a mammal's feet or fits it to the ground (`world-engine/src/motion/legIK.ts`, `Actor.placeFeet`), or a mammal rig change that moves its feet | `node tools/terrain-check.mjs --save /tmp/terrain.json` before, `--compare` after (six species in ≈25 s, `--all` for every one, `--only horse,bear --ground bumps` for a few, `--log` lists each stance that slips): slip, depth and height of planted feet setting off, turning, lying down and wandering on flat ground, slopes, bumps and a hill |
| herp rig | `node tools/herp-gait-check.mjs` (same flags) |
| bird rig | `node tools/bird-check.mjs` |
| fish, bug or sea rig | the fingerprint compare, then look at the species and its clips: `node tools/review-assets.mjs --query "ids=<id>&clip=swim&t=0.4" --out shots/check` (clips: idle, swim or walk, alert, peck, and flap / glide for flyers) |
| catalog diets, food tags, foodweb.ts | `node tools/foodweb-check.mjs`, then `node tools/foodfight-check.mjs` (Food Fight deals its hands from the food web) |
| Food Fight rules, deck, Wild Cards, bots (`src/foodfight/`) | `node tools/foodfight-check.mjs` (≈30 s: every habitat's hands, 160 bot matches with replays, the bots' ladder); then play a match in the app (`#fight=savanna`) on a phone, a phone held sideways and a desktop; `FOOD_FIGHT_PLAN.md` gives the rules with their numbers, so change it with them |
| backdrop painter or presets (`world-engine/src/backdrop/backdrops.ts`, `backdropPainter.ts`) | `node tools/backdrop-preview.mjs --out shots/backdrops` (seconds; `--ids`, `--season`, `--snow`, `--side`), then look in the app at a few times of day: the shader in `Frame.ts` adds the sky, the light and everything that moves |
| large environments: the world builder, the World map, railways and traffic | `node tools/world-check.mjs --out shots/world-check` (≈2 min; `--only phone`, `--suite builder,map,ways`) |
| UI, panels, navigation | `node tools/ui-check.mjs --out shots/ui-check`, `node tools/home-check.mjs --out shots/home-check` |
| lessons, coach, anything a lesson drives | `node tools/learn-check.mjs --out shots/learn-check --suite first,tips,more` |

The fingerprint check builds all 1,284 catalog assets at three tiers in about three minutes (`--only` and `--tiers`
narrow it) and hashes geometry, materials, textures, skeletons, clips, rig pivots, schema and userData (Math.random is
seeded per build). `userData.params` echoes the input params, so dropping a no-op key from a `specOverride` changes
`ud` there but nothing else; check which parts differ before deciding a difference matters. Screenshots go to `shots/`
(git-ignored). The gait checks print depth and slip in cm to 0.01, so small animals that plant their feet exactly (a
tuatara, a sand lizard) and the legless snakes read 0; the saved JSON has every measure, including lift.

## Adding things

- **A species on an existing module:** a row in the matching `world-engine/src/assets/data-*.ts` table, or an
  `add({...})` in `catalog.ts`: module path, params, biomes, taxonomy, diet, food tags (`tags` it is, `eats` it eats)
  and a fact. Then run the food-web check. Photos and range maps: `node tools/fetch-species-media.mjs --only <id>`.
- **A tree or herb:** a species in `world-engine/src/assets/models/flora/trees.ts` or `herbs.ts` plus an `FL(...)` /
  `HB(...)` line in `catalog.ts`; with a line in the beds of `biomes/gardens.ts` it grows where a habitat is planted. A
  garden plant: a module on `garden/kit.mjs` and a `GD(...)` line.
- **A mammal:** a line in `SPECIES` of `rigs/mammals/animals.mjs` under its body plan — copy the nearest animal's and
  change what differs — and a row in `data-mammals.ts`; then `gait-check` and `turn-check` with `--only`.
- **A fish, an arthropod or another sea animal:** a preset in the `SPECIES` table of `fish-rig.mjs`, `bug-rig.mjs` or
  `sea-rig.mjs` on one of the rig's body plans (its sizes as fractions of its length `V`, a palette and a painter that
  names each texel's colour zone), then a remap in `data-remap.ts` (Wildform ids) or an `add({...})` in `catalog.ts`.
- **A building or another structure:** a plan in `models/structures/plans/` (each part with its settings and place) and
  a row in `data-structures.ts`; **a vehicle**, **a machine** or **a piece of furniture:** a module on its family's kit (or
  a function in one of the furniture modules) and a row in `data-vehicles.ts`, `data-works.ts` or `data-furniture.ts`. What
  Model Maker Studio saves with "Bake to code" goes in by `tools/assets.mjs add`, which packs it.
- **A model module:** put it in the folder of the engine it is built on, import what it needs from that family's
  `kit.mjs` (or keep it self-contained in beach/, aquarium/, plants/, rocks/), and add a catalog entry with its path.
  One that needs three.js alone goes in with a single command, entry, picture and size included: `node tools/assets.mjs
  add model.mjs --name "…"` in the engine's repository (its `docs/assets.md`).
- **A material:** a photographed one by `node tools/materials.mjs add …`, a generated one in the texture app and then by
  `node tools/made.mjs`, both in the engine's repository (its `docs/materials.md`). Rows are never renamed or taken out:
  dioramas name the materials their ground is painted with.
- **A biome:** a template in `world-engine/src/biomes/templates.ts` (terrain recipe, environment, garden, placements,
  guide, other lands, the size and land of its example) and its garden in `gardens.ts`.

Anything new in the library needs its picture and its size (`assets.mjs pictures --only <id>`).

## Removed material

The standalone reference studios the models came from, and every module the app did not use, were removed from the
tree. The last commit that has them is `f73ad3b`, under `References/`:

- water-world: beaver-dam, canal-lock, channel-buoy, dam-spillway, fishing-boat, floating-dock, fountain-plaza,
  glacier-tongue, lifeguard-tower, mountain-brook, ocean-surface, puddles, rapids-cascade, rice-terraces,
  river-channel, river-delta, sailboat, sea-cliff-arch, stone-aqueduct, stone-bridge, swimming-pool, terrain-tile,
  water-tower, waterfall, waterspout, whirlpool, and the scene composer with four scenes
- Beach: gastropod-auger, bivalve-razor-clam, marine-flora-sponges; Fish Tank: hardscape, flora-carpet, chassis,
  decor, filtration and substrate modules
- parametric-conifer.mjs and the Terra Former tree (superseded by `models/flora`), the Terra Former and Landscape
  generator terrain engines, the 20 per-species reptile models (superseded by the herp rig)

The last commit that has the mammal rig that laid its animals out from measured outlines (`REF` and `HEAD` tables) is
`8f7c24c`.

The models the fish, bug and sea-life rigs replaced were removed after `23ff767`, the last commit that has them: the
app's own fish (`builtin/fish.ts`), man o' war and sea hare (in `builtin/marine.ts`); the aquarium's coral-soft,
coral-sps, fauna-hero-fish, fauna-schooling-fish and fauna-bottom-dwellers modules; and the Wildform body plans for
fishes, butterflies, arthropods, cephalopods and sea slugs, the nautilus, jellies, anemones, sea stars and urchins,
sponges, bivalves, the staghorn coral, the arrow worm, the centipede, the fan worm, horseshoe worm and moss animal, and
the sea worms and sea cucumber.

A removed water-world module is self-contained (it carries its own copy of the library), so it works as it is:

```bash
git show f73ad3b:"References/water-world/assets/sailboat.mjs" > world-engine/src/assets/models/water/sailboat.mjs
```

Then add a catalog entry (`path: P.water('sailboat')`) and, to keep one copy of the library, replace its inline
helpers with imports from `./kit.mjs` (they are identical).

## Licences

Model modules keep the licence in their headers: the bird, herp, fish, bug and sea-life rigs and their kit, Wildform,
Worldflora, the flora library and the robots are CC0; the water-world modules and their kit, structures, vehicles,
`depot/`, `geology/`, garden plants, beach, aquarium and rock modules and the hypercar are MIT; the weather
instruments, the clouds, `industry/` and the drawbridge are free to use, modify and pass on. The mammals, the
furniture, `plants/deciduous.mjs` and the vehicles in `studio/` state none. Other code in `src/` is MIT. The
photographed materials are CC0 but for a few (`world-engine/src/materials/CREDITS.md`); the generators of the others
state none. Species photos and descriptions carry their own licences (`public/species/CREDITS.md`).
