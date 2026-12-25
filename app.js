import {ORIGIN,recommend,assess,routeUrl,amapSearch,escapeHtml as e} from './logic.js';
const $=s=>document.querySelector(s);let data,restaurants=[],allResults=[],activeTab='all',savedOnly=false,limit=12,currentDetail=null;
let favorites=new Set();try{favorites=new Set(JSON.parse(localStorage.getItem('shiquan:favorites')||'[]'));}catch{}
let applied={people:2,minutes:60,priceMin:100,priceMax:150,categories:[],requireTable:false};
const names={exact:'条件匹配',pending:'资料待确认',relaxed:'需放宽条件'};
const palettes={'日式':['#f6eee2','#a58351'],'韩式':['#f8eae3','#b77c60'],'家常及地方菜':['#eaf1e5','#789061'],'快餐小吃':['#f7f0dc','#b19850'],'火锅自助及其他正餐':['#eeeaf5','#9282a6']};
const icons={
 '日式':'<path d="M8 23h28a14 14 0 0 1-28 0ZM16 37h12M6 8l30 11M10 4l29 11M15 18c-4-4 3-5 0-9M24 19c-4-4 3-5 0-9"/>',
 '韩式':'<ellipse cx="22" cy="25" rx="17" ry="10"/><ellipse cx="22" cy="25" rx="11" ry="6"/><path d="M13 23h6m5 3h7M13 28h5M25 21h5M10 12l26-7M11 16l26-7"/>',
 '家常及地方菜':'<path d="M7 24h30M10 24a12 12 0 0 1 24 0M9 28h26l-4 8H13ZM20 10h4v2h-4ZM5 28h4m26 0h4"/>',
 '快餐小吃':'<path d="M8 24h28a14 14 0 0 1-28 0ZM17 37h10M14 19v-6m5 6V9m5 10v-7m5 7V8M11 7l23 5M12 4l24 5"/>',
 '火锅自助及其他正餐':'<path d="M10 22h25v8q0 9-12 9t-13-9ZM10 24H5v7h5m25-7h5v7h-5M15 17c-4-5 4-5 0-10m8 10c-4-5 4-5 0-10m8 10c-4-5 4-5 0-10M12 20h21"/>'};
