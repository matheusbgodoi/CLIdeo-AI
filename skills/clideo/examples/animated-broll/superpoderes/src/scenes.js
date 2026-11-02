// =====================================================================
//  SCENES: superpoderes. Page coords 1230x600; TT on 2s.
// =====================================================================
const HERO = { x: 640, y: 330, r: 118 };
const TOKEN_R = 48, ORBIT = 250, ORBIT_X = 1.32;
const TOKEN_ANG = [-166, -128, -90, -52, -14].map((d) => d * DEG);

// the cape outline (local coords around the hero): shoulders, then the hem; f = 0 hanging, 1 blown back to the left
function capePts(r, f) {
  const hang = [[0.95, 1.35], [0.35, 1.5], [-0.35, 1.5], [-0.95, 1.35]];
  const blown = [[-0.55, 1.2], [-1.35, 1.25], [-2.15, 0.95], [-2.55, 0.45]];
  const hem = hang.map(([x, y], i) => {
    const w = 0.09 * f * Math.sin(B * 1.3 + i * 1.7);
    return [r * (lerp(x, blown[i][0], f) + w * 0.4), r * (lerp(y, blown[i][1], f) + w)];
  });
  return [[r * 0.72, -r * 0.3], ...hem, [-r * 0.72, -r * 0.3]];
}
// the original emblem on the cape: a lightning bolt
function boltPts(x, y, s, rot = 0) {
  return xform([[-0.15, -1], [0.45, -1], [0.05, -0.15], [0.5, -0.15], [-0.35, 1.05], [-0.05, 0.15], [-0.45, 0.15]].map(([a, b]) => [a * s, b * s]), rot, 0).map(([a, b]) => [a + x, b + y]);
}
// the five power tokens: a plug (skills), a bolt, a terminal, a gear, a star
function tokenIcon(i, x, y, s, part, key) {
  const o = { w: 4, key, part, second: false, amp: 0.5, step: 6 };
  if (i === 0) {
    gline([[x - 0.5 * s, y - 0.1 * s], [x + 0.5 * s, y - 0.1 * s], [x + 0.4 * s, y + 0.35 * s], [x - 0.4 * s, y + 0.35 * s], [x - 0.5 * s, y - 0.1 * s]], o);
    gline([[x - 0.22 * s, y - 0.1 * s], [x - 0.22 * s, y - 0.55 * s]], { ...o, key: key + 'a' });
    gline([[x + 0.22 * s, y - 0.1 * s], [x + 0.22 * s, y - 0.55 * s]], { ...o, key: key + 'b' });
    gline([[x, y + 0.35 * s], [x, y + 0.65 * s]], { ...o, key: key + 'c' });
  } else if (i === 1) gline(closeP(boltPts(x, y, 0.62 * s, 0.15)), o);
  else if (i === 2) {
    gline(closeP(sketchBox(x - 0.6 * s, y - 0.42 * s, 1.2 * s, 0.84 * s, 0.1 * s, 0.02)), o);
    gline([[x - 0.36 * s, y - 0.14 * s], [x - 0.12 * s, y + 0.02 * s], [x - 0.36 * s, y + 0.18 * s]], { ...o, key: key + 'p' });
    gline([[x + 0.0 * s, y + 0.2 * s], [x + 0.32 * s, y + 0.2 * s]], { ...o, key: key + 'u' });
  } else if (i === 3) {
    const G = [];
    for (let k = 0; k <= 48; k++) { const a = k / 48 * TAU, rr = s * (0.42 + 0.14 * (Math.cos(a * 8) > 0.2 ? 1 : 0)); G.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    gline(G, o);
    gline(loopPts(x, y, 0.16 * s, 0.16 * s, 0.05), { ...o, key: key + 'h' });
  } else {
    const S = [];
    for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = s * (k % 2 ? 0.26 : 0.62); S.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    gline(S, o);
  }
}

function scenePowers() {
  const cu = TIMELINE.cues, r = HERO.r;
  sketchPage({ grid: 'dots' });
  // margin life
  [[70, 90, 0], [1160, 520, 1], [1150, 80, 2]].forEach(([x, y, i]) => doodleStar(x, y, 18 + 6 * ((B + i) % 3 === 0), 'mstar' + i, { w: 3 }));

  // the hero: hovers, hops up on the flare, bobs while it holds the pose
  const lift = springMove(cu.flare, 0, -34, SPRING.playful);
  const bob = 6 * Math.sin(TT * 5.2) * clamp((TT - cu.flare) / 0.4);
  const absorb = ev(cu.absorb, 0.7);
  const hx = HERO.x, hy = HERO.y + lift + bob;
  const sq = Math.sin(Math.PI * ev(cu.flare, 0.2));
  // its shadow on the page, smaller as it rises
  smudge(hx, 560, 120 + 0.8 * lift, 16, 0.22, 0);

  // speed lines behind it once the cape flares
  const fl = ev(cu.flare, 0.2);
  if (fl > 0 && TT < cu.tokens) for (let i = 0; i < 5; i++) {
    const y = hy - 70 + i * 38, x0 = hx + 175 + (i % 2) * 30, len = 90 + 40 * ((B + i) % 2);
    gpencil([[x0, y], [x0 + len, y]], { key: 'speed' + i, w: 3, a: 0.75 * (1 - ev(cu.tokens - 0.25, 0.25)), passes: 1, part: fl });
  }

  // the cape (behind the body): pencilled on "super", inked, coloured and blown back on "poderes"
  const f = TT < cu.flare ? 0 : springMove(cu.flare, 0, 1, SPRING.playful);
  ctx.save(); ctx.translate(hx, hy);
  const CP = capePts(r, f), CPc = closeP(CP);
  gpencil(CPc, { key: 'capeC', w: 2.6, a: 0.7, part: ev(cu.cape, 0.36) });
  if (TT >= cu.flare) {
    scribbleFill(CP, SK.red, { key: 'capeF', part: ev(cu.flare, 0.16), gap: 11, w: 4.5, a: 0.92, base: 0.45 });
    gline(CPc, { key: 'capeI', w: 5.5, part: ev(cu.flare, 0.12) });
    // the emblem, a highlighter bolt on the blown cape
    const eb = boltPts(-1.55 * r, 0.82 * r, 0.42 * r * f, -0.5);
    if (f > 0.4) { gfill(eb, SK.hilite, { key: 'emF', a: 0.95 }); gline(closeP(eb), { key: 'emI', w: 3.5, second: false, part: ev(cu.flare + 0.1, 0.12) }); }
  }
  ctx.restore();

  const mood = TT < cu.flare ? 'calm' : TT < cu.flare + 0.5 || (absorb > 0 && absorb < 1) ? 'wow' : 'happy';
  const arms = TT < cu.flare ? [-0.6, -0.6] : [-0.5, 1.35 + 0.08 * Math.sin(B * 1.1)];
  doodleHero(hx, hy, r, { key: 'hero', legs: true, mood, look: TT < cu.flare ? [0, 0] : [0.5, -0.6], arms,
    sx: 1 + 0.1 * sq, sy: 1 - 0.1 * sq, rot: -0.06 * f, step: 0.3 * Math.sin(TT * 5.2) * f });
  if (TT >= cu.flare && TT < cu.flare + 0.6) handLetter('!', hx + 150, hy - 120, 92, { face: 'marker', col: SK.ink, key: 'bang', reveal: ev(cu.flare, 0.08) });
  if (fl > 0) for (let i = 0; i < 3; i++) sparkle(hx - 150 + i * 150, hy - 150 + (i % 2) * 40, 20, ev(cu.flare + 0.06 * i, 0.5), 'spk' + i);

  // the pencil: draws the cape, then each token, then leaves
  let tip = null;
  if (TT < cu.flare) tip = (() => { const p = writeEnd(CPc, ev(cu.cape, 0.36)); return [p[0] + hx, p[1] + hy]; })();
  for (let i = 0; i < 5; i++) {
    const t0 = cu.tokens + i * 0.115;
    if (TT >= t0 && TT < t0 + 0.115) { const a = TOKEN_ANG[i]; tip = [HERO.x + Math.cos(a) * ORBIT * ORBIT_X + 20, HERO.y + Math.sin(a) * ORBIT - 10]; }
  }

  // the five tokens: drawn in an arc, pulse on "5", stream into the hero
  for (let i = 0; i < 5; i++) {
    const t0 = cu.tokens + i * 0.115; if (TT < t0) continue;
    const a = TOKEN_ANG[i], u = EZ.i2(ev(cu.absorb + i * 0.1, 0.32));
    if (u >= 1) continue;
    const ox = HERO.x + Math.cos(a) * ORBIT * ORBIT_X, oy = HERO.y + Math.sin(a) * ORBIT;
    const x = lerp(ox, hx, u), y = lerp(oy, hy, u), pulse = 1 + 0.18 * Math.sin(Math.PI * ev(cu.five + i * 0.03, 0.2));
    const s = TOKEN_R * pulse * (1 - 0.7 * u), part = ev(t0, 0.13);
    // a dotted power line to the hero
    if (part >= 1 && u === 0) { ctx.save(); ctx.setLineDash([8, 12]); gpencil([[ox, oy], [lerp(ox, hx, 0.55), lerp(oy, hy, 0.55)]], { key: 'pl' + i, w: 2.2, a: 0.55, passes: 1 }); ctx.restore(); }
    gfill(loopPts(x, y, s, s, 0, 0, 30), SK.sheet, { key: 'tkF' + i, off: [0, 0], a: part });
    gline(loopPts(x, y, s, s, 0.08), { key: 'tkO' + i, w: 4, part });
    tokenIcon(i, x, y, s * 0.95, ev(t0 + 0.04, 0.1), 'tk' + i);
    if (u > 0.85) sparkle(hx, hy - 20, 30, (u - 0.85) / 0.15, 'abs' + i);
  }

  // "5" on the right margin: written on the word, circled, highlighted
  if (TT >= cu.five - 0.04) {
    const k = ev(cu.five - 0.04, 0.12), fx = 1040, fy = 330;
    highlight(fx - 52, fx + 52, fy - 8, 40, ev(cu.five + 0.08, 0.12));
    handLetter('5', fx, fy + 30, 150, { face: 'marker', col: SK.ink, key: 'five', reveal: k, align: 'center' });
    gline(loopPts(fx, fy - 20, 78, 92, 0.12), { key: 'fiveO', w: 4.5, col: SK.red, part: ev(cu.five + 0.12, 0.18), second: false });
  }
  if (tip) pencilTool(tip[0], tip[1], -0.75 + 0.08 * Math.sin(B * 1.7), 0.9);
}
