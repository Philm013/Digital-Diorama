import { CATALOG } from 'world-engine/assets/catalog';

/** what this app's library offers: all of the engine's assets but those that carry weapons, as it is an app for schools */
export const LIBRARY = CATALOG.filter((d) => !d.armed);
