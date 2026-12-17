// 局内规则速查。只读取我方文明、我方政策和静态规则，不展开地图或未接触文明。
function districtGuide(returnCity,tab=""){
 const civ=G.ps[0].civ,own=returnCity!==undefined&&towns(0).some(c=>c.i===Number(returnCity));
 const title=k=>CIV.name(0,k)||ZONES[k][0],special=k=>title(k)!==ZONES[k][0];
 const sample=survey?.k||"commercial",jp=civ==="japan",market=civ==="mali";
 const industrial=tab?tab==="industrial":["forge","dam","orchard","canal"].includes(sample);
 const keysInOrder=[...(industrial?["forge","orchard","dam","canal"]:[]),sample,"commercial","harbor","forge","orchard","dam","canal","college","holy","theatre","plaza","waterpark","entertainment","camp","spaceport",...Object.keys(ZONES)];
 const rules=[...new Set(keysInOrder)].filter(k=>Object.hasOwn(ZONES,k)).map(k=>{
   const z=ZONES[k],effects=(DOUBLE_ZONE[k]||[]).filter(id=>CARDS[id]),live=effects.some(id=>active(0,id));
   return '<article style="--hue:'+z[5]+'" data-rule="'+k+'">'+
     '<div><strong>'+title(k)+'</strong>'+(special(k)?'<small>替代'+z[0]+'</small>':'')+
     '<span>'+(specialty(k)?"专业区":"免名额")+'</span></div>'+
     '<p>'+CIV.describe(0,k)+'</p>'+
     (effects.length?'<small class="'+(live?"active":"")+'">'+(live?"已翻倍":"相邻翻倍")+' · '+effects.map(id=>CARDS[id][0]).join(" / ")+'</small>':'')+'</article>'
 }).join("");
 const badges=(x,y,label,color)=>'<g transform="translate('+x+' '+y+')"><path d="M0-35 31-17.5V17.5L0 35-31 17.5V-17.5Z" fill="'+color+'" stroke="#efd89c" stroke-width="1.5"/><text text-anchor="middle" y="4" font-size="'+(label.length>=5?10:12)+'" font-weight="bold" fill="#ffffe0">'+label+'</text></g>';
 const water=title("harbor"),com=title("commercial"),pol=k=>(DOUBLE_ZONE[k]||[]).some(id=>active(0,id));
 const doubled=(k,n)=>pol(k)?" × 2 = +"+(n*2):"";
 const pair=jp?2:1,gold=2+pair+(market?0:2);
 const exit=own?button("cityPlan:"+Number(returnCity),"返回城市规划","small"):button("close",survey?"继续选址":"返回地图","small");
 if(tab==="catalog"&&typeof GS12!=="undefined")return districtCatalog(returnCity,exit);
 show("区域相邻速查",`<div class="districtBook">
   <div class="guideLead"><span>${getname(0)} · ${Object.keys(ZONES).length} 种区域</span><div class="guideTabs">
    <button data-example="trade" aria-pressed="${!industrial}">商港布局</button>
    <button data-example="industrial" aria-pressed="${industrial}">水利布局</button>
    <button data-example="catalog" aria-pressed="false">区域与建筑</button></div>${exit}</div>
   ${industrial?`<section class="districtExample">
    <svg aria-label="工业区紧邻堤坝和水渠" role="img" viewBox="0 0 166 134">
     <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#5dbdce" stroke-width="6" stroke-linecap="round"/>
     <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#c4f5ed" stroke-width="1.3"/>
     ${badges(57,39,"堤坝","#2f697c")}${badges(122,39,title("orchard"),"#227c77")}${badges(89.5,95,"工业区","#a44e2e")}
    </svg>
    <div><h3>哪里适合留给工业区？</h3>
    <p>先看紧挨市中心的哪一格能修${title("orchard")}，再找符合堤坝条件的泛滥平原。把两者都能挨到的地块留给工业区。</p>
    <p><b>工业区 +${4+pair}${doubled("forge",4+pair)} 生产力</b> · ${title("orchard")} +2，堤坝 +2，两个区域 +${pair}。未计图外其他来源。</p></div>
   </section>
   <div class="guideTip"><b>别只盯着矿山。</b>运河同样给相邻工业区 +2 生产力。石材要建成采石场才给相邻工业区 +1；铁本身就给 +1。矿山和伐木场则分别凑对。</div>`: `
   <section class="districtExample">
    <svg aria-label="沿河商业区、市中心和港口三者互相相邻" role="img" viewBox="0 0 166 134">
      <path d="M39 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#5dbdce" stroke-width="6" stroke-linecap="round"/>
      <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#c4f5ed" stroke-width="1.3"/>
      ${badges(57,39,market?"曼丁哥市场":"商业中心","#92632d")}${badges(122,39,"市中心","#a84d4a")}${badges(89.5,95,"港口","#187881")}
    </svg>
    <div><h3>沿河建城，港口放哪格？</h3>
    <p>让港口同时挨着市中心和临河的${com}。只算这三格，周围没有鱼或其他区域：</p>
    <p><b>${com} +${gold}${doubled("commercial",gold)} 金币</b> · 临河 +2${market?"":"，邻港口 +2"}，两个区域 +${pair}。</p>
    <p><b>${water} +${2+pair}${doubled("harbor",2+pair)} 金币</b> · 邻市中心 +2，两个区域 +${pair}。</p></div>
   </section>
   <div class="guideTip"><b>市场不是独立区域。</b>在${com}内建市场，固定 +2 金币，不受相邻翻倍影响。同城的市场和灯塔合计只增加 1 条商路容量。</div>`}
   <h3>怎么读选址数字</h3>
   <p>市中心也算区域。同一格可以同时提供专项和普通区域加成。不同的“每 2 个”各自向下取整，不能混凑。${jp?"日本按每个相邻区域计 1 点。":""}地图数字含生效政策；城市净变化还会算上周围区域与市民换岗。</p>
   <div class="districtRules">${rules}</div>
   <p class="guideFoot">只列本地版的适用规则。按 L 查看特殊地貌；“石”是可建采石场的石材，浅色雪峰是山脉，低矮土坡是丘陵。</p>
   </div>`)
 for(const b of document.querySelectorAll(".guideTabs button")){
   b.onclick=()=>{districtGuide(returnCity,b.dataset.example);(b.dataset.example==="catalog"?$("catalogQuery"):document.querySelector('.guideTabs [aria-pressed=true]'))?.focus({preventScroll:true})}
 }
}

