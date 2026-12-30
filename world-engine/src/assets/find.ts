import { CATALOG, CATEGORY_META } from './catalog.ts';
import type { AssetDef, Category } from './types.ts';

/** everyday words for things that the library calls something else */
const ALSO: Record<string, string> = {
  airplane: 'aircraft', aeroplane: 'aircraft', plane: 'aircraft', lorry: 'truck', ship: 'boat', automobile: 'car', street: 'road', light: 'lamp', streetlight: 'lamp',
  bunny: 'rabbit', puppy: 'dog', kitten: 'cat', hen: 'chicken rooster', toadstool: 'mushroom', bush: 'shrub', boulder: 'rock', jungle: 'rainforest', swamp: 'marsh wetland', ocean: 'sea', beach: 'shore',
  couch: 'sofa', seat: 'chair bench stool', store: 'shop', skyscraper: 'office', kids: 'playground', children: 'playground',
};

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const wordsOf = (text: string | undefined) => plain(text ?? '').split(/[^a-z0-9]+/).filter(Boolean);
/** a word and what it may be the plural of: wolves, the wolf; berries, the berry */
function singular(word: string): string[] {
  if (word.length < 4 || !word.endsWith('s') || word.endsWith('ss')) return [word];
  const cut = (n: number, end = '') => word.slice(0, -n) + end;
  return [word, cut(1), ...(word.endsWith('es') ? [cut(2)] : []), ...(word.endsWith('ies') ? [cut(3, 'y')] : []), ...(word.endsWith('ves') ? [cut(3, 'f'), cut(3, 'fe')] : [])];
}
/** a word as it was asked for, and as it may stand in the library */
const formsOf = (word: string): string[] => [...new Set(singular(word).flatMap((w) => [w, ...(ALSO[w]?.split(' ') ?? [])]))];

/** what an entry is found by: words, worth more where they say what the thing is and less where they only tell about it, each with what it may be the plural of (and those of a name that some write as one: lamppost) */
interface Entry { name: string; last: string[]; fields: [worth: number, words: string[][]][] }
let entries: Map<AssetDef, Entry> | null = null;
function entryOf(def: AssetDef): Entry {
  entries ??= new Map();
  let e = entries.get(def);
  if (!e) {
    const { info: i } = def, name = wordsOf(def.name), of = (text: string | undefined) => wordsOf(text).map(singular);
    e = {
      name: name.join(' '), last: singular(name[name.length - 1] ?? ''),
      fields: [
        [10, [...name.map(singular), ...name.slice(1).map((w, k) => [name[k] + w])]], [6, of(def.words)], [5, of(def.id.split('/')[1])], [4, of(def.group)],
        [3, of([i.scientific, i.family, i.order, i.class, i.phylum, i.kingdom].join(' '))], [2, of(`${CATEGORY_META[def.category].label} ${def.biomes.join(' ')} ${def.home?.join(' ') ?? ''}`)], [1, of(`${i.habitat ?? ''} ${i.fact ?? ''} ${i.blurb ?? ''}`)],
      ],
    };
    entries.set(def, e);
  }
  return e;
}
/**
 * How well a word fits an entry (0: not at all). The last word of a name says what the thing is (a cat tower is a tower),
 * so it counts most; a whole word counts more than the beginning of one, and that more than the end of one (a
 * greenhouse).
 */
function fit(e: Entry, forms: string[]): number {
  let best = forms.some((f) => e.last.includes(f)) ? 50 : 0;
  for (const [worth, words] of e.fields) {
    if (worth * 4 <= best) break;
    for (const w of words) for (const f of forms) {
      const how = w.includes(f) ? 4 : worth > 2 && w[0].startsWith(f) ? 1.5 : worth > 9 && f.length > 3 && w.some((x) => x.endsWith(f)) ? 1 : 0;
      if (how * worth > best) best = how * worth;
    }
  }
  return best;
}

/**
 * Looks things up in the library: every one of the words has to be found in an entry's name, its other words, its
 * heading, its kinship, its habitats or what is told about it, and what fits best comes first. When nothing has them all,
 * what the last of them says will do: a 'dark wood chair' is a chair. Without words, everything of the category (or of
 * the heading, or of the habitat) in the order of its shelf. `among`: only these.
 */
export function findAssets(words = '', { category, group, biome, among = CATALOG, limit = Infinity }: { category?: Category; group?: string; biome?: string; among?: readonly AssetDef[]; limit?: number } = {}): AssetDef[] {
  const want = wordsOf(words), ask = want.join(' '), forms = want.map(formsOf);
  let hits: { def: AssetDef; score: number; found: number; i: number }[] = [];
  among.forEach((def, i) => {
    if ((category && def.category !== category) || (group && def.group !== group) || (biome && !def.biomes.includes(biome) && !def.home?.includes(biome))) return;
    const e = entryOf(def);
    let score = want.length && e.name === ask ? 60 : want.length > 1 && ` ${e.name} `.includes(` ${ask} `) ? 20 : 0;
    let found = 0, last = 0;
    for (const f of forms) { last = fit(e, f); score += last; if (last) found++; }
    // (of two that fit alike, the one with the shorter name is the plainer thing)
    if (found === want.length || last) hits.push({ def, score: want.length ? score - e.name.length * 0.05 : 0, found, i });
  });
  const most = hits.reduce((m, h) => Math.max(m, h.found), 0);
  hits = hits.filter((h) => h.found === most);
  return hits.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map((h) => h.def);
}
