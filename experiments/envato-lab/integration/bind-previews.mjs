/** Bind existing rendered files to pending review entries. Does not approve or install. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { validateCatalog } from './catalog.mjs';

const [catalogPath, demoDirectory] = process.argv.slice(2);
if (!catalogPath || !demoDirectory) throw new Error('usage: node bind-previews.mjs CATALOG.json DEMO_DIRECTORY');
const catalog = validateCatalog(JSON.parse(readFileSync(catalogPath, 'utf8')));
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
const lab = resolve(dirname(catalogPath), '..');
let count = 0;
for (const recipe of catalog.recipes) {
  if (!recipe.prototype || recipe.status !== 'pending') continue;
  const path = join(demoDirectory, recipe.prototype.filename);
  if (!existsSync(path)) continue;
  recipe.preview = { path: `demos/${recipe.prototype.filename}`, sha256: hash(path) };
  recipe.prototype.rendererSha256 = hash(join(lab, recipe.prototype.renderPath));
  recipe.prototype.recipeSha256 = hash(join(lab, recipe.prototype.recipePath));
  count++;
}
validateCatalog(catalog);
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
console.log(`Bound ${count} previews; approvals unchanged.`);
