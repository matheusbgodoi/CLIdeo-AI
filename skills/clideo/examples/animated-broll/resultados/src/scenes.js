// =====================================================================
//  SCENES: resultados. Page coords 1230x600; TT on 2s.
// =====================================================================
const AX = { x0: 300, x1: 930, y: 450 };
const COLS = [{ x: 460, key: 'v' }, { x: 770, key: 'c' }];

// a film strip doodle (IA de vídeo)
function filmIcon(x, y, part) {
  gline(closeP(sketchBox(x - 46, y - 30, 92, 60, 6, 0.04)), { key: 'fi', w: 4, part });
  for (let i = 0; i < 4; i++) {
    gpencil(closeP(sketchBox(x - 40 + i * 22, y - 26, 10, 8, 2, 0.05)), { key: 'fh' + i, w: 2, passes: 1, part });
    gpencil(closeP(sketchBox(x - 40 + i * 22, y + 18, 10, 8, 2, 0.05)), { key: 'fl' + i, w: 2, passes: 1, part });
  }
  gline(closeP([[x - 8, y - 12], [x + 14, y], [x - 8, y + 12]]), { key: 'fp', w: 3.5, part });
}

function sceneResults() {
  const cu = TIMELINE.cues;
  sketchPage({ grid: 'dots' });
  [[70, 70, 0], [1165, 545, 1]].forEach(([sx, sy, i]) => doodleStar(sx, sy, 16 + 5 * ((B + i) % 3 === 0), 'mstar' + i, { w: 3 }));

  // the axis
  const ak = ev(cu.draw, 0.4);
  gline([[AX.x0, AX.y], [AX.x1, AX.y]], { key: 'ax', w: 5, part: ak });
  gline([[AX.x0, AX.y], [AX.x0, 90]], { key: 'ay', w: 4, part: ev(cu.draw + 0.15, 0.35) });
  handLetter('resultado', AX.x0 - 20, 76, 46, { face: 'hand', col: SK.graph, key: 'yl', reveal: ev(cu.draw + 0.3, 0.3), align: 'left' });

  // labels: "</>" on "programação", the film strip a beat later
  if (TT >= cu.prog - 0.04) {
    const pop = 1 + 0.2 * Math.sin(Math.PI * ev(cu.prog, 0.22));
    ctx.save(); ctx.translate(COLS[1].x, 512); ctx.scale(pop, pop);
    handLetter('</>', 0, 24, 66, { face: 'marker', col: SK.terraD, key: 'cl', reveal: ev(cu.prog - 0.04, 0.16) });
    ctx.restore();
    handLetter('código', COLS[1].x + 4, 590, 54, { face: 'hand', col: SK.ink, key: 'clt', reveal: ev(cu.prog + 0.2, 0.3) });
  }
  if (TT >= cu.labels) {
    filmIcon(COLS[0].x, 505, ev(cu.labels, 0.3));
    handLetter('IA de vídeo', COLS[0].x, 590, 54, { face: 'hand', col: SK.ink, key: 'vlt', reveal: ev(cu.labels + 0.2, 0.35) });
  }
  // a "?" between them while "conseguindo fazer isso" is said
  if (TT >= cu.labels + 0.5 && TT < cu.bars) handLetter('?', 615, 330, 120, { face: 'marker', col: SK.graph, key: 'q', reveal: ev(cu.labels + 0.5, 0.2) });

  // the bars: grow on "resultados", the code bar overtakes on "melhores"
  if (TT >= cu.bars) {
    const hv = 180 * EZ.o3(ev(cu.bars, 0.4));
    const hc = springMove(cu.bars, 0, 170, SPRING.smooth) + (TT >= cu.best ? springMove(cu.best, 0, 150, SPRING.playful) : 0);
    const bw = 130;
    const bv = [[COLS[0].x - bw / 2, AX.y], [COLS[0].x - bw / 2, AX.y - hv], [COLS[0].x + bw / 2, AX.y - hv], [COLS[0].x + bw / 2, AX.y]];
    const bc = [[COLS[1].x - bw / 2, AX.y], [COLS[1].x - bw / 2, AX.y - hc], [COLS[1].x + bw / 2, AX.y - hc], [COLS[1].x + bw / 2, AX.y]];
    ctx.save(); gclip(bv); ghatch(COLS[0].x - bw, AX.y - hv - 10, COLS[0].x + bw, AX.y, { ang: 0.8, gap: 14, col: SK.graphL, w: 2.5, a: 0.9, key: 'hv' }); ctx.restore();
    gline(bv, { key: 'bvo', w: 4.5 });
    scribbleFill(bc, SK.terra, { key: 'bcf', gap: 10, w: 4.5, a: 0.92, base: 0.5 });
    gline(bc, { key: 'bco', w: 5 });
    if (TT >= cu.best) {
      const top = AX.y - hc;
      gline(loopPts(COLS[1].x, top - 10, 110, 64, 0.14), { key: 'ring', w: 6, col: SK.red, part: ev(cu.best + 0.05, 0.22), second: false });
      for (let i = 0; i < 3; i++) sparkle(COLS[1].x - 120 + i * 120, top - 80 + (i % 2) * 30, 22, ev(cu.best + 0.05 * i, 0.45), 'spk' + i);
      const nx = 1065, ny = 230;
      highlight(nx - 92, nx + 92, ny + 8, 46, ev(cu.best + 0.25, 0.2));
      handLetter('melhores!', nx, ny + 24, 60, { face: 'marker', col: SK.ink, key: 'mel', reveal: ev(cu.best + 0.1, 0.3) });
    }
  }
  // the pencil: draws the axis, then the labels
  let tip = null;
  if (ak > 0 && ak < 1) tip = [lerp(AX.x0, AX.x1, ak), AX.y];
  else if (TT >= cu.labels && TT < cu.labels + 0.45) tip = [COLS[0].x + 60, 520];
  if (tip) pencilTool(tip[0], tip[1], -0.75 + 0.08 * Math.sin(B * 1.7), 0.9);
}
