// 测试：logic.js 的纯逻辑
import test from 'node:test';
import assert from 'node:assert/strict';
import { ORIGIN, assess, recommend, routeUrl, amapSearch, escapeHtml, partyEvidence } from '../logic.js';

const base = {
  id: 'T1', name: '测试店', category: '快餐', filter_category: '快餐小吃',
  reference_price_cny: 30, address: '四牌楼 2 号', business_hours: '10:00-22:00',
  rating: 4.5, route: { minutes: 10, mode: '步行' }, longitude: 118.7956, latitude: 32.0569,
};
const filters = { people: 2, minutes: 60, priceMin: 20, priceMax: 50, categories: [], requireTable: false };

test('assess：所有条件满足时为 exact', () => {
  const r = assess(base, filters, []);
  assert.equal(r.tier, 'exact');
  assert.ok(r.matched.includes('餐类符合'));
  assert.ok(r.matched.includes('价格区间内'));
  assert.ok(r.matched.includes('时间圈内'));
});

test('assess：超价 / 超时 / 餐类不符进入 relaxed 并说明原因', () => {
  const expensive = assess({ ...base, reference_price_cny: 200 }, filters, []);
  assert.equal(expensive.tier, 'relaxed');
  assert.ok(expensive.unmet.some((x) => x.includes('高于预估最高价')));

  const slow = assess({ ...base, route: { minutes: 90, mode: '公交' } }, filters, []);
  assert.equal(slow.tier, 'relaxed');
  assert.ok(slow.unmet.some((x) => x.includes('路程超出')));

  const wrong = assess(base, { ...filters, categories: ['日式'] }, []);
  assert.equal(wrong.tier, 'relaxed');
  assert.ok(wrong.unmet.includes('餐类不符'));
});

test('assess：缺少人均或路线时进 pending（未知不按 0 算）', () => {
  const noPrice = assess({ ...base, reference_price_cny: null }, filters, []);
  assert.equal(noPrice.tier, 'pending');
  assert.ok(noPrice.unknown.includes('人均待确认'));

  const noRoute = assess({ ...base, route: null }, filters, []);
  assert.equal(noRoute.tier, 'pending');
  assert.ok(noRoute.unknown.includes('路程待查询'));
});

test('recommend：排序规则（匹配优先 / 价格 / 路程 / 评分）', () => {
  const list = [
    { ...base, id: 'A', reference_price_cny: 40, route: { minutes: 20, mode: '公交' }, rating: 4.0 },
    { ...base, id: 'B', reference_price_cny: 25, route: { minutes: 30, mode: '公交' }, rating: 4.8 },
    { ...base, id: 'C', reference_price_cny: 30, route: { minutes: 10, mode: '步行' }, rating: 4.2 },
  ];
  assert.deepEqual(recommend(list, filters, [], 'price').map((x) => x.restaurant.id), ['B', 'C', 'A']);
  assert.deepEqual(recommend(list, filters, [], 'time').map((x) => x.restaurant.id), ['C', 'A', 'B']);
  assert.deepEqual(recommend(list, filters, [], 'rating').map((x) => x.restaurant.id), ['B', 'C', 'A']);
});

test('recommend：多个关键词按空格拆分，全部命中才保留', () => {
  const list = [
    { ...base, id: 'K1', name: '老王牛肉面', address: '成贤街 1 号' },
    { ...base, id: 'K2', name: '老李火锅', address: '成贤街 2 号' },
  ];
  assert.deepEqual(recommend(list, filters, [], 'match', '牛肉 成贤').map((x) => x.restaurant.id), ['K1']);
  assert.deepEqual(recommend(list, filters, [], 'match', '老').map((x) => x.restaurant.id).sort(), ['K1', 'K2']);
  assert.equal(recommend(list, filters, [], 'match', '不存在的店').length, 0);
});

test('routeUrl / amapSearch / escapeHtml 的输出可用', () => {
  const u = routeUrl(base, false, 'bus');
  assert.ok(u.startsWith('https://uri.amap.com/navigation?'));
  assert.ok(u.includes(encodeURIComponent(ORIGIN.name)));
  assert.ok(amapSearch(base).includes('uri.amap.com/search'));
  assert.equal(escapeHtml('<b>"&\''), '&lt;b&gt;&quot;&amp;&#39;');
  assert.equal(routeUrl({ ...base, longitude: null }, false), null);
});

test('partyEvidence：不再依赖桌位，但仍可返回文本', () => {
  const s = partyEvidence(base, 1);
  assert.equal(s.known, true);
  const t = partyEvidence({ ...base, table_evidence: '7–10人桌' }, 8);
  assert.equal(t.known, true);
});
