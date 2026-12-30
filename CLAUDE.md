# CLAUDE.md

Digital Diorama is a browser app (React 19 + three.js + Blockly, built with Vite) where students build, explore, code
and present 3D habitat dioramas. Every 3D model is procedural code; there are no model files. The README describes the
features for teachers and students; this file is for working on the code.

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
  src/core/            document types, utilities, wind, size steps
  src/land/            Terrain, terrain generation, ground types, landform stamps, area shapes, height probe
  src/water/ src/sky/  water, sky, weather
  src/backdrop/        the frame styles and the painted backdrop: backdrops.ts (scenes), backdropPainter.ts (paints
                       them, in a worker)
  src/cover/           grass, reeds and flowers scattered over the ground
  src/motion/          legIK.ts (plants a rigged mammal's feet and fits it to the ground), turnBlend.ts
  src/biomes/          the 16 habitat templates (templates.ts), what grows on each kind of ground (gardens.ts) and what lays their plants and animals out (populate.ts)
  world-engine/src/assets/          what the library holds and how it is built
    catalog.ts         every library entry (AssetDef): id, module path, params, biomes, taxonomy, diet, food tags
    data-*.ts          species tables (mammals, birds, reptiles, Wildform), diets and body masses, remaps
    foodweb.ts         who eats whom; used by the food web, health score, quests, tours and code blocks
    modules.ts         lazy loaders and MODULE_PATHS for the model modules
    builder.ts         quality tiers, prototype cache and cloning, exhibit scale, consolidation, rig discovery
    tuning.json        per-asset param overrides written by the workbench
    models/            the procedural generators, grouped by the engine they are built on
      rigs/            mammal-rig, bird-rig, herp-rig, fish-rig, bug-rig, sea-rig + kit.mjs (the shared sweep engine)
      wildform/        wildform.mjs (body-plan engine) + species.ts (its species plans)
      water/           water-world tiles, props, flocks, weather + kit.mjs (the shared library)
      beach/ aquarium/ plants/ rocks/   self-contained modules
      flora/ builtin/ proc/             TypeScript models on a vertex-coloured geometry kit (proc/kit.ts)
  engine.json sync.mjs which version of the engine this is, and the tool that moves changes to and from it
src/engine/            the app's three.js side: Engine (renderer, camera, actors, undo), Actor, walk, XR, roam, land editor
src/biomes/            the factory that turns a habitat template into a diorama document (labels, notes, scripts)
src/code/              Blockly blocks, compiler, runtime, sound
src/game/ src/learn/   progress, quests, unlocks; Ranger training lessons
src/foodfight/         Food Fight: deck, the turn engine, Wild Cards, bots, recap pacing (all plain TypeScript, no DOM),
                       the session hook, PeerJS rooms (net.ts) and the 3D stage (stage3d.ts)
src/storage/           projects in IndexedDB
src/ui/                React UI (home, studio, panels, journal, coach; foodfight/ is the match's lobby, HUD and results)
src/workbench/         the animal workbench (dev only) and its Vite plugin (devServer.ts)
src/review/            review.html, the asset review harness
tools/                 checks and scripts
public/species/        photos, range maps, media.json and CREDITS.md (written by tools/fetch-species-media.mjs)
```

The split: `world-engine/` knows nothing about this app (no React, no Blockly, no labels or lessons), and the app
imports it as `world-engine/<folder>/<file>`. Inside it, anything under `world-engine/src/assets/models/` builds a 3D object;
everything else in `world-engine/src/assets/` describes the library and assembles models. Model modules are plain three.js (no DOM),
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
without a bundler.

## How models plug in

- A model module exports `createAsset(params)` and a `params` schema (the inspector's controls are generated from it);
  most also export `rig`, `COLORWAYS`, and rigs `createClips` / `setPose`. Water-world and aquarium objects carry
  `userData.update(t)` and `userData.setNight(k)`, which the engine calls every frame.
- A catalog entry points at a module with `path` (from `MODULE_PATHS`, e.g. `P.water('lighthouse')`) and gives its
  params. `modules.ts` globs the model folders, so a new file in one of them is loadable at once; a family's
  `kit.mjs` is excluded from the globs because it is a library, not a model.
- Shared code lives in the family's `kit.mjs`; a module imports only what it uses. Helpers that read a module's own
  tables (its BASE colour zones, COLORWAYS, params schema, rig) come from `bindModule({...})`, which the module calls
  once with its tables; `params` and `rig` are passed as getters (`params: () => params`) so they can be defined
  further down the file.
- Asset ids (`mammal/lion`, `water/fish-school`, …) are stored in saved dioramas, journals and tuning.json: never
  rename one. Paths and file names can change freely.
- Species presets: the mammal rig lays every animal out from a measured reference table (`REF`) and builds its head
  from a measured head (`HEAD`); the bird rig from
  field-guide measurements (`M`); the herp rig from measured tables per body plan. `specOverride` deep-merges changes
  onto a preset, which is how related species share a rig (data-remap.ts, catalog.ts, tuning.json).
- Feet on the ground: the mammal rig's clips walk on flat ground. Its gait and turning clips carry each leg's stance
  (`userData.feet`: the phases its foot touches down and lifts) and its assets their legs (`userData.legs`: bones,
  joints at rest, how the clips solve them); from these the Actor plants the feet while they bear weight, steps the
  ones the clips leave behind, and fits the body and each foot to the ground under it (`world-engine/src/motion/legIK.ts`). Other
  walkers lie along the slope under them.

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
- The workbench's dev server writes only under `world-engine/src/assets/` and only for requests from this machine. Saving a model
  module there hot-swaps it; saving a `kit.mjs` reloads the page (every module of the family imports it).

## Verification

Run the checks that match the change; every browser-based tool starts its own Vite server and uses the Playwright
Chromium installed on the machine.

| Change | Run |
|---|---|
| anything | `npm run typecheck`, `npm run build` |
| a refactor of models, kits or the builder that should change nothing | `node tools/fingerprint-check.mjs --save /tmp/before.json` before, `--compare /tmp/before.json` after |
| a model change meant to change shapes | the fingerprint compare (it lists what changed), then look: `node tools/review-assets.mjs --query "ids=<id>,<id>" --out shots/check` or workbench sheets (`node tools/workbench.mjs sheet --ids <id> --out shots/wb`); draw the library picture again |
| mammal rig | `node tools/gait-check.mjs --save /tmp/gait.json` before, `--compare` after (≈4 min; `--only horse,lion` for a few) |
| mammal turning clips, or how the Actor steers and blends them (`Actor.steerTo`, `world-engine/src/motion/turnBlend.ts`) | `node tools/turn-check.mjs --save /tmp/turn.json` before, `--compare` after (≈9 min; `--only horse,lion,rabbit` for a few): planted feet through pivots and curves |
| how the Actor places a mammal's feet or fits it to the ground (`world-engine/src/motion/legIK.ts`, `Actor.placeFeet`), or a mammal rig change that moves its feet | `node tools/terrain-check.mjs --save /tmp/terrain.json` before, `--compare` after (≈12 min; `--only horse,bear --ground bumps` for a few, `--log` lists each stance that slips): slip, depth and height of planted feet setting off, turning, lying down and wandering on flat ground, slopes, bumps and a hill |
| herp rig | `node tools/herp-gait-check.mjs` (same flags) |
| bird rig | `node tools/bird-check.mjs` |
| fish, bug or sea rig | the fingerprint compare, then look at the species and its clips: `node tools/review-assets.mjs --query "ids=<id>&clip=swim&t=0.4" --out shots/check` (clips: idle, swim or walk, alert, peck, and flap / glide for flyers) |
| catalog diets, food tags, foodweb.ts | `node tools/foodweb-check.mjs`, then `node tools/foodfight-check.mjs` (Food Fight deals its hands from the food web) |
| Food Fight rules, deck, Wild Cards, bots (`src/foodfight/`) | `node tools/foodfight-check.mjs` (≈30 s: every habitat's hands, 160 bot matches with replays, the bots' ladder); then play a match in the app (`#fight=savanna`) on a phone, a phone held sideways and a desktop; `FOOD_FIGHT_PLAN.md` gives the rules with their numbers, so change it with them |
| backdrop painter or presets (`world-engine/src/backdrop/backdrops.ts`, `backdropPainter.ts`) | `node tools/backdrop-preview.mjs --out shots/backdrops` (seconds; `--ids`, `--season`, `--snow`, `--side`), then look in the app at a few times of day: the shader in `Frame.ts` adds the sky, the light and everything that moves |
| UI, panels, navigation | `node tools/ui-check.mjs --out shots/ui-check`, `node tools/home-check.mjs --out shots/home-check` |
| lessons, coach, anything a lesson drives | `node tools/learn-check.mjs --out shots/learn-check --suite first,tips,more` |

The fingerprint check builds all ~375 catalog assets at three tiers in about 35 s and hashes geometry, materials,
textures, skeletons, clips, rig pivots, schema and userData (Math.random is seeded per build). `userData.params`
echoes the input params, so dropping a no-op key from a `specOverride` changes `ud` there but nothing else; check
which parts differ before deciding a difference matters. Screenshots go to `shots/` (git-ignored). The gait checks
print depth and slip in cm to 0.01, so small animals that plant their feet exactly (a tuatara, a sand lizard) and the
legless snakes read 0; the saved JSON has every measure, including lift.

## Adding things

- **A species on an existing module:** a row in the matching `world-engine/src/assets/data-*.ts` table, or an `add({...})` in
  `catalog.ts`: module path, params, biomes, taxonomy, diet, food tags (`tags` it is, `eats` it eats) and a fact.
  Then run the food-web check. Photos and range maps: `node tools/fetch-species-media.mjs --only <id>`.
- **A tree or herb:** a species in `world-engine/src/assets/models/flora/trees.ts` or `herbs.ts` plus an `FL(...)` / `HB(...)`
  line in `catalog.ts`.
- **A rigged mammal:** a preset in the mammal rig's `SPECIES_DEFS` with `ref: REF.<table>` (tune it with `refLen`,
  `refDepth`, `refW`, `refNeck`, `foreBulkR`, `hindBulkR`, a leg's `seg`, or add a measured `REF` table) and
  `headRef: HEAD.<head>` (scale it with `headLen`, `headW`, `headD`, `snoutW`, `snoutD`, `snoutLen`, or add a measured
  head); a row in `data-mammals.ts`.
- **A fish, an arthropod or another sea animal:** a preset in the `SPECIES` table of `fish-rig.mjs`, `bug-rig.mjs` or
  `sea-rig.mjs` on one of the rig's body plans (its sizes as fractions of its length `V`, a palette and a painter that
  names each texel's colour zone), then a remap in `data-remap.ts` (Wildform ids) or an `add({...})` in `catalog.ts`.
- **A model module:** put it in the folder of the engine it is built on, import what it needs from that family's
  `kit.mjs` (or keep it self-contained in beach/, aquarium/, plants/, rocks/), and add a catalog entry with its path.
- **A biome:** a template in `world-engine/src/biomes/templates.ts` (terrain recipe or habitat tile, environment, placements, guide).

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

Model modules keep the licence in their headers: the rigs and their kit, Wildform, Worldflora and the flora library
are CC0; the water-world modules and their kit, beach, aquarium and rock modules are MIT. Other code in `src/` is MIT.
`plants/deciduous.mjs` states no licence in its header. Species photos and descriptions carry their own licences
(`public/species/CREDITS.md`).
