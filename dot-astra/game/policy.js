"use strict";
// 本地规则层：政策按市政解锁，政体决定槽位。没有实现的系统只作对照，不伪造收益。
const Policy=(()=>{
 const names={m:"军事",e:"经济",d:"外交",w:"通配"};
 const govt={
  council:["酋邦","","me","初始政体，法典完成后可编入政策。"],
  autocracy:["独裁统治","politics","medw","首都宫殿提供各项产出 +1；建造奇观时生产力 +10%。"],
  oligarchy:["寡头政体","politics","mmew","陆地近战、抗骑兵及海军近战单位战斗力 +4。"],
  commons:["古典共和","politics","eedw","有区域的城市 +1 住房、+1 宜居度。"],
  monarchy:["君主制","divineRight","mmedww","城墙每级提供 +1 住房。本版只有一级城墙。"],
  merchant:["商人共和国","exploration","meeddw","建造区域的生产力 +15%。"],
  theocracy:["神权政体","reformedChurch","mmeedw","启用本政体槽位；本版不结算宗教战斗和信仰购买。"],
  communism:["共产主义","classStruggle","mmmeeedw","科技值 +10%。"],
  fascism:["法西斯主义","totalitarianism","mmmmedww","军事单位生产力 +50%，单位战斗力 +5。"],
  democracy:["民主主义","suffrage","meeeddww","可使用专属政策「新政」。本版未模拟同盟商路。"],
  digital:["数字化民主","digitalDemocracy","medddwwwww","所有城市 +2 宜居度；单位战斗力 −3。"],
  corporate:["团体自由意志主义","corporateLibertarianism","mmmedwwwww","商业中心和军营各使所在城市生产力 +10%；科技值 −10%。"],
  synthetic:["合成专家统治","syntheticTechnocracy","meeedwwwww","城市项目 +30% 生产力。本版不结算此政体的电力与旅游业绩效果。"]
 };
 // 名称 / 政策类型 / 市政 / 实际作用或受限说明 / 被哪项市政淘汰 / 限定政体
 const entries={
  discipline:["纪律","m","law","对抗蛮族时战斗力 +5。当前无蛮族，暂不触发。","colonialism"],
  survey:["调查","m","law","侦察类单位获得双倍经验。当前无经验系统，暂不触发。","colonialism"],
  urban:["城市规划","e","law","每座城市每回合增加 1 点生产力。","enlightenment"],
  godKing:["君主崇拜","e","law","首都每回合增加 1 金币和 1 信仰值；信仰仅累计。","theology"],
  agoge:["斯巴达教育","m","work","训练远古和古典时代近战、抗骑兵、远程单位时，生产力 +50%。","feudalism"],
  ilkum:["服役","e","work","训练建造者时，生产力 +30%。","feudalism"],
  maritime:["海运业","m","trade","训练远古和古典时代海军时，生产力 +100%。",["exploration","coldWar"]],
  caravanserai:["商队旅馆","e","trade","每条商路每回合多产 2 金币。","mercantilism"],
  maneuver:["演习","m","militaryTradition","训练远古和古典时代重、轻骑兵时，生产力 +50%。",["divineRight","ideology"]],
  conscription:["征兵","m","labor","每个单位每回合维护费减少 1 金币，最低降至 0。","mobilization"],
  corvee:["强迫劳役","e","labor","建造远古、古典时代奇观时，生产力 +15%。",["divineRight","civilEngineering"]],
  colonization:["殖民","e","empire","训练开拓者时，生产力 +50%。","scorchedEarth"],
  landSurvey:["土地测量员","e","empire","用金币购买地块，价格降低 20%。","scorchedEarth"],
  limes:["边界","m","defensiveTactics","建造防御建筑时，生产力 +100%。","ideology"],
  veterancy:["经验","m","militaryTraining","建造军营、港口和其中建筑时，生产力 +30%。"],
  scripture:["经文","e","theology","圣地相邻加成翻倍。仅累计信仰值，不包含政体和商路的固定收入。"],
  study:["自然哲学","e","recordedHistory","学院相邻加成翻倍。不包括图书馆等建筑的产出。","ideology"],
  insulae:["楼房","e","gamesRecreation","拥有至少 2 个专业区域的城市增加 1 住房。","medievalFaires"],
  charismatic:["魅力型领袖","d","politics","每回合多获 2 影响力点数。当前未启用城邦使者，暂不触发。","ideology"],
  league:["外交联盟","d","politics","向每座城邦派出的第一位使者算作两位。当前未启用城邦，暂不触发。"],
  feudalContract:["封建契约","m","feudalism","训练文艺复兴及以前的近战、抗骑兵、远程单位时，生产力 +50%。","nationalism"],
  serfdom:["农奴制","e","feudalism","训练完成的建造者多 2 次使用次数。已有建造者不变。","civilEngineering"],
  craftsmen:["工匠","m","guilds","工业区相邻加成翻倍。","ideology"],
  townCharters:["城镇特许状","e","guilds","商业中心相邻加成翻倍。","ideology"],
  naval:["海军基础设施","e","navalTradition","港口相邻加成翻倍。","ideology"],
  professional:["职业军队","m","mercenaries","升级单位的金币花费减半。","urbanization"],
  retinues:["贴身随从","m","mercenaries","升级单位所需战略资源减半。","urbanization"],
  tradeConfed:["贸易联盟","e","mercenaries","每条国际商路每回合多产 1 文化值和 1 科技值。","capitalism"],
  chivalry:["骑士精神","m","divineRight","训练工业时代及以前的轻、重骑兵时，生产力 +50%。","ideology"],
  gothic:["哥特式建筑","e","divineRight","建造文艺复兴及以前的奇观时，生产力 +15%。","civilEngineering"],
  aesthetics:["美学","e","medievalFaires","剧院广场相邻加成翻倍。","professionalSports"],
  medina:["古老城区","e","medievalFaires","拥有至少 3 个专业区域的城市增加 2 住房。","suffrage"],
  liberalism:["自由主义","e","enlightenment","拥有至少 2 个专业区域的城市增加 1 宜居度。"],
  pressGangs:["强征入伍","m","exploration","训练工业时代及以前的海军时，生产力 +100%。","coldWar"],
  triangular:["三角贸易","e","mercantilism","每条商路每回合多产 4 金币和 1 信仰值。","exchange"],
  modernization:["军队现代化","m","urbanization","单位升级时所需金币、战略资源均减半。"],
  expropriation:["征收","e","scorchedEarth","训练开拓者的生产力 +50%；购买地块价格降低 20%。"],
  grande:["大军团","m","nationalism","训练工业时代及以前的近战、抗骑兵、远程单位时，生产力 +50%。","rapidDeployment"],
  publicWorks:["公共工程","e","civilEngineering","训练建造者时，生产力 +30%；新训练的建造者多 2 次使用次数。"],
  skyscrapers:["摩天大楼","e","civilEngineering","建造奇观时，生产力 +15%。"],
  levee:["全民动员","m","mobilization","每个单位每回合维护费减少 2 金币，最低降至 0。"],
  lightning:["闪电战","m","ideology","训练所有轻、重骑兵时，生产力 +50%。"],
  fiveYear:["五年计划","e","ideology","学院及工业区相邻加成翻倍。"],
  union:["经济同盟","e","ideology","商业中心及港口相邻加成翻倍。"],
  newDeal:["新政","e","suffrage","需民主主义。拥有至少 3 个专业区域的城市增加 4 住房和 2 宜居度。",null,"democracy"],
  militaryFirst:["先军政策","m","rapidDeployment","训练所有近战、抗骑兵和远程单位时，生产力 +50%。"],
  international:["公海","m","coldWar","训练海军单位时，生产力 +100%，航空母舰除外。"],
  sportsMedia:["体育传媒","e","professionalSports","剧院广场相邻加成翻倍。体育场宜居度增益须待该建筑开放。"],
  ecommerce:["电子商务","e","exchange","每条商路每回合多产 2 生产力和 5 金币。本版国际商路按首都汇总。"]
 };
 const governments=Object.fromEntries(Object.entries(govt).map(([id,[name,gate,mask,desc]])=>[id,[name,gate,mask.length,desc,mask]]));
 const gates=Object.fromEntries(Object.entries(entries).map(([id,r])=>[id,r[2]]));
 const cards=Object.fromEntries(Object.entries(entries).map(([id,[name,type,gate,desc]])=>[id,[name,0,desc,type]]));
 const kList=Object.keys(cards);
 const has=(obj,k)=>typeof k==="string"&&Object.hasOwn(obj,k);
 function obsolete(p,k){return [entries[k]?.[4]].flat().find(id=>id&&p.civic.includes(id))||""}
 function allows(p,k){return has(entries,k)&&p.civic.includes(gates[k])&&!obsolete(p,k)&&(!entries[k][5]||entries[k][5]===p.civicGovernment)}
 function mask(f,s=G,gov=s.ps[f].civicGovernment){return (govt[gov]?.[2]||"")+"w".repeat(CIV.slotBonus(f,s))}
 const seatNames=code=>Object.entries(names).map(([id,name])=>{const n=code.split(id).length-1;return n?name+" "+n:""}).filter(Boolean).join(" · ");
 function seats(f,pol,s=G){
   const places=Array.from(mask(f,s),kind=>({kind,key:""}));
   const rejected=[];
   for(const key of pol){
    const kind=entries[key]?.[1];
    const slot=places.find(z=>!z.key&&z.kind===kind)||places.find(z=>!z.key&&z.kind==="w");
    if(!slot||!kind||places.some(z=>z.key===key))rejected.push(key);else slot.key=key
   }
   return {places,rejected,used:places.map(z=>z.key).filter(Boolean)}
 }
 function valid(f,s){
   const p=s.ps[f];
   return Number.isSafeInteger(p.faith)&&p.faith>=0&&p.faith<=1e7&&Array.isArray(p.pol)&&p.pol.length<=mask(f,s).length&&p.pol.every(k=>allows(p,k))&&!seats(f,p.pol,s).rejected.length
 }
 // 市政或政体改变后不能继续沿用被淘汰的卡；不擅自替玩家选新卡。
 function prune(f){
   const p=G.ps[f],was=p.pol;
   p.pol=seats(f,was.filter(k=>allows(p,k))).used;
   const gone=was.filter(k=>!p.pol.includes(k));
   if(!f&&gone.length)note("政策已卸下："+gone.map(k=>cards[k][0]).join("、")+"。可在政策面板调整。")
 }
 const cost=f=>{const p=G.ps[f];return p.reform===G.turn||!p.pol.length?0:10*(1+era(f))};
 function aiGovernment(f){
   const p=G.ps[f],mil=armyStyle(f),kList=Object.keys(governments);
   return kList.filter(k=>!governments[k][1]||p.civic.includes(governments[k][1])).sort((a,b)=>(
    governments[b][2]-governments[a][2]||Number(mil?b==="oligarchy":b==="commons")-Number(mil?a==="oligarchy":a==="commons")
   ))[0]
 }
 const capital=c=>c.i===((city(cap[c.f])?.f===c.f?cap[c.f]:towns(c.f)[0]?.i));
 const isSpecial=ds=>ds.filter(d=>specialty(d.k)).length;
 function govHomes(c,ds=c.ds,pol=G.ps[c.f].pol){
   const g=G.ps[c.f].civicGovernment,n=isSpecial(ds);
   return Number(g==="commons"&&ds.length>0)+Number(g==="monarchy"&&done(c,"wall"))+Number(n>=2&&pol.includes("insulae"))+Number(n>=3&&pol.includes("medina"))*2+Number(n>=3&&pol.includes("newDeal"))*4
 }
 function govAmenity(c,ds=c.ds,pol=G.ps[c.f].pol){
   const g=G.ps[c.f].civicGovernment,n=isSpecial(ds);
   return Number(g==="commons"&&ds.length>0)+2*Number(g==="digital")+Number(n>=2&&pol.includes("liberalism"))+2*Number(n>=3&&pol.includes("newDeal"))
 }
 function govYields(c,a,pol=G.ps[c.f].pol,ds=c.ds){
   const g=G.ps[c.f].civicGovernment;
   if(pol.includes("urban"))a.prod++;
   if(capital(c)){
    if(pol.includes("godKing"))a.gold++;
    if(pol.includes("ecommerce"))a.prod+=routeNum(c.f)*2;
    if(g==="autocracy")for(const key of ["food","prod","sci","culture","gold"])a[key]++
   }
   if(g==="corporate"){a.prod*=1+.1*ds.filter(d=>["commercial","camp"].includes(d.k)).length;a.sci*=.9}
   if(g==="communism")a.sci*=1.1;
   return a
 }
 function fiscal(f,pol){
   const n=routeNum(f),gov=G.ps[f].civicGovernment;
   const international=Number(pol.includes("tradeConfed")),tradeGold=pol.includes("ecommerce")?5:pol.includes("triangular")?4:pol.includes("caravanserai")?2:0;
   const gold=n*(5+zoneCount(f,"harbor")+tradeGold)-militarySpend(f,pol);
   const faith=Number(towns(f).length>0)*(Number(pol.includes("godKing"))+Number(gov==="autocracy"))+n*Number(pol.includes("triangular"));
   return {gold,culture:n*(1+international),sci:n*international,faith}
 }
 function prod(q,pol,base,c){
   let pct=0;const g=c&&G.ps[c.f].civicGovernment,any=(...ks)=>ks.some(k=>pol.includes(k));
   if(q==="builder"&&any("ilkum","publicWorks"))pct+=30;
   if(q==="settler"&&any("colonization","expropriation"))pct+=50;
   if(["guard","bow","spear","heavy"].includes(q)&&any("agoge","feudalContract","grande","militaryFirst"))pct+=50;
   if(q==="horse"&&any("maneuver","chivalry","lightning"))pct+=50;
   if(q==="galley"&&any("maritime","pressGangs","international"))pct+=100;
   if(q==="wall"&&pol.includes("limes"))pct+=100;
   if(/^(?:camp|harbor|upcamp[12]|upharbor[12]|seaport|stable|militaryAcademy)$/.test(q)&&pol.includes("veterancy"))pct+=30;
   if(Wonders.is(q)){
     const era=Wonders.defs[q].stage;
     if(pol.includes("skyscrapers")||pol.includes("gothic")&&era<=3||pol.includes("corvee")&&era<=1)pct+=15;
     if(g==="autocracy")pct+=10
   }
   if(g==="fascism"&&ITEMS[q]?.[4]&&!["builder","settler","caravan"].includes(q))pct+=50;
   if(g==="merchant"&&zoned(q))pct+=15;
   if(g==="synthetic"&&typeof SpaceFlight!=="undefined"&&SpaceFlight.is(q))pct+=30;
   return Math.round(base*pct/100)
 }
 function power(u){const g=G.ps[u.f].civicGovernment;return civilian(u)?0:g==="fascism"?5:g==="digital"?-3:g==="oligarchy"&&["guard","heavy","spear","galley"].includes(u.type)?4:0}
 const extraCharges=f=>G.ps[f].pol.some(k=>k==="serfdom"||k==="publicWorks")?2:0;
 return {govt,governments,names,entries,cards,gates,kList,obsolete,allows,mask,seats,seatNames,valid,prune,cost,aiGovernment,govYields,govHomes,govAmenity,fiscal,prod,power,extraCharges}
})();
