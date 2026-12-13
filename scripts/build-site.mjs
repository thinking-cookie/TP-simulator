// Copies only the files that should be published into dist/ (Cloudflare Pages output folder),
// and makes updates.html ("What's new") from CHANGELOG.md.
// The game itself is not built or changed: index.html is copied as-is.
// Left out on purpose: test/ and tracking-test/ (old copies of the game with no drive counter),
// Docs/, tests/, .github/, node_modules/, package files.
// Pages Functions are read from functions/ in the project root, not from dist/.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildUpdatesPage } from './changelog-page.mjs';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
const files = ['index.html', 'start.html', 'confirm.html', 'paid.html', 'privacy.html', 'admin.html', '404.html', '_routes.json'];
const dirs = ['screenshots'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of files) {
  const src = resolve(root, f);
  if (existsSync(src)) cpSync(src, resolve(out, f));
  else console.warn(`build-site: ${f} not found, skipped`);
}
for (const d of dirs) {
  const src = resolve(root, d);
  if (existsSync(src)) cpSync(src, resolve(out, d), { recursive: true });
}
// The public "What's new" page (/updates), made from CHANGELOG.md: only dated releases are shown.
writeFileSync(resolve(out, 'updates.html'), buildUpdatesPage(resolve(root, 'CHANGELOG.md')));
console.log('build-site: wrote', out);
