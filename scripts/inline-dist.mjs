import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const indexPath = join(dist, 'index.html');

if (!existsSync(indexPath)) throw new Error('dist/index.html not found; run vite build first');

let html = readFileSync(indexPath, 'utf8');

const resolveAsset = (ref) => join(dist, ref.replace(/^\.\//, ''));

html = html.replace(/<script type="module"[^>]*\ssrc="([^"]+)"[^>]*><\/script>/g, (_match, src) => {
  const js = readFileSync(resolveAsset(src), 'utf8');
  return `<script type="module">\n${js}\n</script>`;
});

html = html.replace(/<link rel="stylesheet"[^>]*\shref="([^"]+)"[^>]*>/g, (_match, href) => {
  const css = readFileSync(resolveAsset(href), 'utf8');
  return `<style>\n${css}\n</style>`;
});

html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, '');

if (/src="\.\/assets\//.test(html)) throw new Error('unresolved asset reference remains in dist/index.html');

writeFileSync(indexPath, html, 'utf8');
rmSync(join(dist, 'assets'), { recursive: true, force: true });
console.log('dist/index.html is self-contained');
