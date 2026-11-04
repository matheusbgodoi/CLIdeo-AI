import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { revisionOf, selectRecipes, validateCatalog, verifyPreviewFiles } from './catalog.mjs';

const draft = () => ({
  version: 1,
  recipes: [{
    id: 'search-answer', name: 'Search to answer', tags: ['search', 'question'],
    kind: 'procedural', status: 'pending',
    useWhen: ['A question leads to a sourced answer'], avoid: ['Private user queries'],
    placement: ['stage'], platforms: ['instagram-reels'],
    recipe: { events: ['query', 'submit', 'answer'], durationS: 4 },
    provenance: [{ path: 'Search Bar-RadiantFX-Ae', evidence: 'inventory' }],
    distribution: 'original-code', preview: null, approval: null,
  }],
});
function approved() {
  const catalog = draft(), recipe = catalog.recipes[0];
  recipe.preview = { path: 'demos/search.mp4', sha256: 'a'.repeat(64) };
  recipe.status = 'approved';
  recipe.approval = { by: 'Matheus', at: '2026-11-04T00:00:00Z', revision: revisionOf(recipe) };
  return catalog;
}

test('pending recipes are visible in review but unavailable for selection', () => {
  assert.deepEqual(selectRecipes(draft(), { tags: ['search'] }), []);
  assert.equal(selectRecipes(draft(), { tags: ['search'], mode: 'review' })[0].id, 'search-answer');
});
test('approved revision can be selected only on compatible platform and slot', () => {
  const catalog = approved();
  assert.equal(selectRecipes(catalog, { tags: ['search'], platform: 'instagram-reels', placement: 'stage' }).length, 1);
  assert.equal(selectRecipes(catalog, { platform: 'tiktok' }).length, 0);
  assert.equal(selectRecipes(catalog, { placement: 'lower-left' }).length, 0);
});
test('an edit after approval invalidates that approval, including preview changes', () => {
  const catalog = approved();
  catalog.recipes[0].recipe.durationS = 7;
  assert.throws(() => selectRecipes(catalog), /stale approval/);
  const changedPreview = approved();
  changedPreview.recipes[0].preview.sha256 = 'b'.repeat(64);
  assert.throws(() => selectRecipes(changedPreview), /stale approval/);
});
test('duplicate IDs, absent provenance and fake approval without render are rejected', () => {
  const duplicate = draft(); duplicate.recipes.push(structuredClone(duplicate.recipes[0]));
  assert.throws(() => validateCatalog(duplicate), /duplicate/);
  const noSource = draft(); noSource.recipes[0].provenance = [];
  assert.throws(() => validateCatalog(noSource), /provenance/);
  const noPreview = approved(); noPreview.recipes[0].preview = null;
  assert.throws(() => validateCatalog(noPreview), /preview/);
});
test('local commercial media is usable locally after approval but excluded from repo export', () => {
  const catalog = approved(), recipe = catalog.recipes[0];
  recipe.kind = 'source-media'; recipe.distribution = 'local-only';
  recipe.provenance[0].sha256 = 'c'.repeat(64);
  recipe.approval.revision = revisionOf(recipe);
  assert.equal(selectRecipes(catalog).length, 1);
  assert.equal(selectRecipes(catalog, { destination: 'repository' }).length, 0);
  recipe.distribution = 'original-code';
  assert.throws(() => validateCatalog(catalog), /source-media/);
});
test('rejected recipes stay excluded, unknown tags do not silently select unrelated effects', () => {
  const catalog = draft(); catalog.recipes[0].status = 'rejected';
  assert.equal(selectRecipes(catalog, { mode: 'review' }).length, 0);
  assert.equal(selectRecipes(draft(), { mode: 'review', tags: ['unrelated'] }).length, 0);
});
test('revision hash is key-order independent and selection is stable', () => {
  const recipe = draft().recipes[0];
  assert.equal(revisionOf(recipe), revisionOf(Object.fromEntries(Object.entries(recipe).reverse())));
  const catalog = draft();
  catalog.recipes.push({ ...structuredClone(recipe), id: 'answer-search' });
  assert.deepEqual(selectRecipes(catalog, { mode: 'review' }).map(r => r.id), ['answer-search', 'search-answer']);
});
test('re-rendering actual preview bytes invalidates review even if the manifest was not edited', () => {
  const directory = mkdtempSync(join(tmpdir(), 'clideo-review-'));
  try {
    mkdirSync(join(directory, 'demos'));
    writeFileSync(join(directory, 'demos/search.mp4'), 'first-render');
    const catalog = approved(), recipe = catalog.recipes[0];
    recipe.preview.sha256 = createHash('sha256').update('first-render').digest('hex');
    recipe.approval.revision = revisionOf(recipe);
    verifyPreviewFiles(catalog, directory);
    writeFileSync(join(directory, 'demos/search.mp4'), 'second-render');
    assert.throws(() => verifyPreviewFiles(catalog, directory), /preview bytes changed/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
test('the reviewed catalog enables only its explicitly approved original study', () => {
  const catalog = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
  validateCatalog(catalog);
  assert.deepEqual(selectRecipes(catalog).map(recipe => recipe.id), ['search-answer']);
  assert.equal(catalog.recipes.find(recipe => recipe.id === 'comments-stack').status, 'pending');
  assert.ok(selectRecipes(catalog, { mode: 'review' }).length >= 15);
});
