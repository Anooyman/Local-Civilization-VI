// 文明的永久标识只存入 G.ps[f].civ。
// 同一个项目编号保留通常的前置、费用、排队和落位规则；归属决定变种与加成。
const CIV=(()=>{
 "use strict";
 const list=[
  {"id":"rome","name":"Rome","leader":"Trajan","variant":"","edition":"Base game","flag":"R","color":"#ab384e","accent":"#ffdb8d","style":"expansion","cities":["Rome","Ostia","Capua","Ravenna","Populonia","Aquileia","Pompeii","Taranto","Ancona","Verona","Cagliari","Ariminum"],"tags":["Expansion","Housing"],"trait":"Trajan's Column","desc":"New cities start with a Monument.","key":"orchard","unique":"Bath","effect":"Replaces the Aqueduct. Grants 2 additional Housing and 1 Amenity.","tip":"Every city your Settlers found starts earning Culture immediately."},
  {"id":"egypt","name":"Egypt","leader":"Cleopatra","variant":"Egypt","edition":"Base game","flag":"E","color":"#167f90","accent":"#ffe09a","style":"culture","cities":["Alexandria","Thebes","Memphis","Abydos","Aswan","Edfu","Heliopolis","Dendera","Bubastis","Sais","Tanis","Coptos","Hermopolis"],"tags":["Rivers","Wonders"],"trait":"Iteru","desc":"+15% Production when building a district or world wonder along a river.","key":"","unique":"Riverside building","effect":"The construction tile must be on a river. The City Center does not have to be.","tip":"Save a riverside tile for your Commercial Hub."},
  {"id":"china","name":"China","leader":"Qin Shi Huang","variant":"Mandate of Heaven","edition":"Base game","flag":"C","color":"#c45524","accent":"#ffefaa","style":"science","cities":["Xi'an","Luoyang","Yangzhou","Chengdu","Quanzhou","Taiyuan","Guangzhou","Suzhou","Hangzhou","Youzhou","Jingzhou","Liangzhou"],"tags":["Engineering","Improvements"],"trait":"The First Emperor","desc":"Builders gain 1 extra charge.","key":"builder","unique":"Builder","effect":"Each Builder starts with 4 charges before other bonuses.","tip":"Improve tiles that provide Food and Production first."},
  {"id":"greece","name":"Greece","leader":"Pericles","variant":"","edition":"Base game","flag":"G","color":"#235aaa","accent":"#bdeaff","style":"culture","cities":["Athens","Corinth","Sparta","Argos","Miletus","Rhodes","Elis","Delphi","Eretria","Naxos","Syracuse","Megara"],"tags":["Policies","Culture"],"trait":"Plato's Republic","desc":"Every government gains 1 Wildcard policy slot.","key":"theatre","unique":"Acropolis","effect":"Hills only. +1 Culture per adjacent district and +1 more by the City Center. +2 for each adjacent wonder, Entertainment Complex or Water Park.","tip":"Reserve a hill beside your City Center for the Acropolis."},
  {"id":"japan","name":"Japan","leader":"Hojo Tokimune","variant":"","edition":"Base game","flag":"J","color":"#bd477f","accent":"#ffe2eb","style":"culture","cities":["Kyoto","Kamakura","Nara","Hakata","Sakai","Hiraizumi","Naniwa","Echigo","Gifu","Kanazawa","Odawara","Matsumoto"],"tags":["Adjacency","Planning"],"trait":"Meiji Restoration","desc":"Bonuses of +1 per two adjacent districts become +1 per adjacent district.","key":"","unique":"Compact cities","effect":"The City Center also counts as a district. Other sources, such as Rainforest and Mines, still count in separate pairs.","tip":"Arrange your Campus, Commercial Hub and Industrial Zone in a triangle."},
  {"id":"norway","name":"Norway","leader":"Harald Hardrada","variant":"Konge","edition":"Base game","flag":"N","color":"#416880","accent":"#a3edff","style":"expansion","cities":["Nidaros","Oslo","Bergen","Stavanger","Tønsberg","Sarpsborg","Haugesund","Kristiansand","Tromsø","Bodø","Alta","Narvik"],"tags":["Sea","Exploration"],"trait":"Knarr","desc":"Enter Ocean tiles as soon as you research Shipbuilding.","key":"","unique":"Shipbuilding","effect":"Other civilizations need Cartography before they can cross the ocean.","tip":"Research Sailing, then Shipbuilding."},
  {"id":"mali","name":"Mali","leader":"Mansa Musa","variant":"","edition":"Gathering Storm","flag":"M","color":"#a87216","accent":"#ffe790","style":"economy","cities":["Niani","Timbuktu","Gao","Djenné","Walata","Kaba","Ouadane","Koulikoro","Kayes","Bamako","Sikasso","Sara"],"tags":["Gold","Mines"],"trait":"Songs of the Jeli","desc":"Worked Mines yield 1 less Production and 4 more Gold.","key":"commercial","unique":"Suguba","effect":"Replaces the Commercial Hub. +2 Gold by a river, +2 per adjacent Holy Site, +1 per two adjacent districts. No extra Harbor bonus.","tip":"Settle near Mines and leave room for trade districts."},
  {"id":"inca","name":"Inca","leader":"Pachacuti","variant":"","edition":"Gathering Storm","flag":"I","color":"#327b41","accent":"#dded8c","style":"expansion","cities":["Cusco","Machu Picchu","Quito","Ollantaytambo","Cajamarca","Tumbes","Huánuco","Vilcabamba","Pisac","Chachapoyas","Tumebamba","Ingapirca"],"tags":["Mountains","Production"],"trait":"Mit'a","desc":"Citizens can work Mountains for 2 Production, rising to 3 in the Industrial Era.","key":"","unique":"Mountain cities","effect":"Assign citizens to Mountain tiles that other civilizations cannot work.","tip":"Place Campuses near Mountains and assign citizens to the peaks."},
  {"id":"england","name":"England","leader":"Victoria","variant":"Age of Empire","edition":"Base game","flag":"E","color":"#683991","accent":"#e5c4ff","style":"economy","cities":["London","York","Bristol","Liverpool","Norwich","Oxford","Plymouth","Canterbury","Portsmouth","Southampton","Newcastle","Winchester"],"tags":["Sea","Navy"],"trait":"Royal Navy Dockyard","desc":"Naval units trained in a city with a Royal Navy Dockyard gain 1 Movement.","key":"harbor","unique":"Royal Navy Dockyard","effect":"Replaces the Harbor in shallow water by land. +2 Gold per adjacent City Center, +1 per adjacent sea resource and +1 per two adjacent districts.","tip":"Build the Dockyard before training naval units."},
  {"id":"mongolia","name":"Mongolia","leader":"Genghis Khan","variant":"","edition":"Rise and Fall","flag":"M","color":"#946042","accent":"#fff0bc","style":"military","cities":["Karakorum","Dadu","Shangdu","Yingchang","Jining","Xuanning","Daning","Xuande","Xinghe","Yijinai","Suzhou (Gansu)","Yongchang"],"tags":["Cavalry","Offense"],"trait":"Mongol Horde","desc":"Cavalry units gain +3 Combat Strength.","key":"horse","unique":"Horseman","effect":"Mongol Horde is already included in the unit's Combat Strength.","tip":"Research Horseback Riding and train Horsemen."},
  {"id":"persia","name":"Persia","leader":"Cyrus","variant":"","edition":"Persia and Macedon Pack","flag":"P","color":"#147f73","accent":"#bcffce","style":"economy","cities":["Pasargadae","Susa","Persepolis","Ecbatana","Sardis","Babylon","Bactra","Arbela","Ray","Herat","Naqsh","Halicarnassus"],"tags":["Trade routes","Civics"],"trait":"Satrapies","desc":"Political Philosophy grants +1 Trade Route capacity.","key":"","unique":"Trade Route capacity","effect":"This route stacks with capacity from Markets and Lighthouses.","tip":"Start with Foreign Trade to build ties with other civilizations."},
  {"id":"maya","name":"Maya","leader":"Lady Six Sky","variant":"","edition":"Maya and Gran Colombia Pack","flag":"M","color":"#4263a0","accent":"#99f5e1","style":"science","cities":["Wak Kab'nal","Palenque","Tikal","Copán","Calakmul","Uxmal","Chichén Itzá","Mayapan","Tulum","Quiriguá","Caracol","Cobá","Lamanai"],"tags":["Farms","Science"],"trait":"Mayab","desc":"Rivers and coasts grant no additional Housing. Farms add 1 Housing and 1 Gold.","key":"college","unique":"Observatory","effect":"Replaces the Campus. +2 Science per adjacent Plantation, +1 per two Farms and +1 per two districts. No Mountain bonus.","tip":"Reserve a site near Plantations for the Observatory."}
 ];
 const table=new Map();
 for(const x of list){
  x.displayLeader=x.leader+(x.variant?" ("+x.variant+")":"");
  x.capital=x.cities[0];x.towns=x.cities;x.light=x.accent;
  Object.freeze(x.tags);Object.freeze(x.cities);
  table.set(x.id,Object.freeze(x))
 }
 Object.freeze(list);
 const get=id=>table.get(id);
 function fa(id){
  const x=get(id);
  if(!x)throw new RangeError("Unknown civilization");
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
 const name=(f,q)=>q==="stable"&&of(f)?.id==="mongolia"?"Ordu":q==="upholy2"&&of(f)?.id==="norway"?"Stave Church":q==="upforge1"&&of(f)?.id==="japan"?"Electronics Factory":of(f)?.key===q?of(f).unique:(ITEMS[q]?.[0]||"");
 function describe(f,q){
  const x=of(f),base=ITEMS[q]?.[3]||"";
  if(!x)return base;
  const fuel=Buildings12.plants[Buildings12.conversions[q]||q]?.fuel;
  if(fuel&&discovered14(f,fuel))return base.replace("per fuel","per "+GOODS[fuel]);
  if(q==="stable"&&x.id==="mongolia")return "Encampment · +1 Production and +1 Housing. Horsemen trained here gain 1 Movement. Cannot coexist with a Barracks.";
  if(q==="upforge1"&&x.id==="japan")return "Industrial Zone · +3 Production for your cities within 6 tiles, plus 5 with 2 Power. +4 Culture here after Electricity.";
  if(q==="upholy2"&&x.id==="norway")return "Holy Site · +4 Faith, plus 1 adjacency Faith per adjacent Woods tile. Worked coastal resources here yield +1 Production.";
  if(x.key===q&&["college","theatre","commercial","harbor"].includes(q))return x.effect;
  if(x.id==="japan"&&DOUBLE_ZONE[q])return base.replace(/per (?:2|two) (adjacent )?districts/gi,"per $1district").replace("+1 per pair of Mines, Lumber Mills or districts, counted separately.", "+1 per pair of Mines or Lumber Mills, counted separately. +1 per district.");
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
