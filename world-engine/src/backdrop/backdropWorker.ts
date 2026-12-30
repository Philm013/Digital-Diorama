/// <reference lib="webworker" />
// Paints backdrops off the main thread: a repaint (a new season, snow, a student's changes) takes a few hundred
// milliseconds, which would otherwise stall the diorama.
import { paintBackdrop, type PaintJob } from './backdropPainter.ts';

self.onmessage = (e: MessageEvent<PaintJob>) => {
  const res = paintBackdrop(e.data);
  const buffers: ArrayBuffer[] = [res.clouds.buffer as ArrayBuffer];
  for (const b of res.bands) buffers.push(b.color.buffer as ArrayBuffer, b.relief.buffer as ArrayBuffer);
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(res, buffers);
};
