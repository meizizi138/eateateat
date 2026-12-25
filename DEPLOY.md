# 部署

站点是纯静态的：没有后端、没有构建步骤，放到任何静态托管上就能跑。

线上地址：<https://meizizi138.github.io/eateateat/>

## GitHub Pages（当前使用）

仓库 `meizizi138/eateateat`，`Settings → Pages → Deploy from a branch → main / (root)`。
每次推送到 `main` 后约 1 分钟自动重新发布。

## Netlify Drop

```bat
node tools\build_dist.mjs
```

把生成的 `deploy/` 文件夹拖到 <https://app.netlify.com/drop> 即可。
`deploy/` 已含 `data/`（分片）、`vendor/`（自托管 Leaflet）、`sw.js` 等全部运行时文件。

## 自动更新数据

仓库的 `Refresh data` 工作流每天北京时间 03:17 自动运行：抓高德 → 分片 → 测试 → 提交。
首次使用需要加一个 Secret：

1. 打开 <https://github.com/meizizi138/eateateat/settings/secrets/actions>
2. **New repository secret** → Name 填 `AMAP_KEY` → Secret 填你的高德 Web 服务 Key
3. 也可以到 Actions → Refresh data → **Run workflow** 手动触发

## 手动更新

```bat
node tools\harvest.mjs 1500      :: 抓取（需环境变量 AMAP_KEY 或 work/amap-key.txt）
node tools\build_data.mjs        :: 合并、裁剪、分片到 data/
node --test tests/               :: 跑测试
git add -A && git commit -m "更新门店数据" && git push
```

## 注意事项

- **不要提交 `work/amap-key.txt`**：`.gitignore` 已排除 `work/`，但手动 `git add -f` 时留意。
- 运行时不再依赖任何境外静态资源：字体用系统字体，Leaflet / markercluster 已自托管在 `vendor/`。
  唯一的外网请求是高德地图瓦片（地图底图只能用它的）。
- 页面已改为 `.js` 后缀（不是 `.mjs`），避免托管平台把 `.mjs` 当 `application/octet-stream` 导致模块加载失败。
- 自定义域名：GitHub Pages 在仓库加 `CNAME` 文件并在域名商加 DNS 记录；Netlify / Cloudflare Pages 在控制台绑定。
