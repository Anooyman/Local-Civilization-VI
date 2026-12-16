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
     '<div><strong>'+title(k)+'</strong>'+(special(k)?'<small>Replaces '+z[0]+'</small>':'')+
     '<span>'+(specialty(k)?"Specialty":"No slot")+'</span></div>'+
     '<p>'+CIV.describe(0,k)+'</p>'+
     (effects.length?'<small class="'+(live?"active":"")+'">'+(live?"Doubled":"Doubles adjacency")+' · '+effects.map(id=>CARDS[id][0]).join(" / ")+'</small>':'')+'</article>'
 }).join("");
 const badges=(x,y,label,color)=>'<g transform="translate('+x+' '+y+')"><path d="M0-35 31-17.5V17.5L0 35-31 17.5V-17.5Z" fill="'+color+'" stroke="#efd89c" stroke-width="1.5"/><text text-anchor="middle" y="4" font-size="'+(label.length>7?9:label.length>=5?10:12)+'" font-weight="bold" fill="#ffffe0">'+label+'</text></g>';
 const water=title("harbor"),com=title("commercial"),pol=k=>(DOUBLE_ZONE[k]||[]).some(id=>active(0,id));
 const doubled=(k,n)=>pol(k)?" × 2 = +"+(n*2):"";
 const pair=jp?2:1,gold=2+pair+(market?0:2);
 const exit=own?button("cityPlan:"+Number(returnCity),"City planner","small"):button("close",survey?"Keep placing":"Back to map","small");
 if(tab==="catalog"&&typeof GS12!=="undefined")return districtCatalog(returnCity,exit);
 show("District Adjacency",`<div class="districtBook">
   <div class="guideLead"><span>${getname(0)} · ${Object.keys(ZONES).length} districts</span><div class="guideTabs">
    <button data-example="trade" aria-pressed="${!industrial}">Trade triangle</button>
    <button data-example="industrial" aria-pressed="${industrial}">Water & industry</button>
    <button data-example="catalog" aria-pressed="false">Districts & buildings</button></div>${exit}</div>
   ${industrial?`<section class="districtExample">
    <svg aria-label="Industrial Zone flanked by a Dam and an Aqueduct" role="img" viewBox="0 0 166 134">
     <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#5dbdce" stroke-width="6" stroke-linecap="round"/>
     <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#c4f5ed" stroke-width="1.3"/>
     ${badges(57,39,"Dam","#2f697c")}${badges(122,39,title("orchard"),"#227c77")}${badges(89.5,95,"Industry","#a44e2e")}
    </svg>
    <div><h3>Where should the Industrial Zone go?</h3>
    <p>Find a site beside the City Center for the ${title("orchard")}. Then find a suitable floodplain for a Dam. Reserve a tile touching both for the Industrial Zone.</p>
    <p><b>Industrial Zone +${4+pair}${doubled("forge",4+pair)} Production</b> · ${title("orchard")} +2, Dam +2, two districts +${pair}. Other sources outside the diagram are not included.</p></div>
   </section>
   <div class="guideTip"><b>Look beyond Mines.</b> A Canal also adds +2 Production to adjacent Industrial Zones. Stone needs a Quarry to add +1, but Iron gives +1 on its own. Count pairs of Mines and pairs of Lumber Mills separately.</div>`: `
   <section class="districtExample">
    <svg aria-label="A riverside commercial district, a City Center and a Harbor, each adjacent to both others" role="img" viewBox="0 0 166 134">
      <path d="M39 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#5dbdce" stroke-width="6" stroke-linecap="round"/>
      <path d="M38 0Q30 25 11 28Q-5 39 25 65T38 131" fill="none" stroke="#c4f5ed" stroke-width="1.3"/>
      ${badges(57,39,market?"Suguba":"Trade","#92632d")}${badges(122,39,"City","#a84d4a")}${badges(89.5,95,"Harbor","#187881")}
    </svg>
    <div><h3>Where should a river city put its Harbor?</h3>
    <p>Place the Harbor next to both the City Center and the riverside ${com}. Count just these three tiles, without Fish or other districts:</p>
    <p><b>${com} +${gold}${doubled("commercial",gold)} Gold</b> · river +2${market?"":", Harbor +2"}, two districts +${pair}.</p>
    <p><b>${water} +${2+pair}${doubled("harbor",2+pair)} Gold</b> · City Center +2, two districts +${pair}.</p></div>
   </section>
   <div class="guideTip"><b>A Market is a building.</b> Build it in the ${com} for a flat +2 Gold. Adjacency policies do not double this. A Market and Lighthouse together add only one trade route slot per city.</div>`}
   <h3>Reading tile previews</h3>
   <p>The City Center counts as a district. A tile can give both its special bonus and the ordinary district bonus. Count pairs of each type separately and drop any remainder. ${jp?"Japan gains 1 for each adjacent district. ":""}Tile previews include active policies. The city’s net change also accounts for surrounding districts and citizen assignments.</p>
   <div class="districtRules">${rules}</div>
   <p class="guideFoot">Local rules only. Press L to inspect features. Quarries go on Stone. Snowy peaks are mountains, not hills.</p>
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
   return {...x,supply:{...x.supply,source:"Fuel"},interactions:[]}
 });
 const db=new Map([...districts,...buildings].map(x=>[x.id,x]));
 const status={playable:"Available",partial:"Partial",reference:"Reference only"};
 const badge=x=>'<small data-status="'+x.status+'">'+status[x.status]+'</small>';
 const label=id=>db.get(id)?.name;
 const names=ids=>(ids||[]).map(label).filter(Boolean).join(", ");
 // 对照数字与当局规则分开。一次只展开当前条目；不从网络读取参考页。
 const country={maya:"Maya",greece:"Greece",rome:"Rome",england:"England",mali:"Mali",vietnam:"Vietnam",kongo:"Kongo",germany:"Germany",gaul:"Gaul",brazil:"Brazil",korea:"Korea",zulu:"Zulu",russia:"Russia",byzantium:"Byzantium",phoenicia:"Phoenicia",macedon:"Macedon",japan:"Japan",america:"America",ottoman:"Ottomans",arabia:"Arabia",maori:"Māori",portugal:"Portugal",mongolia:"Mongolia",babylon_stk:"Babylon",khmer:"Khmer",norway:"Norway",poland:"Poland",hungary:"Hungary",aztec:"Aztec",georgia:"Georgia"};
 const owner=x=>x.exclusiveTo?.startsWith("belief_")?"Specific belief":x.exclusiveTo==="leader_kristina"?"Kristina":country[x.exclusiveTo?.replace(/^civilization_/,"")]||"";
 const place={foundedCity:"Found a city",land:"Land",coastByLand:"Coast next to land",notNextToCenter:"Not next to the City Center",notWithWaterPark:"No Water Park",notWithEntertainment:"No Entertainment Complex",nextToOwnCenter:"Beside the local City Center",freshWaterOrMountain:"Fresh water or mountain",twoEdgesOfSameRiver:"Same river on two edges",floodplain:"Floodplain",onePerRiver:"One per river",flat:"Flat land",twoPorts:"Connect two endpoints",straightOr60deg:"Straight or 60° turn",onePerEmpire:"One per civilization",hill:"Hills",woodsOrRainforest:"Woods or rainforest"};
 const number=n=>n>0?"+"+n:String(n);
 const statLabels={"住房":"Housing","信仰值":"Faith","公民槽位":"Citizen slots","外部防御":"Outer defense","大作家点数":"Great Writer points","大商人点数":"Great Merchant points","大将军点数":"Great General points","大工程师点数":"Great Engineer points","大科学家点数":"Great Scientist points","大艺术家点数":"Great Artist points","大音乐家点数":"Great Musician points","大预言家点数":"Great Prophet points","宜居度":"Amenities","文化值":"Culture","海军统帅点数":"Great Admiral points","生产力":"Production","科技值":"Science","金币":"Gold","食物":"Food"};
 const stats=x=>Object.entries(x||{}).map(([k,n])=>(statLabels[k]||k)+" "+number(n)).join(", ");
 const reference=x=>{
   const lines=[];
   const add=(name,text)=>{if(text)lines.push([name,text])};
   add("Placement",x.placement?.map(k=>place[k]).filter(Boolean).join(", "));
   add("Adjacency",x.adjacency?.map(r=>(r.per>1?"Every "+r.per+" × ":"Next to ")+r.feature+" "+number(r.amount)+" "+r.yieldType+
     (r.limit?" (up to "+r.limit+" times)":"")+(r.mode?" ("+r.mode+")":r.requires==="naturalWonders"?" (natural wonder)":"")).join("; "));
   if(x.appealRadius1)add("Nearby","Adjacent Appeal "+number(x.appealRadius1));
   add("Base",stats(x.base));add("Specialist",stats(x.specialist));add("Domestic trade",stats(x.domestic));add("Foreign trade",stats(x.international));
   if(x.regional)add("Area",x.regional.radius+" tiles to friendly City Centers · "+x.regional.yields.join(", ")+(x.regional.stack===false?", identical effects do not stack":""));
   if(x.supply)add("Supply",x.supply.source+" · "+(x.supply.radius?x.supply.radius+" tiles, each unit provides "+x.supply.perUnit+" Power":"Local: "+x.supply.perUnit+" Power"));
   if(x.powerDemand)add("Powered",x.powerDemand+" Power"+(stats(x.poweredExtra)?" · extra "+stats(x.poweredExtra):""));
   add("Effects",x.interactions?.join("; "));
   if(!lines.length)return "";
   return '<details class="catalogSource"><summary>Reference values · local rules may differ</summary><dl>'+
     lines.map(([k,v])=>'<dt>'+safe(k)+'</dt><dd>'+safe(v)+'</dd>').join("")+'</dl></details>'
 };
 const usable=x=>x.status!=="reference"&&x.key&&(x.key==="center"||x.name===CIV.name(0,x.key)||x.key==="wall"&&!x.variantOf);
 const liveText=x=>{
    if(!x.key||x.status==="reference")return "";
    if(usable(x))return CIV.describe(0,x.key);
    if(!x.variantOf)return ITEMS[x.key]?.[3]||"";
    return "";
 };
 const shortNote=x=>x.notes==="Only supported yields apply."?"":x.notes;
 const localLink=x=>usable(x)&&x.key!=="center"&&!survey?button("atlas:guide:"+x.key,"Build requirements ›","localBuildLink"):"";
 const zhAliases={"district_city_center":"市中心","district_campus":"学院","district_holy_site":"圣地","district_commercial_hub":"商业中心","district_harbor":"港口","district_industrial_zone":"工业区","district_theater":"剧院广场","district_encampment":"军营","district_entertainment_complex":"娱乐中心","district_water_entertainment_complex":"水上乐园","district_aqueduct":"水渠","district_dam":"堤坝","district_canal":"运河","district_government":"市政广场","district_neighborhood":"社区","district_preserve":"保护区","district_aerodrome":"航空港","district_spaceport":"宇航中心","district_diplomatic_quarter":"外交区","district_observatory":"天文台","district_acropolis":"卫城","district_bath":"浴场","district_royal_navy_dockyard":"皇家海军船坞","district_suguba":"曼丁哥市场","district_thanh":"城池","district_mbanza":"姆班赞","district_hansa":"商业同业工会","district_oppidum":"奥皮杜姆","district_street_carnival":"街头狂欢节","district_seowon":"书院","district_ikanda":"伊坎达","district_water_street_carnival":"科帕卡瓦纳","district_lavra":"拉夫拉修道院","district_hippodrome":"跑马场","district_cothon":"U型港","building_airport":"机场","building_alchemical_society":"炼金术会所","building_amphitheater":"古罗马剧场","building_aquarium":"水族馆","building_aquatics_center":"水上运动中心","building_arena":"竞技场","building_armory":"兵工厂","building_bank":"银行","building_barracks":"兵营","building_basilikoi_paides":"皇家学堂","building_broadcast_center":"广播中心","building_castle":"中世纪城墙","building_cathedral":"大教堂","building_chancery":"外交办","building_coal_power_plant":"燃煤发电厂","building_consulate":"领事馆","building_dar_e_mehr":"拜火神庙","building_electronics_factory":"电子厂","building_factory":"工厂","building_ferris_wheel":"摩天轮","building_film_studio":"电影制片厂","building_flood_barrier":"拦洪坝","building_food_market":"食品市场","building_fossil_fuel_power_plant":"燃油发电厂","building_gilded_vault":"镀金宝库","building_gov_citystates":"外交部","building_gov_conquest":"军阀宝座","building_gov_culture":"国家历史博物馆","building_gov_faith":"骑士团长礼拜堂","building_gov_military":"作战部","building_gov_science":"皇家学会","building_gov_spies":"情报局","building_gov_tall":"谒见厅","building_gov_wide":"祠堂","building_granary":"粮仓","building_grand_bazaar":"大巴扎","building_grove":"古树林","building_gurdwara":"谒师所","building_hangar":"机库","building_hydroelectric_dam":"水电站坝","building_library":"图书馆","building_lighthouse":"灯塔","building_madrasa":"伊斯兰学校","building_marae":"毛利会堂","building_market":"市场","building_meeting_house":"礼拜堂","building_military_academy":"军事学院","building_monument":"纪念碑","building_mosque":"清真寺","building_museum_art":"艺术博物馆","building_museum_artifact":"考古博物馆","building_navigation_school":"航海学校","building_old_god_obelisk":"旧神方尖碑","building_ordu":"斡耳朵","building_pagoda":"宝塔","building_palace":"宫殿","building_palgum":"沟渠","building_power_plant":"核电站","building_prasat":"高棉庙堂","building_queens_bibliotheque":"女王图书馆","building_research_lab":"研究实验室","building_sanctuary":"避难所","building_seaport":"码头","building_sewer":"下水道","building_shipyard":"造船厂","building_shopping_mall":"购物商场","building_shrine":"神社","building_stable":"马厩","building_stadium":"体育场","building_star_fort":"文艺复兴城墙","building_stave_church":"木板教堂","building_stock_exchange":"证券交易所","building_stupa":"窣堵波","building_sukiennice":"纺织会馆","building_synagogue":"犹太教堂","building_temple":"寺庙","building_thermal_bath":"温泉浴场","building_tlachtli":"蹴球场","building_tsikhe":"堡垒","building_university":"大学","building_walls":"远古城墙","building_wat":"佛寺","building_water_mill":"水磨","building_workshop":"工作坊","building_zoo":"动物园"};
 const unpack=x=>[x.name,zhAliases[x.id],x.notes,owner(x),label(x.variantOf),...(x.unlock||[]),names(x.prerequisites),names(x.excludes),
   ...x.adjacency?.map(a=>a.feature)||[],...(x.interactions||[]),stats(x.base),stats(x.poweredExtra)].filter(Boolean);
 const groups=districts.map(d=>{
   const key=d.key,zone=Object.hasOwn(ZONES,key)&&d.status!=="reference";
   const activeName=zone?CIV.name(0,key)||ZONES[key][0]:"";
   const applies=zone&&activeName===d.name;
   const effects=applies?(DOUBLE_ZONE[key]||[]).filter(id=>CARDS[id]):[];
   const description=applies?CIV.describe(0,key):"";
   const bonus=effects.length?(effects.some(id=>active(0,id))?"Adjacency doubled":"Doubles adjacency")+" · "+effects.map(id=>CARDS[id][0]).join(" / "):"";
   const members=buildings.filter(x=>x.district===d.id||d.buildings?.includes(x.id));
   return {d,bonus,description,members,hue:zone?ZONES[key][5]:"#d8be8b",fields:[...unpack(d),description,bonus]};
 });
 const defaultId=groups.find(g=>g.d.key===survey?.k&&g.description)?.d.id||
   groups.find(g=>g.d.key==="commercial"&&g.description)?.d.id;
 const totalLabel=districts.length+" districts · "+buildings.length+" buildings";
 show("Districts & Buildings",`<div class="districtBook districtCatalog">
  <div class="guideLead"><span>${getname(0)} · Rules</span><div class="guideTabs">
   <button data-example="trade" aria-pressed="false">Trade triangle</button>
   <button data-example="industrial" aria-pressed="false">Water & industry</button>
   <button data-example="catalog" aria-pressed="true">Districts & buildings</button></div>${exit}</div>
  <div class="catalogFilters"><input id="catalogQuery" type="search" aria-label="Search districts, buildings and effects" placeholder="Find a district, building or effect" autocomplete="off">
    <select id="catalogFilter" aria-label="Filter by availability"><option value="">All entries</option><option value="local">My civilization (including locked)</option>
    ${Object.entries(status).filter(([k])=>[...db.values()].some(x=>x.status===k)).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join("")}</select></div>
  <div class="catalogStats"><small id="catalogTotal" role="status"></small><small>Includes unique replacements. Reference-only entries have no effect in play.</small></div>
  <div class="catalogPane"><nav id="catalogDistricts" aria-label="Matching districts"></nav><section id="catalogDetails" tabindex="0" aria-label="District and building details"></section></div>
 </div>`);
 const query=$("catalogQuery"),filter=$("catalogFilter"),list=$("catalogDistricts"),details=$("catalogDetails");

 const refs=x=>[
    owner(x)&&owner(x)+" only",
    x.edition!=="Gathering Storm"&&x.edition,
    label(x.variantOf)&&"Replaces: "+label(x.variantOf),
    x.unlock?.length?"Research: "+x.unlock.join(", "):"",
    names(x.prerequisites)&&(x.requireAny?"Requires one: ":"Requires: ")+names(x.prerequisites),
    names(x.excludes)&&"Excludes: "+names(x.excludes)
 ].filter(Boolean).join(" · ");
 let current=defaultId,shown=[];
 const display=(id,reveal=false)=>{
   const item=shown.find(x=>x.d.id===id)||shown[0];
   current=item?.d.id;
   for(const b of list.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.districtRef===current));
   if(!item){details.innerHTML='<p class="guideTip">No results. Try a shorter term or switch to All entries.</p>';return}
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
    (rows.length?'<div class="catalogBuildings">'+rows.map(card).join("")+'</div>':'<small>No buildings match these filters.</small>');
   details.scrollTop=0;
   if(reveal)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:"nearest",inline:"nearest"})
 };
 const refresh=()=>{
   const fold=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[’‘]/g,"'").toLowerCase();
   const tokens=fold(query.value.trim()).split(/\s+/).filter(Boolean),state=filter.value;
   const pass=x=>!state||(state==="local"?usable(x):state===x.status);
   const fits=(x,fields)=>pass(x)&&tokens.every(k=>fold(fields.join(" ")).includes(k));
   const priority=x=>tokens.join(" ")===fold(x.name)||tokens.includes(zhAliases[x.id])?0:tokens.length&&tokens.some(k=>fold(x.name).includes(k)||zhAliases[x.id]?.includes(k))?1:2;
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
   $("catalogTotal").textContent=tokens.length||state?shown.length+" district groups · "+ids.size+" matching buildings":totalLabel;
   list.scrollTop=0;display(tokens.length?undefined:current,true)
 };
 query.oninput=refresh;filter.onchange=refresh;
 list.onclick=e=>{const b=e.target.closest("[data-district-ref]");if(b)display(b.dataset.districtRef)};
 for(const b of document.querySelectorAll(".guideTabs button"))b.onclick=()=>{if(b.dataset.example==="catalog")query.focus();else districtGuide(returnCity,b.dataset.example)};
 refresh();query.focus({preventScroll:true})
}
