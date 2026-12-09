# 部署

站点是纯静态的：没有后端、没有构建步骤，把文件放到任何静态托管上就能跑。

发布产物在 `deploy/`（约 2 MB，9 个文件），也可以用仓库根目录直接发布。

## 方案 A：GitHub Pages（推荐）

仓库已经初始化好，本地有一次提交。你只需要建远程仓库并推上去。

1. 在 GitHub 新建一个仓库，**Public**，不要勾选 "Add a README"。
2. 在本机执行（把地址换成你自己的）：

```bat
cd /d D:\deepseek\.dsh\人工智能+
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git branch -M main
git push -u origin main
```

3. 打开仓库 **Settings → Pages**：
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，目录选 **/(root)**
   - Save
4. 等 30–60 秒，访问 `https://<你的用户名>.github.io/<仓库名>/`

> 仓库必须是 public：GitHub Pages 免费版不支持私有仓库发布。
> 公开意味着 `data.json`（1500 家门店）也会公开，这本来就是产品数据，没敏感信息。

## 方案 B：Netlify Drop（最快，拖一下就上线）

1. 打开 <https://app.netlify.com/drop>
2. 把 `D:\deepseek\.dsh\人工智能+\deploy` 整个文件夹拖进网页
3. 立刻得到一个 `https://xxx.netlify.app` 链接，可以马上发给别人

不需要先注册，想保留/改域名时再注册即可。

## 方案 C：Vercel

```bat
cd /d D:\deepseek\.dsh\人工智能+
npx vercel --prod
```

需要登录，首次会让你绑定账号。

## 注意事项

- **绝对不要提交 `work/amap-key.txt`**：那是你的高德 Key，泄露后别人可以烧你的额度。`.gitignore` 已经把 `work/` 整个排除了。
- 已改用 `.js` 后缀（原来是 `.mjs`）：部分托管平台会把 `.mjs` 当作 `application/octet-stream`，浏览器会拒绝加载 ES 模块、页面白屏。
- 自定义域名：Netlify / Vercel / Cloudflare Pages 都支持，GitHub Pages 需要加一条 CNAME 记录。

## 数据更新后怎么重新发布

```bat
node work\harvest.mjs 1500        :: 改数字即可扩到更多家
python work\make_deploy.py        :: 重新生成 deploy/
git add -A && git commit -m "更新门店数据"
git push
```

GitHub Pages 会在推送后自动重新发布。
