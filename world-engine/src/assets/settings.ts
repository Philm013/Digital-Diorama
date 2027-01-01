import { getSchema, moduleOf } from './builder.ts';
import type { ParamSpec } from './modules.ts';
import type { AssetDef } from './types.ts';

/** a setting of a piece of the library, as an app offers it */
export interface Setting {
  key: string;
  label: string;
  spec: ParamSpec;
  /** the heading it goes under: '' for the first ones, one the model gives, JOINTS or COLOURS */
  group: string;
  value: unknown;
  /** what it is when nobody has changed it */
  usual: unknown;
}

/** what the engine sets by itself (how finely a model is made), what only a program needs, and what shows nothing where a model stands in a world */
const TECHNICAL = new Set([
  'mergeForProduction', 'detail', 'detailLevel', 'leafDetailLevel', 'needleDetailLevel', 'rigMode', 'pose', 'posePhase', '__animal', 'advancedColorOverrides',
  'diorama', 'waterPatch', 'seaWater', 'chainEnds', 'flowOffset', 'hide', 'showGround', 'base', 'tank',
]);
export const JOINTS = 'Moving parts', COLOURS = 'Colours';

/** a name out of a program as it is written on a page: 'nordic-timber' Nordic timber, 'peakAutumn' Peak autumn, 'Colorway' Colours */
export const inWords = (text: string) => text.replace(/^Colou?rway$/i, 'Colours').replace(/\b([Cc])olor/g, '$1olour').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([a-z])[-_](?=[a-z])/g, '$1 ')
  .replace(/ ([A-Z])(?=[a-z]+\b)/g, (_, c: string) => ` ${c.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase());

/** a colour as '#rrggbb', whichever way a model writes it */
const hex = (c: unknown) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : typeof c === 'string' ? c : undefined);

/**
 * The settings of a piece that do something together with `params` (its settings that differ from the library's), in
 * the order an app shows them: how it is made, its joints, its colours. A change of one can bring others. `worn` is
 * what the built model says of its colours (`raw.userData.zones`), which can come from its species.
 */
export async function getSettings(def: AssetDef, params: Record<string, unknown> = {}, worn?: Record<string, unknown>): Promise<Setting[]> {
  const values = { ...def.params, ...params }, mod = await moduleOf(def), schema = await getSchema(def, params), useful = mod?.getRelevantParams?.(values), relevant = useful && new Set(Array.isArray(useful) ? useful : Object.keys(useful));
  const colours = (mod?.COLORWAYS as Record<string, Record<string, unknown>> | undefined)?.[String(values.colorway ?? schema.colorway?.default)];
  const all = Object.entries(schema).filter(([key, spec]) => spec?.type && !TECHNICAL.has(key) && !def.hidden?.includes(key) && (!relevant || relevant.has(key) || !(key in (mod?.params ?? {})))).map(([key, spec]): Setting => {
    const changed = params[key] !== undefined, colour = spec.type === 'color';
    const usual = def.params[key] ?? (colour ? (!changed && hex(worn?.[key])) || hex(colours?.[key]) : undefined) ?? spec.default;
    return { key, spec, label: inWords(spec.label ?? key), group: spec.group ? inWords(spec.group) : colour ? COLOURS : '', value: changed ? params[key] : usual, usual };
  });
  const groups = [...new Set(all.map((s) => s.group))], rank = (g: string) => (g === '' ? 0 : g === JOINTS ? 2 : all.every((s) => s.group !== g || s.spec.type === 'color') ? 3 : 1);
  return all.sort((a, b) => rank(a.group) - rank(b.group) || groups.indexOf(a.group) - groups.indexOf(b.group));
}

const plain = (text: unknown) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '');

/** A value that somebody wrote down for a setting, as the setting takes it (`note`: what was made of it), or the `problem` with it in words. */
export function fitSetting({ key, spec }: Setting, given: unknown): { value?: unknown; note?: string; problem?: string } {
  switch (spec.type) {
    case 'range': {
      const { min = -Infinity, max = Infinity, unit = '' } = spec, wanted = typeof given === 'string' ? parseFloat(given) : given, range = `${key} goes from ${min} to ${max}${unit && ` ${unit}`}`;
      if (typeof wanted !== 'number' || !Number.isFinite(wanted)) return { problem: range };
      const value = Math.min(max, Math.max(min, wanted));
      return value === wanted ? { value } : { value, note: `${range}, so it is ${value}` };
    }
    case 'choice': {
      const value = spec.options?.find((o) => o === given) ?? spec.options?.find((o) => plain(o) === plain(given));
      return value === undefined ? { problem: `${key} is one of ${spec.options?.join(', ')}` } : { value };
    }
    case 'toggle': return typeof given === 'boolean' ? { value: given } : { problem: `${key} is true or false` };
    case 'color': return /^#[0-9a-f]{6}$/i.test(String(given)) ? { value: String(given).toLowerCase() } : { problem: `${key} is a colour as #rrggbb` };
    default: return given === null || typeof given === 'object' ? { problem: `${key} is a text` } : { value: String(given).slice(0, 200) };
  }
}

/**
 * The settings of a piece with some changed by somebody who wrote them down: `wanted` is { a setting's key or label: its
 * value, or null for what it is in the library }. Gives the params that differ from the library's, what was made of a
 * value (`notes`), and what could not be done, in words (`problems`).
 */
export async function changeSettings(def: AssetDef, params: Record<string, unknown> | undefined, wanted: Record<string, unknown>): Promise<{ params: Record<string, unknown>; notes: string[]; problems: string[] }> {
  const now = { ...params }, notes: string[] = [], problems: string[] = [];
  for (let left = Object.entries(wanted); left.length;) {
    const all = await getSettings(def, now), of = (name: string) => all.find((s) => s.key === name) ?? all.find((s) => plain(s.key) === plain(name) || plain(s.label) === plain(name)), rest = left.filter(([name]) => !of(name));
    for (const [name, given] of left) {
      const setting = of(name);
      if (!setting) continue;
      const { value = setting.usual, note, problem } = given === null ? {} : fitSetting(setting, given);
      if (note) notes.push(note);
      if (problem) problems.push(problem);
      else if (value === setting.usual) delete now[setting.key];
      else now[setting.key] = value;
    }
    // (one that was changed can bring others: the plan of a building has its own)
    if (rest.length === left.length) { problems.push(...rest.map(([name]) => `${def.name} has no setting "${name}". It has ${all.map((s) => s.key).join(', ') || 'none'}`)); break; }
    left = rest;
  }
  return { params: now, notes, problems };
}
