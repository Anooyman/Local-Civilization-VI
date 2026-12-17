// 文明的永久标识只存入 G.ps[f].civ。
// 同一个项目编号保留通常的前置、费用、排队和落位规则；归属决定变种与加成。
const CIV=(()=>{
 "use strict";
 const list=[
  {id:"rome",name:"罗马",leader:"图拉真",variant:"",edition:"原版",flag:"罗",color:"#ab384e",accent:"#ffdb8d",style:"expansion",
   cities:["罗马","奥斯蒂亚","卡普阿","拉文纳","波普洛尼亚","阿奎莱亚","庞贝","塔兰托","安科纳","维罗纳","卡利亚里","阿里米努姆"],
   tags:["扩张","住房"],trait:"图拉真圆柱",desc:"新建城市自动获得一座纪念碑。",
   key:"orchard",unique:"浴场",effect:"替代水渠；在原有水源效果之外增加 2 住房和 1 宜居度。",
   tip:"开拓者建城后即可获得纪念碑的文化。"},
  {id:"egypt",name:"埃及",leader:"克利欧佩特拉",variant:"埃及",edition:"原版",flag:"埃",color:"#167f90",accent:"#ffe09a",style:"culture",
   cities:["亚历山大","底比斯","孟斐斯","阿拜多斯","阿斯旺","伊德富","赫利奥波利斯","丹德拉","布巴斯提斯","萨伊斯","塔尼斯","科普托斯","赫尔莫波利斯"],
   tags:["河岸","奇观"],trait:"古尼罗河",desc:"在临河地块建造区域或世界奇观，生产力 +15%。",
   key:"",unique:"沿河建设",effect:"以区域或奇观的施工地块是否临河为准，并非按市中心判断。",
   tip:"优先预留沿河地块给商业中心。"},
  {id:"china",name:"中国",leader:"秦始皇",variant:"天命者",edition:"原版",flag:"秦",color:"#c45524",accent:"#ffefaa",style:"science",
   cities:["西安","洛阳","扬州","成都","泉州","太原","广州","苏州","杭州","幽州","荆州","凉州"],
   tags:["工程","改良"],trait:"秦始皇",desc:"建造者额外获得 1 次使用次数。",
   key:"builder",unique:"建造者",effect:"不计其他加成，每名建造者可施工 4 次。",
   tip:"先改良能供给城市的粮食和生产力地块。"},
  {id:"greece",name:"希腊",leader:"伯里克利",variant:"",edition:"原版",flag:"希",color:"#235aaa",accent:"#bdeaff",style:"culture",
   cities:["雅典","科林斯","斯巴达","阿尔戈斯","米利都","罗得","厄利斯","德尔斐","埃雷特里亚","纳克索斯","锡拉库萨","迈加拉"],
   tags:["政策","文化"],trait:"柏拉图的理想国",desc:"所有政体多出 1 个通配符政策槽。",
   key:"theatre",unique:"卫城",effect:"仅限丘陵。相邻区域每个 +1 文化，市中心再 +1；每座相邻奇观、娱乐中心或水上乐园 +2。",
   tip:"为卫城留出靠近市中心的丘陵。"},
  {id:"japan",name:"日本",leader:"北条时宗",variant:"",edition:"原版",flag:"日",color:"#bd477f",accent:"#ffe2eb",style:"culture",
   cities:["京都","镰仓","奈良","博多","堺","平泉","难波","越后","岐阜","金泽","小田原","松本"],
   tags:["邻接","规划"],trait:"明治维新",desc:"原本每两个相邻区域提供 +1 的加成，改为每个区域 +1。",
   key:"",unique:"紧密布局",effect:"市中心也计作区域。雨林、矿山等其他来源仍分别凑对。",
   tip:"把学院、商业中心和工业区连成三角。"},
  {id:"norway",name:"挪威",leader:"哈拉尔德·哈德拉达",variant:"北境王",edition:"原版",flag:"挪",color:"#416880",accent:"#a3edff",style:"expansion",
   cities:["尼达洛斯","奥斯陆","卑尔根","斯塔万格","滕斯贝格","萨尔普斯堡","海于格松","克里斯蒂安桑","特罗姆瑟","博德","阿尔塔","纳尔维克"],
   tags:["海洋","探索"],trait:"龙骨船",desc:"完成造船术后即可进入远洋。",
   key:"",unique:"造船术",effect:"其他文明需要研究制图学才能通过深海地块。",
   tip:"先研究航海术，再研究造船术。"},
  {id:"mali",name:"马里",leader:"曼沙·穆萨",variant:"",edition:"风云变幻",flag:"马",color:"#a87216",accent:"#ffe790",style:"economy",
   cities:["尼亚尼","廷巴克图","加奥","杰内","瓦拉塔","卡巴","瓦丹","库利科罗","卡伊","巴马科","锡加索","萨拉"],
   tags:["金币","矿山"],trait:"杰利之歌",desc:"工作的矿山减少 1 生产力，增加 4 金币。",
   key:"commercial",unique:"曼丁哥市场",effect:"替代商业中心。临河 +2 金币，每座相邻圣地 +2、每两个相邻区域 +1；没有邻接港口加成。",
   tip:"在矿山和商业中心周边开拓城市。"},
  {id:"inca",name:"印加",leader:"帕查库特克",variant:"",edition:"风云变幻",flag:"印",color:"#327b41",accent:"#dded8c",style:"expansion",
   cities:["库斯科","马丘比丘","基多","奥扬泰坦博","卡哈马卡","通贝斯","瓦努科","比尔卡班巴","皮萨克","查查波亚斯","图梅班巴","印加皮尔卡"],
   tags:["山脉","生产"],trait:"米塔制度",desc:"市民可工作山脉地块，获得 2 生产力；进入工业时代后再加 1。",
   key:"",unique:"山地城市",effect:"普通城市无法工作的山脉，在印加领地里也能分配市民。",
   tip:"让学院靠山，同时把市民安排到山地。"},
  {id:"england",name:"英国",leader:"维多利亚",variant:"帝国时代",edition:"原版",flag:"英",color:"#683991",accent:"#e5c4ff",style:"economy",
   cities:["伦敦","约克","布里斯托尔","利物浦","诺里奇","牛津","普利茅斯","坎特伯雷","朴次茅斯","南安普敦","纽卡斯尔","温彻斯特"],
   tags:["海洋","海军"],trait:"皇家海军船坞",desc:"在有皇家海军船坞的城市新造的海军单位额外获得 1 移动力。",
   key:"harbor",unique:"皇家海军船坞",effect:"替代港口，建在邻陆浅海；每个相邻市中心 +2 金币，每处海洋资源 +1，每两个区域 +1。",
   tip:"先建船坞再生产海军单位。"},
  {id:"mongolia",name:"蒙古",leader:"成吉思汗",variant:"",edition:"迭起兴衰",flag:"蒙",color:"#946042",accent:"#fff0bc",style:"military",
   cities:["哈拉和林","大都","上都","应昌","集宁","宣宁","大宁","宣德","兴和","亦集乃","肃州","永昌"],
   tags:["骑兵","进攻"],trait:"蒙古部落",desc:"骑兵单位获得 +3 战斗力。",
   key:"horse",unique:"骑手",effect:"战斗力已计入蒙古部落加成。",
   tip:"研究骑马后训练骑手。"},
  {id:"persia",name:"波斯",leader:"居鲁士",variant:"",edition:"波斯与马其顿文明和情景包",flag:"波",color:"#147f73",accent:"#bcffce",style:"economy",
   cities:["帕萨尔加德","苏萨","波斯波利斯","埃克巴坦那","萨第斯","巴比伦","巴克特拉","阿尔贝拉","雷伊","赫拉特","纳克什","哈利卡纳苏斯"],
   tags:["商路","市政"],trait:"行省总督",desc:"研究政治哲学后增加 1 条商路容量。",
   key:"",unique:"商路容量",effect:"这条商路与市场、灯塔带来的容量叠加。",
   tip:"先研究对外贸易，建立与别国的联系。"},
  {id:"maya",name:"玛雅",leader:"六日夫人",variant:"",edition:"玛雅与大哥伦比亚包",flag:"玛",color:"#4263a0",accent:"#99f5e1",style:"science",
   cities:["瓦克卡布纳尔","帕伦克","蒂卡尔","科潘","卡拉克穆尔","乌斯马尔","奇琴伊察","玛雅潘","图卢姆","基里瓜","卡拉科尔","科巴","拉马奈"],
   tags:["农场","科研"],trait:"玛雅布",desc:"河岸和海岸不增加水源住房。农场额外提供 1 住房和 1 金币。",
   key:"college",unique:"天文台",effect:"替代学院。每个相邻种植园 +2 科技值，每两个农场、每两个区域分别 +1；无山脉相邻加成。",
   tip:"在种植园旁为天文台预留地块。"}
 ];
 const table=new Map();
 for(const x of list){
  x.displayLeader=x.leader+(x.variant?"（"+x.variant+"）":"");
  x.capital=x.cities[0];x.towns=x.cities;x.light=x.accent;
  Object.freeze(x.tags);Object.freeze(x.cities);
  table.set(x.id,Object.freeze(x))
 }
 Object.freeze(list);
 const get=id=>table.get(id);
 function fa(id){
  const x=get(id);
  if(!x)throw new RangeError("未知文明");
  return {...x,cities:[...x.cities],tags:[...x.tags],towns:[...x.cities]}
 }
 const idOf=(f,s=G)=>s?.ps?.[f]?.civ;
 const of=(f,s=G)=>get(idOf(f,s));
 function valid(s){
  const ps=s?.ps;
  if(!Array.isArray(ps)||ps.length<3||ps.length>8)return false;
  const ids=new Set();
  for(const p of ps){
   if(!table.has(p?.civ)||ids.has(p.civ))return false;
   ids.add(p.civ)
  }
  return true
 }
 const name=(f,q)=>q==="stable"&&of(f)?.id==="mongolia"?"斡耳朵":q==="upholy2"&&of(f)?.id==="norway"?"木板教堂":q==="upforge1"&&of(f)?.id==="japan"?"电子厂":of(f)?.key===q?of(f).unique:(ITEMS[q]?.[0]||"");
 function describe(f,q){
  const x=of(f),base=ITEMS[q]?.[3]||"";
  if(!x)return base;
  const fuel=Buildings12.plants[Buildings12.conversions[q]||q]?.fuel;
  if(fuel&&discovered14(f,fuel))return base.replace("份燃料",GOODS[fuel]);
  if(q==="stable"&&x.id==="mongolia")return "军营 · 生产力 +1，住房 +1；本城训练的骑手移动力 +1。与兵营互斥。";
  if(q==="upforge1"&&x.id==="japan")return "工业区 · 6 格内己方城市生产力 +3，满足 2 电再 +5；电力科技后本城文化 +4。";
  if(q==="upholy2"&&x.id==="norway")return "圣地 · 信仰值 +4；每格相邻树林再 +1 相邻信仰，本城工作的海岸资源格 +1 生产力。";
  if(x.key===q&&["college","theatre","commercial","harbor"].includes(q))return x.effect;
  if(x.id==="japan"&&DOUBLE_ZONE[q])return base.replace(/每 2 个区域/g,"每个区域").replace("矿山、伐木场、区域分别每 2 个 +1。","矿山、伐木场分别每 2 个 +1，每个区域 +1。");
  return [base,x.key===q?x.effect:""].filter(Boolean).join(" ")
 }
  // 牌面金饰不用于领土线。地图用同色系的实色和亮边，同时避开接近的主色与边色。
 const inks={
  rome:"#ff8194",egypt:"#54eafa",china:"#ffad60",greece:"#8bb7ff",
  japan:"#ffa3da",norway:"#9adcec",mali:"#ffdc5a",inca:"#8bf39c",
  england:"#d7a2ff",mongolia:"#fbc691",persia:"#63f8ca",maya:"#91bffd"
 };
 const swatches=[
  ["#c03a50","#ff8194"],["#de7520","#ffae54"],["#caa316","#ffe450"],
  ["#83af2e","#b6f759"],["#218a50","#66eea8"],["#00899d","#54eafa"],
  ["#3365bd","#81adff"],["#744bbc","#bf9cff"],["#b9349c","#ff87eb"],
  ["#858c9c","#e5ebff"],["#8b2033","#ff5e65"],["#0761a3","#4ab3ff"],
  ["#428b18","#8cf140"],["#b34119","#ff9768"],["#79387c","#db91fa"]
 ];
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 const gap=(a,b)=>.75*(a[0]-b[0])**2+(a[1]-b[1])**2+.65*(a[2]-b[2])**2;
 const palette=(color,light)=>({color,light,dark:rgb(color),edge:rgb(light)});
 const alts=swatches.map(s=>palette(...s));
 const primary=new Map(list.map(x=>[x.id,palette(x.color,inks[x.id])]));
 const distance=(a,b)=>Math.min(gap(a.dark,b.dark),gap(a.edge,b.edge));
 function roster(ids){
  const used=[];
  return ids.map(id=>{
   const f=fa(id),base=primary.get(id);
   const contrast=x=>Math.min(...used.map(y=>distance(x,y)));
   let pick=base;
   if(contrast(base)<5500){
    let best=-Infinity;
    for(const x of alts){
     const score=Math.min(7900,contrast(x))-.015*gap(x.dark,base.dark);
     if(score>best){pick=x;best=score}
    }
   }
   used.push(pick);f.color=pick.color;f.light=pick.light;return f
  })
 }
 // 只读查询。预览与结算共用产出，不在此改盘面。
 const speed=(u,s=G)=>Number(u.type==="galley"&&u.dockyard===true||u.type==="horse"&&u.ordu===true);
 const slotBonus=(f,s=G)=>Number(idOf(f,s)==="greece");
 const canSea=(u,s=G)=>idOf(u.f,s)==="norway"&&s.ps[u.f].tech.includes("shipbuilding");
 const sight=()=>0,cost=(u,j,base)=>base;
 const power=u=>idOf(u.f)==="mongolia"&&u.type==="horse"?3:0;
 function extraProd(c,q=c.q){
  return idOf(c.f)==="egypt"&&c.q===q&&(zoned(q)||Wonders.is(q))&&G.map[c.site]?.river?Math.floor(cityIncome(c).prod*.15):0
 }
 const hurry=(c,base)=>base;
 function harvest(i,imp,v){
  const t=G.map[i],owner=holding(i);if(!owner)return v;
  const civ=idOf(owner.f);
  if(civ==="inca"&&t.type==="crystal")v[1]+=2+Number(era(owner.f)>=4);
  if(civ==="mali"&&imp==="mine"){v[1]-=1;v[3]+=4}
  if(civ==="maya"&&imp==="farm")v[3]++;
  return v
 }
 function delta(){return {food:0,prod:0,sci:0,gold:0,culture:0}}
 const income=(c,a)=>a;
 function found(c){
  if(idOf(c.f)==="rome"&&!c.b.includes("farm"))c.b.push("farm")
 }
 function onEra(){}
 function settleBias(f,j){
  const id=idOf(f),count=t=>adj[j].filter(i=>G.map[i].type===t).length;
  if(id==="egypt")return Number(G.map[j].river)*2;
  if(id==="norway"||id==="england")return count("sea")?2:0;
  if(id==="greece"||id==="mali")return Math.min(2,count("hill"));
  if(id==="inca")return Math.min(2,count("crystal"));
  if(id==="maya")return Math.min(2,count("grass"));
  return 0
 }
 function summary(c){
  const x=of(c.f);
  return x?'<small class="mint">'+x.trait+' · '+x.desc+'</small>':""
 }
 return {list,get,fa,roster,of,valid,name,describe,cost,speed,slotBonus,canSea,power,sight,extraProd,hurry,
   harvest,delta,income,found,onEra,settleBias,summary}
})();
