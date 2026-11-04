/** Resolved editorial intent. The agent interprets the brief; this module never invents copy. */
const INTENTS = new Set(['viral-short', 'long-form', 'ad', 'standard']);
const STRATEGIES = new Set(['complementary', 'verbatim', 'none']);
const normalized = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function applyEditingIntent(props) {
  if (props.editingIntent === undefined && props.hookStrategy === undefined && props.openingHook === undefined) {
    return {props, warnings: []}; // Existing plans retain their caption behavior.
  }
  const editingIntent = props.editingIntent ?? 'standard';
  if (!INTENTS.has(editingIntent)) throw new Error('editingIntent must be viral-short, long-form, ad or standard');
  const hookStrategy = props.hookStrategy ?? (editingIntent === 'viral-short' || props.openingHook ? 'complementary' : 'verbatim');
  if (!STRATEGIES.has(hookStrategy)) throw new Error('hookStrategy must be complementary, verbatim or none');
  const warnings = [];
  if (hookStrategy !== 'complementary') {
    if (props.openingHook !== undefined) throw new Error('openingHook requires hookStrategy complementary; verbatim uses the spoken hook caption');
    const blocks = hookStrategy === 'none' ? props.blocks.map(b => b.mode === 'hook' ? {...b, mode: 'simple'} : b) : props.blocks;
    return {props: {...props, editingIntent, hookStrategy, blocks}, warnings};
  }
  const raw = props.openingHook;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.text !== 'string' || !raw.text.trim()) {
    throw new Error('A complementary hook needs openingHook.text authored from the actual content; never substitute it into transcript words');
  }
  const hook = {...raw, text: raw.text.trim(), startMs: raw.startMs ?? 0, endMs: raw.endMs ?? 3000};
  if (!Number.isFinite(hook.startMs) || hook.startMs < 0 || !Number.isFinite(hook.endMs) || hook.endMs <= hook.startMs) {
    throw new Error('openingHook needs finite 0 <= startMs < endMs');
  }
  if (props.durationInSeconds !== undefined && hook.endMs > props.durationInSeconds * 1000) {
    throw new Error('openingHook ends after the video; shorten its hold or choose a different opening');
  }
  if (!Array.isArray(hook.avoidRects)) {
    throw new Error('openingHook.avoidRects must contain measured face/proof exclusions; [] explicitly means no protected subject in that interval');
  }
  const overlaps = word => word.startMs < hook.endMs && word.endMs > hook.startMs;
  const spoken = props.blocks.flatMap(b => b.words).filter(overlaps).map(w => w.word).join(' ');
  const text = normalized(hook.text), speech = normalized(spoken);
  if (!text) throw new Error('openingHook.text needs readable words, not only punctuation');
  if (speech && (` ${speech} `).includes(` ${text} `)) {
    throw new Error('openingHook repeats the spoken phrase; author a complementary angle or explicitly choose hookStrategy verbatim');
  }
  const blocks = props.blocks.map(block => {
    if (!block.words.some(overlaps)) return block;
    if (block.mode === 'hook') return {...block, mode: 'simple'};
    if (!['simple', 'simples'].includes(block.mode)) {
      throw new Error('A complementary opening needs simple spoken captions; move editorial/CTA cards outside its interval');
    }
    return block;
  });
  const count = hook.text.split(/\s+/).length;
  if (count > 8) warnings.push(`openingHook has ${count} words; shorten it or justify the reading hold (8 is an editorial starting point)`);
  if (hook.startMs > 0) warnings.push('openingHook starts after frame zero; verify that the first frame already communicates the topic');
  warnings.push('Check openingHook meaning and evidence: lexical difference alone does not prove a complementary, truthful promise');
  return {props: {...props, editingIntent, hookStrategy, openingHook: hook, blocks}, warnings};
}
