/**
 * Editorial captions — segmentation and typographic roles.
 *
 * Learned from the CRIAs Captions Premiere extension (Matheus's own MOGRT
 * automator): its segmenter rules (cf-caption-segmenter.js) and the look of
 * its "Texto NN" templates. A caption is a short idea (<= 4 words) laid out
 * as a stacked block where one word is the hero, connectors shrink, and an
 * optional serif-italic accent carries the emotional word.
 */

export type WordRole = "hero" | "serif" | "content" | "connector";

export interface EditorialWord {
  word: string;
  startMs: number;
  endMs: number;
  // Optional override; otherwise the role is inferred.
  emphasis?: WordRole;
  // Optional per-word colour (accent words such as a brand colour).
  color?: string;
}

export interface EditorialCaption {
  words: Array<EditorialWord & { role: WordRole }>;
  // Rows of indices into `words`, top to bottom.
  rows: number[][];
  startMs: number;
  endMs: number;
}

export interface SegmentConfig {
  maxWordsPerCaption: number;
  maxCharsPerCaption: number;
  maxDurationMs: number;
  gapBreakMs: number;
  tailPadMs: number;
}

// Running captions: CRIAs segmenter defaults (cf-caption-segmenter.js v1.2.0,
// 2 lines x 14 chars).
export const SIMPLES_SEGMENT_CONFIG: SegmentConfig = {
  maxWordsPerCaption: 4,
  maxCharsPerCaption: 28,
  maxDurationMs: 1500,
  gapBreakMs: 280,
  tailPadMs: 600,
};

// Editorial blocks carry a whole idea ("Você sabe a diferença de tristeza &
// depressão?" is one CRIAs template), so they hold more words and time.
export const EDITORIAL_SEGMENT_CONFIG: SegmentConfig = {
  ...SIMPLES_SEGMENT_CONFIG,
  maxWordsPerCaption: 8,
  maxCharsPerCaption: 48,
  maxDurationMs: 2800,
};

const FUNCTION_WORDS = new Set(
  (
    "a ao aos as o os um uma uns umas de da das do dos em na nas no nos por para pra pro " +
    "com sem sob sobre entre e ou mas porque que se como quando onde me te lhe " +
    "isso isto essa esse este já só mais menos " +
    "é & the of to and in on at for is"
  ).split(" ")
);

const TRAILING_CONNECTORS = new Set(
  "a ao aos as o os de da das do dos em na nas no nos por para pra pro com sem e ou mas porque que se como quando".split(" ")
);

const bare = (w: string) =>
  w.toLowerCase().replace(/^[^0-9a-záàâãéêíóôõúüç&]+|[^0-9a-záàâãéêíóôõúüç&]+$/g, "");