// 目录来自规则对照表；只显示当前玩家的政策和本地可用效果，不查询其它文明或城市。
function districtCatalog(returnCity,exit){
 const {districts}=GS12;
 const buildings=GS12.buildings.map(x=>{
   const k=Buildings12.plants[x.key]?.fuel;
   if(!k||discovered14(0,k))return x;
   return {...x,supply:{...x.supply,source:"燃料"},interactions:[]}
 });
 const db=new Map([...districts,...buildings].map(x=>[x.id,x]));
 const status={playable:"已接入",partial:"部分接入",reference:"仅供对照"};
 const badge=x=>'<small data-status="'+x.status+'">'+status[x.status]+'</small>';
 const label=id=>db.get(id)?.name;
 const names=ids=>(ids||[]).map(label).filter(Boolean).join("、");
 // 对照数字与当局规则分开。一次只展开当前条目；不从网络读取参考页。
 const country={maya:"玛雅",greece:"希腊",rome:"罗马",england:"英国",mali:"马里",vietnam:"越南",kongo:"刚果",germany:"德国",gaul:"高卢",brazil:"巴西",korea:"朝鲜",zulu:"祖鲁",russia:"俄罗斯",byzantium:"拜占庭",phoenicia:"腓尼基",macedon:"马其顿",japan:"日本",america:"美国",ottoman:"奥斯曼",arabia:"阿拉伯",maori:"毛利",portugal:"葡萄牙",mongolia:"蒙古",babylon_stk:"巴比伦",khmer:"高棉",norway:"挪威",poland:"波兰",hungary:"匈牙利",aztec:"阿兹特克",georgia:"格鲁吉亚"};
 const owner=x=>x.exclusiveTo?.startsWith("belief_")?"特定信仰":x.exclusiveTo==="leader_kristina"?"克里斯蒂娜":country[x.exclusiveTo?.replace(/^civilization_/,"")]||"";
 const place={foundedCity:"建城",land:"陆地",coastByLand:"邻陆浅海",notNextToCenter:"不邻市中心",notWithWaterPark:"与水上乐园互斥",notWithEntertainment:"与娱乐中心互斥",nextToOwnCenter:"邻本城市中心",freshWaterOrMountain:"连接淡水源或山脉",twoEdgesOfSameRiver:"同河贴两边",floodplain:"泛滥平原",onePerRiver:"每条河限一座",flat:"平地",twoPorts:"连接两端",straightOr60deg:"直线或转 60°",onePerEmpire:"帝国限一座",hill:"丘陵",woodsOrRainforest:"树林或雨林"};
 const number=n=>n>0?"+"+n:String(n);
 const stats=x=>Object.entries(x||{}).map(([k,n])=>k+" "+number(n)).join("、");
 const reference=x=>{
   const lines=[];
   const add=(name,text)=>{if(text)lines.push([name,text])};
   add("选址",x.placement?.map(k=>place[k]).filter(Boolean).join("、"));
   add("相邻",x.adjacency?.map(r=>(r.per>1?"每 "+r.per+" 个":"邻")+r.feature+" "+number(r.amount)+" "+r.yieldType+
     (r.limit?"（最多 "+r.limit+" 次）":"")+(r.mode?"（"+r.mode+"）":r.requires==="naturalWonders"?"（自然奇观）":"")).join("；"));
   if(x.appealRadius1)add("周边","相邻魅力 "+number(x.appealRadius1));
   add("基础",stats(x.base));add("专家",stats(x.specialist));add("国内商路",stats(x.domestic));add("国际商路",stats(x.international));
   if(x.regional)add("覆盖",x.regional.radius+" 格内己方市中心 · "+x.regional.yields.join("、")+(x.regional.stack===false?"，同类不叠加":""));
   if(x.supply)add("供电",x.supply.source+" · "+(x.supply.radius?x.supply.radius+" 格内每单位 "+x.supply.perUnit+" 电":"本城 "+x.supply.perUnit+" 电"));
   if(x.powerDemand)add("满电",x.powerDemand+" 电"+(stats(x.poweredExtra)?" · 另加 "+stats(x.poweredExtra):""));
   add("联动",x.interactions?.join("；"));
   if(!lines.length)return "";
   return '<details class="catalogSource"><summary>展开参考数值 · 不代表本局结算</summary><dl>'+
     lines.map(([k,v])=>'<dt>'+safe(k)+'</dt><dd>'+safe(v)+'</dd>').join("")+'</dl></details>'
 };
 const usable=x=>x.status!=="reference"&&x.key&&(x.key==="center"||x.name===CIV.name(0,x.key)||x.key==="wall"&&!x.variantOf);
 const liveText=x=>{
    if(!x.key||x.status==="reference")return "";
    if(usable(x))return CIV.describe(0,x.key);
    if(!x.variantOf)return ITEMS[x.key]?.[3]||"";
    return "";
 };
 const shortNote=x=>x.notes==="仅对接本版支持的产出。"?"":x.notes;
 const localLink=x=>usable(x)&&x.key!=="center"&&!survey?button("atlas:guide:"+x.key,"本局建造条件 ›","localBuildLink"):"";
 const unpack=x=>[x.name,x.notes,owner(x),label(x.variantOf),...(x.unlock||[]),names(x.prerequisites),names(x.excludes),
   ...x.adjacency?.map(a=>a.feature)||[],...(x.interactions||[]),stats(x.base),stats(x.poweredExtra)].filter(Boolean);
 const groups=districts.map(d=>{
   const key=d.key,zone=Object.hasOwn(ZONES,key)&&d.status!=="reference";
   const activeName=zone?CIV.name(0,key)||ZONES[key][0]:"";
   const applies=zone&&activeName===d.name;
   const effects=applies?(DOUBLE_ZONE[key]||[]).filter(id=>CARDS[id]):[];
   const description=applies?CIV.describe(0,key):"";
   const bonus=effects.length?(effects.some(id=>active(0,id))?"相邻翻倍生效":"相邻翻倍政策")+" · "+effects.map(id=>CARDS[id][0]).join(" / "):"";
   const members=buildings.filter(x=>x.district===d.id||d.buildings?.includes(x.id));
   return {d,bonus,description,members,hue:zone?ZONES[key][5]:"#d8be8b",fields:[...unpack(d),description,bonus]};
 });
 const defaultId=groups.find(g=>g.d.key===survey?.k&&g.description)?.d.id||
   groups.find(g=>g.d.key==="commercial"&&g.description)?.d.id;
 const totalLabel=districts.length+" 个区域条目 · "+buildings.length+" 座建筑";
 show("区域与建筑",`<div class="districtBook districtCatalog">
  <div class="guideLead"><span>${getname(0)} · 规则手册</span><div class="guideTabs">
   <button data-example="trade" aria-pressed="false">商港布局</button>
   <button data-example="industrial" aria-pressed="false">水利布局</button>
   <button data-example="catalog" aria-pressed="true">区域与建筑</button></div>${exit}</div>
  <div class="catalogFilters"><input id="catalogQuery" type="search" aria-label="搜索区域、建筑、效果" placeholder="搜索区域、建筑、效果，例如：工厂、住房、商路" autocomplete="off">
    <select id="catalogFilter" aria-label="按接入情况筛选"><option value="">所有条目</option><option value="local">我方可用（含未解锁）</option>
    ${Object.entries(status).filter(([k])=>[...db.values()].some(x=>x.status===k)).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join("")}</select></div>
  <div class="catalogStats"><small id="catalogTotal" role="status"></small><small>含特色替代项。仅供对照的内容不会在对局中生效。</small></div>
  <div class="catalogPane"><nav id="catalogDistricts" aria-label="匹配的区域"></nav><section id="catalogDetails" tabindex="0" aria-label="区域与建筑详情"></section></div>
 </div>`);
 const query=$("catalogQuery"),filter=$("catalogFilter"),list=$("catalogDistricts"),details=$("catalogDetails");

 const refs=x=>[
    owner(x)&&owner(x)+"限定",
    x.edition!=="Gathering Storm"&&x.edition,
    label(x.variantOf)&&"替代："+label(x.variantOf),
    x.unlock?.length?"研究："+x.unlock.join("、"):"",
    names(x.prerequisites)&&(x.requireAny?"任一前置：":"前置：")+names(x.prerequisites),
    names(x.excludes)&&"互斥："+names(x.excludes)
 ].filter(Boolean).join("　·　");
 let current=defaultId,shown=[];
 const display=(id,reveal=false)=>{
   const item=shown.find(x=>x.d.id===id)||shown[0];
   current=item?.d.id;
   for(const b of list.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.districtRef===current));
   if(!item){details.innerHTML='<p class="guideTip">没有符合条件的条目。试试更短的关键词，或改选「所有条目」。</p>';return}
   const {d,description,bonus,hue,rows}=item;
   const card=x=>{
     const info=refs(x),text=liveText(x);
     return '<article data-building-ref="'+x.id+'"><div class="catalogName"><strong>'+safe(x.name)+'</strong>'+badge(x)+'</div>'+
       (text?'<p>'+safe(text)+'</p>':'')+(shortNote(x)&&x.notes!==text?'<p>'+safe(x.notes)+'</p>':'')+
       (info?'<small>'+safe(info)+'</small>':'')+localLink(x)+reference(x)+'</article>'
   };
   const info=refs(d);
   details.innerHTML='<div class="catalogDistrict" style="--hue:'+hue+'">'+
    '<div class="catalogName"><h3>'+safe(d.name)+'</h3>'+badge(d)+'</div>'+
    (description?'<p>'+safe(description)+'</p>':'')+
    (d.notes&&d.notes!==description?'<p>'+safe(d.notes)+'</p>':'')+
    (bonus?'<small>'+safe(bonus)+'</small>':'')+
    (info?'<small>'+safe(info)+'</small>':'')+localLink(d)+reference(d)+'</div>'+
    (rows.length?'<div class="catalogBuildings">'+rows.map(card).join("")+'</div>':'<small>此项没有符合筛选条件的下属建筑。</small>');
   details.scrollTop=0;
   if(reveal)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:"nearest",inline:"nearest"})
 };
 const refresh=()=>{
   const tokens=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean),state=filter.value;
   const pass=x=>!state||(state==="local"?usable(x):state===x.status);
   const fits=(x,fields)=>pass(x)&&tokens.every(k=>fields.join(" ").toLowerCase().includes(k));
   const priority=x=>tokens.includes(x.name.toLowerCase())?0:tokens.length&&tokens.some(k=>x.name.toLowerCase().includes(k))?1:2;
   const compare=(a,b)=>priority(a)-priority(b)||Number(usable(b))-Number(usable(a))||Number(a.status==="reference")-Number(b.status==="reference")||Number(Boolean(a.variantOf))-Number(Boolean(b.variantOf))||((ITEMS[a.key]?.[1]||0)-(ITEMS[b.key]?.[1]||0));
   shown=[];
   for(const g of groups){
     if(state==="local"&&!usable(g.d))continue;
     const matches=fits(g.d,g.fields);
     const rows=g.members.filter(x=>fits(x,[g.d.name,...unpack(x),liveText(x)])||
          (matches&&pass(x))).sort(compare);
     if(matches||rows.length)shown.push({...g,rows,rank:Math.min(priority(g.d),...rows.map(priority))})
   }
   if(tokens.length)shown.sort((a,b)=>a.rank-b.rank||Number(!usable(a.d))-Number(!usable(b.d)));
   list.innerHTML=shown.map(g=>'<button data-district-ref="'+g.d.id+'"><span>'+safe(g.d.name)+'</span><small>'+g.rows.length+'</small></button>').join("");
   const ids=new Set(shown.flatMap(g=>g.rows.map(x=>x.id)));
   $("catalogTotal").textContent=tokens.length||state?shown.length+" 个区域分组 · "+ids.size+" 座匹配建筑":totalLabel;
   list.scrollTop=0;display(tokens.length?undefined:current,true)
 };
 query.oninput=refresh;filter.onchange=refresh;
 list.onclick=e=>{const b=e.target.closest("[data-district-ref]");if(b)display(b.dataset.districtRef)};
 for(const b of document.querySelectorAll(".guideTabs button"))b.onclick=()=>{if(b.dataset.example==="catalog")query.focus();else districtGuide(returnCity,b.dataset.example)};
 refresh();query.focus({preventScroll:true})
}
