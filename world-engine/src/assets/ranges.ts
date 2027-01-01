import { speciesOf } from './catalog.ts';
import type { AssetDef } from './types.ts';

/**
 * Where in the world the species of the library live, by the parts that animals and plants keep to: no elephant of the
 * savanna walks into India, and no alligator onto the prairie. A species stands in every part it lives in; where it
 * lives all over a continent it stands under that, and a country lists both (`realms` in region/places.ts). What is in
 * no list lives in nearly every part (a barn owl, moss, an earthworm), is kept by people wherever they live, or keeps to
 * the open ocean and to worlds too small to map.
 */
const PARTS = {
  'europe': {
    mammal: 'redDeer fallowDeer boar fox badger pineMarten stoat rabbit hare squirrel hedgehog', bird: 'robin crow woodpecker kingfisher heron swan duck', water: 'duck-family',
    wild: 'sand-lizard stag-beetle seven-spot-ladybird garden-snail common-toad leech bumblebee garden-orbweaver',
    tree: 'oak pine small-pine shrub sycamore', plant: 'marram-grass daisies poppies foxglove water-lilies', fungi: 'fly-agaric chanterelle porcini morel', grove: 'birch mixed pines willows',
  },
  'northern-europe': {
    mammal: 'moose reindeer wolf lynx bear wolverine', bird: 'puffin seagull', water: 'seagull-flock', reptile: 'fire-salamander', wild: 'alpine-newt',
    tree: 'spruce', plant: 'heather cotton-grass reindeer-lichen purple-saxifrage',
  },
  'atlantic-europe': { bird: 'puffin seagull', water: 'seagull-flock', tree: 'gorse', plant: 'bluebells heather cotton-grass reindeer-lichen purple-saxifrage' },
  'alps': { mammal: 'ibex wolf lynx bear', reptile: 'fire-salamander', wild: 'alpine-newt', tree: 'spruce larch', plant: 'edelweiss heather cotton-grass purple-saxifrage' },
  'mediterranean': { mammal: 'genet porcupine wolf', bird: 'flamingo seagull', water: 'seagull-flock', reptile: 'fire-salamander', wild: 'golden-jackal praying-mantis great-white-shark', tree: 'cedar' },
  'north-africa': { // … and the Near East
    mammal: 'onager boar caracal genet fox stripedHyena honeyBadger porcupine hamster jerboa camel', bird: 'robin kingfisher flamingo heron duck', water: 'duck-family', wild: 'fennec-fox golden-jackal praying-mantis',
    tree: 'cedar date-palm acacia shrub', plant: 'aloe-vera fountain-grass water-lilies',
  },
  'africa': {
    mammal: 'elephant giraffe rhino blackRhino hippo zebra buffalo wildebeest eland kudu impala warthog lion leopard cheetah serval caracal genet wildDog hyena honeyBadger baboon pangolin aardvark',
    bird: 'fish-eagle flamingo heron ostrich', reptile: 'nile-crocodile', wild: 'golden-jackal praying-mantis', feature: 'termite-mound', tree: 'acacia baobab', plant: 'red-oat-grass papyrus',
  },
  'east-africa': { mammal: 'gazelle grantsGazelle dikdik stripedHyena porcupine colobus', plant: 'fountain-grass' },
  'southern-africa': { mammal: 'gemsbok meerkat', wild: 'great-white-shark', plant: 'haworthia-zebra jade-plant bird-of-paradise' },
  'central-africa': { mammal: 'forestElephant okapi pygmyHippo chimpanzee gorilla mandrill colobus', wild: 'emperor-scorpion', tree: 'jungle palm mangrove', plant: 'fiddle-leaf-fig breathing-roots' }, // … and West Africa
  'madagascar': { mammal: 'lemur', reptile: 'panther-chameleon', tree: 'baobab palm' },
  'north-america': {
    mammal: 'deer fox grayFox blackBear raccoon otter skunk beaver', bird: 'owl eagle crane duck turkey hummingbird', water: 'duck-family',
    wild: 'monarch-butterfly jumping-spider planarian coyote dragonfly downy-woodpecker american-robin mourning-dove common-garter-snake garden-orbweaver praying-mantis',
    plant: 'milkweed goldenrod prairie-grass sunflower daisies', fungi: 'fly-agaric chanterelle porcini morel', grove: 'mixed willows',
  },
  'american-north': {
    mammal: 'moose reindeer wolf wolverine stoat groundhog', bird: 'puffin seagull', water: 'seagull-flock',
    tree: 'aspen fir small-fir birch blueberry', plant: 'cotton-grass reindeer-lichen purple-saxifrage', grove: 'birch pines',
  },
  'american-east': {
    mammal: 'groundhog', bird: 'cardinal', reptile: 'american-bullfrog', wild: 'blue-jay eastern-gray-squirrel eastern-chipmunk eastern-cottontail virginia-opossum eastern-box-turtle firefly field-cricket',
    tree: 'maple', plant: 'coneflower',
  },
  'american-west': { // … the plains, the mountains and the deserts
    mammal: 'muleDeer elk bison bighorn goat cougar bear prairieDog kangarooRat', bird: 'stilt', reptile: 'sidewinder', wild: 'pronghorn tarantula',
    tree: 'redwood shore-pine creosote saguaro joshua-tree', plant: 'lupines coneflower sword-fern agave barrel-cactus columnar-cactus prickly-pear',
  },
  'american-south': { // … the warm swamps round the Gulf of Mexico
    mammal: 'armadillo', bird: 'spoonbill stilt pelican', wild: 'american-alligator green-anole', tree: 'bald-cypress mangrove', plant: 'breathing-roots venus-flytrap',
  },
  'central-america': {
    mammal: 'deer jaguar cougar grayFox raccoon coati capuchin sloth armadillo', bird: 'macaw owl spoonbill stilt hummingbird pelican', reptile: 'axolotl cane-toad green-iguana red-eyed-tree-frog',
    wild: 'monarch-butterfly jumping-spider coyote glass-frog dragonfly mourning-dove virginia-opossum', tree: 'palm jungle mangrove', plant: 'echeveria agave breathing-roots prickly-pear bromeliad heliconia monstera',
  },
  'caribbean-islands': {
    bird: 'hummingbird pelican spoonbill stilt', reptile: 'green-iguana cane-toad', wild: 'giant-centipede velvet-worm green-anole mourning-dove', tree: 'palm jungle mangrove', plant: 'agave prickly-pear breathing-roots bromeliad heliconia',
  },
  'amazonia': {
    mammal: 'jaguar cougar ringTailedCoati marmoset capybara anteater tamandua sloth armadillo', bird: 'macaw owl spoonbill stilt toucan', reptile: 'caecilian cane-toad green-iguana poison-dart-frog',
    wild: 'blue-morpho giant-centipede glass-frog', aqua: 'angelfish neon-school', tree: 'jungle palm', plant: 'bromeliad heliconia',
  },
  'andes-and-pampas': { mammal: 'guanaco llama alpaca chinchilla manedWolf cougar capybara anteater armadillo', bird: 'owl', plant: 'pampas-grass' },
  'galapagos': { reptile: 'galapagos-tortoise' },
  'north-asia': { // … and the highlands of Central Asia
    mammal: 'onager przewalski elk moose reindeer boar tiger lynx wolf fox bear wolverine stoat squirrel yak', bird: 'crow woodpecker heron duck', water: 'duck-family', wild: 'sand-lizard seven-spot-ladybird snow-leopard bactrian-camel',
    tree: 'pine small-pine', plant: 'cotton-grass reindeer-lichen purple-saxifrage', fungi: 'fly-agaric chanterelle porcini morel', grove: 'birch mixed pines willows',
  },
  'east-asia': {
    mammal: 'boar fox bear macaque squirrel', bird: 'crow woodpecker kingfisher heron duck', water: 'duck-family', wild: 'praying-mantis', tree: 'willow cherry bamboo', plant: 'lotus', fungi: 'ghost-mycena fly-agaric chanterelle porcini morel', grove: 'mixed willows',
  },
  'china': { mammal: 'panda redPanda tiger leopard lynx wolf yak waterBuffalo', reptile: 'chinese-giant-salamander', wild: 'snow-leopard' },
  'india': {
    mammal: 'asianElephant indianRhino blackbuck boar tiger leopard caracal stripedHyena slothBear redPanda honeyBadger macaque waterBuffalo', bird: 'peacock flamingo kingfisher heron hornbill',
    reptile: 'king-cobra leopard-gecko', wild: 'golden-jackal praying-mantis atlas-moth', tree: 'palm banana bamboo', plant: 'red-oat-grass lotus', fungi: 'ghost-mycena',
  },
  'southeast-asia': {
    mammal: 'asianElephant tapir boar tiger leopard sunBear orangutan macaque waterBuffalo', bird: 'hornbill kingfisher heron', reptile: 'king-cobra reticulated-python', wild: 'praying-mantis atlas-moth',
    tree: 'palm banana bamboo', plant: 'nepenthes-pitcher-plant lotus', fungi: 'ghost-mycena', grove: 'palms',
  },
  'komodo': { reptile: 'komodo-dragon' },
  'australia': { wild: 'great-white-shark', mammal: 'dingo redKangaroo greyKangaroo wallaby quokka treeKangaroo koala wombat tasmanianDevil echidna', bird: 'cockatoo', reptile: 'frilled-lizard', tree: 'tree-fern palm', plant: 'red-oat-grass' },
  'new-zealand': { bird: 'kiwi', reptile: 'tuatara' },
  'arctic': { mammal: 'reindeer muskOx wolf polarBear wolverine stoat', bird: 'puffin seagull', water: 'seagull-flock', bug: 'arctic-bumblebee', wild: 'arctic-fox harp-seal', tree: 'arctic-willow', plant: 'cotton-grass reindeer-lichen purple-saxifrage' },
  'antarctic': { bird: 'penguin albatross' },
  'the-past': { mammal: 'mammoth' },
  // the seas along their shores
  'east-atlantic': { water: 'fish-school', wild: 'peacock-worm ribbon-worm acorn-worm cuttlefish', plant: 'sugar-kelp rockweed seagrass' }, // … and the Mediterranean
  'west-atlantic': { wild: 'great-white-shark blue-crab sea-walnut horseshoe-crab american-lobster', plant: 'sugar-kelp rockweed seagrass' },
  'caribbean-sea': { // … and the Gulf of Mexico
    reptile: 'green-sea-turtle', wild: 'blue-crab staghorn-coral barrel-sponge sea-walnut manta-ray', aqua: 'stony-coral', reef: 'elkhorn pillar finger star-coral sea-fan sea-whip tube-sponge vase-sponge', grove: 'palms',
  },
  'north-pacific': { wild: 'great-white-shark giant-pacific-octopus ochre-sea-star purple-sea-urchin lamp-shell sea-hare glass-sponge', plant: 'kelp bull-kelp sugar-kelp seagrass' },
  'coral-seas': { // the warm Indian and Pacific oceans
    reptile: 'green-sea-turtle', wild: 'clownfish rose-anemone venus-flower-basket manta-ray yellow-tang seahorse lionfish nautilus giant-clam crown-of-thorns-starfish sea-cucumber',
    aqua: 'soft-coral anemone plate-coral cleaner-shrimp hermit-crab', reef: 'staghorn-thicket cabbage leather carnation',
  },
} satisfies Record<string, Record<string, string>>;
/** a part of the world, or the shores of one of its seas */
export type Part = keyof typeof PARTS;

/** the species whose home is a matter of place, by id, and the parts of the world each lives in */
export const ranges: ReadonlyMap<string, readonly Part[]> = (() => {
  const all = new Map<string, Part[]>();
  for (const [part, shelves] of Object.entries(PARTS)) for (const [shelf, names] of Object.entries(shelves)) for (const name of names.split(' ')) {
    const id = `${shelf}/${name}`;
    all.set(id, [...(all.get(id) ?? []), part as Part]);
  }
  return all;
})();
/** the parts of the world an asset's species lives in (none: nearly all of them, or wherever there are people) */
export const rangeOf = (d: AssetDef): readonly Part[] | undefined => ranges.get(d.id) ?? ranges.get(speciesOf(d));
