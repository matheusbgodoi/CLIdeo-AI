// The README banner: the mark, the hand-lettered name with "AI" highlighted, and the tagline.
function sceneBanner() {
  ctx.fillStyle = SK.paper; ctx.fillRect(0, 0, W, H);
  mark(300, 270, 0.5);
  const [, x1] = handLetter('CLIdeo', 640, 280, 190, { face: 'marker', col: SK.ink, align: 'left', key: 'name', jit: 1.2 });
  highlight(x1 + 30, x1 + 250, 238, 96, 1);
  handLetter('AI', x1 + 140, 280, 190, { face: 'marker', col: SK.terra, align: 'center', key: 'ai', jit: 1.2 });
  handLetter('the agent-first video editor', 650, 400, 64, { face: 'hand', col: SK.graph, align: 'left', key: 'tag' });
  underline(650, 1240, 425, { col: SK.red, part: 1 });
}
