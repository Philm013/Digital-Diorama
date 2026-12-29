import type { AssetDef } from './types.ts';
import { MODULE_PATHS as P } from './modules.ts';

/**
 * Better models for some Wildform species.
 *
 * Wildform's generic body plans suit invertebrates, but not every vertebrate: songbirds, rabbits, camels and seals need
 * anatomy the plans can't draw. Those species are built on the rigged mammal, bird and herp modules (with clips and
 * gaits) or on the app's own models, with colours and anatomy taken from field guides. Asset ids stay the Wildform ones,
 * so saved dioramas keep working.
 */
export const MAMMAL_HIDDEN = ['species', 'detail'];
const BIRD_HIDDEN = ['species', 'rigMode', 'pose', 'posePhase', 'detail', 'mergeForProduction', 'specOverride', 'coat', 'coatGrain', 'shading'];

const mammal = (species: string): Partial<AssetDef> => ({ family: 'mammal', path: P.mammal, yaw: 0, hidden: MAMMAL_HIDDEN, params: { species }, loco: 'walk', speed: undefined });
const bird = (species: string, extra: Record<string, unknown>): Partial<AssetDef> => ({
  family: 'bird', path: P.bird, yaw: 0, hidden: BIRD_HIDDEN,
  params: { species, rigMode: 'skinned', mergeForProduction: true, ...extra },
});
// (reptiles and amphibians on the skinned herp rig, with clips)
const HERP_HIDDEN = ['species', 'rigMode', 'pose', 'posePhase', 'detail', 'mergeForProduction', 'coat', 'coatGrain', 'shading'];
const herp = (species: string, extra: Record<string, unknown> = {}): Partial<AssetDef> => ({
  family: 'reptile', path: P.herp, yaw: 0, hidden: HERP_HIDDEN,
  params: { species, rigMode: 'skinned', mergeForProduction: true, ...extra },
});
// (fishes on the skinned fish rig: measured bodies, rayed fins, a swimming wave down the body)
const RIG_HIDDEN = ['species', 'rigMode', 'pose', 'posePhase', 'detail', 'mergeForProduction', 'coat', 'coatGrain', 'shading', 'hide'];
const fish = (species: string, extra: Partial<AssetDef> = {}): Partial<AssetDef> => ({
  family: 'fish', path: P.fish, yaw: 0, hidden: RIG_HIDDEN, params: { species, rigMode: 'skinned', mergeForProduction: true }, ...extra,
});
// (insects, spiders, crustaceans and their kin on the skinned arthropod rig: jointed legs that plant their feet)
const bug = (species: string, extra: Partial<AssetDef> = {}): Partial<AssetDef> => ({
  family: 'bug', path: P.bug, yaw: 0, hidden: RIG_HIDDEN, params: { species, rigMode: 'skinned', mergeForProduction: true }, ...extra,
});
// (the other sea life on the skinned sea-life rig: jellies pulse, anemones sway, arms curl, worms crawl)
const sea = (species: string, extra: Partial<AssetDef> = {}): Partial<AssetDef> => ({
  family: 'sea', path: P.sea, yaw: 0, hidden: RIG_HIDDEN, params: { species, rigMode: 'skinned', mergeForProduction: true }, ...extra,
});
const builtin = (kind: string, extra: Record<string, unknown> = {}): Partial<AssetDef> => ({
  family: 'builtin', path: `builtin:${kind}`, yaw: 0, hidden: [], params: extra,
});

