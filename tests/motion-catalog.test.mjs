import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getMotion, listMotion, readCatalog, validateMotionCatalog } from '../skills/clideo/scripts/motion_catalog.mjs';

const decisionsPath = new URL('../experiments/envato-lab/review-decisions.json', import.meta.url);
const expected = {
  'search-answer': '01-search',
  'search-bar': 'ae-AE-01-search-bar',
  'neon-check': 'ae-AE-03-neon-check',
  'social-comments': 'ae-AE-04-tiktok-comments',
  'text-entrance': 'ae-AE-05-text-animator',
  'grunge-shutter': '25 - Obturador grunge',
  'ui-click': '31 - UI Button',
  keyboard: '32 - Keyboard',
};

test('production registry maps exactly the eight approved review identities and hashes', () => {
  const bytes = readFileSync(decisionsPath);
  const snapshot = JSON.parse(bytes);
  const catalog = readCatalog();
  assert.equal(snapshot.decisions.length, 37);
  assert.equal(catalog.approvalSource.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(Object.fromEntries(catalog.motions.map(m => [m.id, m.sourceRef.reviewId])), expected);
  const approvals = snapshot.decisions.filter(d => d.decision === 'approved');
  assert.equal(approvals.length, catalog.motions.length);
  for (const motion of catalog.motions) {
    const approval = approvals.find(d => d.id === motion.sourceRef.reviewId);
    assert.ok(approval, `${motion.id} must have its own approved preview`);
    assert.equal(motion.approvalSHA, approval.preview_sha256);
  }
});

test('pending siblings never inherit approval from the same visual family', () => {
  assert.deepEqual(listMotion({ intent: 'comments' }).map(m => m.id), ['social-comments']);
  assert.equal(getMotion('social-comments').sourceRef.reviewId, 'ae-AE-04-tiktok-comments');
  for (const id of ['comments-stack', 'message-thread', 'countdown-reveal', 'glow-emphasis']) {
    assert.throws(() => getMotion(id), /Unknown motion/);
  }
  const catalog = readCatalog();
  catalog.motions[0].status = 'pending';
  assert.throws(() => listMotion({}, catalog), /approved/);
});

test('intent selection is explicit, deterministic and has no unrelated fallback', () => {
  assert.deepEqual(listMotion({ intent: ' SEARCH ' }).map(m => m.id), ['search-answer', 'search-bar', 'keyboard']);
  assert.deepEqual(listMotion({ intent: 'ui-click' }).map(m => m.id), ['ui-click']);
  assert.deepEqual(listMotion({ intent: 'unrelated-intent' }), []);
  assert.equal(listMotion().length, 8);
  assert.throws(() => listMotion({ intent: ['search'] }), /intent/);
});

test('private media retain exact identities, excerpt bounds and reusable existing SFX IDs', () => {
  const shutter = getMotion('grunge-shutter');
  assert.equal(shutter.sourceSHA, 'da6b0482b3328d83ae0b84f6fa147e3858c82506419adb839a4e9bbe34c53146');
  assert.equal(shutter.approvedSourceExcerpt.durationS, 1 / 3);
  assert.equal(getMotion('ui-click').preferredExistingSfxId, 'click-10');
  assert.equal(getMotion('keyboard').preferredExistingSfxId, 'keyboard-02');
  assert.equal(getMotion('keyboard').approvedSourceExcerpt.durationS, 5.5);
  for (const motion of listMotion().filter(m => m.kind !== 'procedural')) {
    assert.equal(motion.distribution, 'local-only');
    assert.match(motion.sourceSHA, /^[a-f0-9]{64}$/);
  }
  const invalid = readCatalog();
  invalid.motions.find(m => m.id === 'keyboard').approvedSourceExcerpt.durationS = 99;
  assert.throws(() => validateMotionCatalog(invalid), /excerpt/);
});

test('lookup accepts semantic IDs and never interprets a path as an asset', () => {
  for (const id of ['03-comments', '/tmp/asset.wav', '../keyboard', 'https://example.com/a.mp4', 'C:\\asset.wav', null]) {
    assert.throws(() => getMotion(id), /motion id/);
  }
  for (const path of ['/tmp/a.wav', '../a.wav', 'safe/../../a.wav', 'C:\\a.wav', 'https://example.com/a.wav']) {
    const invalid = readCatalog();
    invalid.motions.find(m => m.id === 'keyboard').sourceRelativePath = path;
    assert.throws(() => validateMotionCatalog(invalid), /relative/);
  }
});

test('catalog validation rejects duplicate approval reuse and missing provenance', () => {
  const duplicate = readCatalog();
  duplicate.motions[1].sourceRef.reviewId = duplicate.motions[0].sourceRef.reviewId;
  assert.throws(() => validateMotionCatalog(duplicate), /duplicate review/);
  const missingHash = readCatalog();
  delete missingHash.motions.find(m => m.id === 'ui-click').sourceSHA;
  assert.throws(() => validateMotionCatalog(missingHash), /sourceSHA/);
  const coercedHash = readCatalog();
  coercedHash.motions[0].approvalSHA = [coercedHash.motions[0].approvalSHA];
  assert.throws(() => validateMotionCatalog(coercedHash), /SHA-256/);
  const forgedKind = readCatalog();
  forgedKind.motions.find(m => m.id === 'keyboard').distribution = 'original-code';
  assert.throws(() => validateMotionCatalog(forgedKind), /local-only/);
});

test('production catalog and complete approval snapshot contain no operator absolute paths', () => {
  assert.doesNotMatch(JSON.stringify(readCatalog()), /\/Users\/|\/Volumes\/|file:\/\//);
  assert.doesNotMatch(readFileSync(decisionsPath, 'utf8'), /\/Users\/|\/Volumes\/|file:\/\//);
  const returned = getMotion('keyboard');
  returned.name = 'modified by caller';
  assert.equal(getMotion('keyboard').name, 'Keyboard');
});
