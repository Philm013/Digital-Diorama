/**
 * The World Engine: everything an app needs to build a world. Each part can also be imported by its own path
 * ('world-engine/land/Terrain'), which spares an app what it does not use.
 *
 *     const world = new World({ renderer, scene, camera });
 *     await world.open(makeWorld(BIOME_BY_ID.forest, { start: 'example' }).world);
 *     renderer.setAnimationLoop((ms) => world.frame(ms / 1000));
 */

/* ---------------- worlds ---------------- */
export { World, Thing, type WorldOptions } from './world/World.ts';
export { Scenery, type Bounds, type SceneryOptions } from './world/Scenery.ts';
export { expose, footingOf, furnish, liftOf, wantsLevel, wearsAnew, type Footing, type Placed, type Stand } from './world/placed.ts';
export { Transit, type Goer } from './world/Transit.ts';
export { Traffic, onWay, type Ride, type Rider } from './motion/traffic.ts';
export { Places, takeAlong, type Holder, type Land, type PlacesHost, type Pose, type Spot, type Stood } from './world/Places.ts';
export { makeWorld, type WorldDoc, type WorldPlan } from './biomes/make.ts';
export { BIOMES, BIOME_BY_ID } from './biomes/templates.ts';
export type { BiomeGuide, BiomeTemplate, OtherLand, Placement } from './biomes/types.ts';
export { DEFAULT_SIZE, landOf, plantLand, populate, type BiomeLand } from './biomes/populate.ts';
export { GARDENS, GARDEN_BY_ID, gardenOf, gardenOn, growGarden, roomOf, type Bed, type Garden, type Planted, type Sowing } from './biomes/gardens.ts';

/* ---------------- tools that shape a world ---------------- */
export type { BrushState, FreePlant, LandEvent, LandHost, LandTool } from './edit/host.ts';
export type { Standing } from './land/seat.ts';
export { LandEditor, type AreaSelect, type AreaSettings, type StampSettings } from './edit/LandEditor.ts';
export { Gardener, plantable, plantKinds, type PlantBrush } from './edit/Gardener.ts';
export { Strokes } from './edit/Strokes.ts';
export { shapeLand, type EditReport, type LandEdit, type Where } from './edit/edits.ts';

/* ---------------- large lands ---------------- */
export type { PlantsDoc, Region, RegionItem, RegionPlan } from './region/types.ts';
export { PLACES, hasRail, placeById, planFor, planWithLand, planWithPlace, planWithSize, type Place } from './region/places.ts';
export { WORKS, hinders, worksById, type Works } from './region/works.ts';
export { LANDFORMS, LAND_SIZES, MARKS, MEASURES, PEOPLE, RIVERS, heightsOf, inWords as measureInWords, markAt, smoothLine } from './region/words.ts';
export { makeRegion } from './region/make.ts';
export { RegionMaker, type Made } from './region/maker.ts';
export { laidOut, partOf, regionItems, regionNow, regionWorld, type RegionNotes } from './region/world.ts';
export { planAround, regionUnder } from './region/around.ts';
export { countryGardens, type CountryGardens } from './region/gardens.ts';
export { livesIn } from './region/natives.ts';
export { placePicture } from './region/pictures.ts';
export { reviewRegion, type Finding, type Review } from './region/review.ts';

/* ---------------- land, water, sky ---------------- */
export { Terrain, STRATA, MIN_HEIGHT, MAX_HEIGHT, type GridRect, type SculptTool } from './land/Terrain.ts';
export { generateTerrain, resampleTerrain, scaleRecipe, type TerrainGen, type TerrainRecipe } from './land/terrainGen.ts';
export { GROUND_TYPES, GROUND_INDEX, GROUND_UNIFORMS, type GroundType } from './land/ground.ts';
export { groundOn } from './land/groundTypes.ts';
export { groundFace, paletteFor } from './land/palette.ts';
export { groundNamed, materialGround, materialOf } from './land/ownGround.ts';
export { AREA_KINDS, GROUND_STYLES, STAMPS, STAMP_BY_ID, STYLE_BY_ID, isSeaFloor, styleForBiome, type AreaKind, type GroundStyle, type StampDef } from './land/landforms.ts';
export { WATER_LOOKS, WAVES, waterFor, type WaterKind, type WaterLook } from './water/looks.ts';
export { RealWater } from './water/RealWater.ts';
export { SkyDome, skyAt, type SkyState } from './sky/Sky.ts';
export { BEAUFORT_NAMES, Day, SCENARIOS, compass, kindOf, observe, scenarioById, type Forecast, type ForecastKey, type Report, type Scenario } from './sky/forecast.ts';
export { BACKDROPS, resolveBackdrop } from './backdrop/backdrops.ts';
export type { BackdropSetup } from './backdrop/Frame.ts';
export { Planting, type NewPlant, type PlantHit } from './cover/Planting.ts';

/* ---------------- the library ---------------- */
export { CATALOG, CATALOG_BY_ID, CATEGORY_META, getDef } from './assets/catalog.ts';
export { buildModel, clearModelCache, exhibitScale, getSchema, inPhotographs, type BuiltModel } from './assets/builder.ts';
export { findAssets } from './assets/find.ts';
export { changeSettings, fitSetting, getSettings, inWords, JOINTS, COLOURS, type Setting } from './assets/settings.ts';
export { thumbOf } from './assets/thumbs.ts';
export { habitatPicture } from './biomes/pictures.ts';
export { boxOf, type Box } from './assets/sizes.ts';
export { footprintIn, footprintOf, isCovered, type Footprint } from './assets/footprint.ts';
export { seasonParams } from './assets/season.ts';
export { Life } from './motion/life.ts';
export { buildFoodWeb, eats, roleOf, ROLE_META, type FoodWeb, type Role } from './assets/foodweb.ts';
export type { AssetDef, Category, Family, Locomotion, SpeciesInfo } from './assets/types.ts';
export type { AssetModule, ParamSpec } from './assets/modules.ts';

/* ---------------- materials: photographed ones, and generated ones that can be ordered otherwise ---------------- */
export { GROUPS, SAMPLES, findMaterials, materialById } from './materials/find.mjs';
export type { MaterialLook, Order, PhotoMaterial } from './materials/library.mjs';
export { cardOf as materialCard, settingsFor as materialSettings, type MaterialSettings } from './materials/maker.mjs';
export { LOOK, dress, dressModel, faced, type Photo } from './materials/dress.mjs';
export { onPhotos, photosOf, setPhotoDetail } from './materials/photos.mjs';

/* ---------------- what they share ---------------- */
export * from './core/types.ts';
export * from './core/util.ts';
export * from './core/sizes.ts';
export { Pace } from './core/pace.ts';
export { WIND, applyWind } from './core/wind.ts';
export { AIR, WEATHER_NOW, clearAir, withoutWeather } from './core/air.ts';
export { isWeathered, weathered, weatherModel, type Surface } from './sky/surface.ts';
