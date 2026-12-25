# 食圈 · 从四牌楼出发

东南大学四牌楼校区的「下一顿吃什么」决策工具。按人数、人均价格、餐类、单程路程筛选，
只展示字段齐全的门店，缺字段的店直接不进候选池——不编数据，也不留空白。

**线上地址**：<https://meizizi138.github.io/eateateat/>

![首屏](docs/home.jpg)

## 功能

- **筛选**：人数、人均价格区间、单程路程、餐类多选、关键词搜索（支持空格分词，如 `牛肉 成贤`）
- **分档**：条件匹配 / 待确认 / 需放宽，三档明确分开，不把待确认当作匹配
- **排序**：匹配优先、人均从低到高、路程从短到长、评分从高到低
- **地图**：列表 ⇄ 地图切换，Leaflet + 高德瓦片，标记按档位着色、自动聚合，点标记开详情
- **详情**：真实路线耗时与方式、内嵌小地图、营业时间、直线距离、电话、高德门店页
- **深链**：`?id=AM0235` 可直接打开某家店的详情；微信里发链接有卡片预览（OG 标签）
- **收藏**：本机收藏、导出 JSON、清空、**生成收藏分享链接**（`?fav=id1,id2`，对方打开自动导入）
- **分享图**：Canvas 生成 1080×1350 的 PNG，可下载或复制到剪贴板
- **移动端**：筛选改为抽屉，表单单列，适配排版
- **离线**：Service Worker 缓存外壳，断网也能打开（地图瓦片除外）
- **性能**：数据分片，首屏只加载 200 家（约 140 KB），其余后台静默加载

![地图](docs/map.jpg)
![详情](docs/detail.jpg)
![分享图](docs/share.jpg)
![手机端](docs/mobile.jpg)

## 本地运行

双击 `start.bat`，或手动起一个静态服务器：

```bat
py -m http.server 8123 --bind 127.0.0.1
```

打开 <http://127.0.0.1:8123/index.html>。

> 页面用了 ES Module，浏览器不允许从 `file://` 加载，必须走本地服务器。

## 目录结构

| 路径 | 作用 |
| --- | --- |
| `index.html` / `style.css` | 页面骨架与全部样式（含响应式断点） |
| `app.js` | 界面逻辑：加载、渲染、筛选、收藏、地图、分享、深链 |
| `logic.js` | 纯逻辑：`recommend` / `assess` 匹配打分、高德 URL、转义 |
| `data/index.json` | 数据索引：结构、统计、分片清单 |
| `data/chunk-*.json` | 门店分片，每片 200 家，坐标与路线已合入 |
| `data.json` | 完整原始数据（构建分片的输入，页面不再直接加载） |
| `coordinates.json` / `routes.json` | 坐标与路线中间产物 |
| `vendor/` | 自托管的 Leaflet 1.9.4 与 markercluster 1.5.3 |
| `sw.js` | Service Worker（网络优先，断网回退缓存） |
| `og.png` / `robots.txt` / `sitemap.xml` | 分享预览与搜索引擎 |
| `tools/harvest.mjs` | 高德网格抓取 → `data.json` 等 |
| `tools/build_data.mjs` | 合并、裁剪、排序、分片 → `data/` |
| `tools/build_dist.mjs` | 生成 `deploy/`（Netlify Drop 用） |
| `tests/` | 逻辑测试 + 数据完整性测试（`node --test tests/`） |
| `.github/workflows/` | `ci.yml` 测试；`refresh-data.yml` 每天自动更新数据 |
| `work/` | 本地抓取缓存与 Key（**已 gitignore，不提交**） |

## 数据从哪来

全部来自**高德地图开放平台**（`place/around` + `direction/transit`）：

- 以四牌楼南门为原点，主城核心圈铺 0.009° 网格（约 1 km 一格），140 个圆心各搜 1100 米
- 单次检索最多 600 条，靠网格叠加把库做到约 8000 个餐饮 POI
- 硬性过滤：人均 + 营业时间 + 地址 + 坐标 四项齐全才保留；咖啡/奶茶/甜品/糕点、已停业排除
- 按价格档 4:3.5:2.5 取样 1500 家，每家查一次真实公交/地铁耗时
- 评分、人均、营业时间取高德 POI 记录值，**不是实时**；出发前以商家为准

### 自动更新

仓库已配好 `Refresh data` 工作流：每天北京时间 03:17 自动重抓 → 重新分片 → 跑测试 → 提交。
需要你在 GitHub 仓库 **Settings → Secrets and variables → Actions** 里添加一个 Secret：

| 名称 | 值 |
| --- | --- |
| `AMAP_KEY` | 你的高德 Web 服务 Key（`work/amap-key.txt` 里那串） |

没有配 Secret 时工作流会直接失败，不影响网站访问。也可以手动触发：
Actions → Refresh data → Run workflow。

### 手动更新

```bat
node tools\harvest.mjs 1500     :: 想扩到更多家就改数字
node tools\build_data.mjs
node --test tests/
git add -A && git commit -m "更新数据" && git push
```

## 部署

- **GitHub Pages**：仓库 `Settings → Pages → Deploy from a branch → main / (root)`
- **Netlify Drop**：`node tools/build_dist.mjs` 生成 `deploy/`，把该文件夹拖到 <https://app.netlify.com/drop>
- 详细说明见 [DEPLOY.md](DEPLOY.md)

## 已知限制

- 出发地固定为四牌楼南门（换校门要重算全部路线，受接口额度限制）
- 桌位/包间/团购套餐无可靠数据源，已从界面移除而不是编造
- 「用餐人数」目前只影响整桌预算估算，不再影响推荐档位
- 评分仅来自高德单一来源
- 搜索不支持拼音和错别字纠错
- 收藏跨设备需要后端；当前用「收藏分享链接」代替
