/*
 * Every building there is a plan for. A plan is { name, summary, set, plan(add, o), afloat }: `set` holds the settings of its
 * own, `plan` calls add(part, params, x, y, z, ry) for each part (its front faces +Z, the ground is y = 0, sizes are metres),
 * and `afloat` marks one that needs no footings in the ground.
 *
 * License: MIT.
 */
import { COAST } from './coast.mjs';
import { FARM } from './farm.mjs';
import { GARDEN } from './garden.mjs';
import { HISTORIC } from './historic.mjs';
import { HOMES } from './homes.mjs';
import { SACRED } from './sacred.mjs';
import { TOWN } from './town.mjs';
import { WILD } from './wild.mjs';
import { WORK } from './work.mjs';

export const PLANS = { ...HOMES, ...FARM, ...TOWN, ...SACRED, ...HISTORIC, ...WORK, ...COAST, ...WILD, ...GARDEN };
