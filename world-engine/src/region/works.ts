import { ROOM } from './room.ts';
import type { RegionItem, RegionPlan } from './types.ts';

/**
 * The places where people work and spend their free time: quarries, harbours, camp sites and the like. Each one is laid
 * out by hand, the way such a place really is: what comes in on one side leaves on the other, machines stand where they
 * can reach each other, and everything has room to turn. siting.ts finds the ground each one needs and shapes it.
 */

/** something that stands at a place of work: what, where (metres from its middle; its front is at +z), how many degrees it is turned from the front, its settings */
export type Thing = [asset: string, x: number, z: number, turn?: number, params?: Record<string, unknown>, more?: {
  name?: string;
  /** metres above the ground (or above the water, for what floats) */
  lift?: number;
  /** it stands at the height of the water */
  floats?: boolean;
  scale?: number;
  role?: RegionItem['role'];
}];

/** the kind of ground a place of work needs: a hillside to cut into, level land, the water's edge … */
export type Site = 'hillside' | 'level' | 'wood' | 'shore' | 'lake' | 'roadside' | 'height' | 'headland';

export interface Works {
  id: string;
  name: string;
  emoji: string;
  /** one sentence for its card */
  about: string;
  on: Site;
  /** half its width and half its depth (m) */
  w: number;
  d: number;
  /** metres from the middle of the settlement that suit it: nobody lives beside a quarry, and a harbour is part of its town */
  from: number;
  /** the least land (m, its shorter side) it has room in */
  least: number;
  /** the way that leads to it, and where that ends (left out: in the middle of its front; behind it, at the water's edge) */
  way: 'road' | 'lane' | 'path';
  gate?: [x: number, z: number];
  /** the ground of its yard (left out: the land keeps its own, and only what stands there is levelled: trees grow between the tents) */
  floor?: string;
  /** parts of its yard with another ground */
  floors?: [x0: number, z0: number, x1: number, z1: number, ground: string][];
  /** terraces: parts of it that lie higher (or lower) than its yard */
  steps?: [x0: number, z0: number, x1: number, z1: number, y: number][];
  /** heaps of loose stone or sand, at the slope they come to rest at: where, how wide (half), of what */
  heaps?: [x: number, z: number, r: number, ground: string][];
  /** the water before it: how deep it is kept (m), and how far out */
  basin?: { deep: number; out: number };
  /** how high its yard lies above that water */
  quay?: number;
  things: Thing[];
  /** it has weapons: for apps that want none (see AssetDef.armed) */
  armed?: boolean;
}

const car = (asset: string, x: number, z: number, turn = 0, params?: Record<string, unknown>): Thing => [`vehicle/${asset}`, x, z, turn, params];
const boat = (asset: string, x: number, z: number, turn = 0, params?: Record<string, unknown>): Thing => [asset.includes('/') ? asset : `vehicle/${asset}`, x, z, turn, params, { floats: true }];
const fence = (x: number, z: number, turn: number, length: number, more: Record<string, unknown> = {}): Thing => ['works/security-fence', x, z, turn, { fenceRunLength: length, ...more }];
/** pitches on a camp site: what stands there, with a table and a fire beside it */
const pitch = (x: number, z: number, turn: number, ...of: Thing[]): Thing[] => of.map(([a, u, v, t = 0, p, more]) => { const co = Math.cos((turn * Math.PI) / 180), si = Math.sin((turn * Math.PI) / 180); return [a, x + u * co + v * si, z - u * si + v * co, t + turn, p, more] as Thing; });

