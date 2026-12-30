import type { SpeciesInfo } from './types.ts';

// key, name, emoji, scientific, order, family, diet, status, biomes, fact, eats, tags
type Row = [string, string, string, string, string, string, SpeciesInfo['diet'], string, string, string, string, string];
const R: Row[] = [
  // the biggest plant-eaters
  ['elephant', 'African elephant', '🐘', 'Loxodonta africana', 'Proboscidea', 'Elephantidae', 'herbivore', 'Endangered', 'savanna', 'An elephant’s trunk has around 40,000 muscles.', 'grass leaves fruit bark', 'megaherbivore'],
  ['forestElephant', 'African forest elephant', '🐘', 'Loxodonta cyclotis', 'Proboscidea', 'Elephantidae', 'herbivore', 'Critically Endangered', 'rainforest', 'Forest elephants swallow whole fruits and spread the seeds of many rainforest trees in their dung.', 'fruit leaves bark grass', 'megaherbivore'],
  ['asianElephant', 'Asian elephant', '🐘', 'Elephas maximus', 'Proboscidea', 'Elephantidae', 'herbivore', 'Endangered', 'rainforest forest grassland', 'An Asian elephant’s trunk ends in one finger-like tip; an African elephant’s has two.', 'grass leaves fruit bark', 'megaherbivore'],
  ['giraffe', 'Giraffe', '🦒', 'Giraffa camelopardalis', 'Artiodactyla', 'Giraffidae', 'herbivore', 'Vulnerable', 'savanna', 'A giraffe’s tongue is about 50 cm long and dark to prevent sunburn.', 'leaves', 'large-herbivore'],
  ['okapi', 'Okapi', '🦓', 'Okapia johnstoni', 'Artiodactyla', 'Giraffidae', 'herbivore', 'Endangered', 'rainforest', 'The okapi looks part zebra, but its closest living relative is the giraffe.', 'leaves fruit grass', 'large-herbivore'],
  ['rhino', 'White rhinoceros', '🦏', 'Ceratotherium simum', 'Perissodactyla', 'Rhinocerotidae', 'herbivore', 'Near Threatened', 'savanna', 'Rhino horns are made of keratin — the same stuff as your fingernails.', 'grass', 'megaherbivore'],
  ['blackRhino', 'Black rhinoceros', '🦏', 'Diceros bicornis', 'Perissodactyla', 'Rhinocerotidae', 'herbivore', 'Critically Endangered', 'savanna', 'A black rhino plucks leaves and twigs with its pointed upper lip, using it like a finger.', 'leaves', 'megaherbivore'],
  ['indianRhino', 'Indian rhinoceros', '🦏', 'Rhinoceros unicornis', 'Perissodactyla', 'Rhinocerotidae', 'herbivore', 'Vulnerable', 'grassland wetland', 'About 200 were left a hundred years ago; protected in parks, they are now more than 4,000.', 'grass leaves fruit aquatic-plants', 'megaherbivore'],
  ['hippo', 'Hippopotamus', '🦛', 'Hippopotamus amphibius', 'Artiodactyla', 'Hippopotamidae', 'herbivore', 'Vulnerable', 'savanna wetland', 'Hippos ooze a reddish oil that works like sunscreen.', 'grass aquatic-plants', 'megaherbivore'],
  ['pygmyHippo', 'Pygmy hippopotamus', '🦛', 'Choeropsis liberiensis', 'Artiodactyla', 'Hippopotamidae', 'herbivore', 'Endangered', 'rainforest wetland', 'Pygmy hippos live alone in the rainforest and come out at night to eat ferns, leaves and fallen fruit.', 'leaves fruit grass aquatic-plants', 'large-herbivore'],
  ['tapir', 'Malayan tapir', '🐗', 'Tapirus indicus', 'Perissodactyla', 'Tapiridae', 'herbivore', 'Endangered', 'rainforest', 'The white saddle breaks up a tapir’s outline at night, so a tiger does not see the shape of an animal.', 'leaves fruit aquatic-plants', 'large-herbivore'],
  // horses
  ['zebra', 'Plains zebra', '🦓', 'Equus quagga', 'Perissodactyla', 'Equidae', 'herbivore', 'Near Threatened', 'savanna', 'Every zebra’s stripe pattern is unique — like a fingerprint.', 'grass', 'large-herbivore'],
  ['onager', 'Onager', '🫏', 'Equus hemionus', 'Perissodactyla', 'Equidae', 'herbivore', 'Near Threatened', 'desert grassland', 'Onagers are among the fastest runners of the desert, reaching about 70 km/h.', 'grass leaves', 'large-herbivore'],
  ['przewalski', 'Przewalski’s horse', '🐎', 'Equus ferus przewalskii', 'Perissodactyla', 'Equidae', 'herbivore', 'Endangered', 'grassland desert', 'These wild horses died out in nature in the 1960s; zoos bred the last few and set their young free in Mongolia.', 'grass', 'large-herbivore'],
  // deer
  ['deer', 'White-tailed deer', '🦌', 'Odocoileus virginianus', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'forest grassland garden', 'A deer flashes the white underside of its tail to warn others of danger.', 'grass leaves fruit seeds', 'large-herbivore'],
  ['muleDeer', 'Mule deer', '🦌', 'Odocoileus hemionus', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'forest mountain grassland desert', 'Mule deer flee in stiff-legged bounds, landing on all four feet at once — called stotting.', 'grass leaves', 'large-herbivore'],
  ['elk', 'Elk', '🦌', 'Cervus canadensis', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'forest grassland mountain taiga', 'A bull elk grows a new set of antlers every year — up to 2.5 cm a day in summer.', 'grass leaves bark', 'large-herbivore'],
  ['redDeer', 'Red deer', '🦌', 'Cervus elaphus', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'forest grassland mountain', 'In autumn, red deer stags roar for hours to show their rivals how strong they are.', 'grass leaves bark', 'large-herbivore'],
  ['fallowDeer', 'Fallow deer', '🦌', 'Dama dama', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'forest grassland', 'Fallow deer keep their white spots in summer; most deer lose theirs when they grow up.', 'grass leaves', 'large-herbivore'],
  ['moose', 'Moose', '🫎', 'Alces alces', 'Artiodactyla', 'Cervidae', 'herbivore', 'Least Concern', 'taiga wetland', 'Moose can dive nearly 6 m under water to eat water plants.', 'leaves bark aquatic-plants', 'large-herbivore'],
  ['reindeer', 'Reindeer', '🦌', 'Rangifer tarandus', 'Artiodactyla', 'Cervidae', 'herbivore', 'Vulnerable', 'tundra taiga', 'Reindeer eyes change colour from gold in summer to blue in winter.', 'lichen grass leaves', 'large-herbivore'],
  // cattle and antelopes
  ['bison', 'American bison', '🦬', 'Bison bison', 'Artiodactyla', 'Bovidae', 'herbivore', 'Near Threatened', 'grassland', 'North America’s largest land mammal can still run 55 km/h.', 'grass', 'large-herbivore'],
  ['buffalo', 'African buffalo', '🐃', 'Syncerus caffer', 'Artiodactyla', 'Bovidae', 'herbivore', 'Near Threatened', 'savanna wetland', 'African buffalo herds gang up on lions and can chase them away from a kill.', 'grass', 'large-herbivore'],
  ['muskOx', 'Musk ox', '🐂', 'Ovibos moschatus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'tundra', 'When wolves come, musk oxen stand in a ring with their calves safe in the middle.', 'grass leaves lichen', 'large-herbivore'],
  ['wildebeest', 'Blue wildebeest', '🐃', 'Connochaetes taurinus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna grassland', 'More than a million wildebeest migrate round the Serengeti every year, following the rain to fresh grass.', 'grass', 'large-herbivore'],
  ['eland', 'Common eland', '🦌', 'Taurotragus oryx', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna grassland', 'An eland can weigh as much as a cow, yet clear a 1.5 m fence from a standing start.', 'leaves grass fruit', 'large-herbivore'],
  ['kudu', 'Greater kudu', '🦌', 'Tragelaphus strepsiceros', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna', 'A male kudu’s horns take about six years to grow their full two and a half twists.', 'leaves grass fruit', 'large-herbivore'],
  ['gemsbok', 'Gemsbok', '🦌', 'Oryx gazella', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'desert savanna', 'Blood on its way to a gemsbok’s brain is cooled in its nose, so it can bear extreme heat.', 'grass leaves', 'large-herbivore'],
  ['impala', 'Impala', '🦌', 'Aepyceros melampus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna', 'Impalas leap up to 3 m high and 10 m long to scatter and confuse predators.', 'grass leaves', 'large-herbivore'],
  ['gazelle', 'Thomson’s gazelle', '🦌', 'Eudorcas thomsonii', 'Artiodactyla', 'Bovidae', 'herbivore', 'Near Threatened', 'savanna', 'Gazelles “pronk” — bounce straight up — to show predators how fit they are.', 'grass', 'large-herbivore'],
  ['grantsGazelle', 'Grant’s gazelle', '🦌', 'Nanger granti', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna grassland desert', 'Grant’s gazelles can go a long time without drinking, getting water from the plants they eat.', 'grass leaves', 'large-herbivore'],
  ['blackbuck', 'Blackbuck', '🦌', 'Antilope cervicapra', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'grassland', 'A blackbuck’s corkscrew horns can grow 75 cm long, with up to five twists.', 'grass', 'large-herbivore'],
  ['dikdik', 'Kirk’s dik-dik', '🦌', 'Madoqua kirkii', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'savanna desert', 'Dik-diks are named after the alarm call they whistle when they flee: “dik-dik!”', 'leaves fruit', 'small-mammal'],
  // goats, llamas and pigs
  ['bighorn', 'Bighorn sheep', '🐏', 'Ovis canadensis', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'mountain desert', 'A ram’s curled horns can weigh 14 kg — more than all its bones.', 'grass leaves', 'large-herbivore'],
  ['goat', 'Mountain goat', '🐐', 'Oreamnos americanus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'mountain', 'Rough, rubbery pads inside its hooves grip steep rock like climbing shoes; its double white coat shrugs off −45 °C winds.', 'grass leaves lichen', 'large-herbivore'],
  ['ibex', 'Alpine ibex', '🐐', 'Capra ibex', 'Artiodactyla', 'Bovidae', 'herbivore', 'Least Concern', 'mountain', 'Ibexes climb the almost upright walls of dams to lick salt from the stones.', 'grass leaves', 'large-herbivore'],
  ['guanaco', 'Guanaco', '🦙', 'Lama guanicoe', 'Artiodactyla', 'Camelidae', 'herbivore', 'Least Concern', 'mountain grassland desert', 'Guanaco blood is packed with red blood cells, helping them breathe the thin air high in the Andes.', 'grass leaves', 'large-herbivore'],
  ['boar', 'Wild boar', '🐗', 'Sus scrofa', 'Artiodactyla', 'Suidae', 'omnivore', 'Least Concern', 'forest', 'Boars root up the soil, mixing and aerating it like living ploughs.', 'seeds fruit worm insect', 'large-herbivore'],
  ['warthog', 'Common warthog', '🐗', 'Phacochoerus africanus', 'Artiodactyla', 'Suidae', 'omnivore', 'Least Concern', 'savanna', 'Warthogs back into their burrows, so that their tusks face the door.', 'grass fruit bark insect', 'large-herbivore'],
  // cats and their kin
  ['lion', 'Lion', '🦁', 'Panthera leo', 'Carnivora', 'Felidae', 'carnivore', 'Vulnerable', 'savanna', 'A lion’s roar can be heard up to 8 km away.', 'large-herbivore', 'apex'],
  ['tiger', 'Bengal tiger', '🐅', 'Panthera tigris tigris', 'Carnivora', 'Felidae', 'carnivore', 'Endangered', 'rainforest', 'No two tigers have the same stripes — even their skin is striped.', 'large-herbivore small-mammal', 'apex'],
  ['leopard', 'Leopard', '🐆', 'Panthera pardus', 'Carnivora', 'Felidae', 'carnivore', 'Vulnerable', 'savanna rainforest mountain', 'Leopards haul their prey up into trees to keep it safe from lions and hyenas.', 'large-herbivore small-mammal bird', 'apex'],
  ['jaguar', 'Jaguar', '🐆', 'Panthera onca', 'Carnivora', 'Felidae', 'carnivore', 'Near Threatened', 'rainforest wetland', 'A jaguar’s bite is the strongest of any big cat for its size — strong enough to crack a turtle’s shell.', 'large-herbivore small-mammal reptile fish', 'apex'],
  ['cheetah', 'Cheetah', '🐆', 'Acinonyx jubatus', 'Carnivora', 'Felidae', 'carnivore', 'Vulnerable', 'savanna grassland', 'The fastest land animal: up to 100 km/h in short sprints.', 'large-herbivore small-mammal', 'predator'],
  ['cougar', 'Cougar', '🐈', 'Puma concolor', 'Carnivora', 'Felidae', 'carnivore', 'Least Concern', 'mountain forest desert', 'A cougar can leap more than 5 m up onto a rock ledge in a single bound.', 'large-herbivore small-mammal', 'apex'],
  ['lynx', 'Eurasian lynx', '🐈', 'Lynx lynx', 'Carnivora', 'Felidae', 'carnivore', 'Least Concern', 'taiga forest mountain', 'Wide furry paws work like snowshoes on deep snow.', 'small-mammal large-herbivore bird', 'predator'],
  ['serval', 'Serval', '🐆', 'Leptailurus serval', 'Carnivora', 'Felidae', 'carnivore', 'Least Concern', 'savanna', 'A serval hears mice moving under the grass with its huge ears, then pounces on them from metres away.', 'small-mammal bird reptile insect', 'predator'],
  ['caracal', 'Caracal', '🐈', 'Caracal caracal', 'Carnivora', 'Felidae', 'carnivore', 'Least Concern', 'savanna desert', 'A caracal can leap 3 m into the air to catch a bird as it flies up.', 'small-mammal bird large-herbivore reptile', 'predator'],
  ['genet', 'Common genet', '🐈', 'Genetta genetta', 'Carnivora', 'Viverridae', 'carnivore', 'Least Concern', 'savanna forest', 'Genets climb well at night, and squeeze through any gap that their head fits through.', 'small-mammal bird insect reptile fruit', 'predator'],
  ['meerkat', 'Meerkat', '🐾', 'Suricata suricatta', 'Carnivora', 'Herpestidae', 'insectivore', 'Least Concern', 'desert savanna', 'While its family digs for food, one meerkat stands guard and peeps to say that all is well.', 'insect spider reptile egg', 'predator'],
  // dogs and hyenas
  ['wolf', 'Gray wolf', '🐺', 'Canis lupus', 'Carnivora', 'Canidae', 'carnivore', 'Least Concern', 'taiga forest tundra mountain', 'Wolves live and hunt together in family groups called packs.', 'large-herbivore small-mammal', 'predator'],
  ['wildDog', 'African wild dog', '🐕', 'Lycaon pictus', 'Carnivora', 'Canidae', 'carnivore', 'Endangered', 'savanna grassland', 'Wild dog packs decide when to set off hunting by sneezing — the more sneezes, the sooner they go.', 'large-herbivore small-mammal', 'predator'],
  ['dingo', 'Dingo', '🐕', 'Canis lupus dingo', 'Carnivora', 'Canidae', 'carnivore', 'Not Evaluated', 'desert grassland', 'Dingoes rarely bark: they howl to call their pack together.', 'large-herbivore small-mammal reptile bird carrion', 'predator'],
  ['manedWolf', 'Maned wolf', '🐺', 'Chrysocyon brachyurus', 'Carnivora', 'Canidae', 'omnivore', 'Near Threatened', 'grassland', 'Long legs let the maned wolf see over tall grass, and about half of its food is fruit.', 'fruit small-mammal bird insect', 'predator'],
  ['fox', 'Red fox', '🦊', 'Vulpes vulpes', 'Carnivora', 'Canidae', 'omnivore', 'Least Concern', 'forest grassland garden taiga headland', 'Red foxes may use Earth’s magnetic field to aim their pounces on prey hidden under snow.', 'small-mammal bird insect fruit egg', 'predator'],
  ['grayFox', 'Gray fox', '🦊', 'Urocyon cinereoargenteus', 'Carnivora', 'Canidae', 'omnivore', 'Least Concern', 'forest grassland garden', 'The gray fox can climb trees, gripping the trunk with its hooked claws.', 'small-mammal fruit insect bird egg', 'predator'],
  ['hyena', 'Spotted hyena', '🐾', 'Crocuta crocuta', 'Carnivora', 'Hyaenidae', 'carnivore', 'Least Concern', 'savanna', 'Spotted hyenas hunt most of their own food — they are not just scavengers.', 'large-herbivore carrion', 'predator'],
  ['stripedHyena', 'Striped hyena', '🐾', 'Hyaena hyaena', 'Carnivora', 'Hyaenidae', 'carnivore', 'Near Threatened', 'savanna desert grassland', 'When threatened, a striped hyena raises the long mane on its back to look much bigger.', 'carrion small-mammal insect fruit', 'predator'],
  // bears, pandas and raccoons
  ['bear', 'Brown bear', '🐻', 'Ursus arctos', 'Carnivora', 'Ursidae', 'omnivore', 'Least Concern', 'forest taiga mountain', 'Brown bears can smell food from more than 30 km away.', 'fruit fish insect small-mammal grass', 'apex'],
  ['polarBear', 'Polar bear', '🐻‍❄️', 'Ursus maritimus', 'Carnivora', 'Ursidae', 'carnivore', 'Vulnerable', 'tundra', 'Polar bear fur is see-through and its skin is black to soak up heat.', 'seal fish', 'apex'],
  ['blackBear', 'American black bear', '🐻', 'Ursus americanus', 'Carnivora', 'Ursidae', 'omnivore', 'Least Concern', 'forest taiga mountain', 'Black bears are expert climbers and scramble up trees to escape danger.', 'fruit seeds insect fish small-mammal grass', 'predator'],
  ['sunBear', 'Sun bear', '🐻', 'Helarctos malayanus', 'Carnivora', 'Ursidae', 'omnivore', 'Vulnerable', 'rainforest', 'The smallest of all bears has a tongue up to 25 cm long, for licking honey and insects out of trees.', 'fruit insect reptile', 'predator'],
  ['slothBear', 'Sloth bear', '🐻', 'Melursus ursinus', 'Carnivora', 'Ursidae', 'omnivore', 'Vulnerable', 'forest grassland', 'Sloth bears suck up termites like a vacuum cleaner, through the gap where two front teeth are missing.', 'insect fruit', 'predator'],
  ['panda', 'Giant panda', '🐼', 'Ailuropoda melanoleuca', 'Carnivora', 'Ursidae', 'herbivore', 'Vulnerable', 'forest mountain', 'Pandas eat up to 38 kg of bamboo a day.', 'leaves', 'large-herbivore'],
  ['redPanda', 'Red panda', '🐾', 'Ailurus fulgens', 'Carnivora', 'Ailuridae', 'herbivore', 'Endangered', 'mountain forest', 'A red panda has a false thumb: a long wrist bone that helps it to hold bamboo.', 'leaves fruit', 'small-mammal'],
  ['raccoon', 'Raccoon', '🦝', 'Procyon lotor', 'Carnivora', 'Procyonidae', 'omnivore', 'Least Concern', 'forest garden wetland', 'Raccoons “see” with their super-sensitive front paws.', 'fruit insect fish egg amphibian worm', 'small-mammal'],
  ['coati', 'White-nosed coati', '🦝', 'Nasua narica', 'Carnivora', 'Procyonidae', 'omnivore', 'Least Concern', 'rainforest forest', 'Coatis forage with their long tails held straight up, so the group can keep track of each other.', 'fruit insect egg small-mammal reptile', 'small-mammal'],
  ['ringTailedCoati', 'Ring-tailed coati', '🦝', 'Nasua nasua', 'Carnivora', 'Procyonidae', 'omnivore', 'Least Concern', 'rainforest', 'Coatis can turn their ankles right round, so they climb down trees head first.', 'fruit insect spider egg', 'small-mammal'],
  // badgers, otters and weasels
  ['badger', 'European badger', '🦡', 'Meles meles', 'Carnivora', 'Mustelidae', 'omnivore', 'Least Concern', 'forest grassland headland', 'Badger families dig underground homes called setts that last for generations.', 'worm insect fruit small-mammal', 'predator'],
  ['honeyBadger', 'Honey badger', '🦡', 'Mellivora capensis', 'Carnivora', 'Mustelidae', 'carnivore', 'Least Concern', 'savanna desert', 'Its skin is so loose that a honey badger can turn round and bite whatever is holding it.', 'small-mammal reptile insect bird egg', 'predator'],
  ['wolverine', 'Wolverine', '🦡', 'Gulo gulo', 'Carnivora', 'Mustelidae', 'carnivore', 'Least Concern', 'taiga tundra mountain', 'A wolverine’s jaws are strong enough to eat frozen meat and crush big bones.', 'carrion small-mammal large-herbivore bird', 'predator'],
  ['otter', 'River otter', '🦦', 'Lontra canadensis', 'Carnivora', 'Mustelidae', 'piscivore', 'Least Concern', 'wetland forest taiga', 'River otters can hold their breath for up to 8 minutes.', 'fish amphibian shellfish', 'predator'],
  ['skunk', 'Striped skunk', '🦨', 'Mephitis mephitis', 'Carnivora', 'Mephitidae', 'omnivore', 'Least Concern', 'forest grassland garden', 'A skunk warns first — stamping and raising its tail — before spraying musk up to 3 m.', 'insect worm egg fruit small-mammal', 'small-mammal'],
  ['pineMarten', 'Pine marten', '🐾', 'Martes martes', 'Carnivora', 'Mustelidae', 'omnivore', 'Least Concern', 'forest taiga', 'Pine martens chase squirrels through the treetops, balancing with their bushy tails.', 'small-mammal bird fruit insect egg', 'predator'],
  ['stoat', 'Stoat', '🐾', 'Mustela erminea', 'Carnivora', 'Mustelidae', 'carnivore', 'Least Concern', 'grassland forest taiga tundra headland', 'Where winters are snowy, a stoat turns white — all but the black tip of its tail.', 'small-mammal bird egg', 'predator'],
  // apes, monkeys and lemurs
  ['chimpanzee', 'Chimpanzee', '🐒', 'Pan troglodytes', 'Primates', 'Hominidae', 'omnivore', 'Endangered', 'rainforest', 'Chimpanzees make tools: they strip twigs to fish termites out of their mounds.', 'fruit leaves insect seeds small-mammal', 'large-herbivore'],
  ['gorilla', 'Western gorilla', '🦍', 'Gorilla gorilla', 'Primates', 'Hominidae', 'herbivore', 'Critically Endangered', 'rainforest', 'A gorilla builds itself a new nest of leaves and branches to sleep in every night.', 'leaves fruit bark insect', 'large-herbivore'],
  ['orangutan', 'Bornean orangutan', '🦧', 'Pongo pygmaeus', 'Primates', 'Hominidae', 'herbivore', 'Critically Endangered', 'rainforest', 'Young orangutans stay with their mother for about eight years, learning what to eat in the forest.', 'fruit leaves bark insect', 'large-herbivore'],
  ['baboon', 'Olive baboon', '🐒', 'Papio anubis', 'Primates', 'Cercopithecidae', 'omnivore', 'Least Concern', 'savanna', 'Baboons live in troops of up to 150 and make friends by cleaning each other’s fur.', 'grass fruit seeds insect egg small-mammal', 'large-herbivore'],
  ['mandrill', 'Mandrill', '🐒', 'Mandrillus sphinx', 'Primates', 'Cercopithecidae', 'omnivore', 'Vulnerable', 'rainforest', 'The brighter the red and blue of a male mandrill’s face, the higher his rank in the group.', 'fruit seeds insect fungi leaves', 'large-herbivore'],
  ['macaque', 'Rhesus macaque', '🐒', 'Macaca mulatta', 'Primates', 'Cercopithecidae', 'omnivore', 'Least Concern', 'forest rainforest', 'Rhesus macaques love water: even babies a few days old can swim.', 'fruit seeds leaves insect bark', 'small-mammal'],
  ['colobus', 'Mantled guereza', '🐒', 'Colobus guereza', 'Primates', 'Cercopithecidae', 'herbivore', 'Least Concern', 'rainforest', 'This colobus monkey has only a stump for a thumb, so its hands hook quickly over the branches.', 'leaves fruit seeds', 'small-mammal'],
  ['capuchin', 'White-faced capuchin', '🐒', 'Cebus imitator', 'Primates', 'Cebidae', 'omnivore', 'Vulnerable', 'rainforest', 'On some islands, capuchins crack open nuts and shellfish with stone hammers.', 'fruit insect seeds egg spider', 'small-mammal'],
  ['marmoset', 'Common marmoset', '🐒', 'Callithrix jacchus', 'Primates', 'Callitrichidae', 'omnivore', 'Least Concern', 'rainforest', 'Marmosets gnaw holes in the bark of trees and lick up the gum that oozes out.', 'bark insect fruit spider', 'small-mammal'],
  ['lemur', 'Ring-tailed lemur', '🐒', 'Lemur catta', 'Primates', 'Lemuridae', 'herbivore', 'Endangered', '', 'On cool mornings ring-tailed lemurs sit up with their arms spread wide and warm their bellies in the sun.', 'leaves fruit', 'small-mammal'],
  // pouched mammals and the echidna
  ['redKangaroo', 'Red kangaroo', '🦘', 'Osphranter rufus', 'Diprotodontia', 'Macropodidae', 'herbivore', 'Least Concern', 'desert grassland', 'A red kangaroo can cover 8 m in one bound, bouncing on springy tendons that save it energy.', 'grass leaves', 'large-herbivore'],
  ['greyKangaroo', 'Eastern grey kangaroo', '🦘', 'Macropus giganteus', 'Diprotodontia', 'Macropodidae', 'herbivore', 'Least Concern', 'grassland forest', 'When it walks slowly, a kangaroo pushes itself along with its tail like a fifth leg.', 'grass leaves', 'large-herbivore'],
  ['wallaby', 'Red-necked wallaby', '🦘', 'Notamacropus rufogriseus', 'Diprotodontia', 'Macropodidae', 'herbivore', 'Least Concern', 'forest grassland', 'A newborn wallaby is no bigger than a jelly bean, and climbs into its mother’s pouch by itself.', 'grass leaves', 'small-mammal'],
  ['quokka', 'Quokka', '🦘', 'Setonix brachyurus', 'Diprotodontia', 'Macropodidae', 'herbivore', 'Vulnerable', 'forest', 'Quokkas store fat in their tails for the dry months, and climb small trees to reach fresh leaves.', 'grass leaves bark', 'small-mammal'],
  ['treeKangaroo', 'Goodfellow’s tree-kangaroo', '🦘', 'Dendrolagus goodfellowi', 'Diprotodontia', 'Macropodidae', 'herbivore', 'Endangered', 'rainforest', 'Tree-kangaroos can leap 9 m down from one tree to the next without getting hurt.', 'leaves fruit', 'small-mammal'],
  ['koala', 'Koala', '🐨', 'Phascolarctos cinereus', 'Diprotodontia', 'Phascolarctidae', 'herbivore', 'Vulnerable', 'forest', 'Koalas sleep up to 20 hours a day, because tough eucalyptus leaves give them so little energy.', 'leaves', 'small-mammal'],
  ['wombat', 'Common wombat', '🐾', 'Vombatus ursinus', 'Diprotodontia', 'Vombatidae', 'herbivore', 'Least Concern', 'forest grassland', 'Wombat droppings are shaped like cubes, so they stay put on top of rocks and logs.', 'grass bark', 'large-herbivore'],
  ['tasmanianDevil', 'Tasmanian devil', '🐾', 'Sarcophilus harrisii', 'Dasyuromorphia', 'Dasyuridae', 'carnivore', 'Endangered', 'forest grassland', 'Tasmanian devils eat every part of what they find, even the bones and the fur.', 'carrion small-mammal bird reptile egg insect', 'predator'],
  ['echidna', 'Short-beaked echidna', '🦔', 'Tachyglossus aculeatus', 'Monotremata', 'Tachyglossidae', 'insectivore', 'Least Concern', 'forest desert grassland', 'Echidnas and the platypus are the only mammals that lay eggs.', 'insect worm', 'small-mammal'],
  // rabbits and rodents
  ['rabbit', 'European rabbit', '🐇', 'Oryctolagus cuniculus', 'Lagomorpha', 'Leporidae', 'herbivore', 'Endangered (native range)', 'grassland garden forest headland', 'Rabbits’ teeth never stop growing — chewing grass keeps them short.', 'grass leaves', 'small-mammal'],
  ['hare', 'European hare', '🐇', 'Lepus europaeus', 'Lagomorpha', 'Leporidae', 'herbivore', 'Least Concern', 'grassland forest headland', 'Hares run at up to 70 km/h, and unlike rabbits are born with fur and open eyes.', 'grass leaves', 'small-mammal'],
  ['squirrel', 'Red squirrel', '🐿️', 'Sciurus vulgaris', 'Rodentia', 'Sciuridae', 'herbivore', 'Least Concern', 'forest taiga garden', 'Squirrels bury nuts and forget many of them — planting new trees!', 'seeds fruit', 'small-mammal'],
  ['groundhog', 'Groundhog', '🐿️', 'Marmota monax', 'Rodentia', 'Sciuridae', 'herbivore', 'Least Concern', 'forest grassland garden', 'A groundhog sleeps all winter, with its heart beating only about five times a minute.', 'grass leaves fruit', 'small-mammal'],
  ['prairieDog', 'Black-tailed prairie dog', '🐿️', 'Cynomys ludovicianus', 'Rodentia', 'Sciuridae', 'herbivore', 'Least Concern', 'grassland', 'Prairie dogs live in underground towns, and have different alarm calls for hawks, coyotes and people.', 'grass leaves seeds', 'small-mammal'],
  ['beaver', 'North American beaver', '🦫', 'Castor canadensis', 'Rodentia', 'Castoridae', 'herbivore', 'Least Concern', 'wetland taiga forest', 'Beaver dams create ponds and wetlands that many other species depend on.', 'bark leaves aquatic-plants', 'small-mammal'],
  ['capybara', 'Capybara', '🐹', 'Hydrochoerus hydrochaeris', 'Rodentia', 'Caviidae', 'herbivore', 'Least Concern', 'wetland rainforest', 'The world’s largest rodent is also an excellent swimmer.', 'grass aquatic-plants', 'large-herbivore'],
  ['porcupine', 'Crested porcupine', '🦔', 'Hystrix cristata', 'Rodentia', 'Hystricidae', 'herbivore', 'Least Concern', 'savanna', 'A porcupine cannot shoot its quills: it rattles them as a warning, then charges backwards.', 'bark fruit seeds leaves', 'small-mammal'],
  ['chinchilla', 'Long-tailed chinchilla', '🐭', 'Chinchilla lanigera', 'Rodentia', 'Chinchillidae', 'herbivore', 'Endangered', 'mountain', 'Chinchillas have the thickest fur of all land animals: about 60 hairs grow from each root.', 'grass leaves seeds bark', 'small-mammal'],
  ['hamster', 'Golden hamster', '🐹', 'Mesocricetus auratus', 'Rodentia', 'Cricetidae', 'omnivore', 'Endangered', 'grassland', 'A hamster stuffs food into its cheek pouches to carry it home, until its head looks twice as wide.', 'seeds insect leaves', 'small-mammal'],
  ['mouse', 'House mouse', '🐁', 'Mus musculus', 'Rodentia', 'Muridae', 'omnivore', 'Least Concern', 'garden grassland forest headland', 'Mice can squeeze through a gap the width of a pencil.', 'seeds insect', 'small-mammal'],
  ['brownRat', 'Brown rat', '🐀', 'Rattus norvegicus', 'Rodentia', 'Muridae', 'omnivore', 'Least Concern', 'garden wetland grassland', 'Rats giggle when tickled — with ultrasonic chirps far too high for people to hear.', 'seeds fruit insect egg', 'small-mammal'],
  ['blackRat', 'Black rat', '🐀', 'Rattus rattus', 'Rodentia', 'Muridae', 'omnivore', 'Least Concern', 'garden forest rainforest', 'Black rats are nimble climbers that balance along wires and branches with their long tails.', 'seeds fruit insect egg', 'small-mammal'],
  ['kangarooRat', 'Ord’s kangaroo rat', '🐭', 'Dipodomys ordii', 'Rodentia', 'Heteromyidae', 'herbivore', 'Least Concern', 'desert grassland', 'A kangaroo rat can live without drinking: it gets its water from the seeds it eats.', 'seeds leaves', 'small-mammal'],
  ['jerboa', 'Lesser Egyptian jerboa', '🐭', 'Jaculus jaculus', 'Rodentia', 'Dipodidae', 'herbivore', 'Least Concern', 'desert', 'A jerboa fits in your hand, yet one leap can carry it 3 m.', 'seeds leaves insect', 'small-mammal'],
  // the rest of today’s
  ['hedgehog', 'European hedgehog', '🦔', 'Erinaceus europaeus', 'Eulipotyphla', 'Erinaceidae', 'insectivore', 'Near Threatened', 'garden forest headland', 'A hedgehog has 5,000–7,000 spines and rolls into a ball for protection.', 'insect worm snail', 'small-mammal'],
  ['anteater', 'Giant anteater', '🐜', 'Myrmecophaga tridactyla', 'Pilosa', 'Myrmecophagidae', 'insectivore', 'Vulnerable', 'rainforest grassland savanna', 'A giant anteater flicks its 60 cm tongue up to 150 times a minute.', 'insect', 'large-herbivore'],
  ['tamandua', 'Southern tamandua', '🐜', 'Tamandua tetradactyla', 'Pilosa', 'Myrmecophagidae', 'insectivore', 'Least Concern', 'rainforest', 'A tamandua has no teeth: it licks up thousands of ants a day with a sticky tongue 40 cm long.', 'insect', 'small-mammal'],
  ['sloth', 'Brown-throated sloth', '🦥', 'Bradypus variegatus', 'Pilosa', 'Bradypodidae', 'herbivore', 'Least Concern', 'rainforest', 'Algae growing in a sloth’s fur turn it green, which hides it among the leaves.', 'leaves fruit', 'small-mammal'],
  ['armadillo', 'Nine-banded armadillo', '🐾', 'Dasypus novemcinctus', 'Cingulata', 'Dasypodidae', 'insectivore', 'Least Concern', 'grassland forest', 'Nine-banded armadillos nearly always have four babies at a time, all identical.', 'insect worm', 'small-mammal'],
  ['pangolin', 'Ground pangolin', '🐾', 'Smutsia temminckii', 'Pholidota', 'Manidae', 'insectivore', 'Vulnerable', 'savanna', 'Pangolins are the only mammals with scales, and roll into a ball that even a lion cannot open.', 'insect', 'small-mammal'],
  ['aardvark', 'Aardvark', '🐾', 'Orycteropus afer', 'Tubulidentata', 'Orycteropodidae', 'insectivore', 'Least Concern', 'savanna grassland', 'An aardvark digs faster than people with shovels, and its old burrows become homes for many other animals.', 'insect', 'large-herbivore'],
  // from the last ice age
  ['mammoth', 'Woolly mammoth', '🦣', 'Mammuthus primigenius', 'Proboscidea', 'Elephantidae', 'herbivore', 'Extinct', '', 'The last mammoths lived on an Arctic island until about 4,000 years ago, when Egypt’s great pyramids were already old.', 'grass leaves bark', 'megaherbivore'],
  // farm animals and pets
  ['horse', 'Horse', '🐎', 'Equus ferus caballus', 'Perissodactyla', 'Equidae', 'herbivore', 'Domesticated', 'grassland garden', 'Horses can sleep both lying down and standing up.', 'grass', 'large-herbivore'],
  ['donkey', 'Donkey', '🫏', 'Equus africanus asinus', 'Perissodactyla', 'Equidae', 'herbivore', 'Domesticated', 'desert garden', 'Big ears help donkeys hear calls from far away and shed heat in hot deserts.', 'grass leaves', 'large-herbivore'],
  ['cow', 'Dairy cow', '🐄', 'Bos taurus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Domesticated', 'grassland garden', 'A cow’s stomach has four chambers that break down tough grass.', 'grass', 'large-herbivore'],
  ['waterBuffalo', 'Water buffalo', '🐃', 'Bubalus bubalis', 'Artiodactyla', 'Bovidae', 'herbivore', 'Domesticated', 'wetland grassland', 'Water buffalo wallow in mud to keep cool and to keep insects off their skin.', 'grass aquatic-plants', 'large-herbivore'],
  ['yak', 'Yak', '🐂', 'Bos grunniens', 'Artiodactyla', 'Bovidae', 'herbivore', 'Domesticated', 'mountain', 'Big lungs and a big heart let yaks live in thin mountain air more than 5,000 m up.', 'grass leaves', 'large-herbivore'],
  ['sheep', 'Domestic sheep', '🐑', 'Ovis aries', 'Artiodactyla', 'Bovidae', 'herbivore', 'Domesticated', 'grassland garden mountain headland', 'Sheep have rectangular pupils that give them a wide view for spotting predators.', 'grass', 'large-herbivore'],
  ['domesticGoat', 'Domestic goat', '🐐', 'Capra hircus', 'Artiodactyla', 'Bovidae', 'herbivore', 'Domesticated', 'garden mountain', 'Goats were among the first farm animals: people have kept them for about 10,000 years.', 'leaves grass bark', 'large-herbivore'],
  ['llama', 'Llama', '🦙', 'Lama glama', 'Artiodactyla', 'Camelidae', 'herbivore', 'Domesticated', 'mountain grassland', 'Llamas hum to communicate with each other.', 'grass', 'large-herbivore'],
  ['alpaca', 'Alpaca', '🦙', 'Vicugna pacos', 'Artiodactyla', 'Camelidae', 'herbivore', 'Domesticated', 'mountain grassland', 'People in the Andes bred alpacas for their soft wool, which grows in more than 20 natural colours.', 'grass', 'large-herbivore'],
  ['camel', 'Dromedary camel', '🐪', 'Camelus dromedarius', 'Artiodactyla', 'Camelidae', 'herbivore', 'Domesticated', 'desert', 'A camel’s hump stores fat, not water.', 'leaves grass cactus', 'large-herbivore'],
  ['pig', 'Domestic pig', '🐖', 'Sus domesticus', 'Artiodactyla', 'Suidae', 'omnivore', 'Domesticated', 'garden', 'Pigs are among the smartest animals and can learn their own names.', 'fruit seeds insect worm', 'large-herbivore'],
  ['dog', 'Labrador dog', '🐕', 'Canis familiaris', 'Carnivora', 'Canidae', 'omnivore', 'Domesticated', 'garden', 'A dog’s nose has up to 300 million scent receptors.', 'small-mammal fruit', 'predator'],
  ['cat', 'Domestic cat', '🐈', 'Felis catus', 'Carnivora', 'Felidae', 'carnivore', 'Domesticated', 'garden', 'Cats can spend up to 16 hours a day asleep.', 'small-mammal bird insect', 'predator'],
  ['ferret', 'Ferret', '🐾', 'Mustela furo', 'Carnivora', 'Mustelidae', 'carnivore', 'Domesticated', 'garden', 'A happy ferret hops sideways with its back arched, in what its keepers call a war dance.', 'small-mammal bird egg', 'predator'],
  ['guineaPig', 'Guinea pig', '🐹', 'Cavia porcellus', 'Rodentia', 'Caviidae', 'herbivore', 'Domesticated', 'garden', 'Happy guinea pigs “popcorn”: they jump straight up and twist in the air.', 'grass leaves fruit', 'small-mammal'],
];

/** breeds and other forms of a species above: key, name, emoji, whose, fact, status (its species' own where none is given) */
const FORMS: [string, string, string, string, string, string?][] = [
  ['elephantCalf', 'Elephant calf', '🐘', 'elephant', 'A newborn elephant weighs about 100 kg and drinks around 11 litres of milk a day.'],
  ['lioness', 'Lioness', '🦁', 'lion', 'Lionesses do most of the hunting for the pride, often working together.'],
  ['whiteTiger', 'White tiger', '🐅', 'tiger', 'A white tiger is a Bengal tiger born with a rare gene for pale fur; almost all of them live in zoos.'],
  ['blackPanther', 'Black panther', '🐆', 'leopard', 'A black panther is a leopard with very dark fur: look closely, and its spots are still there.'],
  ['palomino', 'Palomino horse', '🐎', 'horse', 'Palomino is a colour, not a breed: a golden coat with a pale mane and tail.'],
  ['draftHorse', 'Draft horse', '🐎', 'horse', 'Heavy horses like this one were bred to pull ploughs and carts, and can weigh a tonne.'],
  ['shetlandPony', 'Shetland pony', '🐎', 'horse', 'Shetland ponies are small but mighty: they can pull twice their own weight.'],
  ['angus', 'Angus bull', '🐂', 'cow', 'Angus cattle come from Scotland, and never grow horns.'],
  ['highlandCow', 'Highland cow', '🐂', 'cow', 'Highland cattle wear two layers of hair, the outer one up to 30 cm long, against the Scottish rain.'],
  ['longhorn', 'Texas longhorn', '🐂', 'cow', 'A longhorn’s horns can be more than 2 m from tip to tip.'],
  ['brahman', 'Brahman bull', '🐂', 'cow', 'A Brahman’s hump, big ears and loose skin help it to stay cool in hot countries.'],
  ['spottedPig', 'Spotted pig', '🐖', 'pig', 'Spotted pigs were kept in orchards; an old tale says that their spots are bruises from falling apples.'],
  ['germanShepherd', 'German shepherd', '🐕', 'dog', 'Bred to look after sheep, German shepherds now also work as guide dogs and rescue dogs.'],
  ['husky', 'Siberian husky', '🐕', 'dog', 'A husky can pull a sled for hours, then sleep out in the snow with its tail over its nose.'],
  ['borderCollie', 'Border collie', '🐕', 'dog', 'A border collie called Chaser learned the names of more than 1,000 toys.'],
  ['greyhound', 'Greyhound', '🐕', 'dog', 'Greyhounds are the fastest of all dogs: they can run at about 70 km/h.'],
  ['dachshund', 'Dachshund', '🐕', 'dog', 'Dachshunds were bred long and low to follow badgers into their burrows; the name is German for “badger dog”.'],
  ['corgi', 'Pembroke corgi', '🐕', 'dog', 'Corgis herd cattle by nipping at their heels, and are low enough to duck the kicks.'],
  ['bulldog', 'Bulldog', '🐕', 'dog', 'A bulldog’s flat nose makes it hard to cool down, so it tires quickly in hot weather.'],
  ['dalmatian', 'Dalmatian', '🐕', 'dog', 'Dalmatian puppies are born white: their spots appear after about two weeks.'],
  ['beagle', 'Beagle', '🐕', 'dog', 'At airports, beagles sniff out food hidden in suitcases.'],
  ['poodle', 'Poodle', '🐩', 'dog', 'A poodle’s puffy haircut kept its joints warm when it fetched ducks out of cold water.'],
  ['chihuahua', 'Chihuahua', '🐕', 'dog', 'The smallest breed of dog, named after a state in Mexico.'],
  ['xolo', 'Xoloitzcuintli', '🐕', 'dog', 'People in Mexico have kept hairless dogs like the Xolo for more than 3,000 years.'],
  ['gingerCat', 'Ginger cat', '🐈', 'cat', 'About four out of five ginger cats are male, because the gene for orange fur sits on the X chromosome.'],
  ['siameseCat', 'Siamese cat', '🐈', 'cat', 'A Siamese cat’s fur grows darkest where its body is coolest: on its ears, face, paws and tail.'],
  ['persianCat', 'Persian cat', '🐈', 'cat', 'A Persian cat’s long coat needs brushing every day, or it turns into knots.'],
  ['lopRabbit', 'Lop rabbit', '🐇', 'rabbit', 'People bred lop rabbits for their hanging ears; a wild rabbit’s ears stand up to listen for danger.', 'Domesticated'],
];

/** where the habitats here are not its home: what is, and the habitats whose libraries offer it all the same */
const ELSEWHERE: Record<string, [string, string]> = {
  lemur: ['Dry forest and thorny scrub in the south of Madagascar', 'forest rainforest'],
  mammoth: ['Cold grassy plains of the last ice age, across Europe, northern Asia and North America', 'tundra taiga'],
};

/** what the mammal rig calls an animal, where that is not its name here */
const MODEL: Record<string, string> = {
  rhino: 'White rhino', blackRhino: 'Black rhino', indianRhino: 'Indian rhino', pygmyHippo: 'Pygmy hippo',
  przewalski: 'Przewalski horse', buffalo: 'Cape buffalo', gazelle: 'Thomson gazelle', grantsGazelle: 'Grant gazelle',
  dikdik: 'Kirk dik-dik', warthog: 'Warthog', tiger: 'Tiger', wolf: 'Grey wolf', grayFox: 'Grey fox',
  colobus: 'Guereza colobus', greyKangaroo: 'Grey kangaroo', treeKangaroo: 'Tree kangaroo', rabbit: 'Rabbit',
  hare: 'Brown hare', prairieDog: 'Prairie dog', beaver: 'Beaver', chinchilla: 'Chinchilla', kangarooRat: 'Kangaroo rat',
  jerboa: 'Jerboa', hedgehog: 'Hedgehog', tamandua: 'Tamandua', sloth: 'Three-toed sloth', cow: 'Holstein cow',
  sheep: 'Suffolk sheep', domesticGoat: 'Goat', dog: 'Labrador', cat: 'House cat, tabby', highlandCow: 'Highland cattle',
  brahman: 'Brahman', gingerCat: 'House cat, ginger',
};

export interface Mammal { key: string; name: string; emoji: string; model: string; biomes: string[]; home?: string[]; formOf?: string; info: SpeciesInfo }

/** every species, each followed by its breeds and other forms */
export const MAMMALS: Mammal[] = R.flatMap(([key, name, emoji, sci, order, family, diet, status, biomes, fact, eats, tags]) => {
  const [habitat, offered] = ELSEWHERE[key] ?? [], wild = biomes ? biomes.split(' ') : [], home = offered?.split(' ');
  const info: SpeciesInfo = {
    scientific: sci, kingdom: 'Animalia', phylum: 'Chordata', class: 'Mammalia', order, family, diet, status, ...(habitat ? { habitat } : {}), fact,
    eats: eats.split(' '), tags: [...tags.split(' '), 'mammal'],
  };
  const forms = FORMS.filter((f) => f[3] === key).map(([k, n, e, , text, kept]) => ({ key: k, name: n, emoji: e, model: MODEL[k] ?? n, biomes: [], home: home ?? wild, formOf: key, info: { ...info, status: kept ?? status, fact: text } }));
  return [{ key, name, emoji, model: MODEL[key] ?? name, biomes: wild, home, info }, ...forms];
});
