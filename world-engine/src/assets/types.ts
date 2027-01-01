export type Family = 'mammal' | 'bird' | 'wildform' | 'reptile' | 'fish' | 'bug' | 'sea' | 'plant' | 'deciduous' | 'rock' | 'water' | 'beach' | 'aquarium' | 'builtin' | 'flora' | 'structure' | 'vehicle' | 'works' | 'weather' | 'garden' | 'furniture' | 'added';
/** how it gets about; `drive` is what moves only when someone drives it (on wheels, tracks or water), `scenery` what never does */
export type Locomotion = 'walk' | 'fly' | 'swim' | 'slither' | 'hop' | 'crawl' | 'drive' | 'sessile' | 'scenery';
export type Category = 'animals' | 'plants' | 'fungi' | 'habitats' | 'water' | 'land' | 'sky' | 'human' | 'vehicles' | 'furniture' | 'finds';
export type Diet = 'herbivore' | 'carnivore' | 'omnivore' | 'insectivore' | 'piscivore' | 'filter feeder' | 'detritivore' | 'decomposer' | 'producer' | 'nectarivore' | 'frugivore' | 'scavenger' | 'parasite' | 'carnivorous plant' | 'none';

export interface SpeciesInfo {
  scientific?: string;
  kingdom?: 'Animalia' | 'Plantae' | 'Fungi' | 'Chromista' | 'Protista' | 'Bacteria';
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  diet?: Diet;
  habitat?: string;
  status?: string;
  fact?: string;
  size?: string;
  /** food tags or asset ids this organism eats */
  eats?: string[];
  /** what this organism counts as when something eats it */
  tags?: string[];
  blurb?: string;
}

export interface AssetDef {
  id: string;
  name: string;
  emoji: string;
  category: Category;
  group: string;
  /** other words to find it by */
  words?: string;
  family: Family;
  path: string;
  params: Record<string, unknown>;
  hidden?: string[];
  loco: Locomotion;
  /** the habitats it lives in */
  biomes: string[];
  /** the habitats whose libraries offer it although it is not one of their wild species: a breed, another form of a species, an animal
   *  of the last ice age, or one from a place that none of the habitats shows */
  home?: string[];
  /** the asset it is a breed or another form of: it eats, hunts and is hunted as that one */
  formOf?: string;
  /** a land animal that goes into deep water too */
  wades?: boolean;
  info: SpeciesInfo;
  /** yaw (radians) that turns the raw model to face +Z */
  yaw?: number;
  /** default height above the ground (flyers, and what hangs on a wall or from a ceiling) or below the water surface (swimmers) */
  lift?: number;
  /** where it belongs when that is not simply the ground: on `top` of something such as a table, against a `wall` (its back is at
   *  z = 0), or hanging from a `ceiling` */
  rests?: 'top' | 'wall' | 'ceiling';
  /** it leads over water (a bridge, a jetty): how far above the water its foot stays at least (m); 0 stands on the water's level */
  spans?: number;
  /** … and it leads out from the shore, where its near end (+z) is, instead of from bank to bank */
  shore?: boolean;
  /** real-world body length (m) used for the exhibit-scale magnification */
  realLength?: number;
  /** explicit display scale, overrides the exhibit formula */
  scale?: number;
  /** where an aquatic thing lives */
  water?: 'surface' | 'column' | 'bed';
  /** how far the wind moves it, or on the bed of the sea the swell (1: as far as its height allows). Plants move unless this is 0, other things only where it is given. */
  sway?: number;
  /** bent by the wind that mostly blows: planted, all of its kind stand the same way */
  windswept?: boolean;
  /** a coral: heat turns it white (see core/sea.ts) */
  bleaches?: boolean;
  /** habitat tile usable as the diorama base */
  base?: boolean;
  heavy?: boolean;
  /** it carries weapons: an app for schools leaves it out of its library */
  armed?: boolean;
  /** remove the asset's own water meshes (it floats in the diorama's water instead) */
  stripWater?: boolean;
  /** natural cruising speed in m/s (a rigged mammal without one goes by its own walk) */
  speed?: number;
  /** it runs on rails, and nowhere else */
  rail?: boolean;
  living?: boolean;
  /** rebuilt when the diorama's season changes (blossom, autumn colour, bare winters) */
  seasonal?: boolean;
  /** typical adult mass (kg), for who can catch whom in the food web */
  mass?: number;
  /** the terms an added model is used on, and who made it */
  licence?: string;
  by?: string;
}

