import { MADE } from './made.mjs';
import { tidyOrder } from './orders.mjs';
import { PHOTOGRAPHS } from './photographs.mjs';

/**
 * Every material there is: real surfaces that were photographed (photographs.mjs), then the generated ones (made.mjs),
 * whose pictures are worked out from a handful of settings. They are used alike. A generated one (`made`) can also be
 * ordered otherwise than the library has it: other colours, another bond, mossier, wet.
 */
export const MATERIALS = [...PHOTOGRAPHS, ...MADE.map((m) => Object.assign(m, { made: true }))];
/** A material's number, by its id: its place in the list, counted from 1 (0 is none at all). Numbers hold for one run, ids for good. */
export const NUMBER = Object.fromEntries(MATERIALS.map((m, i) => [m.id, i + 1]));

/* ------------------------------------------------------------------ orders */
/** How many numbers there are: the library's and, after them, those of materials ordered otherwise (the table that the shaders read is so wide). */
export const NUMBERS = 2048;
const FIRST = MATERIALS.length + 1, orders = new Map(), slots = [], retired = new Set();
/** The row of a material by its number: that of the library, or of an order, which has its `order` beside what the library says. */
export const rowOf = (number) => (number < FIRST ? MATERIALS[number - 1] : slots[number - FIRST]?.row);
/**
 * The number of a material as `make` orders it (make.mjs says what can be ordered); the same order has the same number.
 * Photographs can only be had as they are. Who shows one says so (`hold`) and when it does so no longer (`drop`): its number then goes to
 * another once there are none left.
 */
export function numberOf(id, make) {
  const number = NUMBER[id], base = MATERIALS[number - 1], order = base?.made ? tidyOrder(make) : null;
  if (!order) return number;
  const key = `${base.id} ${JSON.stringify(order)}`;
  let o = orders.get(key);
  if (!o) {
    let at = slots.length;
    if (at + FIRST >= NUMBERS) { const old = [...orders.values()].find((v) => !v.held) ?? orders.values().next().value; orders.delete(old.key); at = old.number - FIRST; for (const f of retired) f(old.number); }
    o = slots[at] = { key, number: at + FIRST, held: 0, row: { ...base, order, size: base.size * (order.span ?? 1), shift: undefined } };
  } else orders.delete(key);
  orders.set(key, o);   // (the one asked for last is the last to go)
  return o.number;
}
export const hold = (number) => { const o = slots[number - FIRST]; if (o) o.held++; };
export const drop = (number) => { const o = slots[number - FIRST]; if (o?.held) o.held--; };
/** What was measured of an ordered material once it was made goes into its row. */
export const learn = (number, info) => { const o = slots[number - FIRST]; if (o && info) Object.assign(o.row, info); };
/** whether anything shows it: what the library has always counts as shown */
export const held = (number) => number < FIRST || !!slots[number - FIRST]?.held;
/** Calls back when a number goes to another material. */
export const onRetired = (fn) => { retired.add(fn); return () => retired.delete(fn); };
