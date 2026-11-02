// =====================================================================
//  SCENES: trofeu. Page coords 1230x600; TT on 2s.
// =====================================================================
const TR = { x: 600, y: 300 };

function trophyPts() {
  const { x, y } = TR;
  return {
    cup: [[x - 110, y - 170], [x + 110, y - 170], [x + 96, y - 60], [x + 50, y + 10], [x - 50, y + 10], [x - 96, y - 60], [x - 110, y - 170]],
    hl: loopPts(x - 120, y - 110, 44, 46, 0.02, 1.4, 30).slice(0, 24),
    hr: loopPts(x + 120, y - 110, 44, 46, 0.02, -1.7, 30).slice(0, 24),
    stem: [[x - 18, y + 10], [x - 22, y + 80], [x + 22, y + 80], [x + 18, y + 10]],
    base: [[x - 90, y + 80], [x + 90, y + 80], [x + 100, y + 140], [x - 100, y + 140], [x - 90, y + 80]],
  };
}

function sceneTrophy() {
  const cu = TIMELINE.cues;
  sketchPage({ grid: 'dots' });
  [[70, 70, 0], [1165, 545, 1]].forEach(([sx, sy, i]) => doodleStar(sx, sy, 16 + 5 * ((B + i) % 3 === 0), 'mstar' + i, { w: 3 }));

  const dust = ev(cu.dust, 0.4);
  const tilt = -0.07 * EZ.o3(dust);
  const P = trophyPts(), dk = ev(cu.draw, 0.36);
  smudge(TR.x + 10, TR.y + 150, 130, 14, 0.22, 0);
  ctx.save(); ctx.translate(TR.x, TR.y + 140); ctx.rotate(tilt); ctx.translate(-TR.x, -(TR.y + 140));
  const pop = 1 + 0.12 * Math.sin(Math.PI * ev(cu.best, 0.22));
  ctx.translate(TR.x, TR.y); ctx.scale(pop, pop); ctx.translate(-TR.x, -TR.y);
  // gold on "melhor", greyed by the dust
  if (TT >= cu.best) {
    const gold = ev(cu.best, 0.16);
    scribbleFill(P.cup, SK.yellow, { key: 'cupF', part: gold, gap: 10, w: 4.5, a: 0.95 * (1 - 0.75 * dust), base: 0.55 });
    scribbleFill(P.base, SK.yellow, { key: 'baseF', part: gold, gap: 10, w: 4.5, a: 0.95 * (1 - 0.75 * dust), base: 0.55 });
  }
  gline(P.cup, { key: 'cup', w: 5.5, part: dk });
  gline(P.hl, { key: 'hl', w: 5, part: ev(cu.draw + 0.12, 0.2) });
  gline(P.hr, { key: 'hr', w: 5, part: ev(cu.draw + 0.12, 0.2) });
  gline(P.stem, { key: 'stem', w: 5, part: ev(cu.draw + 0.2, 0.15) });
  gline(P.base, { key: 'base', w: 5.5, part: ev(cu.draw + 0.24, 0.14) });
  if (TT >= cu.best) handLetter('#1', TR.x, TR.y - 60, 92, { face: 'marker', col: SK.ink, key: 'n1', reveal: ev(cu.best, 0.14) });
  // dust: graphite hatch over the cup and a cobweb from the handle
  if (dust > 0) {
    ctx.save(); gclip(P.cup); ghatch(TR.x - 120, TR.y - 180, TR.x + 120, TR.y + 20, { ang: 0.6, gap: 13, col: SK.graph, w: 2.2, a: 0.75 * dust, key: 'dh' }); ctx.restore();
    const cx = TR.x + 150, cy = TR.y - 175;
    for (let i = 0; i < 4; i++) { const a = 1.7 + i * 0.32; gpencil([[cx, cy], [cx + Math.cos(a) * 110, cy + Math.sin(a) * 110]], { key: 'web' + i, w: 2, a: 0.8, passes: 1, part: dust }); }
    for (let r = 1; r <= 2; r++) { const W = []; for (let i = 0; i <= 3; i++) { const a = 1.7 + i * 0.32; W.push([cx + Math.cos(a) * 45 * r, cy + Math.sin(a) * 45 * r]); } gpencil(W, { key: 'wr' + r, w: 2, a: 0.8, passes: 1, part: clamp(dust * 1.5 - 0.3 * r) }); }
  }
  ctx.restore();
  if (TT >= cu.best && TT < cu.dust) for (let i = 0; i < 3; i++) sparkle(TR.x - 170 + i * 170, TR.y - 230 + (i % 2) * 40, 24, ev(cu.best + 0.05 * i, 0.5), 'spk' + i);

  // the globe on "mundo"
  if (TT >= cu.world - 0.05) {
    const gk = ev(cu.world - 0.05, 0.3), gx = 230, gy = 260;
    gline(loopPts(gx, gy, 76, 76, 0.1), { key: 'gl', w: 4.5, part: gk });
    gpencil(loopPts(gx, gy, 34, 76, 0.05), { key: 'gm', w: 2.5, passes: 1, part: gk });
    gpencil([[gx - 76, gy], [gx + 76, gy]], { key: 'ge', w: 2.5, passes: 1, part: gk });
    gpencil([[gx - 66, gy - 36], [gx + 66, gy - 36]], { key: 'gn', w: 2, passes: 1, part: gk });
    gpencil([[gx - 66, gy + 36], [gx + 66, gy + 36]], { key: 'gs', w: 2, passes: 1, part: gk });
    handLetter('do mundo', gx, gy + 140, 58, { face: 'hand', col: SK.ink, key: 'gw', reveal: ev(cu.world, 0.3) });
  }
  // "6 meses atrás" on the right; the underline lands on "atrás"
  if (TT >= cu.ago - 0.04) {
    const nx = 1000, ny = 250;
    highlight(nx - 100, nx + 100, ny - 30, 52, ev(cu.ago + 0.15, 0.2));
    handLetter('6 meses', nx, ny - 12, 70, { face: 'marker', col: SK.ink, key: 'six', reveal: ev(cu.ago - 0.04, 0.3) });
    handLetter('atrás', nx, ny + 72, 70, { face: 'marker', col: SK.ink, key: 'atr', reveal: ev(cu.dust - 0.1, 0.25) });
    underline(nx - 90, nx + 90, ny + 92, { col: SK.red, part: ev(cu.dust + 0.15, 0.2) });
  }
  const tip = dk > 0 && dk < 1 ? writeEnd(P.cup, dk) : null;
  if (tip) pencilTool(tip[0], tip[1], -0.75 + 0.08 * Math.sin(B * 1.7), 0.9);
}
