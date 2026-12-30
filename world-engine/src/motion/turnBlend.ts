/**
 * How a walk is blended with its turning clips (the mammal rig's turnL / turnR, curlL / curlR and arcL / arcR, which turn
 * as far a cycle going 0, ½ and 1 stride forward, all timed like the walk and played in step) so the feet stay planted at
 * any pace and on any curve. `v` is the pace in strides a second and `w` the rate of turn in the clips' turns a second.
 * The clips cycle at whichever rate is higher. If the pace is, the walk blends with the arc (both go a stride a cycle and
 * differ only in how far they turn); otherwise the clips that turn a whole turn a cycle blend, the two going nearest the
 * share of a stride needed. Returns the cycle rate (per second) and each clip's share of the blend; the shares sum to 1.
 */
export function turnWeights(v: number, w: number) {
  const rate = Math.max(v, w, 1e-6), out = { rate, walk: 0, arc: 0, curl: 0, turn: 0 };
  if (v >= w) { out.arc = w / rate; out.walk = 1 - out.arc; return out; }
  const f = v / rate;
  if (f >= 0.5) { out.arc = (f - 0.5) * 2; out.curl = 1 - out.arc; } else { out.curl = f * 2; out.turn = 1 - out.curl; }
  return out;
}
