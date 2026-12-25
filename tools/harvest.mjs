/**
 * 网格版数据收割：在四牌楼周边铺网格，尽可能多地把「字段齐全」的餐饮拉出来。
 *
 *   node work/harvest.mjs [目标家数]
 *
 * 决定规模的三个旋钮（改常量即可）：
 *   BBOX      覆盖范围（经纬度）
 *   STEP      网格间距（度），0.009 ≈ 1km
 *   RADIUS    每个圆心的检索半径（米）
 *
 * 结果累进到 work/amap-cache.json：中断重跑接着上次的走，不重复烧额度。
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = path.join(ROOT, 'work');
mkdirSync(WORK, { recursive: true });
const KEY_FILE = path.join(WORK, 'amap-key.txt');
const KEY = (process.env.AMAP_KEY || (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8') : '')).trim();
if (!KEY) { console.error('缺少高德 Key：设置环境变量 AMAP_KEY，或写入 work/amap-key.txt'); process.exit(1); }
const CACHE_FILE = path.join(WORK, 'amap-cache.json');
const cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, 'utf8')) : { pois: {}, routes: {} };
cache.pois ??= {};
cache.routes ??= {};
const saveCache = () => writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf8');

const TARGET = Number(process.argv[2] || 1500);
const ORIGIN = { lng: 118.7956, lat: 32.0569, name: '东南大学四牌楼校区南门' };
const CITY = '025';
// 玄武 / 秦淮 / 鼓楼 核心圈
const BBOX = { west: 118.735, east: 118.855, south: 32.010, north: 32.095 };
const STEP = 0.009;
const RADIUS = 1100;
const PAGES = 3;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
let quotaHit = false;

async function api(pathname, params, tries = 3) {
  const url = new URL('https://restapi.amap.com' + pathname);
  url.searchParams.set('key', KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      calls++;
      const res = await fetch(url, { headers: { 'User-Agent': 'shiquan-harvest/2.0' } });
      const json = await res.json();
      if (json.status === '1') return json;
      const info = String(json.info || '');
      if (/DAILY|OVER_LIMIT|quota.*day|今日.*额度/i.test(info)) {
        quotaHit = true;
        throw new Error('DAILY_QUOTA: ' + info);
      }
      if (/QPS|FREQUENT|TOO_FAST/i.test(info)) {
        await sleep(1500 * attempt);
        continue;
      }
      if (attempt === tries) return { pois: [], routes: [], status: '0' };
      await sleep(900 * attempt);
    } catch (e) {
      if (quotaHit) throw e;
      if (attempt === tries) return { pois: [], status: '0' };
      await sleep(800 * attempt);
    }
  }
  return { pois: [], status: '0' };
}

function haversineM(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

const isNum = (v) => v !== undefined && v !== null && v !== '' && v !== '[]' && Number.isFinite(Number(v)) && Number(v) > 0;

function classify(poi) {
  const t = (poi.type || '') + ' ' + (poi.name || '');
  if (/日本|日式|寿司|居酒屋|寿喜烧|拉面|天妇罗|烧鸟|刺身|料理/.test(t)) return '日式';
  if (/韩国|韩式|烤肉|部队锅|石锅|冷面/.test(t)) return '韩式';
  if (/火锅|自助|烧烤|烤鱼|西餐|牛排|披萨|意面|铁板烧/.test(t)) return '火锅自助及其他正餐';
  if (/快餐|小吃|面馆|米线|米粉|汉堡|饺子|包子|馄饨|粥|麻辣烫|炸鸡|盖饭|简餐|汤包|板面|锅贴/.test(t)) return '快餐小吃';
  return '家常及地方菜';
}

async function harvestPois() {
  const centers = [];
  for (let lng = BBOX.west; lng <= BBOX.east; lng += STEP) {
    for (let lat = BBOX.south; lat <= BBOX.north; lat += STEP) centers.push([lng, lat]);
  }
  console.log(`网格圆心 ${centers.length} 个，半径 ${RADIUS}m，每圆心 ${PAGES} 页`);
  let n = 0;
  for (const [lng, lat] of centers) {
    n++;
    let empty = 0;
    for (let page = 1; page <= PAGES; page++) {
      const j = await api('/v3/place/around', {
        location: `${lng.toFixed(6)},${lat.toFixed(6)}`, radius: RADIUS, types: '050000',
        offset: 25, page, extensions: 'all', sortrule: 'weight',
      });
      const pois = j.pois || [];
      let added = 0;
      for (const p of pois) {
        if (!p?.id || !p.name) continue;
        if (!cache.pois[p.id]) { cache.pois[p.id] = p; added++; }
      }
      if (page === 1) console.log(`[${n}/${centers.length}] 圆心 (${lng.toFixed(3)},${lat.toFixed(3)}) 返回 ${pois.length}，新增 ${added}，库内 ${Object.keys(cache.pois).length}，调用 ${calls}`);
      if (pois.length < 25) { empty++; if (empty) break; }
      await sleep(480);
    }
    if (n % 5 === 0) saveCache();
    if (Object.keys(cache.pois).length > 8000) break;
  }
  saveCache();
}

function pick(pool, target) {
  const bandOf = (p) => {
    const c = Number(p.biz_ext?.cost) || 0;
    return c < 45 ? 'cheap' : c < 110 ? 'mid' : 'dine';
  };
  const bands = { cheap: [], mid: [], dine: [] };
  for (const p of pool) bands[bandOf(p)].push(p);
  for (const k of Object.keys(bands)) {
    bands[k].sort((a, b) =>
      (Number(b.biz_ext?.rating) || 0) - (Number(a.biz_ext?.rating) || 0) ||
      (Number(a.distance) || 9e9) - (Number(b.distance) || 9e9));
  }
  console.log('价格档位池:', Object.fromEntries(Object.entries(bands).map(([k, v]) => [k, v.length])));
  const ratio = { cheap: 0.4, mid: 0.35, dine: 0.25 };
  const out = [];
  for (const k of Object.keys(ratio)) {
    out.push(...bands[k].slice(0, Math.round(target * ratio[k])));
  }
  // 不足补齐
  for (const k of ['cheap', 'mid', 'dine']) {
    if (out.length >= target) break;
    out.push(...bands[k].slice(Math.round(target * ratio[k]), Math.round(target * ratio[k]) + (target - out.length)));
  }
  return out.slice(0, target);
}

async function main() {
  console.log('目标家数', TARGET, '已有 POI', Object.keys(cache.pois).length);
  if (Object.keys(cache.pois).length < 1500) await harvestPois();
  console.log('POI 库:', Object.keys(cache.pois).length, '累计调用', calls);

  const DRINK = /咖啡|奶茶|冷饮|茶艺|茶馆|甜品|面包|蛋糕|冰淇淋|冰淇凌|酸奶|鲜奶|果茶|饮料|果汁|酒馆|酒吧|烘焙|糕团|糕点|刨冰|糖水|冰室|bakery|bread|coffee|cafe|tea\s*house/i;
  const CLOSED = /暂停营业|已关闭|停业|歇业/;

  const blank = (v) => v == null || typeof v !== 'string' || v.trim() === '' || v.trim() === '[]';
  const usable = Object.values(cache.pois).filter((p) => {
    if (!/餐饮/.test(p.type || '')) return false;
    if (DRINK.test((p.type || '') + p.name)) return false;
    if (CLOSED.test(p.name)) return false;
    if (blank(p.biz_ext?.open_time) || blank(p.address) || blank(p.location)) return false;
    return isNum(p.biz_ext?.cost);
  });
  console.log('字段齐全:', usable.length);

  const picked = pick(usable, TARGET);
  console.log('入选:', picked.length, '开始查路线…');

  const out = [];
  let i = 0;
  for (const p of picked) {
    i++;
    const [lng, lat] = p.location.split(',').map(Number);
    const key = `${lng},${lat}`;
    let route = cache.routes[key];
    if (!route) {
      try {
        const j = await api('/v3/direction/transit/integrated', {
          origin: `${ORIGIN.lng},${ORIGIN.lat}`, destination: `${lng},${lat}`,
          city: CITY, cityd: CITY, strategy: 0, nightflag: 0,
        });
        const transits = j.route?.transits || [];
        const dur = transits.map((t) => Number(t.duration)).filter((x) => x > 0).sort((a, b) => a - b)[0];
        if (dur) {
          const seg = transits.find((t) => Number(t.duration) === dur) || transits[0];
          const subway = (seg?.segments || []).some((s) => String(s.bus?.buslines?.[0]?.type || '').includes('地铁'));
          route = { minutes: Math.max(1, Math.round(dur / 60)), mode: subway ? '地铁' : '公交' };
        } else {
          const w = await api('/v3/direction/walking', { origin: `${ORIGIN.lng},${ORIGIN.lat}`, destination: `${lng},${lat}` });
          const d2 = w.route?.paths?.[0]?.duration;
          if (Number(d2) > 0) route = { minutes: Math.max(1, Math.round(Number(d2) / 60)), mode: '步行' };
        }
        if (route) { cache.routes[key] = route; if (i % 20 === 0) saveCache(); }
        await sleep(480);
      } catch (e) {
        if (quotaHit) { console.log('额度用尽，停在', i, '家'); break; }
      }
    }
    if (route) out.push({ poi: p, lng, lat, route });
    if (i % 50 === 0) console.log(`  路线 ${i}/${picked.length}，成功 ${out.length}，调用 ${calls}`);
  }
  saveCache();
  console.log('成品:', out.length, '总调用:', calls);

  const now = new Date().toISOString().slice(0, 10);
  const restaurants = out.map((x, idx) => {
    const be = x.poi.biz_ext || {};
    return {
      id: 'AM' + String(idx + 1).padStart(4, '0'),
      name: x.poi.name,
      category: (x.poi.type || '').split(';').slice(-1)[0] || '餐厅',
      reference_price_cny: Number(be.cost),
      rating: isNum(be.rating) ? Number(be.rating) : null,
      review_count: null,
      address: x.poi.address,
      business_hours: be.open_time || null,
      table_evidence: null, private_room: null, phone_booking: null,
      phone: x.poi.tel && x.poi.tel !== '[]' ? x.poi.tel : null,
      parking: null, source_files: [], recommended_dishes: [],
      route_minutes: x.route.minutes, route_mode: x.route.mode, origin_gate: '南门', shop_url: null,
      recorded_at: now, screenshot_date: null, source_platform: '高德地图开放平台',
      verification_status: '高德 POI 字段齐全', source_urls: [], source_updated_at: now,
      longitude: x.lng, latitude: x.lat, coordinate_system: 'GCJ-02',
      amap_id: x.poi.id, filter_category: classify(x.poi),
      current_open_verified: false, route_verified: true,
      distance_m: haversineM(ORIGIN, { lat: x.lat, lng: x.lng }), subratings: {},
    };
  });

  const stats = {
    门店数: restaurants.length,
    有参考人均: restaurants.filter((r) => r.reference_price_cny).length,
    有营业时间: restaurants.filter((r) => r.business_hours).length,
    有评分: restaurants.filter((r) => r.rating).length,
    已补路线: restaurants.filter((r) => r.route_minutes).length,
    半径米: RADIUS, 网格间距度: STEP,
  };
  const data = {
    schema_version: 3, project: '食圈 · 从四牌楼出发', recorded_at: now, updated_at: now,
    restaurants, offers: [],
    notes: [
      '门店来自高德地图开放平台网格检索（主城核心圈）。',
      '人均、营业时间、评分均为高德 POI 记录值，非实时；营业状态未逐家核实。',
      '路线为高德公交/地铁规划结果，单程，含步行与换乘，不含等位与用餐。',
    ],
    source_dataset: '高德 place/around 网格 + direction/transit',
    statistics: stats,
  };
  for (const f of ['data.json', 'coordinates.json', 'routes.json']) {
    const p = path.join(ROOT, f);
    if (existsSync(p)) copyFileSync(p, path.join(ROOT, f.replace(/\.json$/, '.bak.json')));
  }
  writeFileSync(path.join(ROOT, 'data.json'), JSON.stringify(data, null, 2), 'utf8');
  writeFileSync(path.join(ROOT, 'coordinates.json'), JSON.stringify({
    origin: ORIGIN,
    coordinates: Object.fromEntries(restaurants.map((r) => [r.id, { longitude: r.longitude, latitude: r.latitude, coordinate_system: 'GCJ-02' }])),
  }, null, 2), 'utf8');
  writeFileSync(path.join(ROOT, 'routes.json'), JSON.stringify({
    routes: Object.fromEntries(restaurants.map((r) => [r.id, { minutes: r.route_minutes, mode: r.route_mode }])),
  }, null, 2), 'utf8');
  console.log(JSON.stringify(stats, null, 1));
}

main().catch((e) => { console.error('失败:', e.message); saveCache(); process.exitCode = 1; });
