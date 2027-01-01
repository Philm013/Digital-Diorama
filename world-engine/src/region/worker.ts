import { drawMap } from './map.ts';
import { makeRegion, type KeptLand } from './make.ts';
import { reviewRegion } from './review.ts';
import type { Ask, Answer } from './maker.ts';

// The thread a region is made and looked over on, so that the page stays alive meanwhile (see maker.ts).
const post = (m: Answer, move: Transferable[] = []) => (self as unknown as { postMessage(m: Answer, move: Transferable[]): void }).postMessage(m, move);

const kept: Partial<KeptLand> = {};
self.onmessage = ({ data }: MessageEvent<Ask>) => {
  const { id, map } = data;
  try {
    const region = 'region' in data ? data.region : makeRegion(data.plan, { kept, say: (what, share) => post({ id, what, share }) }).region;
    const picture = map ? drawMap(region, map) : null;
    post({ id, region, review: reviewRegion(region), map: picture }, picture ? [picture.data.buffer] : []);
  } catch (e) { post({ id, error: String((e as Error)?.message ?? e) }); }
};
