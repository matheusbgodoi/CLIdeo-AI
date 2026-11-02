// walkthrough.js — one schedule for a product walkthrough built from REAL captured app states, shared by every view
// that shows the app (a flat browser card, a device screen texture), so all of them show the same state at time t.
//
//   const W = Walkthrough(states);             // states: [{index, scrollY, boxes:{name:{x,y,width,height}}, tall:{file,width,height}}]
//   W.state(t, n)                              // from t on, state n is on screen (crossfades ~0.12 s)
//   W.cursor(t, n, 'save_button', true)        // cursor arrives at that box (of state n) at t; true = click
//   W.crop(t, cx, cy, width, dur)              // camera inside the page: centre + width in CSS px of the tall image
//   W.step(t, 'Keyword')                       // step row label becomes active at t
//   const K = W.done();                        // {S, C, CROP, steps, boxT, byN, stateAt(t), cropAt(t, ease)}
//
// Coordinates: CSS px of the state's *_tall image (tall y = viewport y + scrollY). Pure functions of t.
export function Walkthrough(states) {
  const byN = n => states.find(s => s.index === n);
  const S = [], C = [], CROP = [], steps = [];
  const boxT = (n, k) => { const s = byN(n), b = s && s.boxes && s.boxes[k]; return b ? [b.x + b.width / 2, b.y + b.height / 2 + (s.scrollY || 0)] : null; };
  return {
    state(t, n) { S.push([t, n]); return this; },
    cursor(t, n, box, click = false) { C.push([t, n, box, click]); return this; },
    crop(t, cx, cy, w, dur = .7) { CROP.push([t, cx, cy, w, dur]); return this; },
    step(t, label) { steps.push({ t, label }); return this; },
    done({ minStateGap = .04, minCursorGap = .08 } = {}) {
      S.sort((a, b) => a[0] - b[0]); C.sort((a, b) => a[0] - b[0]); CROP.sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < S.length; i++) S[i][0] = Math.max(S[i][0], S[i - 1][0] + minStateGap);   // never step back
      for (let i = 1; i < C.length; i++) C[i][0] = Math.max(C[i][0], C[i - 1][0] + minCursorGap);
      return { S, C, CROP, steps, boxT, byN, stateAt: t => stateAt(S, t), cropAt: (t, ease) => cropAt(CROP, t, ease) };
    } };
}
// [current n, previous n, time it became current]
export function stateAt(S, t) { let i = 0; for (let j = 0; j < S.length; j++) if (S[j][0] <= t) i = j; return [S[i][1], i > 0 ? S[i - 1][1] : S[i][1], S[i][0]]; }
// eased pans between crops (width interpolated in log space so zooms feel even)
export function cropAt(CROP, t, ease = x => x) {
  let cur = CROP[0].slice(1, 4);
  for (const [t0, cx, cy, w, d] of CROP) { if (t < t0) break; const k = d > 0 ? ease(Math.min(1, (t - t0) / d)) : 1;
    cur = [cur[0] + (cx - cur[0]) * k, cur[1] + (cy - cur[1]) * k, Math.exp(Math.log(cur[2]) + (Math.log(w) - Math.log(cur[2])) * k)]; }
  return cur;
}
