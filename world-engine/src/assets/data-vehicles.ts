/**
 * The vehicles of the library, and the pieces of the showground they were made for. Each row is an id, a name, an emoji,
 * the module in models/vehicles/, its settings, its natural pace (m/s; 0: it stays where it is) and a fact.
 */
export type VehicleRow = [id: string, name: string, emoji: string, module: string, params: Record<string, unknown>, speed: number, fact: string];

export const VEHICLES: Record<string, VehicleRow[]> = {
  Cars: [
    ['sedan', 'Executive sedan', '🚗', 'auto-sedan', {}, 4, 'Only about a quarter of the energy in petrol moves a car along. Nearly all the rest leaves as heat.'],
    ['coupe', 'Sport coupe', '🚗', 'auto-coupe', {}, 5, 'At motorway speed most of the push a car needs goes into moving air aside, so a low, smooth car takes less fuel.'],
    ['convertible', 'Convertible coupe', '🚗', 'auto-coupe', { roofState: 'Convertible', colorway: 'Heritage Racing' }, 4, 'With the roof down, air tumbles into the cabin and slows the car more than a smooth roof would.'],
    ['nova-s', 'Nova S fastback', '🚗', 'auto-fastback', {}, 5, 'Its roof runs to the tail in one long slope, so the air slides off without tumbling.'],
    ['pulse', 'Pulse hatchback', '🚗', 'auto-hatchback', {}, 4, 'A small, light car needs less energy to get going and less room to park.'],
    ['linea', 'Linea minivan', '🚐', 'auto-minivan', {}, 4, 'Seven people in one van need far less road and fuel than seven people in seven cars.'],
    ['solara', 'Solara roadster', '🏎️', 'auto-roadster', {}, 5, 'A roadster has two seats, a long nose and no fixed roof.'],
    ['aero-gt', 'Aero GT supercar', '🏎️', 'auto-supercar', {}, 6, 'A racing wing is an aeroplane wing upside down: the air presses the car onto the road, for more grip in bends.'],
    ['strada', 'Strada wagon', '🚗', 'auto-wagon', {}, 4, 'The roof of an estate car runs on over the luggage. It holds as much as many taller cars and weighs less.'],
    ['suv', 'Full-size SUV', '🚙', 'auto-suv', {}, 4, 'Rolling resistance grows with weight: a car twice as heavy needs twice the push just to keep its tyres turning.'],
    ['crossover', 'Urban crossover', '🚙', 'auto-crossover', {}, 4, 'When an electric car slows down, its motor works as a generator and puts some of the energy back into the battery.'],
    ['kestrel-ev', 'Kestrel EV crossover', '🚙', 'crossover-ev', {}, 4, 'An electric car gives off no exhaust where it drives. How clean it is over all depends on how its electricity is made.'],
    ['valkyrie-gt', 'Valkyrie GT', '🚙', 'suv-coupe', {}, 5, 'Grooves in a tyre’s tread carry rain water away, so the rubber can still touch the road.'],
    ['monolith-ev', 'Monolith EV', '🚙', 'suv-luxury-ev', {}, 4, 'The battery of an electric car lies flat under the floor. So much weight down low keeps it steady in bends.'],
  ],
  'Off-road & bikes': [
    ['trail-4x4', 'Trail 4×4', '🚙', 'auto-jeep', {}, 3.5, 'All four wheels are driven: when two of them slip in the mud, the others can still pull.'],
    ['bastion-110', 'Bastion 110', '🚙', 'suv-defender', {}, 3.5, 'The pipe beside its windscreen is a snorkel. It brings the engine air from high up, out of dust and deep water.'],
    ['safari-110', 'Reserve patrol 110', '🚙', 'suv-defender', { roofState: 'Safari panoramic', overlandKit: 'Roof rack only', colorway: 'Overland Expedition' }, 3, 'Rangers patrol on wheels, and on foot, to count wildlife and to find snares and poachers.'],
    ['terra-cross', 'Terra Cross rally', '🚙', 'crossover-rally', {}, 4.5, 'Driving off the track crushes plants and packs the soil so hard that rain runs off instead of soaking in.'],
    ['ridge-quad', 'Ridge Quad ATV', '🛵', 'offroad-atv', {}, 3.5, 'Farmers and rangers use quads to reach places without roads.'],
    ['apex-sxs', 'Apex SXS buggy', '🚙', 'offroad-utv', {}, 4.5, 'The roots of dune plants hold the sand in place. Where wheels break them, the wind carries the dune away.'],
    ['dirt-bike', 'Dirt bike', '🏍️', 'bike-dirtbike', {}, 4.5, 'Engine noise carries a long way. Many birds near noisy roads and tracks sing louder or higher to be heard.'],
    ['motorcycle', 'Sport motorcycle', '🏍️', 'bike-motorcycle', {}, 5, 'A motorcycle stays up because it is steered into every tip, a little at a time, mostly without its rider noticing.'],
    ['cruiser', 'Cruiser motorcycle', '🏍️', 'bike-motorcycle', { style: 'Cruiser', colorway: 'Heritage Racing' }, 4, 'A long wheelbase and a low seat make a motorcycle steady and slow to turn.'],
    ['bicycle', 'Road bicycle', '🚲', 'bike-bicycle', {}, 3.5, 'On the same food energy a cyclist gets about three times as far as someone who walks.'],
    ['mountain-bike', 'Mountain bike', '🚵', 'bike-bicycle', { style: 'Mountain', colorway: 'Overland Expedition' }, 3, 'Wide, soft tyres grip loose ground. On a wet trail they cut grooves that the rain washes deeper.'],
    ['city-bike', 'City bike', '🚲', 'bike-bicycle', { style: 'City cruiser' }, 2.5, 'About ten bicycles fit into the parking space of one car.'],
  ],
  'Trucks & work machines': [
    ['pickup', 'Utility pickup', '🛻', 'truck-pickup', {}, 4, 'The open bed of a pickup carries hay, tools or a sick animal on its way to the vet.'],
    ['farm-pickup', 'Farm pickup', '🛻', 'truck-pickup', { cabStyle: 'Single cab', bedStyle: 'Long bed', bedAccessory: 'Open bed', aero: 'Work', colorway: 'Overland Expedition' }, 3.5, 'A farm’s pickup does a little of everything: feed, fence posts, seed, a dog.'],
    ['box-truck', 'Box truck', '🚚', 'truck-box', {}, 3.5, 'Nearly everything in a shop came there by truck, many things halfway round the world by ship first.'],
    ['moving-van', 'Moving truck', '🚚', 'truck-box', { boxLength: '26 ft moving', rearAccess: 'Pull-out ramp', colorway: 'Signal Blue' }, 3.5, 'A ramp is a simple machine: a longer way up, but a smaller push.'],
    ['crane-truck', 'Crane truck', '🏗️', 'truck-crane', {}, 3, 'Its four legs spread the weight wide, so that it does not tip over as it lifts.'],
    ['bulldozer', 'Crawler bulldozer', '🚜', 'construction-bulldozer', {}, 1.2, 'Wide tracks spread its weight: it presses on the ground about as hard as a person’s foot does in walking.'],
    ['excavator', 'Mining excavator', '🏗️', 'construction-excavator', {}, 1, 'Oil is pumped into its cylinders and pushes the arm. Machines that work with a liquid under pressure are hydraulic.'],
    ['mini-excavator', 'Mini excavator', '🏗️', 'construction-excavator', { size: 'Mini urban', colorway: 'Signal Blue' }, 1, 'Small diggers make ponds and ditches too: many nature reserves use them to bring wetlands back.'],
    ['titan-6x6', 'Titan 6×6', '🚛', 'truck-6x6', {}, 3, 'Expedition trucks carry water, food and fuel for weeks, and serve researchers as a base in deserts and on the tundra.'],
  ],
  Campers: [
    ['camper-van', 'Adventure camper van', '🚐', 'camper-van', {}, 3.5, 'Camp at least 60 metres from lakes and streams, so that what you spill never reaches the water.'],
    ['motorhome', 'Class A motorhome', '🚌', 'rv-motorhome', {}, 3, 'Take everything home that you brought: animals that eat leftovers get ill, or stop being shy of people.'],
    ['nomad-rig', 'Nomad Rig', '🛻', 'truck-overland', {}, 3.5, 'A tent on the roof keeps off the damp ground, and crushes no plants.'],
    ['basecamp-pod', 'Basecamp Pod trailer', '⛺', 'trailer-overland', {}, 0, 'The solar panel on its roof charges a battery by day for light by night.'],
  ],
  'Buses, trains & aircraft': [
    ['city-bus', 'Electric city bus', '🚌', 'transit-bus', {}, 3.5, 'One full bus can take the place of about forty cars.'],
    ['airport-bus', 'Airport bus', '🚌', 'transit-bus', { route: 'Airport', colorway: 'Showroom Platinum' }, 3.5, 'The more people share a ride, the less energy each of them needs.'],
    ['high-speed-train', 'High-speed train', '🚄', 'rail-high-speed', {}, 8, 'Steel wheels on steel rails hardly squash, so a train rolls with a fraction of the push that rubber tyres need.'],
    ['regional-train', 'Regional train', '🚆', 'rail-high-speed', { service: 'Regional', colorway: 'Heritage Racing' }, 6, 'For each passenger an electric train needs much less energy than a car or a plane.'],
    ['business-jet', 'Business jet', '🛩️', 'air-business-jet', {}, 12, 'The turned-up tips of its wings weaken the whirls of air that trail behind them, which saves fuel.'],
    ['helicopter', 'Utility helicopter', '🚁', 'air-helicopter', {}, 7, 'Its blades are wings that go round. The small rotor on the tail stops the body from spinning the other way.'],
  ],
  Boats: [
    ['tugboat', 'Harbour tug', '🚢', 'watercraft-tugboat', {}, 2, 'Small but strong: tugs push and pull ships many times their own size.'],
    ['barge', 'Container barge', '🚢', 'watercraft-barge', {}, 1.5, 'On water a little power moves a heavy load: a large river barge carries as much as dozens of trucks.'],
    ['gravel-barge', 'Gravel barge', '🚢', 'watercraft-barge', { cargoLoad: 'Gravel', colorway: 'Site-Work Heavy' }, 1.5, 'Sand and gravel are used more than any other material but water. Digging too much of them wears away river beds and beaches.'],
    ['pontoon', 'Leisure pontoon', '⛵', 'watercraft-pontoon', {}, 2, 'It rides on two long tubes full of air, which push aside enough water to carry deck and people.'],
    ['speedboat', 'Offshore racer', '🚤', 'watercraft-racing-boat', {}, 6, 'At speed its hull climbs up and skims over the water, so there is less water to push aside.'],
    ['jet-ski', 'Jet ski', '🚤', 'watercraft-jetski', {}, 5, 'The waves of fast boats wash away river banks, and the nests of birds at the water’s edge.'],
  ],
  Showground: [
    ['turntable', 'Display turntable', '⭕', 'expo-turntable', {}, 0, 'A turntable shows what stands on it from every side.'],
    ['pavilion', 'Transit pavilion', '🏛️', 'expo-pavilion', {}, 0, 'A dome holds itself up: each part leans on the next, so the hall under it needs no pillars.'],
    ['terminal', 'Mobility terminal', '🛬', 'expo-terminal', {}, 0, 'A runway, a helipad and a railway side by side: people can change from one to the next on foot.'],
    ['basecamp', 'Overland park', '🏕️', 'expo-basecamp', {}, 0, 'Test tracks keep the wheels in one place, so that the land around stays whole.'],
    ['show-tile', 'Showground tile', '🟩', 'expo-ground-zones', {}, 0, 'Ground to show things on: polished tile, a quarry, a trail, a meadow, asphalt or a quay.'],
    ['show-conifer', 'Alpine conifer', '🌲', 'expo-evergreen', {}, 0, 'A model tree. Most conifers keep their needles all winter, so they can use the first warm days of spring.'],
  ],
};
/** what floats: its waterline is at y = 0 */
export const AFLOAT = new Set(VEHICLES.Boats.map(([id]) => id));
