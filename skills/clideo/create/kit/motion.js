// motion.js — the motion vocabulary of the approved "create" look (clean, smooth, one stroke weight, no boil):
// strong ease-out / ease-in-out curves, a damped spring, kinetic headline words (rise + blur-in, soft rise-out),
// and clean line graphics drawn into one SVG (rings, a travelling trail, an underline). Pure functions of t.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
export const bez = (x1, y1, x2, y2) => t => { if (t <= 0) return 0; if (t >= 1) return 1; let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, x = 3 * m * (1 - m) ** 2 * x1 + 3 * m * m * (1 - m) * x2 + m ** 3; if (x < t) lo = m; else hi = m; }
  const m = (lo + hi) / 2; return 3 * m * (1 - m) ** 2 * y1 + 3 * m * m * (1 - m) * y2 + m ** 3; };
export const easeOut = bez(.23, 1, .32, 1);        // entrances, arrivals
export const easeInOut = bez(.77, 0, .175, 1);     // on-screen moves, pans, exits
// damped spring 0→1 (f Hz, z damping ratio); camera arrivals ~(.78/d, .66), cards (1.5, .58)
export const spring = (t, f = 2, z = .6) => { if (t <= 0) return 0; const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t)); };

// Headline: words in spans. `words(lines)` builds the DOM; `wordsAt(el, t, tin, tout)` animates it.
// A word written *word gets the accent class ("spec"), !word the keyword class ("kw").
export function words(host, lines, css = '') {
  const h = document.createElement('div'); h.className = 'hlw'; h.style.cssText = 'position:absolute;' + css;
  h.innerHTML = lines.map(l => '<span class="ln" style="display:block">' + l.split(' ').map(x => {
    const cls = x.startsWith('*') ? 'spec' : x.startsWith('!') ? 'kw' : ''; const tx = x.replace(/^[*!]/, '');
    return `<span class="w" style="display:inline-block"><span class="wi ${cls}" style="display:inline-block">${tx}</span></span>`; }).join(' ') + '</span>').join('');
  host.appendChild(h); h._w = [...h.querySelectorAll('.wi')]; return h;
}
export function wordsAt(h, t, tin, tout, { stagger = .06, dur = .7, rise = 60 } = {}) {
  h._w.forEach((x, k) => { const p = easeOut(seg(t, tin + k * stagger, tin + k * stagger + dur)), q = easeInOut(seg(t, tout + k * .03, tout + k * .03 + .4));
    x.style.transform = `translateY(${(1 - p) * rise - q * rise * .66}%)`; x.style.opacity = p * (1 - q); x.style.filter = `blur(${((1 - p) * 14 + q * 10).toFixed(1)}px)`; });
  h.style.visibility = (t < tin - .01 || t > tout + h._w.length * .03 + .42) ? 'hidden' : 'visible';
}

// Clean line graphics on one full-frame SVG
export function Lines(svg, accent = '#e86e2c') {
  const NS = 'http://www.w3.org/2000/svg';
  const mk = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
  return {
    // n thin rings opening around a point (a notification landing, a tap)
    rings(n = 2) { const r = Array.from({ length: n }, () => mk('circle', { fill: 'none', stroke: accent, 'stroke-width': 3, opacity: 0 }));
      return (t, t0, [cx, cy], r0 = 70, grow = 150) => r.forEach((c, i) => { const k = seg(t, t0 + i * .14, t0 + .8 + i * .14), e = easeOut(k);
        c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', r0 + e * grow); c.setAttribute('opacity', k > 0 && k < 1 ? (1 - e) * .85 : 0); }); },
    // one drawn line along a path P(q), head and tail both eased (an object travelling between two places)
    trail(width = 4) { const p = mk('path', { fill: 'none', stroke: accent, 'stroke-width': width, 'stroke-linecap': 'round', opacity: 0 });
      return (t, t0, t1, P) => { if (t <= t0 || t >= t1 + .3) { p.setAttribute('opacity', 0); return; }
        const hd = easeInOut(seg(t, t0 + .1, t1)), tl = easeInOut(seg(t, t0 + .35, t1 + .25)); let d = '';
        for (let i = 0; i <= 24; i++) { const [x, y] = P(lerp(tl, hd, i / 24)); d += (i ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1); }
        p.setAttribute('d', d); p.setAttribute('opacity', hd - tl > .01 ? .9 : 0); }; },
    // an underline drawn left → right under a word, on the spoken word
    underline(width = 9) { const l = mk('line', { stroke: accent, 'stroke-width': width, 'stroke-linecap': 'round', opacity: 0 });
      return (t, t0, rect) => { const p = easeOut(seg(t, t0, t0 + .45));
        l.setAttribute('x1', rect.left + 6); l.setAttribute('y1', rect.bottom + 8); l.setAttribute('x2', lerp(rect.left + 6, rect.right - 6, p)); l.setAttribute('y2', rect.bottom + 8); l.setAttribute('opacity', p > 0 ? 1 : 0); }; },
  };
}
