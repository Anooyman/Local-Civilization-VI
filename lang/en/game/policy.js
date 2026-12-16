"use strict";
// 本地规则层：政策按市政解锁，政体决定槽位。没有实现的系统只作对照，不伪造收益。
const Policy=(()=>{
 const names={m:"Military",e:"Economic",d:"Diplomatic",w:"Wildcard"};
 const govt={
  council:["Chiefdom","","me","Your first government. Adopt policies after completing Code of Laws."],
  autocracy:["Autocracy","politics","medw","The Palace adds +1 to each yield in the capital. +10% Production toward wonders."],
  oligarchy:["Oligarchy","politics","mmew","Land melee, anti-cavalry and naval melee units gain +4 Combat Strength."],
  commons:["Classical Republic","politics","eedw","+1 Housing and +1 Amenity in each city with a district."],
  monarchy:["Monarchy","divineRight","mmedww","+1 Housing per level of Walls. This edition has one level of Walls."],
  merchant:["Merchant Republic","exploration","meeddw","+15% Production toward districts."],
  theocracy:["Theocracy","reformedChurch","mmeedw","Provides these policy slots. Religious combat and purchases with Faith are not available."],
  communism:["Communism","classStruggle","mmmeeedw","+10% Science."],
  fascism:["Fascism","totalitarianism","mmmmedww","+50% Production toward military units. Units gain +5 Combat Strength."],
  democracy:["Democracy","suffrage","meeeddww","Enables the New Deal policy. Allied trade routes are not simulated."],
  digital:["Digital Democracy","digitalDemocracy","medddwwwww","+2 Amenities in every city. Units lose 3 Combat Strength."],
  corporate:["Corporate Libertarianism","corporateLibertarianism","mmmedwwwww","Commercial Hubs and Encampments each add 10% Production in their city. −10% Science."],
  synthetic:["Synthetic Technocracy","syntheticTechnocracy","meeedwwwww","+30% Production toward city projects. Power and Tourism effects are not simulated."]
 };
 // 名称 / 政策类型 / 市政 / 实际作用或受限说明 / 被哪项市政淘汰 / 限定政体
 const entries={
  discipline:["Discipline","m","law","+5 Combat Strength against barbarians. Inactive: barbarians are not present.","colonialism"],
  survey:["Survey","m","law","Recon units earn double experience. Inactive: experience is not implemented.","colonialism"],
  urban:["Urban Planning","e","law","+1 Production in every city per turn.","enlightenment"],
  godKing:["God King","e","law","+1 Gold and +1 Faith per turn in the capital. Faith can only be accumulated.","theology"],
  agoge:["Agoge","m","work","+50% Production toward Ancient and Classical melee, anti-cavalry and ranged units.","feudalism"],
  ilkum:["Ilkum","e","work","+30% Production toward Builders.","feudalism"],
  maritime:["Maritime Industries","m","trade","+100% Production toward Ancient and Classical naval units.",["exploration","coldWar"]],
  caravanserai:["Caravansaries","e","trade","Each trade route yields +2 Gold per turn.","mercantilism"],
  maneuver:["Maneuver","m","militaryTradition","+50% Production toward Ancient and Classical heavy and light cavalry.",["divineRight","ideology"]],
  conscription:["Conscription","m","labor","Reduce maintenance by 1 Gold per unit per turn, to a minimum of 0.","mobilization"],
  corvee:["Corvée","e","labor","+15% Production toward Ancient and Classical wonders.",["divineRight","civilEngineering"]],
  colonization:["Colonization","e","empire","+50% Production toward Settlers.","scorchedEarth"],
  landSurvey:["Land Surveyors","e","empire","Spend 20% less Gold when buying tiles.","scorchedEarth"],
  limes:["Limes","m","defensiveTactics","+100% Production toward defensive buildings.","ideology"],
  veterancy:["Veterancy","m","militaryTraining","+30% Production toward Encampments, Harbors and their buildings."],
  scripture:["Scripture","e","theology","Double Holy Site adjacency bonuses. Faith is accumulated only. Flat bonuses from governments and trade routes are not doubled."],
  study:["Natural Philosophy","e","recordedHistory","Double Campus adjacency bonuses. Building yields, such as those from Libraries, are unchanged.","ideology"],
  insulae:["Insulae","e","gamesRecreation","+1 Housing in cities with at least 2 specialty districts.","medievalFaires"],
  charismatic:["Charismatic Leader","d","politics","+2 Influence points per turn. Inactive: city-state envoys are not available.","ideology"],
  league:["Diplomatic League","d","politics","The first envoy sent to each city-state counts as two. Inactive: city-states are not present."],
  feudalContract:["Feudal Contract","m","feudalism","+50% Production toward melee, anti-cavalry and ranged units through the Renaissance.","nationalism"],
  serfdom:["Serfdom","e","feudalism","Newly trained Builders gain 2 extra charges. Existing Builders are unaffected.","civilEngineering"],
  craftsmen:["Craftsmen","m","guilds","Double Industrial Zone adjacency bonuses.","ideology"],
  townCharters:["Town Charters","e","guilds","Double Commercial Hub adjacency bonuses.","ideology"],
  naval:["Naval Infrastructure","e","navalTradition","Double Harbor adjacency bonuses.","ideology"],
  professional:["Professional Army","m","mercenaries","Unit upgrades cost 50% less Gold.","urbanization"],
  retinues:["Retinues","m","mercenaries","Unit upgrades require 50% fewer strategic resources.","urbanization"],
  tradeConfed:["Trade Confederation","e","mercenaries","Each international trade route yields +1 Culture and +1 Science per turn.","capitalism"],
  chivalry:["Chivalry","m","divineRight","+50% Production toward light and heavy cavalry through the Industrial Era.","ideology"],
  gothic:["Gothic Architecture","e","divineRight","+15% Production toward wonders through the Renaissance.","civilEngineering"],
  aesthetics:["Aesthetics","e","medievalFaires","Double Theater Square adjacency bonuses.","professionalSports"],
  medina:["Medina Quarter","e","medievalFaires","+2 Housing in cities with at least 3 specialty districts.","suffrage"],
  liberalism:["Liberalism","e","enlightenment","+1 Amenity in cities with at least 2 specialty districts."],
  pressGangs:["Press Gangs","m","exploration","+100% Production toward naval units through the Industrial Era.","coldWar"],
  triangular:["Triangular Trade","e","mercantilism","Each trade route yields +4 Gold and +1 Faith per turn.","exchange"],
  modernization:["Force Modernization","m","urbanization","Unit upgrades cost 50% less Gold and require 50% fewer strategic resources."],
  expropriation:["Expropriation","e","scorchedEarth","+50% Production toward Settlers. Buy tiles for 20% less Gold."],
  grande:["Grande Armée","m","nationalism","+50% Production toward melee, anti-cavalry and ranged units through the Industrial Era.","rapidDeployment"],
  publicWorks:["Public Works","e","civilEngineering","+30% Production toward Builders. Newly trained Builders gain 2 extra charges."],
  skyscrapers:["Skyscrapers","e","civilEngineering","+15% Production toward wonders."],
  levee:["Levée en Masse","m","mobilization","Reduce maintenance by 2 Gold per unit per turn, to a minimum of 0."],
  lightning:["Lightning Warfare","m","ideology","+50% Production toward all light and heavy cavalry."],
  fiveYear:["Five-Year Plan","e","ideology","Double Campus and Industrial Zone adjacency bonuses."],
  union:["Economic Union","e","ideology","Double Commercial Hub and Harbor adjacency bonuses."],
  newDeal:["New Deal","e","suffrage","Requires Democracy. +4 Housing and +2 Amenities in cities with at least 3 specialty districts.",null,"democracy"],
  militaryFirst:["Military First","m","rapidDeployment","+50% Production toward all melee, anti-cavalry and ranged units."],
  international:["International Waters","m","coldWar","+100% Production toward naval units other than aircraft carriers."],
  sportsMedia:["Sports Media","e","professionalSports","Double Theater Square adjacency bonuses. The Stadium Amenity bonus is not available yet."],
  ecommerce:["Ecommerce","e","exchange","Each trade route yields +2 Production and +5 Gold per turn. International routes are counted in the capital."]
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
   if(!f&&gone.length)note("Policies removed: "+gone.map(k=>cards[k][0]).join(", ")+". Review your policy slots.")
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
