const FRAMES = 45, SLOW = 1 / 32, FAST = 1 / 55, COARSEST = 0.75, STEP = 0.25;

/** Keeps a picture moving on a device that is too slow for it: with fewer pixels first and, where that is not enough, by simpler means. */
export class Pace {
  private took = 0;
  private frames = 0;
  private slow = 0;
  /**
   * Another frame took `dt` seconds, with `ratio` pixels for each of the page's. Gives the ratio to go on with, up to
   * `most`. `simpler` is called when even the coarsest picture has come too slowly for a while, and says whether there
   * was anything it could leave out; without it that time does not count (something is being loaded).
   */
  step(dt: number, ratio: number, most: number, simpler?: () => boolean): number {
    this.took += dt;
    if (++this.frames < FRAMES) return ratio;
    const mean = this.took / this.frames;
    this.took = this.frames = 0;
    this.slow = simpler && mean > SLOW && ratio <= COARSEST ? this.slow + 1 : 0;
    if (this.slow > 2) { this.slow = 0; return simpler!() ? Math.min(most, 1) : ratio; }
    if (mean > SLOW) return ratio > COARSEST ? Math.max(COARSEST, ratio - STEP) : ratio;
    return mean < FAST ? Math.min(most, ratio + STEP) : ratio;
  }
}
