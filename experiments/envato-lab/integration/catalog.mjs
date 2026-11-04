/** Review-only prototype. Pure selection: never installs or imports assets. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

const SHA256 = /^[a-f0-9]{64}$/;
const PLATFORMS = ['instagram-reels', 'tiktok', 'youtube-shorts', 'all-platforms'];
const EVIDENCE = ['inventory', 'metadata', 'preview', 'measurement', 'existing-code'];
const canonical = value => Array.isArray(value)
  ? value.map(canonical)
  : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
    : value;

export function revisionOf(recipe) {
  const { approval, status, ...content } = recipe;
  return createHash('sha256').update(JSON.stringify(canonical(content))).digest('hex');
}

/** Check the real review artifacts before recording or consuming approval. */
export function verifyPreviewFiles(catalog, reviewDirectory) {
  validateCatalog(catalog);
  const root = resolve(reviewDirectory);
  for (const recipe of catalog.recipes) {
    if (!recipe.preview) continue;
    const path = resolve(root, recipe.preview.path);
    const inside = relative(root, path);
    if (inside.startsWith('..') || isAbsolute(inside)) throw new Error(`${recipe.id}: preview escapes review directory`);
    const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (actual !== recipe.preview.sha256) throw new Error(`${recipe.id}: preview bytes changed; re-render invalidates review`);
  }
  return catalog;
}

export function validateCatalog(catalog) {
  if (catalog?.version !== 1 || !Array.isArray(catalog.recipes)) throw new Error('expected catalog version 1 and recipes array');
  const seen = new Set();
  for (const recipe of catalog.recipes) {
    const fail = message => { throw new Error(`${recipe.id ?? '<no id>'}: ${message}`); };
    if (!/^[a-z][a-z0-9-]*$/.test(recipe.id ?? '')) fail('invalid semantic id');
    if (seen.has(recipe.id)) fail('duplicate id');
    seen.add(recipe.id);
    if (typeof recipe.name !== 'string' || !recipe.name.trim()) fail('name required');
    if (!['procedural', 'source-media', 'existing'].includes(recipe.kind)) fail('invalid kind');
    if (!['pending', 'approved', 'rejected'].includes(recipe.status)) fail('invalid status');
    for (const key of ['tags', 'useWhen', 'avoid', 'placement', 'platforms']) {
      if (!Array.isArray(recipe[key]) || !recipe[key].length || recipe[key].some(v => typeof v !== 'string' || !v.trim())) fail(`${key} must contain nonempty strings`);
    }
    if (recipe.platforms.some(value => !PLATFORMS.includes(value))) fail('unknown platform');
    if (recipe.placement.some(value => !['stage', 'lower-left', 'cover', 'background', 'audio'].includes(value))) fail('unknown placement');
    if (!recipe.recipe || typeof recipe.recipe !== 'object' || Array.isArray(recipe.recipe)) fail('recipe required');
    if (!Array.isArray(recipe.provenance) || !recipe.provenance.length) fail('provenance required');
    for (const source of recipe.provenance) {
      if (!source.path || !EVIDENCE.includes(source.evidence)) fail('invalid provenance');
      if (source.sha256 && !SHA256.test(source.sha256)) fail('invalid source hash');
    }
    if (!['original-code', 'local-only', 'redistribution-cleared'].includes(recipe.distribution)) fail('invalid distribution');
    if (recipe.kind === 'source-media' && recipe.distribution === 'original-code') fail('source-media cannot be original-code');
    if (recipe.preview && (!recipe.preview.path || !SHA256.test(recipe.preview.sha256))) fail('invalid preview');
    if (recipe.status === 'approved') {
      if (!recipe.preview) fail('approved recipe requires a hashed preview');
      if (recipe.approval?.by !== 'Matheus' || !Number.isFinite(Date.parse(recipe.approval.at))) fail('record explicit Matheus approval');
      if (recipe.approval.revision !== revisionOf(recipe)) fail('stale approval; content or preview changed');
      if (recipe.kind === 'source-media' && recipe.provenance.some(source => !SHA256.test(source.sha256))) fail('approved source-media requires source hashes');
    }
  }
  return catalog;
}

/** Approval records are review metadata, not authentication or a permission grant. */
export function selectRecipes(catalog, { tags = [], platform, placement, destination = 'local', mode = 'production' } = {}) {
  validateCatalog(catalog);
  if (!['production', 'review'].includes(mode)) throw new Error('invalid selection mode');
  if (!['local', 'repository'].includes(destination)) throw new Error('invalid destination');
  const wanted = tags.map(tag => tag.toLowerCase());
  return catalog.recipes
    .filter(recipe => recipe.status === 'approved' || (mode === 'review' && recipe.status === 'pending'))
    .filter(recipe => !platform || recipe.platforms.includes(platform))
    .filter(recipe => !placement || recipe.placement.includes(placement))
    .filter(recipe => destination !== 'repository' || recipe.distribution !== 'local-only')
    .map(recipe => ({ recipe, score: wanted.filter(tag => recipe.tags.includes(tag)).length }))
    .filter(({ score }) => wanted.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score || a.recipe.id.localeCompare(b.recipe.id))
    .map(({ recipe }) => recipe);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, file, ...tags] = process.argv.slice(2);
  if (!['validate', 'verify', 'review', 'select'].includes(command) || !file) {
    console.error('usage: node catalog.mjs validate|review|select CATALOG.json [TAG ...]; verify CATALOG.json REVIEW_DIRECTORY');
    process.exitCode = 2;
  } else {
    try {
      const catalog = validateCatalog(JSON.parse(readFileSync(file, 'utf8')));
      if (command === 'verify') {
        if (!tags[0]) throw new Error('verify requires REVIEW_DIRECTORY');
        verifyPreviewFiles(catalog, tags[0]);
        console.log('OK: preview hashes match actual files');
      } else console.log(command === 'validate' ? `OK: ${catalog.recipes.length} recipes` : JSON.stringify(selectRecipes(catalog, { tags, mode: command === 'review' ? 'review' : 'production' }), null, 2));
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
