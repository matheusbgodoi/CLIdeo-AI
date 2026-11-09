import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {test} from 'node:test';

const root = resolve('skills/clideo/cinetic');
test('the source-pinned Cinetic toolkit retains every upstream byte and has no competing skill entry', () => {
  const upstream = JSON.parse(readFileSync(join(root, 'UPSTREAM.json')));
  assert.equal(upstream.commit, 'f4bbfc844877891fe92279d47b7874fb44d485ae');
  assert.ok(!existsSync(join(root, 'SKILL.md')));
  for (const [path, expected] of Object.entries(upstream.sha256)) {
    const file = join(root, path === 'SKILL.md' ? 'UPSTREAM-SKILL.md' : path);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), expected, path);
  }
});
