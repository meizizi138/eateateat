// 测试：数据分片完整性
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const read = (f) => JSON.parse(readFileSync(path.join(DATA, f), 'utf8'));

const index = read('index.json');
const all = index.chunks.flatMap((c) => read(c));

const REQUIRED = ['id', 'name', 'reference_price_cny', 'business_hours', 'address', 'route', 'latitude', 'longitude', 'filter_category'];

test('索引与分片一致', () => {
  assert.ok(index.chunks.length > 0);
  assert.equal(all.length, index.count);
  for (const c of index.chunks) assert.ok(existsSync(path.join(DATA, c)), c);
});

test('每家店关键字段齐全（无空白）', () => {
  const bad = all.filter((r) => REQUIRED.some((k) => r[k] == null || r[k] === '' || r[k] === '[]'));
  assert.equal(bad.length, 0, '缺字段: ' + bad.slice(0, 5).map((r) => r.id).join(','));
});

test('id 唯一，价格为数字，路线分钟为正', () => {
  const ids = new Set();
  for (const r of all) {
    assert.ok(!ids.has(r.id), '重复 id ' + r.id);
    ids.add(r.id);
    assert.equal(typeof r.reference_price_cny, 'number');
    assert.ok(r.reference_price_cny > 0);
    assert.equal(typeof r.route.minutes, 'number');
    assert.ok(r.route.minutes > 0);
    assert.ok(['步行', '公交', '地铁'].includes(r.route.mode));
  }
});

test('价格档位分布没有失衡（不能全是便宜店或全是贵店）', () => {
  const cheap = all.filter((r) => r.reference_price_cny < 45).length;
  const dine = all.filter((r) => r.reference_price_cny >= 110).length;
  assert.ok(cheap / all.length > 0.1, '便宜档太少');
  assert.ok(dine / all.length > 0.1, '正餐档太少');
});
