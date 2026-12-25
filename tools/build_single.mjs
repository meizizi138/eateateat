// 生成单文件版：食圈.html（双击即可用，离线可看，地图需联网加载瓦片）
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '提交');
mkdirSync(OUT, { recursive: true });

const read = (f) => readFileSync(path.join(ROOT, f), 'utf8');

// ---- 数据：把 index + 全部分片塞进一个对象 ----
const index = JSON.parse(read('data/index.json'));
const embedded = { 'index.json': index };
for (const c of index.chunks) embedded[c] = JSON.parse(read('data/' + c));

// ---- 脚本 ----
let logic = read('logic.js').replace(/^export\s+/gm, '');
let app = read('app.js');
app = app.replace(/^import\s*\{[^}]*\}\s*from\s*'\.\/logic\.js';\s*$/m, 'const e = escapeHtml;');
if (!app.includes('const e = escapeHtml')) throw new Error('import replace failed');
const leaflet = read('vendor/leaflet/leaflet.js');
const cluster = read('vendor/leaflet-markercluster/leaflet.markercluster.js');

// ---- 样式 ----
const css = [
  read('style.css'),
  read('vendor/leaflet/leaflet.css'),
  read('vendor/leaflet-markercluster/MarkerCluster.css'),
  read('vendor/leaflet-markercluster/MarkerCluster.Default.css'),
].join('\n');
if (css.includes('</style')) throw new Error('css contains </style');

// ---- 图标内联 ----
const iconSvg = read('icon.svg').replace(/\s+/g, ' ');
const iconUri = 'data:image/svg+xml;base64,' + Buffer.from(iconSvg).toString('base64');

// ---- 页面 ----
let html = read('index.html');
html = html.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">', `<link rel="icon" href="${iconUri}" type="image/svg+xml">`);
html = html.replace('<link rel="manifest" href="manifest.webmanifest">', '');
html = html.replace('<link rel="stylesheet" href="style.css">', `<style>${css}</style>`);

const json = JSON.stringify(embedded).replace(/</g, '\\u003c');
const scripts = [
  `<script>${leaflet}</script>`,
  `<script>${cluster}</script>`,
  `<script>window.__SHIQUAN_DATA__=${json};</script>`,
  `<script>(async()=>{\n${logic}\n${app}\n})().catch(err=>console.error(err));</script>`,
].join('\n');

if (!html.includes('<script type="module" src="app.js"></script>')) throw new Error('module script tag not found');
html = html.replace('<script type="module" src="app.js"></script>', scripts);

const outFile = path.join(OUT, '食圈.html');
writeFileSync(outFile, html, 'utf8');
console.log('单文件已生成:', outFile, (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + ' MB');

// 使用说明.txt 由提交包单独维护，这里不覆盖