export const WORKS: Works[] = [
  {
    id: 'quarry', name: 'Quarry', emoji: '⛏️', about: 'A hillside cut into benches. A shovel loads the trucks, and a screen sorts the broken stone by size.',
    on: 'hillside', w: 46, d: 38, from: 150, least: 224, way: 'lane', gate: [4, 38], floor: 'rubble', steps: [[-46, -38, 6, -16, 6]],
    heaps: [[-6, 20, 5.6, 'gravel'], [-17, 17, 4.4, 'sand'], [14, -3, 3.4, 'rubble']],
    things: [
      ['vehicle/blast-hole-drill', -27, -23, 180], ['vehicle/core-drill', -7, -29, 160],
      ['vehicle/face-shovel', 31, -18, 180, { 'joint:turret': 62, 'joint:bucketDoor': 30 }], ['vehicle/haul-truck', 18.9, -21.9, 0, { rockLoad: 'Ore' }],
      // what the crusher breaks rides up to the screens, and falls out of them in four sizes
      ['vehicle/jaw-crusher', -36.4, 3, 90, { stockpile: false }], ['works/conveyor', -10.1, 3.45, 90, { segmentType: 'Uphill', trestleHeight: 3.5 }], ['works/screen-house', 16.4, 3, 90],
      ['vehicle/excavator', -13, 26, 42, { 'joint:boom': -14, 'joint:stick': 14 }], ['vehicle/articulated-dump-truck', 3, 27, 74, { chassisRole: 'Rock' }],
      ['works/floodlight-tower', -41, 22, 120, { towerStyle: 'Lattice', lightArraySize: 12 }], ['works/sales-office', 26, 29, 180, { customSignText: 'SITE OFFICE', width: 9, porchStyle: 'Wooden steps' }],
      ['thing/storage-tank', -36, 31, 90], car('pickup', 36, 27, 90), ['thing/container', -29, 32, 0],
    ],
  },
  {
    id: 'stone-works', name: 'Stone works', emoji: '🏭', about: 'Three terraces that the stone runs down by itself: crusher, screens, and a kiln that dries it.',
    on: 'hillside', w: 88, d: 60, from: 190, least: 384, way: 'road', gate: [-14, 60], floor: 'gravel', steps: [[-88, -60, -26, 42, 7], [55, -28, 74, 54, -7]],
    heaps: [[33, 4.8, 6, 'rubble'], [32, -4, 7, 'gravel'], [33, -12.5, 5.2, 'sand'], [67, 48, 4.2, 'sand']],
    things: [
      ['works/primary-crusher', -48, -2], ['vehicle/haul-truck', -53, -15.6, 180, { rockLoad: 'Boulders' }, { lift: 8 }],
      ['works/conveyor', -19.5, -1.55, 90, { segmentType: 'Uphill', trestleHeight: 3.5 }], ['works/screen-house', 7, -2, 90], ['works/conveyor', 51.5, -1.55, 90, { segmentType: 'Uphill', trestleHeight: 9.1 }], ['works/rotary-kiln', 60.2, 19],
      ['works/floodlight-tower', -2, -22, 200], ['works/floodlight-tower', 48, 38, 150, { towerStyle: 'Lattice', lightArraySize: 12 }], ['works/weighbridge', -14, 40, 0], ['vehicle/articulated-dump-truck', -20.2, 40, 0],
      ['vehicle/haul-truck', -60, 26, 200, { rockLoad: 'Empty' }], car('pickup', 20, 44, 30), ['works/sales-office', 32, 50, 180, { customSignText: 'STONE WORKS', porchStyle: 'Concrete step' }],
    ],
  },
  {
    id: 'timber', name: 'Timber yard', emoji: '🪵', about: 'Logs come down from the slope on a cable, lose their bark and go to the saw.',
    on: 'wood', w: 46, d: 34, from: 120, least: 224, way: 'lane', gate: [20, 34], floor: 'soil', heaps: [[16, -25, 3.6, 'dry']],
    things: [
      ['vehicle/yarder-tower', -30, -10], ['works/log-debarker', 3, -16], ['vehicle/log-loader', 1, 4.4, 186], ['vehicle/timber-truck', 17, 4, 8], ['building/sawmill', 33, -19], ['vehicle/feller-buncher', 38, 15, -130],
      ['thing/log-pile', -9, 20, 90, undefined, { scale: 2.6 }], ['thing/log-pile', -13.4, 20, 90, undefined, { scale: 2.6 }], ['thing/log-pile', -2, 25, 0, undefined, { scale: 2.3 }], ['thing/log-pile', 7, 25, 0, undefined, { scale: 2.3 }],
      ['works/floodlight-tower', 27, 26, 210, { towerStyle: 'Lattice', lightArraySize: 12 }], car('farm-pickup', 36, 26, 180), ['building/shed', 41, 2, -90],
    ],
  },
  {
    id: 'harbour', name: 'Harbour', emoji: '⚓', about: 'A quay with deep water beside it, a net loft, a crane, and the boats that fish from here.',
    on: 'shore', w: 46, d: 16, from: 60, least: 128, way: 'road', gate: [0, -16], floor: 'gravel', basin: { deep: 3.4, out: 30 }, quay: 1.25,
    things: [
      ['building/quay', -34, 9.4], ['building/quay', -15.6, 9.4], ['building/fishing-pier', 16, 13.6, 180],
      ['building/net-loft', -20, -9], ['building/harbour-office', 3, -7], ['thing/harbour-crane', 1, 11, 0], ['thing/container', -40, -7, 90], ['thing/container', -36, -7, 90], ['thing/container', -38, -7, 90, undefined, { lift: 2.6 }],
      ['thing/lobster-pots', -8, 1, 20], ['thing/lobster-pots', -30, -1, 0], ['thing/barrels', -11, -3, 90], ['thing/crates', 5, 7, 0], ['thing/drying-rack', 27, 4, 8], ['thing/drying-rack', 31, 4.6, 8], ['thing/drying-rack', 29, 8, 8], ['building/market-square', 22, -7], ['thing/anchor', 9, -13, 180], ['thing/dinghy', 22, 8, 30], ['thing/dinghy', 41, 8, -20], ['thing/lamp-post', 9, 12], ['thing/lamp-post', 34, 11], ['thing/bench', 37, 10.6], ['thing/crates', 30, -3, 20], ['thing/lobster-pots', 36.6, 5, 60],
      ['vehicle/boat-trailer', 41.5, -3, 190], car('farm-pickup', 36, -10, 180), car('delivery-van', 32, -10, 180), car('box-truck', -28, -12, 90),
      boat('trawler', -32, 20.5, 90), boat('weather/fishing-boat', -13, 20, -90), boat('tugboat', -22, 32, 70), boat('sport-fisher', 9, 27, 180), boat('thing/dinghy', 23, 22, 170), boat('sailboat', 32, 29, 40),
    ],
  },
  {
    id: 'marina', name: 'Marina', emoji: '⛵', about: 'Jetties with sailing boats and a boathouse, for days off on the water.',
    on: 'lake', w: 30, d: 12, from: 70, least: 128, way: 'lane', gate: [0, -12], basin: { deep: 2, out: 20 }, quay: 0.7,
    things: [
      ['building/boathouse', -20, 3.4], ['building/park-cafe', 3, -2], ['thing/jetty', -6, 18, 180, undefined, { floats: true, lift: 0.5 }], ['thing/jetty', 7, 18, 180, undefined, { floats: true, lift: 0.5 }], ['thing/jetty', 20, 18, 180, undefined, { floats: true, lift: 0.5 }],
      boat('sailboat', -8.6, 20, 180), boat('speedboat', -3.2, 17.5, 180), boat('sailboat', 4.5, 21, 0, { paint: '#f1efe8' }), boat('pontoon', 10.1, 19, 180), boat('human/kayak', 17.2, 17, 170), boat('sailboat', 22.4, 20, 180, { paint: '#8d2f2a' }),
      ['thing/cafe-table', 11, 4], ['thing/cafe-table', -4, 5, 40], ['thing/bench', 15, 8, 0], ['thing/lamp-post', 1, 9], ['thing/lamp-post', 24, 8], car('suv', 17, -7, 180), car('crossover', 20.5, -7, 180), ['vehicle/boat-trailer', 25, -5, 160], ['thing/dinghy', -11, 7, 30],
    ],
  },
  {
    id: 'landing', name: 'Boat landing', emoji: '🛶', about: 'A jetty, a shed full of nets and oars, and the flat boats that people get about in here.',
    on: 'lake', w: 18, d: 9, from: 60, least: 96, way: 'lane', gate: [0, -9], basin: { deep: 1.5, out: 8 }, quay: 0.5,
    things: [
      ['thing/jetty', -1, 11.4, 90, undefined, { floats: true, lift: 0.5 }], boat('thing/dinghy', -5.4, 14, 88), boat('vehicle/airboat', 2, 14.7, 90), boat('human/kayak', 9.6, 12.6, 108),
      ['building/shed', -12, 0], ['building/farm-stall', 9, -3], ['thing/drying-rack', -6, -1, 10], ['thing/drying-rack', -5.4, 2.6, 10], ['thing/lobster-pots', -8.6, 5.4, 30], ['thing/barrels', -9, -2.4, 90], ['thing/dinghy', 4.6, 5.6, 100], ['thing/picnic-table', 13, 4, 20], ['thing/lamp-post', -0.2, 6.6],
      car('farm-pickup', 1.4, -5, 180), ['vehicle/boat-trailer', -2.2, -4.8, 176],
    ],
  },
  {
    id: 'camp', name: 'Camp site', emoji: '🏕️', about: 'Campers and tents under the trees, each with its table and its fire.',
    on: 'wood', w: 30, d: 26, from: 110, least: 96, way: 'lane', gate: [0, 26],
    things: [
      ...pitch(-15, 15, 90, ['vehicle/motorhome', -4, 0, 0], ['thing/picnic-table', 2.5, 1, 20], ['thing/campfire', 1.5, 6]),
      ...pitch(-15, 0, 90, ['vehicle/travel-trailer', -4.5, -2, 0], ['vehicle/suv', 0.5, -3, 0], ['thing/picnic-table', -1.5, 3.4, 0]),
      ...pitch(-14, -15, 90, ['thing/tent', -3, 0, 0], ['thing/tent', 2, -1.5, 12, { fabric: '#b98a3c' }], ['thing/campfire', 0, 5]),
      ...pitch(15, 14, -90, ['vehicle/camper-van', 3, 0, 0], ['thing/tent', -2.5, 0, -8, { fabric: '#6f7f4a' }], ['thing/campfire', 0.4, 5.4]),
      ...pitch(15, -1, -90, ['vehicle/teardrop-camper', 3, -1, 180], ['vehicle/trail-4x4', -1.5, -1, 0], ['thing/picnic-table', 0, 4.4, 10]),
      ...pitch(14, -16, -90, ['thing/tent', 3, 0, 0, { fabric: '#9c4a32' }], ['vehicle/mountain-bike', -0.4, 2, 30], ['thing/picnic-table', -3.4, 2, 0]),
      ['building/picnic-shelter', 0, -20], ['thing/signpost', 3.4, 23.5], ['thing/litter-bin', -3.2, 21], ['thing/log-pile', 5.6, -11, 20],
    ],
  },
  {
    id: 'depot', name: 'Trailer depot', emoji: '🚚', about: 'A fenced yard at the roadside that sells, hires out and mends trailers.',
    on: 'roadside', w: 29, d: 23, from: 110, least: 192, way: 'lane', gate: [1, 23], floor: 'gravel',
    things: [
      ['works/yard-ground', 0, 2.25, 0, { highwayStrip: false, depth: 44 }], fence(0, -17.75, 0, 40), fence(-20, -1.25, 90, 33, { endPost: false }), fence(20, -1.25, -90, 33, { startPost: false }), fence(-11, 15.25, 180, 18, { startPost: false }), fence(9, 15.25, 180, 22, { gate: true, startPost: false, warningSign2: '' }),
      ['works/pylon-sign', 16, 19.25, -20], ['works/propane-station', 17, 10.75, -90], ['works/floodlight-pole', -18, 13.85, 0, { anchorPosts: false }], ['works/sales-office', -15, 3.75, 90], ['works/hitch-rack', -9.2, 6.25, 90], ['works/tyre-rack', -14.5, 11.55],
      ['vehicle/teardrop-camper', -10, 12.25, 45, { priceTag: true }], ['vehicle/flatbed-trailer', -4, 7.75, 200, { priceTag: true }], ['vehicle/tow-dolly', 5, 10.25, -30], ['vehicle/cargo-trailer', 10.5, 6.75, -30, { priceTag: true }], ['vehicle/boat-trailer', 11, -0.25, -30],
      ['works/repair-shop', -14, -12.75], ['vehicle/yard-truck', -10.2, -3.75, -90], ['vehicle/gooseneck-trailer', -1.5, -12.95, 90], ['vehicle/car-hauler', -1.5, -6.25, 90, { rampsOut: 0.5 }], ['vehicle/dump-trailer', 11, -12.95, 90], ['vehicle/livestock-trailer', 11, -6.25, 90],
      ['works/bollards', -14, -7.45, 0, { elements: 'Bollards', count: 3, spacing: 5.2 }], ['works/yard-stock', -3.8, -9.35], car('pickup', -9, 19, 90),
    ],
  },
  {
    id: 'airfield', name: 'Airfield', emoji: '🛩️', about: 'A grass strip with a hangar, a windsock and a small aeroplane that brings the post.',
    on: 'level', w: 74, d: 23, from: 130, least: 224, way: 'lane', gate: [-52, 23], floor: 'grass', floors: [[-72, -19, 72, -5, 'track']],
    things: [
      ['building/hangar', -28, 9, 180], ['vehicle/light-aeroplane', -6, 3.5, 200], ['vehicle/helicopter', 20, 6, 150], ['weather/windsock', 41, 2], ['weather/station', 56, 11, 180], ['thing/storage-tank', -50, 8, 90], car('pickup', -42, 14, 90), ['thing/barrels', -14, 12, 0], ['thing/signpost', -57, 20],
    ],
  },
  {
    id: 'wind', name: 'Wind farm', emoji: '🌬️', about: 'Turbines on the highest ground, where the wind blows steadily.',
    on: 'height', w: 62, d: 20, from: 130, least: 192, way: 'path', gate: [0, 14],
    things: [['weather/turbine', -56, 4, 0, { towerHeight: 24, bladeLength: 9 }], ['weather/turbine', -19, -8, 0, { towerHeight: 24, bladeLength: 9 }], ['weather/turbine', 19, 7, 0, { towerHeight: 24, bladeLength: 9 }], ['weather/turbine', 56, -5, 0, { towerHeight: 24, bladeLength: 9 }], ['weather/mast', 2, -2]],
  },
  {
    id: 'solar', name: 'Solar farm', emoji: '🔆', about: 'Rows of panels that turn sunlight into electricity, without smoke and without a sound.',
    on: 'level', w: 25, d: 21, from: 110, least: 160, way: 'path', floor: 'meadow',
    things: [['building/solar-farm', -12.5, -9.5], ['building/solar-farm', 11, -9.5], ['building/solar-farm', -12.5, 9.5], ['building/solar-farm', 11, 9.5]],
  },
  {
    id: 'fort', name: 'Star fort', emoji: '🏰', about: 'Low, thick walls in the shape of a star, built so that cannonballs glance off them.',
    on: 'headland', w: 35, d: 35, from: 110, least: 192, way: 'path', floor: 'grass',
    things: [['thing/star-fort', 0, 0], ['thing/flagpole', 6, 33.5], ['thing/signpost', -5, 34]],
  },
  {
    id: 'base', name: 'Research station', emoji: '🔬', about: 'Scientists live here the year round, measure the weather and watch the animals.',
    on: 'level', w: 34, d: 24, from: 60, least: 128, way: 'path', floor: 'gravel',
    things: [
      ['building/polar-station', -6, -8], ['weather/station', 23, -14, 180], ['thing/storage-tank', -28, -8, 90], ['thing/container', 15, 6, 90], ['thing/container', 18, 6, 90], ['thing/flagpole', 2, 8], ['vehicle/snowcat', -14, 10, 30], ['vehicle/snowmobile', -6, 12, 60], ['vehicle/snowmobile', -3.6, 11, 48], ['vehicle/helicopter', 24, 17, 200], ['thing/barrels', -24, 2],
    ],
  },
  {
    id: 'robot-farm', name: 'Robot farm', emoji: '🤖', about: 'A farm of the near future: harvesters on legs leave the soil loose, and drones look out for pests.',
    on: 'level', w: 42, d: 30, from: 120, least: 192, way: 'lane', gate: [30, 30], floor: 'crop', floors: [[16, -30, 42, 30, 'track'], [-42, 22, 42, 30, 'track']],
    things: [
      ['vehicle/walking-harvester', -10, 2, -90], ['vehicle/walking-harvester', -30, -16, -90], ['vehicle/walking-hauler', 21, -4, 12], ['vehicle/walking-worker', 23, 16, 200, { leftTool: 'Gripper', rightTool: 'Auger' }], ['vehicle/pack-robot', -14, 25, 90, { podType: 'Drums' }], ['vehicle/strider', -38, 25, 120],
      ['building/silos', 32, -21, -90], ['building/barn', 33, 3, -90], ['vehicle/survey-drone', -20, -2, 40, undefined, { lift: 11 }], ['vehicle/survey-drone', 4, -18, 200, undefined, { lift: 14 }], ['vehicle/rover', 14, 25.5, -90], ['thing/solar-panels', 20, -26],
    ],
  },
  {
    id: 'relief', name: 'Relief camp', emoji: '🚑', about: 'After a storm or an earthquake: tents, doctors, and robots that clear the way and bring supplies.',
    on: 'level', w: 44, d: 34, from: 110, least: 192, way: 'road', floor: 'gravel',
    things: [
      ['vehicle/rescue-walker', 2, 0, 180, { role: 'Fire', stabilizers: 'On the ground', boomReach: 8 }], ['vehicle/rescue-walker', -17, 4, 149, { role: 'Ambulance' }], ['vehicle/walking-worker', 16, -4, 206, { leftTool: 'Shears', rightTool: 'Breaker', cabType: 'Glazed' }], ['vehicle/pack-robot', -7, 17, 166, { podType: 'Medical cases' }], ['vehicle/pack-robot', -12, 22, 160, { podType: 'Medical cases' }],
      ['vehicle/walking-hauler', 27, 14, 86], ['vehicle/walking-crane', -34, 20, 63, { attachment: 'Grab', outriggers: 'On the ground' }], ['vehicle/survey-drone', 8, 12, 45, undefined, { lift: 9 }], ['vehicle/inspection-orb', -2, 9, 0, undefined, { lift: 3.4 }],
      ['thing/marquee', -35, -2, 90], ['thing/marquee', -35, -16, 90], ['building/bell-tents', -14, -18], ['building/bell-tents', 9, -18], ['thing/container', 24, -24, 0], ['thing/container', 28, -24, 0], ['thing/container', 26, -24, 0, undefined, { lift: 2.6 }], ['thing/storage-tank', 38, -20], ['thing/flagpole', 14, 27], ['works/floodlight-pole', 36, 2, 200, { pennantLength: 0, pennantLength2: 0, anchorPosts: false }],
    ],
  },
  {
    id: 'forward-base', name: 'Robot base', emoji: '🛡️', about: 'A landing field with a repair gantry, a radar tower and the robots that guard it.',
    on: 'level', w: 58, d: 66, from: 170, least: 320, way: 'road', floor: 'gravel', armed: true,
    things: [
      ['works/landing-field', 0, 0], ['works/repair-gantry', 0, -20], ['vehicle/giant-robot', 0, -20.5], ['works/radar-tower', -38, -12], ['vehicle/gun-platform', -25, 5, -45], ['works/ammunition-store', 34, -18], ['vehicle/armoured-carrier', 25, 4], ['vehicle/loader-suit', 20, -5, 92], ['vehicle/scout-robot', 16, 20, -45], ['vehicle/repair-spider', 6, -12, -141],
      ['vehicle/walking-crane', -30, 24, 32], ['vehicle/pack-robot', -6, 20, 132], ['vehicle/strider', 40, 10, -63], ['vehicle/survey-drone', -8, -14, 28, undefined, { lift: 6 }], ['vehicle/dropship', 6, 34, 0, { load: 'A robot' }, { lift: 30 }],
    ],
  },
];

