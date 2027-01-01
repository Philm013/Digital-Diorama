import type { AssetDef } from './types.ts';

/**
 * The works: plants, yards and what stands in them, put together as the machines are (models/assembly.mjs). Each row is
 * an id, a name, an emoji, its module in models/, its settings, a fact, and what else is to be said of it.
 */
export type WorksRow = [id: string, name: string, emoji: string, module: string, params: Record<string, unknown>, fact: string, more?: Partial<AssetDef>];

export const WORKS: Record<string, WorksRow[]> = {
  'Quarries & works': [
    ['primary-crusher', 'Primary crusher', '🏭', 'industry/crusher-pocket', {}, 'Rock is hard to break: about 3 of every 100 units of electricity in the world are used to crush and grind it.', { words: 'gyratory quarry mine tip dump pit breaker' }],
    ['conveyor', 'Belt conveyor', '🏭', 'industry/conveyor', {}, 'A belt needs far less energy than trucks to move the same stone, and it makes less dust and noise.', { words: 'transfer tower quarry gravel' }],
    ['screen-house', 'Screen house', '🏭', 'industry/screen-house', {}, 'Small stones fall through a sieve and large ones roll on. Sieves as large as a room sort hundreds of tonnes an hour.', { words: 'sieve sorting plant gravel quarry' }],
    ['rotary-kiln', 'Rotary kiln', '🏭', 'industry/rotary-kiln', {}, 'Cement is burnt in larger kilns of this kind. That gives off about 7 % of all the carbon dioxide that people put into the air.', { words: 'cement dryer drum oven lime' }],
    ['aggregate-silos', 'Aggregate silos', '🏭', 'industry/silo-cluster', {}, 'Each silo holds stones of one size. Concrete needs several sizes: sand fills the gaps between the gravel.', { words: 'gravel sand cement concrete railway loading tower' }],
    ['log-debarker', 'Debarker and chipper', '🪵', 'industry/log-debarker', {}, 'Nothing of the trunk is lost: the bark becomes mulch and fuel, the chips become paper and boards.', { words: 'sawmill paper pulp logs timber wood' }],
    ['weighbridge', 'Weighbridge', '⚖️', 'industry/weighbridge', {}, 'Under its deck are blocks of steel. A truck squeezes them by less than the width of a hair, and that tells the scale its weight.', { words: 'truck scale gate lorry entrance' }],
    ['truck-workshop', 'Truck workshop', '🔧', 'industry/maintenance-bay', {}, 'The water that washes the trucks is cleaned and used again, so that no oil gets into the streams.', { words: 'maintenance bay garage hall repair wash crane' }],
    ['floodlight-tower', 'Floodlight tower', '💡', 'industry/floodlight-tower', {}, 'Bright light at night leads migrating birds and moths astray. It helps them when lamps shine only downwards, and only while somebody needs them.', { words: 'stadium lamp mast lighting' }],
  ],
  'Trailer depot': [
    ['sales-office', 'Sales office', '🏠', 'depot/sales-office', {}, 'Cabins like this are built in a factory, come to their place in one piece and are set down on blocks in a day.', { words: 'cabin shop container site office depot' }],
    ['repair-shop', 'Open repair shop', '🔧', 'depot/repair-shop', { 'joint:lift': 0.9 }, 'Its frames of steel are made in a factory and bolted together where they stand. A shed like this is up within days.', { words: 'garage bay workshop lift tools shed' }],
    ['pylon-sign', 'Roadside sign', '🪧', 'depot/pylon-sign', {}, 'At 100 kilometres an hour a car covers 28 metres each second, so the letters must be large to be read in time.', { words: 'billboard advertising pylon signboard letters highway' }],
    ['floodlight-pole', 'Floodlight pole', '💡', 'depot/floodlight-pole', {}, 'LED lamps give the same light as old bulbs for about a sixth of the electricity.', { words: 'lamp mast pennants flags bunting yard light' }],
    ['yard-ground', 'Yard with parking lines', '🅿️', 'depot/yard-ground', {}, 'Rain cannot soak into asphalt. It runs off at once, warm and with oil in it, into the nearest stream. Gravel lets it through.', { words: 'car park parking lot asphalt gravel ground road' }],
    ['security-fence', 'Security fence', '🚧', 'depot/security-fence', {}, 'Fences cut the paths of animals. A gap of 13 centimetres at the foot is enough for hedgehogs to pass.', { words: 'chain-link mesh barbed wire perimeter' }],
    ['rolling-gate', 'Rolling gate', '🚧', 'depot/security-fence', { fenceRunLength: 14, gate: true, warningSign2: '' }, 'A small motor moves the whole gate: what rolls needs far less push than what slides.', { words: 'fence sliding gate entrance keypad' }],
    ['propane-station', 'Propane station', '⛽', 'depot/propane-station', {}, 'Propane is a gas. Under pressure it turns liquid and takes up about 270 times less room, so a tank holds a great deal.', { words: 'gas bottles tank refill fuel lpg' }],
    ['hitch-rack', 'Rack of hitches', '🔩', 'depot/hitch-rack', {}, 'The ball of a hitch lets a trailer turn and tilt every way, as the ball of your hip does for your leg.', { words: 'shop display ball mount hardware' }],
    ['tyre-rack', 'Tyre rack', '🛞', 'depot/tyre-rack', {}, 'Worn tyres are ground up and become floors for playgrounds and running tracks.', { words: 'tire wheels spare storage' }],
    ['bollards', 'Bollards and wheel stops', '🚧', 'depot/bollards', {}, 'Some of the first bollards were old cannons, set upright in the quay to tie up ships.', { words: 'post parking barrier kerb' }],
    ['yard-stock', 'Pallets and drums', '🛢️', 'depot/yard-stock', {}, 'One litre of used oil can spoil a million litres of drinking water. The tray under the drums catches what drips.', { words: 'barrels boxes cones bin pallet oil' }],
  ],
  'Robot base': [
    ['radar-tower', 'Radar tower', '📡', 'robots/radar-tower', {}, 'Radar sees birds, too: at night weather radars show how many millions of them are on their way south or north.', { words: 'antenna dish mast bunker radio communications command' }],
    ['repair-gantry', 'Repair gantry', '🏗️', 'robots/repair-gantry', {}, 'Rockets and ships are put together in frames like this, so that on every level people can reach another part of them.', { words: 'scaffold bay robot mech workshop crane catwalk' }],
    ['landing-field', 'Landing field', '🛬', 'robots/landing-field', {}, 'Concrete grows in the heat and shrinks in the cold. The gaps between its slabs give it the room, or it would crack.', { words: 'helipad tarmac hangar apron airfield robot base' }],
    ['ammunition-store', 'Ammunition store', '🧨', 'robots/ammunition-store', {}, 'What may explode is kept far from houses and behind thick walls, and never in one place with what sets it off.', { armed: true, words: 'armoury munitions depot bunker magazine rockets military' }],
  ],
};