export const isFunctionWord = (w: string) => FUNCTION_WORDS.has(bare(w));
const isTrailingConnector = (w: string) => TRAILING_CONNECTORS.has(bare(w));
const hasPhraseBoundary = (w: string) => /(?:\.\.\.|…|[.!?,;:—])["'”’)]*$/.test(w.trim());

const fitsChars = (words: EditorialWord[], cfg: SegmentConfig) =>
  words.map((w) => w.word).join(" ").length <= cfg.maxCharsPerCaption || words.length === 1;

const shouldBreak = (group: EditorialWord[], next: EditorialWord, cfg: SegmentConfig) => {
  if (!group.length) return false;
  const previous = group[group.length - 1];
  if (next.startMs - previous.endMs >= cfg.gapBreakMs) return true;
  if (hasPhraseBoundary(previous.word)) return true;
  if (group.length >= cfg.maxWordsPerCaption) return true;
  if (next.endMs - group[0].startMs > cfg.maxDurationMs) return true;
  return !fitsChars([...group, next], cfg);
};

const fitsGroup = (words: EditorialWord[], cfg: SegmentConfig) =>
  words.length > 0 &&
  fitsChars(words, cfg) &&
  words[words.length - 1].endMs - words[0].startMs <= cfg.maxDurationMs;

/**
 * A one-word card after continuous speech borrows the previous card's last
 * word ("dividindo o mesmo" + "espaço," -> "dividindo o" + "mesmo espaço,"),
 * as rebalanceOrphans does in the CRIAs segmenter.
 */
const rebalanceOrphans = (groups: EditorialWord[][], cfg: SegmentConfig, keepConnector: Set<EditorialWord[]>) => {
  for (let i = 1; i < groups.length; i++) {
    const left = groups[i - 1];
    const right = groups[i];
    if (right.length !== 1 || left.length < 3) continue;
    const moved = left[left.length - 1];
    if (hasPhraseBoundary(moved.word) || right[0].startMs - moved.endMs >= cfg.gapBreakMs) continue;
    const nextLeft = left.slice(0, -1);
    const nextRight = [moved, ...right];
    if (!fitsGroup(nextLeft, cfg) || !fitsGroup(nextRight, cfg)) continue;
    groups[i - 1] = nextLeft;
    groups[i] = nextRight;
    // Its trailing connector now sets up the rescued phrase; keep it.
    keepConnector.add(nextLeft);
  }
  return groups;
};

/** Move a dangling connector ("de", "que"...) to the start of the next idea. */
const rebalanceConnectors = (groups: EditorialWord[][], cfg: SegmentConfig, keepConnector: Set<EditorialWord[]>) => {
  for (let i = 1; i < groups.length; i++) {
    const left = groups[i - 1];
    const right = groups[i];
    const connector = left[left.length - 1];
    if (left.length < 2 || keepConnector.has(left) || !isTrailingConnector(connector.word)) continue;
    if (right[0].startMs - connector.endMs >= cfg.gapBreakMs) continue;
    if (right.length >= cfg.maxWordsPerCaption) continue;
    groups[i - 1] = left.slice(0, -1);
    groups[i] = [connector, ...right];
  }
  return groups;
};

const MIN_HERO_CHARS = 4;

const inferRoles = (words: EditorialWord[]): WordRole[] => {
  const roles: WordRole[] = words.map((w) =>
    w.emphasis ?? (isFunctionWord(w.word) ? "connector" : "content")
  );
  if (roles.includes("hero")) return roles;
  // A serif accent already carries a short idea ("equilíbrio atrai *dinheiro*");
  // long ideas get a bold hero too ("de **tristeza** & *depressão?*").
  if (roles.includes("serif") && words.length < 5) return roles;
  // Hero = the payoff: the last content word with some weight, as in the
  // CRIAs templates ("do novo imposto", "isso agora", "produtividade garantida").
  const candidates = roles
    .map((role, i) => (role === "content" ? i : -1))
    .filter((i) => i >= 0);
  const weighty = candidates.filter((i) => bare(words[i].word).length >= MIN_HERO_CHARS);
  // All connectors: the last word carries it.
  const last = (xs: number[]) => (xs.length ? xs[xs.length - 1] : undefined);
  const hero = last(weighty) ?? last(candidates) ?? words.length - 1;
  roles[hero] = "hero";
  return roles;
};

const SHORT_WORD = 5;

/**
 * Rows: a connector sticks to the word after it ("de" + "tristeza"); every
 * hero/serif word opens its own row; content words stack one per row and only
 * two short ones ("sabe a" + "vem em") share a row, so the block reads as a
 * stack, not a sentence.
 */
const buildRows = (words: EditorialWord[], roles: WordRole[]): number[][] => {
  const rows: number[][] = [];
  let current: number[] = [];
  const flush = () => {
    if (current.length) rows.push(current);
    current = [];
  };
  const isShort = (j: number) => bare(words[j].word).length <= SHORT_WORD;
  roles.forEach((role, i) => {
    if (role === "connector") {
      current.push(i);
      return;
    }
    const pending = current.filter((j) => roles[j] !== "connector");
    if (role === "content" && pending.length === 1 && isShort(i) && isShort(pending[0])) {
      current.push(i); // two short words share a row
      flush();
      return;
    }
    if (pending.length) flush();
    current.push(i);
    if (role !== "content" || !isShort(i)) flush();
  });
  flush();
  return rows;
};

export const segmentEditorialCaptions = (
  words: EditorialWord[],
  config: Partial<SegmentConfig> = {},
  preset: SegmentConfig = EDITORIAL_SEGMENT_CONFIG
): EditorialCaption[] => {
  const cfg = { ...preset, ...config };
  const clean = words.filter((w) => w.word.trim() && w.endMs >= w.startMs);
  const groups: EditorialWord[][] = [];
  let group: EditorialWord[] = [];
  for (const w of clean) {
    if (shouldBreak(group, w, cfg)) {
      groups.push(group);
      group = [];
    }
    group.push(w);
  }
  if (group.length) groups.push(group);

  const keepConnector = new Set<EditorialWord[]>();
  return rebalanceConnectors(rebalanceOrphans(groups, cfg, keepConnector), cfg, keepConnector)
    .filter((g) => g.length)
    .map((g) => {
      const roles = inferRoles(g);
      return {
        words: g.map((w, i) => ({ ...w, role: roles[i] })),
        rows: buildRows(g, roles),
        startMs: g[0].startMs,
        endMs: g[g.length - 1].endMs,
      };
    });
};
