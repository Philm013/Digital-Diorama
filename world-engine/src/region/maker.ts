import type { Region, RegionPlan } from './types.ts';
import type { Review } from './review.ts';

export interface RegionMap { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }
export interface Ask { id: number; plan: RegionPlan; preview: boolean; /** pixels across the map (0: none) */ map: number }
export interface Made { region: Region; review: Review; map: RegionMap | null }
export type Answer = { id: number } & ({ what: string; share: number } | Made | { error: string });

interface Job { ask: Ask; say?: (what: string, share: number) => void; done: (m: Made | null) => void; fail: (e: Error) => void }

/**
 * Makes regions on a thread of its own. Only the newest request counts: while a plan is being changed, the ones before it
 * are given up (their promise gives null), so the map follows the hand that moves a slider.
 */
export class RegionMaker {
  private worker: Worker | null = null;
  private running: Job | null = null;
  private waiting: Job | null = null;
  private last = 0;

  /** a quick look at a plan: its map, and what the review says */
  preview(plan: RegionPlan, map = 640) { return this.ask({ plan, preview: true, map }); }
  /** the whole region */
  make(plan: RegionPlan, say?: (what: string, share: number) => void, map = 0) { return this.ask({ plan, preview: false, map }, say); }

  private ask(what: Omit<Ask, 'id'>, say?: Job['say']): Promise<Made | null> {
    return new Promise((done, fail) => {
      this.waiting?.done(null);
      this.waiting = { ask: { ...what, id: ++this.last }, say, done, fail };
      // a whole region is not waited for by the next look at a plan, nor the other way round
      if (this.running && this.running.ask.preview !== what.preview) { this.running.done(null); this.stop(); }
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
    // (a look that has been overtaken by a newer one is still worth showing: it is closer than what is on the screen)
    else job.done(m);
    this.next();
  }

  private stop() { this.worker?.terminate(); this.worker = null; this.running = null; }
  dispose() { this.waiting?.done(null); this.running?.done(null); this.waiting = null; this.stop(); }
}
