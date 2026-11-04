/** Approved motion discovery. Metadata never grants publication or asset redistribution rights. */
import { readFileSync } from 'node:fs';

const CATALOG = new URL('../library/approved-motion.json', import.meta.url);
const SEMANTIC_ID = /^[a-z][a-z0-9-]*$/;
const SHA256 = /^[a-f0-9]{64}$/;
const isSha256 = value => typeof value === 'string' && SHA256.test(value);
const KINDS = new Set(['procedural', 'private-video', 'private-audio']);
const PLACEMENTS = new Set(['stage', 'cover', 'lower-left', 'background', 'audio']);

function nonempty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRelativePath(value) {
  return nonempty(value) && !value.includes('\\') && !value.includes(':')
    && !value.split('/').some(part => !part || part === '.' || part === '..');
}

function requireList(motion, key, fail) {
  if (!Array.isArray(motion[key]) || !motion[key].length || motion[key].some(value => !nonempty(value))) {
    fail(`${key} must contain nonempty strings`);
  }
}

export function validateMotionCatalog(catalog) {
  if (catalog?.schemaVersion !== 1 || !Array.isArray(catalog.motions)) {
    throw new Error('Expected motion catalog schemaVersion 1 and motions array');
  }
  if (!isRelativePath(catalog.approvalSource?.file) || !isSha256(catalog.approvalSource?.sha256)) {
    throw new Error('Approval source requires a relative reference and SHA-256');
  }
  const ids = new Set();
  const reviews = new Set();
  for (const motion of catalog.motions) {
    const fail = message => { throw new Error(`${motion?.id ?? '<no id>'}: ${message}`); };
    if (!motion || !SEMANTIC_ID.test(motion.id ?? '')) fail('invalid motion id');
    if (ids.has(motion.id)) fail('duplicate motion id');
    ids.add(motion.id);
    if (!nonempty(motion.name)) fail('name required');
    if (!KINDS.has(motion.kind)) fail('unknown motion kind');
    if (motion.status !== 'approved') fail('production catalog accepts approved motions only');
    if (!isSha256(motion.approvalSHA) || !Number.isFinite(Date.parse(motion.approvalAt))) {
      fail('approved preview SHA-256 and approval date required');
    }
    for (const key of ['intent', 'useWhen', 'avoid', 'placement']) requireList(motion, key, fail);
    if (motion.intent.some(value => !SEMANTIC_ID.test(value))) fail('intent must use semantic identifiers');
    if (motion.placement.some(value => !PLACEMENTS.has(value))) fail('unknown placement');
    const source = motion.sourceRef;
    if (!nonempty(source?.reviewId) || !isRelativePath(source?.previewPath)) fail('review identity and relative preview path required');
    if (reviews.has(source.reviewId)) fail('duplicate review identity; approval cannot be inherited by another entry');
    reviews.add(source.reviewId);
    if (source.referencePath && (typeof source.referencePath !== 'string' || !source.referencePath.split('::').every(isRelativePath))) fail('referencePath must remain relative');
    if (source.referenceSHA && !isSha256(source.referenceSHA)) fail('invalid reference SHA-256');
    if (motion.kind === 'procedural') {
      if (motion.distribution !== 'original-code') fail('procedural implementation must be original-code');
      if (motion.sourceRelativePath || motion.preferredExistingSfxId) fail('procedural motion cannot select a private asset');
      continue;
    }
    if (motion.distribution !== 'local-only') fail('private media must remain local-only');
    if (!isSha256(motion.sourceSHA)) fail('private sourceSHA required');
    if (!isRelativePath(motion.sourceRelativePath)) fail('sourceRelativePath must be relative and traversal-free');
    const excerpt = motion.approvedSourceExcerpt;
    if (!Number.isFinite(motion.sourceDurationS) || motion.sourceDurationS <= 0
      || !Number.isFinite(excerpt?.startS) || excerpt.startS < 0
      || !Number.isFinite(excerpt?.durationS) || excerpt.durationS <= 0
      || excerpt.startS + excerpt.durationS > motion.sourceDurationS + 1e-6) {
      fail('approved source excerpt must fit within the measured source duration');
    }
    if (motion.kind === 'private-audio' && (!Number.isFinite(motion.sourceAudio?.onsetS)
      || motion.sourceAudio.onsetS < 0 || motion.sourceAudio.onsetS >= motion.sourceDurationS
      || !Number.isFinite(motion.sourceAudio?.peakDb))) {
      fail('sourceAudio requires measured numeric onsetS and peakDb');
    }
    if (motion.preferredExistingSfxId && (motion.kind !== 'private-audio' || !SEMANTIC_ID.test(motion.preferredExistingSfxId))) {
      fail('preferredExistingSfxId must be an audio catalog identifier');
    }
  }
  if (catalog.approvalSource.approvedCount !== catalog.motions.length) {
    throw new Error('Approved count must match production catalog entries');
  }
  return catalog;
}

export function readCatalog(file = CATALOG) {
  return validateMotionCatalog(JSON.parse(readFileSync(file, 'utf8')));
}

/** A missing intent lists all approved choices; an unknown intent returns no fallback. */
export function listMotion({ intent } = {}, catalog = readCatalog()) {
  validateMotionCatalog(catalog);
  if (intent === undefined) return structuredClone(catalog.motions);
  if (typeof intent !== 'string') throw new Error('Motion intent must be a string');
  const wanted = intent.trim().toLowerCase();
  if (!wanted) return [];
  return structuredClone(catalog.motions.filter(motion => motion.id === wanted || motion.intent.includes(wanted)));
}

/** Only semantic registry IDs are accepted, never caller-provided asset paths. */
export function getMotion(id, catalog = readCatalog()) {
  if (typeof id !== 'string' || !SEMANTIC_ID.test(id)) throw new Error('Invalid motion id; use a semantic catalog identifier');
  validateMotionCatalog(catalog);
  const motion = catalog.motions.find(entry => entry.id === id);
  if (!motion) throw new Error(`Unknown motion: ${id}`);
  return structuredClone(motion);
}