export const worksById = (id: string) => WORKS.find((w) => w.id === id);

type Land = Pick<RegionPlan, 'place' | 'width' | 'depth' | 'land' | 'lakes' | 'river'>;
const shorter = (plan: Land) => Math.min(plan.width, plan.depth);
/** the least land (m, its shorter side) it has room in at all: in the mountains level ground is rare, so it takes more of them to find enough */
const least = (w: Works, plan: Land) => (w.least >= 192 && plan.land === 'mountains' ? Math.round((w.least * 1.4) / 32) * 32 : w.least);
/** what the form of this land lacks for a place of work: water, rock, dry ground (null when it has all of it) */
function lacks(w: Works, plan: Land): string | null {
  const coast = plan.land === 'coast' || plan.land === 'island';
  if (w.on === 'shore' && !coast) return 'needs a coast';
  if (w.on === 'lake' && !coast && plan.land !== 'wetland' && plan.lakes < 0.3 && !(w.basin!.out < 10 && plan.river > 1)) return 'needs a lake or a coast';
  if (w.on === 'hillside' && (plan.land === 'wetland' || plan.land === 'dunes')) return 'needs rocky ground';
  return plan.land === 'wetland' && !w.basin ? 'needs dry ground' : null;
}
/** whether it can be looked for on this land at all */
export const possible = (w: Works, plan: Land) => shorter(plan) >= least(w, plan) && !lacks(w, plan);
/** how large a land has to be in this country until there is room for it, as it was measured: at least every other time, and every time (left out: nobody knows) */
const room = (w: Works, plan: Land) => (ROOM[plan.place]?.land === plan.land ? ROOM[plan.place].room[w.id] : undefined);
/** what keeps a place of work out of a land: its form or its size, or that there is no room for it in this country (null when nothing does) */
export function hinders(w: Works, plan: Land): string | null {
  const why = lacks(w, plan), most = room(w, plan)?.[0], size = Math.max(least(w, plan), most ?? 0);
  return why ?? (most === 0 ? 'finds no room in this country' : shorter(plan) < size ? `needs a land of ${size} m or more` : null);
}
/** the size of land (m) in which it is sure to find room, or as good as sure (0: none is) */
export function roomy(w: Works, plan: Land): number { const [most, sure] = room(w, plan) ?? [1, 1]; return most ? Math.max(least(w, plan), sure || most) : 0; }
/** whether every land of this size and form has room for it */
export const fits = (w: Works, plan: Land) => !hinders(w, plan) && room(w, plan)?.[1] !== 0 && shorter(plan) >= roomy(w, plan);
