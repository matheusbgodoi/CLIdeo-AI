// appcard.js — a product walkthrough as a clean, flat browser card: the REAL captured app states (*_tall.png) cropped
// and panned like a camera, a macOS cursor on the real element boxes, a click ring, and a step row with one progress
// line. It lifts off a device screen (srcRect) and returns to it. Pure function of t: `await card.seek(t, srcRect)`.
// K comes from Walkthrough(...).done() (walkthrough.js); K.tIn / K.tOut set when the card is on screen.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const bez = (x1, y1, x2, y2) => t => { if (t <= 0) return 0; if (t >= 1) return 1; let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, x = 3 * m * (1 - m) ** 2 * x1 + 3 * m * m * (1 - m) * x2 + m ** 3; if (x < t) lo = m; else hi = m; }
  const m = (lo + hi) / 2; return 3 * m * (1 - m) ** 2 * y1 + 3 * m * m * (1 - m) * y2 + m ** 3; };
export const easeOut = bez(.23, 1, .32, 1), easeInOut = bez(.77, 0, .175, 1);
const NS = 'http://www.w3.org/2000/svg';

import { stateAt, cropAt } from './walkthrough.js';

export function AppCard(host, { DIR, ST, K, rect, chips, fs = 30, cover = 1, url = 'app.example.com', accent = '#e86e2c', ink = '#1c140d', font = 'system-ui' }) {
  const byN = n => ST.find(s => s.index === n);
  const tallOf = n => { const s = byN(n); return { file: DIR + s.tall.file, w: s.tall.width, h: s.tall.height }; };
  const root = document.createElement('div'); root.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; host.appendChild(root);
  const card = document.createElement('div');
  card.style.cssText = `position:absolute;left:0;top:0;width:${rect.w}px;height:${rect.h}px;border-radius:26px;overflow:hidden;background:#fff;
    box-shadow:0 1px 0 rgba(40,20,8,.06),0 40px 80px -30px rgba(40,20,8,.35),0 12px 28px -14px rgba(40,20,8,.22);transform-origin:0 0;will-change:transform,opacity`;
  card.dataset.role = 'focal'; card.dataset.nocheck = 1; root.appendChild(card);
  const BAR = 52;
  const bar = document.createElement('div');
  bar.style.cssText = `position:absolute;left:0;top:0;right:0;height:${BAR}px;background:#f6f3ef;border-bottom:1px solid rgba(40,20,8,.08);display:flex;align-items:center;padding:0 20px;gap:9px`;
  bar.innerHTML = ['#ff5f57', '#febc2e', '#28c840'].map(c => `<i style="width:13px;height:13px;border-radius:50%;background:${c};display:block"></i>`).join('') +
    `<div style="position:absolute;left:50%;transform:translateX(-50%);height:30px;padding:0 18px;border-radius:9px;background:#ebe6e0;display:flex;align-items:center;gap:8px;
      font:500 16px/1 ${font};color:#3a3530;letter-spacing:-.01em;white-space:nowrap">
      <svg width="11" height="13" viewBox="0 0 10 12"><rect x="1" y="5" width="8" height="6.4" rx="1.4" fill="#6f6a65"/><path d="M2.8 5V3.6a2.2 2.2 0 0 1 4.4 0V5" stroke="#6f6a65" stroke-width="1.3" fill="none"/></svg>
      ${url}</div>`;
  card.appendChild(bar);
  const vp = document.createElement('div'); const VW = rect.w, VH = rect.h - BAR;
  vp.style.cssText = `position:absolute;left:0;top:${BAR}px;width:${VW}px;height:${VH}px;overflow:hidden;background:#fbf7f3`; card.appendChild(vp);
  const A = new Image(), B = new Image();
  for (const im of [A, B]) { im.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform,opacity'; vp.appendChild(im); }
  const cur = document.createElementNS(NS, 'svg'); cur.setAttribute('viewBox', '0 0 24 32'); cur.setAttribute('width', 30); cur.setAttribute('height', 40);
  cur.innerHTML = '<path d="M2 2v24l6-5.6 4.1 9.3 3.9-1.7-4-9H20L2 2Z" fill="#111" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>';
  cur.style.cssText = 'position:absolute;left:0;top:0;transform-origin:3px 3px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.3));z-index:3'; vp.appendChild(cur);
  const ring = document.createElement('div');
  ring.style.cssText = `position:absolute;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:3px solid ${accent};z-index:2;opacity:0`; vp.appendChild(ring);

  // step row + one progress line
  const row = document.createElement('div'); row.style.cssText = `position:absolute;left:0;top:0;display:flex;gap:${fs * .5}px;align-items:center`; root.appendChild(row);
  row.dataset.block = 1;
  const chipEls = K.steps.map((s, i) => { const c = document.createElement('div');
    c.style.cssText = `font:500 ${fs}px/1 ${font};letter-spacing:-.01em;padding:${fs * .42}px ${fs * .68}px;border-radius:999px;white-space:nowrap;
      display:flex;align-items:center;gap:${fs * .3}px;transition:none`;
    c.innerHTML = `<b style="font:600 ${fs * .7}px/1 Sora,system-ui;opacity:.75">${i + 1}</b>${s.label}`; row.appendChild(c); return c; });
  const line = document.createElementNS(NS, 'svg'); line.style.cssText = 'position:absolute;left:0;top:0;overflow:visible'; line.setAttribute('width', 1); line.setAttribute('height', 1);
  line.innerHTML = `<line stroke="rgba(0,0,0,.12)" stroke-width="3" stroke-linecap="round"/><line stroke="${accent}" stroke-width="3" stroke-linecap="round"/><circle r="6" fill="${accent}"/>`;
  root.appendChild(line);
  const [trk, prg, dot] = line.children;

  const imgCache = new Map();
  const pre = n => { if (imgCache.has(n)) return imgCache.get(n); const im = new Image(); im.src = tallOf(n).file; const p = im.decode().then(() => im).catch(() => im); imgCache.set(n, p); return p; };
  K.S.forEach(([, n]) => pre(n));

  return {
    async seek(t, src /* {x,y,w,h} laptop screen bbox in frame px */) {
      const t0 = K.tIn, t1 = K.tOut, vis = t >= t0 - .02 && t <= t1 + .75;
      root.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return;
      // ---- lift off the screen / return to it (uniform scale, aspect differences hidden by the opacity ramps)
      const kin = easeOut(seg(t, t0, t0 + .8)), kout = easeInOut(seg(t, t1, t1 + .65));
      const k = kin * (1 - kout);
      const s0 = src.w / rect.w, sx = lerp(s0, 1, k);
      const cx = lerp(src.x + src.w / 2, rect.x + rect.w / 2, k), cy = lerp(src.y + src.h / 2, rect.y + rect.h / 2, k);
      card.style.transform = `translate(${cx - rect.w * sx / 2}px,${cy - rect.h * sx / 2}px) scale(${sx})`;
      card.style.borderRadius = `${lerp(6, 26, k) / Math.max(sx, .2)}px`;
      card.style.opacity = clamp(seg(t, t0, t0 + .22) * (1 - seg(t, t1 + .45, t1 + .65)));
      bar.style.opacity = clamp(k * 1.4 - .2);
      // ---- content: the state's tall image under a moving crop (camera inside the page)
      const [n1, n0, ts] = stateAt(K.S, t);
      const [i0, i1] = await Promise.all([pre(n0), pre(n1)]);
      const [ccx, ccy, cw] = cropAt(K.CROP, t, easeInOut);
      // wide cards: zoom out until the crop shows (cover ×) as much page height as the vertical card does (900×628 view)
      const cwE = Math.max(cw, cw * (628 / 900) * cover * VW / VH);
      const T = tallOf(n1), sc = VW / cwE;
      const ox = clamp(VW / 2 - ccx * sc, VW - T.w * sc, 0), oy = clamp(VH / 2 - ccy * sc, VH - T.h * sc, 0);
      for (const [im, el, o] of [[i0, A, 1], [i1, B, clamp((t - ts) / .12)]]) {
        if (el.src !== im.src) el.src = im.src;
        el.style.width = (T.w * sc) + 'px'; el.style.transform = `translate(${ox}px,${oy}px)`; el.style.opacity = o; }
      // ---- cursor (eases between real element boxes, presses on clicks) + click ring
      const ev = K.C.map(([tc, n, b, click]) => [tc, K.boxT(n, b), click]).filter(e => e[1]);
      let px = null, py = null, prev = null;
      for (const [tc, [bx, by]] of ev) { if (prev === null) { px = bx + 140; py = by + 110; }
        const m = easeInOut(seg(t, tc - .42, tc - .02)); const fx = prev ? prev[0] : px, fy = prev ? prev[1] : py;
        if (t >= tc - .42) { px = lerp(fx, bx + 8, m); py = lerp(fy, by + 6, m); }
        prev = [bx + 8, by + 6]; if (t < tc) break; }
      let press = 1, rg = 0, rx = 0, ry = 0;
      for (const [tc, b, click] of ev) if (click) { const d = t - tc;
        if (d > -.06 && d < .12) press = Math.min(press, 1 - .14 * Math.sin(Math.PI * seg(d, -.06, .12)));
        if (d >= 0 && d < .55) { rg = d / .55; rx = b[0] + 8; ry = b[1] + 6; } }
      const curOn = ev.length && t > ev[0][0] - .6 && t < (K.tCursorOff ?? K.tOut) + .1;
      cur.style.transform = `translate(${ox + px * sc}px,${oy + py * sc}px) scale(${press})`; cur.style.opacity = curOn ? clamp(seg(t, ev[0][0] - .6, ev[0][0] - .4)) : 0;
      Object.assign(ring.style, { transform: `translate(${ox + rx * sc}px,${oy + ry * sc}px) scale(${.45 + .75 * easeOut(rg)})`, opacity: rg > 0 ? (1 - easeOut(rg)) * .9 : 0 });
      // ---- step row (centred on chips.cx), the active step in brand orange, one line under it
      let ai = 0; K.steps.forEach((s, i) => { if (t >= s.t) ai = i; });
      const rowIn = easeOut(seg(t, t0 + .25, t0 + .85)), rowOut = 1 - seg(t, t1, t1 + .3);
      const rw = row.offsetWidth; row.style.transform = `translate(${chips.cx - rw / 2}px,${chips.y + (1 - rowIn) * 16}px)`; row.style.opacity = rowIn * rowOut;
      chipEls.forEach((c, i) => { const on = i === ai, done = i < ai;
        c.style.background = on ? accent : done ? 'rgba(0,0,0,.06)' : 'transparent'; c.style.color = on ? '#fff' : done ? ink : 'rgba(0,0,0,.38)'; });
      const ly = chips.y + row.offsetHeight + fs * .55, c0 = chipEls[0], cL = chipEls[chipEls.length - 1];
      const xA = chips.cx - rw / 2 + c0.offsetLeft + c0.offsetWidth / 2, xZ = chips.cx - rw / 2 + cL.offsetLeft + cL.offsetWidth / 2;
      const ca = chipEls[ai], since = t - K.steps[ai].t, pa = ai > 0 ? chipEls[ai - 1] : ca;
      const xFrom = chips.cx - rw / 2 + pa.offsetLeft + pa.offsetWidth / 2, xTo = chips.cx - rw / 2 + ca.offsetLeft + ca.offsetWidth / 2;
      const xh = lerp(xFrom, xTo, easeInOut(seg(since, 0, .5)));
      line.style.opacity = rowIn * rowOut;
      trk.setAttribute('x1', xA); trk.setAttribute('x2', xZ); trk.setAttribute('y1', ly); trk.setAttribute('y2', ly);
      prg.setAttribute('x1', xA); prg.setAttribute('x2', xh); prg.setAttribute('y1', ly); prg.setAttribute('y2', ly);
      dot.setAttribute('cx', xh); dot.setAttribute('cy', ly);
    } };
}
