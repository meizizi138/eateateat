export const ORIGIN={id:'seu-sipailou-south',name:'东南大学四牌楼校区南门',longitude:118.794048,latitude:32.053441,city:'南京',amap_poi_id:'B00190AZ10',source_url:'https://www.amap.com/place/B00190AZ10'};
export function partyEvidence(r,n,offers=[]){
 if(n===1)return {known:true,text:'单人选餐'};
 const text=r.table_evidence||'';
 const range=text.match(/(\d+)\s*[—–-]\s*(\d+)\s*人桌/);
 const atLeast=text.match(/(\d+)人以上大桌/);
 if(range&&n<=Number(range[2]))return {known:true,text:`页面记录${range[0]}`};
 if(atLeast&&n<=Number(atLeast[1]))return {known:true,text:'页面记录10人以上大桌'};
 const bundle=offers.find(o=>o.restaurant_id===r.id&&o.people_explicit===n&&!['代金券','单品','儿童餐'].includes(o.kind));
 if(bundle&&n<=4)return {known:true,text:`有${n}人套餐记录`};
 if(bundle)return {known:false,text:`有${n}人套餐，同桌待确认`};
 return {known:false,text:n>4?'大桌容量待确认':'同桌情况待确认'};
}
export function assess(r,f,offers=[]){
 const unmet=[],unknown=[],matched=[];
 const categories=f.categories||[];
 if(categories.length&& !categories.includes(r.filter_category))unmet.push('餐类不符');else matched.push('餐类符合');
 if(r.reference_price_cny==null)unknown.push('人均待确认');
 else if(r.reference_price_cny<f.priceMin)unmet.push(`低于预估最低价¥${Math.round((f.priceMin-r.reference_price_cny)*100)/100}/人`);
 else if(r.reference_price_cny>f.priceMax)unmet.push(`高于预估最高价¥${Math.round((r.reference_price_cny-f.priceMax)*100)/100}/人`);
 else matched.push('价格区间内');
 const route=r.route;
 if(f.minutes>0){if(!route||!Number.isFinite(route.minutes))unknown.push('路程待查询');else if(route.minutes>f.minutes)unmet.push(`路程超出${route.minutes-f.minutes}分钟`);else matched.push('时间圈内');}
 const tier=unmet.length?'relaxed':unknown.length?'pending':'exact';
 return {restaurant:r,unmet,unknown,matched,tier,score:matched.length*6-unknown.length*3-unmet.length*20+(r.reference_price_cny!=null?3:0)+(route?4:0)};
}
export function recommend(restaurants,filters,offers=[],sort='match',keyword=''){
 const tokens=String(keyword||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
 const arr=restaurants.filter(r=>{
  if(!tokens.length)return true;
  const hay=[r.name,r.address,r.category,r.filter_category,r.area||''].join(' ').toLowerCase();
  return tokens.every(t=>hay.includes(t));
 }).map(r=>assess(r,filters,offers));
 const tier={exact:0,pending:1,relaxed:2};
 arr.sort((a,b)=>{
  const t=tier[a.tier]-tier[b.tier];if(t)return t;
  if(sort==='price'){const diff=(a.restaurant.reference_price_cny??Infinity)-(b.restaurant.reference_price_cny??Infinity);if(diff)return diff;}
  if(sort==='time'){const diff=(a.restaurant.route?.minutes??Infinity)-(b.restaurant.route?.minutes??Infinity);if(diff)return diff;}
  if(sort==='rating'){const diff=(b.restaurant.rating??-1)-(a.restaurant.rating??-1);if(diff)return diff;}
  return b.score-a.score||a.restaurant.id.localeCompare(b.restaurant.id);
 });return arr;
}
export function routeUrl(r,embedded=false,mode='bus'){
 if(!Number.isFinite(r.longitude)||!Number.isFinite(r.latitude))return null;
 const p=new URLSearchParams({from:`${ORIGIN.longitude},${ORIGIN.latitude},${ORIGIN.name}`,to:`${r.longitude},${r.latitude},${r.name}`,type:mode,policy:'0'});
 return (embedded?'https://www.amap.com/ssr/embed/dir?':'https://uri.amap.com/navigation?')+p.toString();
}
export function amapSearch(r){return 'https://uri.amap.com/search?'+new URLSearchParams({keyword:`南京 ${r.name} ${r.address}`,city:'南京',view:'list',src:'shiquan'});}
export function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
