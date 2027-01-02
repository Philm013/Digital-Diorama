import type { Order } from './library.mjs';
export const WEATHER: (keyof NonNullable<Order['weather']>)[];
/** the least, the most, and what leaves it as it is */
export const ADJUST: Record<keyof NonNullable<Order['adjust']>, [number, number, number]>;
export function tidyOrder(make?: Order | null): Order | null;