export const WILDFORM_REMAP: Record<string, Partial<AssetDef>> = {
  /* ---------- mammals ---------- */
  'snow-leopard': mammal('Snow leopard'),
  pronghorn: mammal('Pronghorn'),
  'bactrian-camel': mammal('Bactrian camel'),
  coyote: mammal('Coyote'),
  'golden-jackal': mammal('Golden jackal'),
  'arctic-fox': mammal('Arctic fox'),
  'fennec-fox': mammal('Fennec fox'),
  'eastern-gray-squirrel': mammal('Grey squirrel'),
  'eastern-chipmunk': mammal('Eastern chipmunk'),
  'eastern-cottontail': mammal('Eastern cottontail'),
  'virginia-opossum': mammal('Virginia opossum'),
  /* ---------- birds ---------- */
  // crested songbird: blue above, white below, black necklace and eye-line, black bill
  'blue-jay': bird('blue-jay', {}),
  // a thrush: grey-brown back, blackish head, brick-orange breast, yellow bill
  'american-robin': bird('american-robin', {}),
  // soft buff-brown dove with black wing spots and a long pointed tail
  'mourning-dove': bird('mourning-dove', {}),
  // North America's smallest woodpecker: short bill, black-and-white, red nape patch
  'downy-woodpecker': bird('downy-woodpecker', {}),
  // heart-shaped white face disc, golden-buff back, no ear tufts, long legs, dark eyes
  'barn-owl': bird('barn-owl', {}),
  /* ---------- reptiles & amphibians (the herp rig: measured body plans, skinned, with gaits) ---------- */
  'sand-lizard': herp('sand-lizard'),
  'green-anole': herp('green-anole'),
  'american-alligator': herp('american-alligator'),
  'eastern-box-turtle': herp('eastern-box-turtle'),
  'common-garter-snake': herp('common-garter-snake'),
  'alpine-newt': herp('alpine-newt'),
  'common-toad': herp('common-toad'),
  'glass-frog': herp('glass-frog'),
  /* ---------- marine (our own procedural models) ---------- */
  'harp-seal': builtin('seal'),
  'bottlenose-dolphin': builtin('cetacean', { kind: 'dolphin' }),
  'humpback-whale': builtin('cetacean', { kind: 'humpback' }),
  /* ---------- other sea life (the sea-life rig; crawling speeds in m/s at the animal's real size) ---------- */
  // an octopus walks the sea bed on its arms more than it swims
  'giant-pacific-octopus': sea('giant-pacific-octopus', { loco: 'crawl', water: 'bed', speed: 0.15 }),
  cuttlefish: sea('cuttlefish'),
  nautilus: sea('nautilus'),
  // the blue dragon and the man o' war float at the surface
  'blue-dragon': sea('blue-dragon', { water: 'surface' }),
  'portuguese-man-o-war': sea('portuguese-man-o-war', { water: 'surface' }),
  'sea-hare': sea('sea-hare', { speed: 0.05 }),
  'giant-clam': sea('giant-clam', { bleaches: true }),
  'lamp-shell': sea('lamp-shell', { water: 'bed' }),
  'moon-jellyfish': sea('moon-jellyfish'),
  'sea-walnut': sea('sea-walnut'),
  'rose-anemone': sea('rose-anemone', { bleaches: true }),
  'staghorn-coral': sea('staghorn-coral', { bleaches: true }),
  'ochre-sea-star': sea('ochre-sea-star', { speed: 0.05 }),
  'crown-of-thorns-starfish': sea('crown-of-thorns-starfish', { speed: 0.05 }),
  'purple-sea-urchin': sea('purple-sea-urchin', { speed: 0.04 }),
  'sea-cucumber': sea('sea-cucumber', { speed: 0.03 }),
  'barrel-sponge': sea('barrel-sponge'),
  'venus-flower-basket': sea('venus-flower-basket'),
  'glass-sponge': sea('glass-rope-sponge'),
  'peacock-worm': sea('peacock-worm'),
  'horseshoe-worm': sea('horseshoe-worm', { water: 'bed' }),
  'moss-animal': sea('moss-animal'),
  'ribbon-worm': sea('ribbon-worm', { water: 'bed', speed: 0.05 }),
  'acorn-worm': sea('acorn-worm', { water: 'bed', speed: 0.03 }),
  'priapulid-worm': sea('priapulid-worm', { water: 'bed', speed: 0.03 }),
  'peanut-worm': sea('peanut-worm', { water: 'bed', speed: 0.03 }),
  'arrow-worm': sea('arrow-worm', { speed: 0.1 }),
  xenoturbella: sea('xenoturbella', { water: 'bed', speed: 0.02 }),
  /* ---------- insects and other arthropods (the arthropod rig) ---------- */
  'monarch-butterfly': bug('monarch-butterfly'),
  'blue-morpho': bug('blue-morpho'),
  'atlas-moth': bug('atlas-moth'),
  'stag-beetle': bug('stag-beetle'),
  'seven-spot-ladybird': bug('ladybird'),
  firefly: bug('firefly'),
  honeybee: bug('honeybee'),
  bumblebee: bug('bumblebee'),
  dragonfly: bug('dragonfly'),
  'praying-mantis': bug('praying-mantis'),
  'field-cricket': bug('field-cricket'),
  'jumping-spider': bug('jumping-spider'),
  tarantula: bug('tarantula'),
  'garden-orbweaver': bug('garden-spider'),
  'emperor-scorpion': bug('emperor-scorpion'),
  'giant-centipede': bug('giant-centipede'),
  // a crab walks sideways: turned a quarter so its left side leads
  'blue-crab': bug('blue-crab', { yaw: -Math.PI / 2 }),
  'american-lobster': bug('american-lobster'),
  'horseshoe-crab': bug('horseshoe-crab'),
  'pill-bug': bug('pill-bug'),
  /* ---------- fishes (the fish rig; cruising speeds in m/s at the animal's real size) ---------- */
  clownfish: fish('clownfish', { speed: 0.7 }),
  'yellow-tang': fish('yellow-tang', { speed: 0.9 }),
  lionfish: fish('lionfish', { speed: 0.5 }),
  // a seahorse is among the slowest swimmers there are
  seahorse: fish('seahorse', { speed: 0.12 }),
  'great-white-shark': fish('great-white-shark', { speed: 1.6 }),
  'manta-ray': fish('manta-ray', { speed: 1.4 }),
};
