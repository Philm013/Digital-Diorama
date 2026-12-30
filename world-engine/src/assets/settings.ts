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
  const values = { ...def.params, ...params }, mod = await moduleOf(def), schema = await getSchema(def, params), relevant = mod?.getRelevantParams?.(values);
  const colours = (mod?.COLORWAYS as Record<string, Record<string, unknown>> | undefined)?.[String(values.colorway ?? schema.colorway?.default)];
  const all = Object.entries(schema).filter(([key, spec]) => spec?.type && !TECHNICAL.has(key) && !def.hidden?.includes(key) && (!relevant || key in relevant)).map(([key, spec]): Setting => {
    const changed = params[key] !== undefined, colour = spec.type === 'color';
    const usual = def.params[key] ?? (colour ? (!changed && hex(worn?.[key])) || hex(colours?.[key]) : undefined) ?? spec.default;
    return { key, spec, label: inWords(spec.label ?? key), group: spec.group ? inWords(spec.group) : colour ? COLOURS : '', value: changed ? params[key] : usual, usual };
  });
  const groups = [...new Set(all.map((s) => s.group))], rank = (g: string) => (g === '' ? 0 : g === JOINTS ? 2 : all.every((s) => s.group !== g || s.spec.type === 'color') ? 3 : 1);
  return all.sort((a, b) => rank(a.group) - rank(b.group) || groups.indexOf(a.group) - groups.indexOf(b.group));
}
