// 打包发布目录 deploy/（Netlify Drop 用；GitHub Pages 直接用仓库根目录）
import { copyFileSync, cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'deploy');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const FILES = [
  'index.html', 'style.css', 'app.js', 'logic.js', 'sw.js',
  'icon.svg', 'manifest.webmanifest', 'og.png', 'robots.txt', 'sitemap.xml',
];
for (const f of FILES) {
  if (!existsSync(path.join(ROOT, f))) { console.log('skip missing', f); continue; }
  copyFileSync(path.join(ROOT, f), path.join(DIST, f));
  console.log('copy', f);
}
for (const dir of ['data', 'vendor']) {
  if (!existsSync(path.join(ROOT, dir))) { console.log('skip missing dir', dir); continue; }
  cpSync(path.join(ROOT, dir), path.join(DIST, dir), { recursive: true });
  console.log('copy', dir + '/');
}
console.log('deploy ready:', DIST);
