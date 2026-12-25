// 把 data.json + coordinates.json + routes.json 合并、裁剪空字段、排序后切片
// 产出 data/index.json + data/chunk-000.json ...（首片 200 家，优先放默认筛选能匹配的）
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHUNK = 200;
const read = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const data = read('data.json');
const coords = existsSync(path.join(ROOT, 'coordinates.json')) ? read('coordinates.json') : { coordinates: {} };
const routes = existsSync(path.join(ROOT, 'routes.json')) ? read('routes.json') : { routes: {} };

const EMPTY = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
  || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);

const merged = data.restaurants.map((r) => {
  const c = coords.coordinates?.[r.id] || {};
  const route = r.route && Number.isFinite(r.route.minutes) ? r.route
    : routes.routes?.[r.id] && Number.isFinite(routes.routes[r.id].minutes) ? routes.routes[r.id]
      : Number.isFinite(r.route_minutes) ? { minutes: r.route_minutes, mode: r.route_mode || '公交' } : null;
  const out = {
    ...r,
    longitude: r.longitude ?? c.longitude ?? null,
    latitude: r.latitude ?? c.latitude ?? null,
    route: route ? { minutes: route.minutes, mode: route.mode || '公交' } : null,
  };
  for (const k of Object.keys(out)) {
    if (k === 'route') continue;
    if (EMPTY(out[k])) delete out[k];
  }
  if (!out.route) out.route = null;
  return out;
});

// 默认筛选（人均 100–150 且 60 分钟内）能匹配的排前面，其次按评分
const defaultMatch = (r) => (r.reference_price_cny >= 100 && r.reference_price_cny <= 150
  && r.route && r.route.minutes <= 60) ? 0 : 1;
merged.sort((a, b) => defaultMatch(a) - defaultMatch(b)
  || (b.rating ?? -1) - (a.rating ?? -1)
  || (a.route?.minutes ?? 1e9) - (b.route?.minutes ?? 1e9));

const dir = path.join(ROOT, 'data');
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) {
  if (/^chunk-\d+\.json$/.test(f) || f === 'index.json') unlinkSync(path.join(dir, f));
}

const chunks = [];
for (let i = 0; i < merged.length; i += CHUNK) {
  const name = 'chunk-' + String(i / CHUNK).padStart(3, '0') + '.json';
  writeFileSync(path.join(dir, name), JSON.stringify(merged.slice(i, i + CHUNK)), 'utf8');
  chunks.push(name);
}

const index = {
  schema_version: 4,
  project: data.project,
  updated_at: data.updated_at,
  recorded_at: data.recorded_at,
  count: merged.length,
  chunk_size: CHUNK,
  chunks,
  statistics: data.statistics || {},
  notes: data.notes || [],
  offers: data.offers || [],
  source_dataset: data.source_dataset,
};
writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1), 'utf8');

const firstBytes = chunks.reduce((n, f) => n + readFileSync(path.join(dir, f)).length, 0);
console.log('合并后', merged.length, '家 →', chunks.length, '片，首片', readFileSync(path.join(dir, chunks[0])).length, 'bytes');
console.log('全部分片合计', firstBytes, 'bytes（对比原 data.json', readFileSync(path.join(ROOT, 'data.json')).length, '）');
