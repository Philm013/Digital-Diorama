import type { Region, RegionPlan } from './types.ts';
import type { Review } from './review.ts';

export interface RegionMap { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }
/** a plan to make, or a region to look over as it stands */
export type Ask = { id: number; /** pixels across the map (0: none) */ map: number } & ({ plan: RegionPlan } | { region: Region });
export interface Made { region: Region; review: Review; map: RegionMap | null }
export type Answer = { id: number } & ({ what: string; share: number } | Made | { error: string });

interface Job { ask: Ask; say?: (what: string, share: number) => void; done: (m: Made | null) => void; fail: (e: Error) => void }

/**
 * Makes regions on a thread of its own, each with its map. Only the newest request counts: while a plan is being changed,
 * those that wait behind the one at work are given up (their promise gives null), so the map follows the hand that moves
 * a slider. What a map shows is the finished region: whoever likes it can have it at once.
 */
export class RegionMaker {
  private worker: Worker | null = null;
  private running: Job | null = null;
  private waiting: Job | null = null;
  private last = 0;

  /** the region of a plan, what the review says about it, and its map (`map` pixels across; 0: none) */
  make(plan: RegionPlan, say?: (what: string, share: number) => void, map = 640): Promise<Made | null> { return this.ask({ plan, map, id: ++this.last }, say); }

  /** a region that is there already, perhaps changed by hand (`regionNow`): what the review says about it as it stands, and its map */
  look(region: Region, map = 640): Promise<Made | null> { return this.ask({ region, map, id: ++this.last }); }

  private ask(ask: Ask, say?: Job['say']): Promise<Made | null> {
    return new Promise((done, fail) => {
      this.waiting?.done(null);
      this.waiting = { ask, say, done, fail };
      this.next();
    });
  }

  private next() {
    if (this.running || !this.waiting) return;
    const job = (this.running = this.waiting);
    this.waiting = null;
    if (!this.worker) {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<Answer>) => this.hear(data);
      this.worker.onerror = (e) => { const j = this.running; this.stop(); j?.fail(new Error(e.message || 'The region could not be made')); this.next(); };
    }
    this.worker.postMessage(job.ask);
  }

  private hear(m: Answer) {
    const job = this.running;
    if (!job || m.id !== job.ask.id) return;
    if ('what' in m) { job.say?.(m.what, m.share); return; }
    this.running = null;
    if ('error' in m) job.fail(new Error(m.error));
    // (one that has been overtaken by a newer plan is still worth showing: it is closer than what is on the screen)
    else job.done(m);
    this.next();
  }

  private stop() { this.worker?.terminate(); this.worker = null; this.running = null; }
  dispose() { this.waiting?.done(null); this.running?.done(null); this.waiting = null; this.stop(); }
}