function foodIcon(r){const [tint,ink]=palettes[r.filter_category]||palettes['家常及地方菜'];return `<div class="food-icon" style="--tint:${tint};--ink:${ink}" aria-hidden="true"><svg viewBox="0 0 44 44">${icons[r.filter_category]||icons['家常及地方菜']}</svg></div>`;}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),2200);}
function updateSaved(){ $('#savedCount').textContent=favorites.size;try{localStorage.setItem('shiquan:favorites',JSON.stringify([...favorites]));}catch{} }
function toggleSave(id){favorites.has(id)?favorites.delete(id):favorites.add(id);updateSaved();render();if(currentDetail===id)openDetail(id,false);toast(favorites.has(id)?'已加入收藏，下次慢慢选':'已取消收藏');}
function getForm(){return {people:Number($('#people').value),minutes:Math.round(Number($('#hours').value)*60),priceMin:Number($('#priceMin').value),priceMax:Number($('#priceMax').value),categories:[...document.querySelectorAll('#cuisines input:checked')].map(el=>el.value)};}
function budgetTotal(){const n=Number($('#people').value),lo=Number($('#priceMin').value),hi=Number($('#priceMax').value),valid=lo<=hi;$('#priceMax').setCustomValidity(valid?'':'最低价不能高于最高价');$('#priceError').hidden=valid;$('#totalBudget').textContent=n>0&&valid?`整桌预估 ¥${(n*lo).toLocaleString('zh-CN')}–${(n*hi).toLocaleString('zh-CN')}`:'请填写有效的价格区间';document.querySelectorAll('[data-people]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.people)===n||(Number(b.dataset.people)===6&&n>4)));document.querySelectorAll('[data-price-range]').forEach(b=>b.classList.toggle('selected',b.dataset.priceRange===`${lo},${hi}`));}
function card(x){const r=x.restaurant;let price=r.reference_price_cny==null?'<span class="price unknown">人均待确认</span>':`<span class="price"><small>¥</small>${e(r.reference_price_cny)}<small>/ 人</small></span>`;const source=r.source_platform||'';return `<article class="card" data-id="${e(r.id)}"><button class="favorite ${favorites.has(r.id)?'saved':''}" data-save="${e(r.id)}" aria-label="${favorites.has(r.id)?'取消收藏':'收藏'}${e(r.name)}" aria-pressed="${favorites.has(r.id)}">${favorites.has(r.id)?'♥':'♡'}</button><div class="card-top">${foodIcon(r)}<div class="card-title-block"><h3><button class="card-title" data-detail="${e(r.id)}">${e(r.name)}</button></h3><div class="card-sub">${e(r.category)}${r.area?' · '+e(r.area):''}</div></div></div><div class="card-facts">${price}${r.rating?`<span class="rating">★ ${e(r.rating)}<small>${source.includes('大众点评')?'大众点评':'来源页面'}评分</small></span>`:'<span class="rating"><small>暂无评分记录</small></span>'}</div><div class="route-line ${r.route?'':'unknown'}"><span aria-hidden="true">▣</span>${r.route?`<span class="route-time">约${e(r.route.minutes)}分钟</span><span>· ${e(r.route.mode||'公交')}参考</span>`:'路程待查询 · 高德可规划'}</div><div class="card-address" title="${e(r.address)}">${e(r.address)}</div><div class="card-bottom"><span class="status-badge ${x.tier}">${names[x.tier]}</span><span class="detail-label">查看详情</span></div><div class="reason">${e((x.unmet.length?x.unmet:x.unknown.length?x.unknown:x.matched).slice(0,2).join(' · '))}</div></article>`;}
function render(){
 if(!data)return;const filtered=savedOnly?restaurants.filter(r=>favorites.has(r.id)):restaurants;
 allResults=recommend(filtered,applied,data.offers,$('#sort').value,$('#keyword').value);
 const counts={all:allResults.length,exact:0,pending:0,relaxed:0};allResults.forEach(r=>counts[r.tier]++);
 $('#resultTitle').textContent=savedOnly?'你的选餐收藏夹':'为这一餐，圈出好去处';
 $('#activeSummary').innerHTML=[`${applied.people}人用餐`,`人均¥${applied.priceMin}–${applied.priceMax}`,applied.minutes?`单程≤${applied.minutes}分钟`:'不限路程',...(applied.categories.length?applied.categories:['全部餐类'])].map(x=>`<span>${e(x)}</span>`).join('');
 const text=counts.exact>=10?`${counts.exact}家符合已记录条件。路线为高德查询参考，出发前可查看最新方案。`:`${counts.exact}家符合已记录条件，${counts.pending}家有信息待确认。${counts.relaxed}家需放宽条件，已明确标注。${!savedOnly&&!$('#keyword').value?'先展示至少10家供比较，不把待确认当作匹配。':''}`;
 $('#resultMessage').textContent=text;document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===activeTab);b.querySelector('span').textContent=counts[b.dataset.tab];});
 const visible=activeTab==='all'?allResults:allResults.filter(x=>x.tier===activeTab);$('#cards').innerHTML=visible.slice(0,limit).map(card).join('');$('#empty').hidden=visible.length>0;$('#loadMore').hidden=visible.length<=limit;$('#showAll').hidden=visible.length<=limit;{const shown=Math.min(limit,visible.length);const next=Math.min(24,visible.length-shown);$('#loadMore').textContent=`再看 ${next} 家 · 已看 ${shown}/${visible.length}`;}
 $('#searchCount').textContent=`${restaurants.length}家可探索`;document.querySelectorAll('.hero-meta b').forEach(b=>b.textContent=restaurants.length);$('#discoverNav').classList.toggle('active',!savedOnly);$('#savedNav').classList.toggle('active',savedOnly);$('#savedTools').hidden=!savedOnly;$('#savedHint').textContent=`收藏 ${favorites.size} 家`;
}
function sourceLinks(r){return (r.source_urls||[]).map((u,i)=>`<a href="${e(u)}" target="_blank" rel="noopener noreferrer">${e(r.source_platform||'来源页面')}${i?' · 补充来源':''}</a>`).join('');}
function openDetail(id,show=true){
 const r=restaurants.find(x=>x.id===id);if(!r)return;currentDetail=id;try{const u=new URL(location.href);u.searchParams.set('id',id);history.replaceState(null,'',u.pathname+u.search);}catch{}const x=assess(r,applied,data.offers),offers=data.offers.filter(o=>o.restaurant_id===id);const route=r.route,url=routeUrl(r,false,route?.mode==='步行'?'walk':'bus');
 $('#detailContent').innerHTML=`<div class="detail-hero"><div class="eyebrow">${e(r.filter_category)} · 从四牌楼出发</div><h2 id="detailTitle">${e(r.name)}</h2><p>${e(r.address)}</p><div class="detail-facts"><div><strong>${r.reference_price_cny==null?'待确认':'¥'+e(r.reference_price_cny)}</strong><span>来源参考人均</span></div><div><strong>${route?e(route.minutes)+'分钟':'待查询'}</strong><span>高德出行参考耗时</span></div><div><strong>${r.rating?e(r.rating):'—'}</strong><span>${r.rating?'高德评分':'暂无评分记录'}</span></div></div></div><div class="detail-body"><div class="detail-status">${e(names[x.tier])}：${e((x.unmet.length?[...x.unmet,...x.unknown]:x.unknown.length?x.unknown:x.matched).join('；'))}。</div><section class="detail-section"><h3>怎么去吃这一餐<span class="section-label">高德地图 · 公交 / 地铁</span></h3><p>起点：${e(ORIGIN.name)}<br>终点：${e(r.name)}</p>${route?`<div class="route-summary"><div><b>${e(route.minutes)}<small> 分钟</small></b><span>　单程参考</span></div><span>${e(route.mode||'公交')}</span></div><p class="route-source">来源：高德地图开放平台 · ${e(data.updated_at||data.recorded_at||'')} 查询。含步行、候车与换乘的规划结果，非实时保证。</p>`:'<div class="route-steps"><strong>尚未记录这家店的路线耗时</strong>在高德查看公交、地铁换乘和预计时间。未知路程不会被计入“时间圈内”。</div>'}<div class="route-actions"><a class="primary" href="${e(url||amapSearch(r))}" target="_blank" rel="noopener noreferrer">${url?'高德查看最新路线':'在高德定位餐厅'}</a>${url?'<button class="secondary" id="embedRoute">在此展开高德地图</button>':''}<button class="secondary" data-copy-address="${e(id)}">复制地址</button><button class="secondary" data-share-image="${e(id)}">生成分享图</button></div><div id="mapContainer"></div>${r.coordinate_note?`<p class="route-source">地点提示：${e(r.coordinate_note)}</p>`:''}</section><section class="detail-section"><h3>店铺资料<span class="section-label">${e(r.source_platform)}</span></h3><div class="info-grid"><div class="info-item"><small>营业时间（来源记录）</small><span>${e(r.business_hours||'尚未记录，出发前确认')}</span></div><div class="info-item"><small>直线距离</small><span>${r.distance_m?e(r.distance_m)+' 米':'—'}</span></div><div class="info-item"><small>菜系</small><span>${e(r.category)}</span></div><div class="info-item"><small>电话</small><span>${r.phone?e(r.phone):'高德未收录'}</span></div></div>${r.subratings?`<div class="rating-grid">${Object.entries(r.subratings).map(([k,v])=>`<div><strong>${e(v)}</strong><small>${e(k)}</small></div>`).join('')}</div>`:''}${r.recommended_dishes?.length?`<p style="margin-top:14px">截图推荐菜：${r.recommended_dishes.map(e).join('、')}</p>`:''}</section><section class="detail-section"><h3>信息从哪里来？</h3><p>${e(r.verification_status)}。${r.source_updated_at?'来源更新于'+e(r.source_updated_at)+'；':''}采集日期：${e(r.recorded_at)}。</p>${r.notes?`<p>${e(r.notes)}</p>`:''}<div class="source-list">${sourceLinks(r)}${r.source_files?.length?`<p>用户提供的点评截图：${r.source_files.map(e).join('、')}</p>`:''}${r.amap_id?`<a href="https://www.amap.com/place/${e(r.amap_id)}" target="_blank" rel="noopener noreferrer">高德门店页</a>`:''}</div><p>不同来源分别标注，未将其他平台数据标成大众点评数据。</p><div class="route-actions"><button class="secondary" data-save="${e(id)}">${favorites.has(id)?'取消收藏':'收藏这家店'}</button></div></section></div>`;
 $('#embedRoute')?.addEventListener('click',async()=>{
  const m=$('#mapContainer');if(!m)return;
  const btn=$('#embedRoute');
  const r2=restaurants.find(v=>v.id===currentDetail);
  if(!r2)return;
  btn.disabled=true;btn.textContent='正在加载地图…';
  try{
    await loadLeaflet();
    if(!window.L)throw new Error('leaflet');
    if(window.__detailMap){try{window.__detailMap.remove();}catch{}window.__detailMap=null;}
    m.innerHTML='<div id="detailMap" class="detail-map"></div><p class="route-source">虚线为直线示意，实际乘车方案请用「高德查看最新路线」。</p>';
    const map=window.L.map('detailMap',{scrollWheelZoom:false}).setView([r2.latitude,r2.longitude],14);
    window.L.tileLayer(MAP_TILE,{subdomains:'1234',maxZoom:18,attribution:'© 高德地图'}).addTo(map);
    window.L.circleMarker([ORIGIN.latitude,ORIGIN.longitude],{radius:8,color:'#145c45',weight:3,fillColor:'#ffffff',fillOpacity:1}).addTo(map).bindTooltip(ORIGIN.name,{direction:'top'});
    window.L.circleMarker([r2.latitude,r2.longitude],{radius:9,color:'#b5483f',weight:3,fillColor:'#b5483f',fillOpacity:.85}).addTo(map).bindTooltip(r2.name,{direction:'top'}).openTooltip();
    window.L.polyline([[ORIGIN.latitude,ORIGIN.longitude],[r2.latitude,r2.longitude]],{color:'#145c45',dashArray:'7 9',weight:2,opacity:.55}).addTo(map);
    map.fitBounds([[ORIGIN.latitude,ORIGIN.longitude],[r2.latitude,r2.longitude]],{padding:[34,34],maxZoom:16});
    window.__detailMap=map;
    btn.textContent='地图已展开';
  }catch(err){
    m.innerHTML='<p class="route-source">地图组件加载失败，请用上面的「高德查看最新路线」。</p>';
    btn.disabled=false;btn.textContent='再试一次';
  }
});
 if(show&&!$('#detailDialog').open)$('#detailDialog').showModal();
}
function dataInfo(){
 const total=restaurants.length;
 const priced=restaurants.filter(r=>r.reference_price_cny!=null).length;
 const routed=restaurants.filter(r=>r.route).length;
 const hours=restaurants.filter(r=>r.business_hours).length;
 const rated=restaurants.filter(r=>r.rating!=null).length;
 const st=data.statistics||{};
 $('#infoBody').innerHTML=`<div class="coverage"><div><b>${total}</b><span>候选门店</span></div><div><b>${priced}</b><span>有参考人均</span></div><div><b>${routed}</b><span>有高德路线</span></div><div><b>${hours}</b><span>有营业时间</span></div></div>
 <p>起点固定为东南大学四牌楼校区南门。单程时间含步行与换乘，不含等位和用餐，是高德路线规划的结果，不是实时路况。</p>
 <p>全部 ${total} 家门店来自高德地图开放平台的周边检索${st['半径米']?'（'+st['半径米']+' 米半径、'+st['网格间距度']+' 度网格）':''}。人均、营业时间、评分取高德 POI 的记录值，营业状态未逐家核实，出发前以商家实际为准。</p>
 <p>“条件匹配”只表示已记录字段符合筛选；“需放宽条件”会明确指出超价、超时或餐类不符。人均或路程缺失的门店不会进入候选池，也不按 0 元 / 0 分钟计算。</p>
 <p>${rated} 家有评分记录，其余显示“暂无评分记录”，不参与排序权重。收藏保存在当前浏览器，不会同步到其他设备。</p>
 <div class="source-list"><a href="data.json" download="食圈门店数据.json">下载门店数据</a><a href="${ORIGIN.source_url}" target="_blank" rel="noopener noreferrer">高德上的出发校门</a></div>`;
 $('#infoDialog').showModal();
}
document.addEventListener('click',async ev=>{const save=ev.target.closest('[data-save]');if(save){toggleSave(save.dataset.save);return;}const detail=ev.target.closest('[data-detail]');if(detail){openDetail(detail.dataset.detail);return;}const copy=ev.target.closest('[data-copy-address]');if(copy){const r=restaurants.find(x=>x.id===copy.dataset.copyAddress);try{await navigator.clipboard.writeText(r.address);toast('地址已复制');}catch{toast('复制未成功，可长按地址复制');}}});
document.querySelectorAll('.dialog-close').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',ev=>{if(ev.target===d){const r=d.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)d.close();}}));
$('#filters').addEventListener('submit',ev=>{ev.preventDefault();applied=getForm();limit=12;activeTab='all';render();if(innerWidth<781)$('#resultTitle').scrollIntoView({behavior:'smooth',block:'start'});});
$('#people').addEventListener('input',budgetTotal);$('#priceMin').addEventListener('input',budgetTotal);$('#priceMax').addEventListener('input',budgetTotal);
document.querySelectorAll('[data-people]').forEach(b=>b.addEventListener('click',()=>{$('#people').value=b.dataset.people;budgetTotal();}));
document.querySelectorAll('[data-price-range]').forEach(b=>b.addEventListener('click',()=>{const [lo,hi]=b.dataset.priceRange.split(',');$('#priceMin').value=lo;$('#priceMax').value=hi;budgetTotal();}));
$('#reset').addEventListener('click',()=>{$('#filters').reset();$('#keyword').value='';$('#sort').value='match';applied=getForm();limit=12;activeTab='all';budgetTotal();render();});
$('#sort').addEventListener('change',()=>{limit=12;render();});$('#keyword').addEventListener('input',()=>{limit=12;render();});
$('#tabs').addEventListener('click',ev=>{const b=ev.target.closest('[data-tab]');if(b){activeTab=b.dataset.tab;limit=12;render();}});
$('#loadMore').addEventListener('click',()=>{limit+=24;render();});$('#showAll').addEventListener('click',()=>{limit=99999;render();});$('#clearSearch').addEventListener('click',()=>{$('#keyword').value='';activeTab='all';render();});
$('#savedNav').addEventListener('click',()=>{savedOnly=true;activeTab='all';limit=12;render();$('#workspace').scrollIntoView({behavior:'smooth'});});$('#discoverNav').addEventListener('click',()=>{savedOnly=false;activeTab='all';render();});$('#dataInfo').addEventListener('click',dataInfo);
async function optionalJson(path){try{const r=await fetch(path);return r.ok?await r.json():{};}catch{return {};}}
function setDataUpdated(){const el=document.getElementById('dataUpdated');if(el&&data)el.textContent='数据更新于 '+(data.updated_at||data.recorded_at||'');}
async function fetchJson(path){if(window.__SHIQUAN_DATA__){const key=path.replace(/^data\//,'');if(Object.prototype.hasOwnProperty.call(window.__SHIQUAN_DATA__,key))return window.__SHIQUAN_DATA__[key];}const res=await fetch(path);if(!res.ok)throw new Error('load '+path);return res.json();}
let pendingDetailId=null;
function importFavorites(list){let added=0;for(const id of list){if(id&&!favorites.has(id)){favorites.add(id);added++;}}return added;}
try{
  const index=await fetchJson('data/index.json');
  data={...index,restaurants:[]};
  const first=await fetchJson('data/'+((index.chunks&&index.chunks[0])||'chunk-000.json'));
  restaurants=first.slice();
  data.restaurants=restaurants;
  updateSaved();budgetTotal();
  const params=new URLSearchParams(location.search);
  const favParam=params.get('fav');
  if(favParam){const added=importFavorites(favParam.split(','));if(added){updateSaved();toast(`已导入 ${added} 家收藏`);}}
  const idParam=params.get('id');
  if(idParam){pendingDetailId=idParam;const found=restaurants.find(r=>r.id===idParam);if(found){openDetail(idParam);pendingDetailId=null;}}
  render();setDataUpdated();
  (async()=>{
    const seen=new Set(restaurants.map(r=>r.id));
    const rest=(index.chunks||[]).slice(1);
    await Promise.all(rest.map(async(name)=>{
      try{
        const arr=await fetchJson('data/'+name);
        let added=0;
        for(const r of arr){if(!seen.has(r.id)){seen.add(r.id);restaurants.push(r);added++;}}
        if(added){data.restaurants=restaurants;render();setDataUpdated();}
        if(pendingDetailId){const found=restaurants.find(r=>r.id===pendingDetailId);if(found){openDetail(pendingDetailId);pendingDetailId=null;}}
      }catch(err){console.warn('分片加载失败',name,err);}
    }));
    if(pendingDetailId){toast('没有找到这家店');pendingDetailId=null;}
    render();
  })();
}catch{ $('#resultMessage').innerHTML='门店资料暂未加载成功…<button class="text-button" id="retryLoad">重新加载</button>';$('#retryLoad').addEventListener('click',()=>location.reload());}


/* ---- 移动端筛选抽屉 ---- */
(() => {
  const btn = document.querySelector('#mobileFilters');
  const ws = document.querySelector('#workspace');
  if (!btn || !ws) return;
  const panel = ws.querySelector('.filter-panel');
  const label = () => (ws.classList.contains('filters-open') ? '收起筛选' : '调整筛选');
  btn.textContent = label();
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', () => {
    const open = ws.classList.toggle('filters-open');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = label();
    if (open && panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  const form = document.querySelector('#filters');
  if (form) form.addEventListener('submit', () => {
    ws.classList.remove('filters-open');
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = label();
  });
})();


/* ---- 回到顶部 ---- */
(() => {
  const btn = document.querySelector('#toTop');
  if (!btn) return;
  const onScroll = () => { btn.hidden = window.scrollY < 600; };
  window.addEventListener('scroll', onScroll, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  onScroll();
})();

/* ---- 收藏导出 / 清空（与主逻辑同一模块作用域） ---- */
(() => {
  const exportBtn = document.querySelector('#exportSaved');
  const clearBtn = document.querySelector('#clearSaved');
  if (!exportBtn || !clearBtn) return;
  const download = (text, filename) => {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  exportBtn.addEventListener('click', () => {
    const rows = restaurants.filter((r) => favorites.has(r.id));
    if (!rows.length) { toast('还没有收藏的店'); return; }
    const payload = rows.map((r) => ({
      店名: r.name, 菜系: r.filter_category, 人均: r.reference_price_cny,
      评分: r.rating, 地址: r.address, 营业时间: r.business_hours,
      单程分钟: r.route_minutes, 方式: r.route_mode, 来源: r.source_platform,
    }));
    download(JSON.stringify(payload, null, 2), '收藏门店.json');
    toast(`已导出 ${rows.length} 家`);
  });
  clearBtn.addEventListener('click', () => {
    if (!favorites.size) return;
    if (!confirm('清空全部收藏？此操作不可撤销。')) return;
    favorites.clear(); updateSaved(); render(); toast('收藏已清空');
  });
})();


/* ---- 地图视图（Leaflet + 高德瓦片） ---- */
const MAP_TILE = 'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}';
const mapState = { loaded: false, loading: false, promise: null, map: null, layer: null, visible: false };

function loadLeaflet() {
  if (window.L && window.L.markerClusterGroup) { mapState.loaded = true; return Promise.resolve(); }
  if (mapState.loaded) return Promise.resolve();
  if (mapState.loading) return mapState.promise;
  mapState.loading = true;
  const addCss = (href, id) => new Promise((res) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.id = id;
    l.onload = res; l.onerror = res;
    document.head.appendChild(l);
  });
  const addJs = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = res; s.onerror = () => rej(new Error('script ' + src));
    document.head.appendChild(s);
  });
  mapState.promise = (async () => {
    await Promise.all([
      addCss('vendor/leaflet/leaflet.css', 'leaflet-css'),
      addCss('vendor/leaflet-markercluster/MarkerCluster.css', 'mc-css'),
      addCss('vendor/leaflet-markercluster/MarkerCluster.Default.css', 'mc-default-css'),
    ]);
    await addJs('vendor/leaflet/leaflet.js');
    try { await addJs('vendor/leaflet-markercluster/leaflet.markercluster.js'); } catch {}
    mapState.loaded = true;
  })().catch((e) => { mapState.loading = false; throw e; });
  return mapState.promise;
}

function ensureMap() {
  if (mapState.map) return mapState.map;
  const el = document.getElementById('map');
  if (!el || !window.L) return null;
  const map = window.L.map(el, { scrollWheelZoom: true, attributionControl: true })
    .setView([ORIGIN.latitude, ORIGIN.longitude], 14);
  window.L.tileLayer(MAP_TILE, { subdomains: '1234', maxZoom: 18, attribution: '© 高德地图' }).addTo(map);
  window.L.circleMarker([ORIGIN.latitude, ORIGIN.longitude], {
    radius: 10, color: '#145c45', weight: 3, fillColor: '#ffffff', fillOpacity: 1,
  }).addTo(map).bindTooltip(ORIGIN.name, { direction: 'top' });
  mapState.map = map;
  if (window.L.markerClusterGroup) {
    mapState.layer = window.L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 46,
      spiderfyOnMaxZoom: true,
      chunkedLoading: true,
      iconCreateFunction: (cluster) => window.L.divIcon({
        html: `<span class="sq-cluster">${cluster.getChildCount()}</span>`,
        className: 'sq-cluster-wrap', iconSize: [34, 34],
      }),
    }).addTo(map);
  } else {
    mapState.layer = window.L.layerGroup().addTo(map);
  }
  return map;
}

function renderMap() {
  if (!mapState.visible || !mapState.map || !window.L) return;
  const map = mapState.map;
  mapState.layer.clearLayers();
  const visible = activeTab === 'all' ? allResults : allResults.filter((x) => x.tier === activeTab);
  const colors = { exact: '#145c45', pending: '#c9a227', relaxed: '#9aa79f' };
  const markers = visible.map((x) => {
    const r = x.restaurant;
    const color = colors[x.tier] || '#9aa79f';
    const m = window.L.marker([r.latitude, r.longitude], {
      icon: window.L.divIcon({
        className: 'sq-pin',
        html: `<span style="--c:${color}"></span>`,
        iconSize: [16, 16], iconAnchor: [8, 8],
      }),
      keyboard: true,
      title: r.name,
    });
    m.bindTooltip(`${r.name} · ¥${r.reference_price_cny} · ${r.route ? r.route.minutes + '分钟' : '—'}`);
    m.on('click', () => openDetail(r.id));
    return m;
  });
  if (mapState.layer.addLayers) mapState.layer.addLayers(markers);
  else markers.forEach((m) => m.addTo(mapState.layer));
  const pts = visible.map((x) => [x.restaurant.latitude, x.restaurant.longitude]);
  if (pts.length && pts.length <= 250) {
    map.fitBounds(pts, { padding: [28, 28], maxZoom: 16 });
  } else {
    map.setView([ORIGIN.latitude, ORIGIN.longitude], 13);
  }
  map.invalidateSize();
  const note = document.getElementById('mapNote');
  if (note) {
    const legend = '<span style="color:#145c45">●</span> 条件匹配　<span style="color:#c9a227">●</span> 待确认　<span style="color:#9aa79f">●</span> 需放宽　· 放大地图可展开聚合点';
    note.innerHTML = `地图显示 ${visible.length} 家` + '　' + legend;
  }
}

function setViewMode(mode) {
  const isMap = mode === 'map';
  mapState.visible = isMap;
  document.getElementById('viewList').classList.toggle('active', !isMap);
  document.getElementById('viewMap').classList.toggle('active', isMap);
  document.getElementById('viewList').setAttribute('aria-pressed', String(!isMap));
  document.getElementById('viewMap').setAttribute('aria-pressed', String(isMap));
  document.getElementById('mapView').hidden = !isMap;
  document.getElementById('cards').hidden = isMap;
  document.getElementById('empty').hidden = true;
  const more = document.getElementById('loadMore');
  const all = document.getElementById('showAll');
  if (isMap) {
    if (more) more.hidden = true;
    if (all) all.hidden = true;
    document.getElementById('mapView').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const pending = loadLeaflet().then(() => {
      if (!ensureMap()) {
        document.getElementById('mapNote').textContent = '地图组件没有加载成功，请检查网络后重试。';
        return;
      }
      renderMap();
    }).catch(() => {
      document.getElementById('mapNote').textContent = '地图组件没有加载成功，请检查网络后重试。';
    });
  } else {
    render();
  }
}

(() => {
  const listBtn = document.getElementById('viewList');
  const mapBtn = document.getElementById('viewMap');
  if (!listBtn || !mapBtn) return;
  listBtn.addEventListener('click', () => setViewMode('list'));
  mapBtn.addEventListener('click', () => setViewMode('map'));

  // render() 之后同步地图上的点
  const baseRender = render;
  render = function () {
    baseRender();
    if (mapState.visible) {
      if (mapState.map) renderMap();
      else loadLeaflet().then(() => { ensureMap(); renderMap(); }).catch(() => {});
    }
  };
})();


/* ---- 分享卡片（Canvas 绘制，无外部依赖） ---- */
const SHARE_FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Hiragino Sans GB",sans-serif';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function wrapLines(g, text, maxWidth, maxLines) {
  const chars = [...String(text)];
  const lines = [];
  let line = '';
  for (const ch of chars) {
    if (g.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
      if (maxLines && lines.length === maxLines) break;
    } else {
      line += ch;
    }
  }
  if (line && (!maxLines || lines.length < maxLines)) lines.push(line);
  if (maxLines && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (g.measureText(last).width > maxWidth - 30 && [...String(text)].length > lines.join('').length) {
      lines[maxLines - 1] = last.slice(0, -1) + '…';
    }
  }
  return lines;
}

function buildShareCanvas(r) {
  const x = assess(r, applied, data.offers);
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  // 底色
  g.fillStyle = '#f3f6f3';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(20,92,69,.05)';
  g.beginPath(); g.arc(W - 40, 120, 260, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(40, H - 80, 200, 0, Math.PI * 2); g.fill();

  // 卡片
  g.save();
  g.shadowColor = 'rgba(20,92,69,.10)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 14;
  g.fillStyle = '#ffffff';
  roundRect(g, 64, 96, W - 128, H - 200, 40);
  g.fill();
  g.restore();

  const left = 128;
  const innerW = W - 256;

  // 品牌
  g.fillStyle = '#145c45';
  roundRect(g, left, 168, 74, 74, 20);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `600 42px ${SHARE_FONT}`;
  g.textBaseline = 'middle';
  g.fillText('食', left + 24, 206);
  g.fillStyle = '#145c45';
  g.font = `700 44px ${SHARE_FONT}`;
  g.fillText('食圈', left + 96, 190);
  g.fillStyle = '#86958c';
  g.font = `400 24px ${SHARE_FONT}`;
  g.fillText('校园出发 · 南京好食', left + 96, 228);

  // 档位徽标
  const tierText = names[x.tier];
  const tierColor = x.tier === 'exact' ? '#145c45' : x.tier === 'pending' ? '#c9a227' : '#9aa79f';
  g.font = `500 26px ${SHARE_FONT}`;
  const tw = g.measureText(tierText).width + 44;
  g.fillStyle = 'rgba(20,92,69,.08)';
  roundRect(g, W - 128 - tw, 180, tw, 52, 26);
  g.fill();
  g.fillStyle = tierColor;
  g.fillText(tierText, W - 128 - tw + 22, 207);

  // 店名
  g.fillStyle = '#16221c';
  g.font = `700 58px ${SHARE_FONT}`;
  const nameLines = wrapLines(g, r.name, innerW, 2);
  let y = 330;
  for (const ln of nameLines) { g.fillText(ln, left, y); y += 72; }

  // 菜系
  g.fillStyle = '#86958c';
  g.font = `400 28px ${SHARE_FONT}`;
  g.fillText(r.category || r.filter_category, left, y + 6);
  y += 62;

  // 分隔线
  g.strokeStyle = '#e6ece7';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(left, y); g.lineTo(W - 128, y); g.stroke();
  y += 76;

  // 人均
  g.fillStyle = '#145c45';
  g.font = `700 96px ${SHARE_FONT}`;
  const price = r.reference_price_cny == null ? '—' : String(r.reference_price_cny);
  g.fillText('¥' + price, left, y);
  const pw = g.measureText('¥' + price).width;
  g.fillStyle = '#86958c';
  g.font = `400 30px ${SHARE_FONT}`;
  g.fillText('/ 人', left + pw + 12, y + 8);

  // 右侧两项
  g.textAlign = 'right';
  if (r.rating) {
    g.fillStyle = '#b8862b';
    g.font = `600 34px ${SHARE_FONT}`;
    g.fillText('★ ' + r.rating, W - 128, y - 12);
  }
  if (r.route) {
    g.fillStyle = '#5d6b62';
    g.font = `500 32px ${SHARE_FONT}`;
    g.fillText(`单程 ${r.route.minutes} 分钟 · ${r.route.mode || '公交'}`, W - 128, y + 40);
  }
  g.textAlign = 'left';
  y += 96;

  // 地址 / 营业时间
  g.fillStyle = '#48584f';
  g.font = `400 30px ${SHARE_FONT}`;
  const addrLines = wrapLines(g, r.address, innerW, 2);
  for (const ln of addrLines) { g.fillText(ln, left, y); y += 44; }
  if (r.business_hours) {
    g.fillStyle = '#86958c';
    g.font = `400 28px ${SHARE_FONT}`;
    g.fillText('营业 ' + r.business_hours, left, y + 8);
    y += 44;
  }

  // 推荐理由
  y += 34;
  g.fillStyle = '#6b7a71';
  g.font = `500 26px ${SHARE_FONT}`;
  g.fillText('为什么是这一家', left, y);
  y += 46;
  const chips = (x.matched && x.matched.length ? x.matched : ['条件匹配']).slice(0, 4);
  g.font = `500 28px ${SHARE_FONT}`;
  let cx = left;
  for (const item of chips) {
    const cw = g.measureText(item).width + 44;
    if (cx + cw > W - 128) { cx = left; y += 64; }
    g.fillStyle = '#eef4ef';
    roundRect(g, cx, y - 24, cw, 54, 27);
    g.fill();
    g.fillStyle = '#145c45';
    g.fillText(item, cx + 22, y + 4);
    cx += cw + 12;
  }

  // 水印
  g.save();
  g.globalAlpha = 0.045;
  g.fillStyle = '#145c45';
  g.font = `700 440px ${SHARE_FONT}`;
  g.fillText('食', W - 470, H - 300);
  g.restore();

  // 底部说明
  g.fillStyle = '#9aa79f';
  g.font = `400 24px ${SHARE_FONT}`;
  const foot = `从${ORIGIN.name}出发 · 高德数据 · ${(data.updated_at || '')}`;
  g.fillText(foot, left, H - 150);
  g.fillText('人均与营业时间来自高德商户记录，非实时，出发前请再确认。', left, H - 112);

  return c;
}

function openShare(id) {
  const r = restaurants.find((v) => v.id === id);
  if (!r) return;
  const canvas = buildShareCanvas(r);
  const url = canvas.toDataURL('image/png');
  const img = document.getElementById('shareImage');
  img.src = url;
  const link = document.getElementById('shareDownload');
  link.href = url;
  link.download = ('食圈-' + r.name).replace(/[\\/:*?"<>|]/g, '_') + '.png';
  document.getElementById('shareDialog').showModal();
}

document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-share-image]');
  if (btn) { openShare(btn.dataset.shareImage); return; }
  if (ev.target.closest('#shareCopy')) {
    const img = document.getElementById('shareImage');
    try {
      const blob = await (await fetch(img.src)).blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('图片已复制，可以粘贴到微信');
    } catch {
      toast('浏览器不允许复制图片，请用「下载图片」');
    }
  }
});


/* ---- 收藏链接分享 ---- */
(() => {
  const btn = document.querySelector('#shareSaved');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!favorites.size) { toast('还没有收藏的店'); return; }
    const u = new URL(location.href);
    u.searchParams.set('fav', [...favorites].join(','));
    u.searchParams.delete('id');
    const link = u.toString();
    try { await navigator.clipboard.writeText(link); toast(`已复制收藏链接（${favorites.size} 家）`); }
    catch { prompt('复制这个链接分享给朋友', link); }
  });
})();

/* ---- Service Worker（离线可用） ---- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}


/* ---- 关闭详情时清掉地址栏 id ---- */
(() => {
  const d = document.getElementById('detailDialog');
  if (!d) return;
  d.addEventListener('close', () => {
    try {
      const u = new URL(location.href);
      if (u.searchParams.has('id')) {
        u.searchParams.delete('id');
        history.replaceState(null, '', u.pathname + u.search);
      }
    } catch {}
  });
})();
