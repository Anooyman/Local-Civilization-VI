// 多兵种编队。统一由规则层结算，动画只消费已结算事件。
Object.assign(ITEMS,{
 bow:["Archer",27,"archery","Range 2. Attacks from a distance but cannot occupy the target. Less effective against cities.",2,6,12],
 spear:["Spearman",28,"bronze","Melee. +5 Strength against cavalry. +1 Defense in Hills and cities.",2,6,16],
 horse:["Horseman",37,"horsebackRiding","4 Movement. +3 Strength against ranged units. Avoid Spearmen.",4,8,15],
 siege:["Catapult",45,"hydro","Range 2. +6 damage against city defenses. Vulnerable in the field; use a melee escort.",2,5,14],
 galley:["Galley",37,"sailing","Melee naval unit. Sails through completed Canals and attacks adjacent ships and coastal cities.",3,7,17],
 caravan:["Trader",25,null,"Civilian. Deliver goods beside a city with a trade agreement. Both sides earn Gold and the Trader retires.",3,0,9]
});
const ARMY_GRADE={
 bow:["Crossbowman","machinery",28,0],spear:["Pikeman","militaryTactics",28,0],
 horse:["Courser","castles",40,0],siege:["Trebuchet","militaryEngineering",40,0],
 galley:["Caravel","route",38,0]
};
const unitName=u=>u.grade?ARMY_GRADE[u.type]?.[0]||CIV.name(u.f,u.type):CIV.name(u.f,u.type);
const navy=u=>u.type==="galley";
const firingRange=u=>({bow:2,siege:2})[u.type]||1;
const shallowAt=(i,s=G)=>s.map[i]?.type==="sea"&&adj[i].some(j=>s.map[j].type!=="sea");
function canNavigate(u,i,s=G){
 const t=s.map[i];if(!t||t.type==="crystal")return false;
 if(t.type!=="sea")return !navy(u)||navalGate(s,i);
 const tech=s.ps[u.f]?.tech||[];
 if(CIV.canSea(u,s)||tech.includes("route"))return true;
 return shallowAt(i,s)&&(tech.includes("shipbuilding")||(navy(u)||u.type==="builder")&&tech.includes("sailing"))
}
const inBoat=u=>G.map[u.i]?.type==="sea"&&!navy(u);
function navalTarget(u,i){return !!(navalEdge(G,u.i,i)&&(G.map[i].type==="sea"||navalGate(G,i)||city(i)&&adj[i].some(j=>G.map[j].type==="sea")))}
function canAttack(u,i,known=true){
 if(!u||!G.map[i]||!u.mp||civilian(u)||inBoat(u)||!hostile(u.f,i)||(!u.f&&known&&!visible.has(i)))return false;
 let dista=dist(u.i,i);if(dista<1||dista>firingRange(u))return false;
 if(navy(u))return navalTarget(u,i);
 return true
}
function matchups(u,v,i,defend=false){
 if(!u)return 0;
 let n=0;if(inBoat(u))n-=3;
 if(u.type==="spear"){if(v?.type==="horse")n+=5;if(defend&&(city(i)||G.map[i].type==="hill"))n++}
 if(u.type==="horse"&&v&&["bow","siege"].includes(v.type))n+=3;
 if(u.type==="siege"&&v&&!civilian(v)&&!city(i))n-=2;

 return n
}
const unitMaintenance=(u,pol)=>{
 const cost=({bow:1,spear:1,heavy:2,horse:2,siege:2,galley:1})[u.type]||0;
 return Math.max(0,cost-Number(pol.includes("conscription"))-2*Number(pol.includes("levee")))
};
const militarySpend=(f,pol=G.ps[f].pol)=>army(f).reduce((n,u)=>n+unitMaintenance(u,pol),0);
function upgradeTerms(u){
 const t=baseUpgradeTerms(u);if(!t)return null;
 const pol=G.ps[u.f].pol;
 if(pol.includes("professional")||pol.includes("modernization"))t.gold=Math.ceil(t.gold/2);
 if(pol.includes("retinues")||pol.includes("modernization"))t.amount=Math.ceil(t.amount/2);
 t.iron=t.kind==="iron"?t.amount:0;
 t.horses=t.kind==="horses"?t.amount:0;
 return t
}
function baseUpgradeTerms(u){
 if(!u||civilian(u)||u.grade)return null;
 if(u.type==="guard")return {gold:32,kind:"iron",amount:2,tech:typeof RESEARCH!=="undefined"?"iron":"wheel",to:"heavy",name:CIV.name(u.f,"heavy")};
 const b=ARMY_GRADE[u.type];return b?{gold:b[2],kind:stockKind(u.type),amount:stockCost(u.type),tech:b[1],to:u.type,name:b[0]}:null
}
function upgradeWhy(u){
 const t=upgradeTerms(u);if(!t)return "No upgrade available";
 if(G.end||!G.units.includes(u))return "Cannot upgrade";
 if((holding(u.i)||city(u.i))?.f!==u.f)return "Move into your territory";
 if(!u.mp)return "Already moved this turn";
 if(!has(u.f,t.tech))return "Requires "+TECH[t.tech][0];
 const c=holding(u.i)||city(u.i);const gate=typeof RESEARCH!=="undefined"&&c&&RESEARCH.reason(c,t.to,{current:true});if(gate)return gate.text;
 if(G.ps[u.f].gold<t.gold||stock14(u.f,t.kind)<t.amount)return "Requires "+t.gold+" Gold"+(t.amount?" and "+t.amount+" "+GOODS[t.kind]:"");
 return ""
}
function upgradeUnit(u){
 if(upgradeWhy(u))return false;
 const a=upgradeTerms(u),p=G.ps[u.f],before=maxhp(u);if(typeof Tactics!=="undefined")Tactics.drop(u);
 if(!payStock14(u.f,a.kind,a.amount))return false;
 p.gold-=a.gold;
 if(u.type!==a.to)u.type=a.to;else u.grade=1;
 u.hp=Math.min(maxhp(u),u.hp+Math.max(0,maxhp(u)-before));
 u.mp=0;if(typeof RESEARCH!=="undefined")RESEARCH.survey(u.f);if(!u.f)note("Upgraded to "+a.name+".");return true
}
const tradeAccess=(u,other)=>u.type==="caravan"&&other!==u.f&&rel(u.f,other)?.state==="trade";
function wagonTargets(u){
 return u.type==="caravan"&&u.mp?G.cities.filter(c=>tradeAccess(u,c.f)&&(!u.f?visible.has(c.i):true)&&dist(u.i,c.i)===1):[]
}
function deliver(u,i){
 if(G.end||!u||!wagonTargets(u).some(c=>c.i===i))return false;
 const c=city(i),gain=23+2*Math.min(9,dist(cap[u.f],i));
 G.ps[u.f].gold+=gain;G.ps[u.f].culture+=3;if(typeof RESEARCH!=="undefined")G.ps[u.f].cp+=3;G.ps[c.f].gold+=8;researchEvent(u.f,"delivery",c.f);
 G.units.splice(G.units.indexOf(u),1);
 if(!u.f||!c.f)note(getname(u.f)+" sent a Trader to "+HexNames.city(c.name)+", earning "+gain+" Gold and 3 Culture. The host gained 8 Gold.")
 return true
}
function aiWagon(u){
 let direct=wagonTargets(u)[0];if(direct)return deliver(u,direct.i);
 const limits=flood(u,99),choices=G.cities.filter(c=>tradeAccess(u,c.f)).flatMap(c=>adj[c.i]);
 let idx=choices.filter(i=>Number.isFinite(limits.costs[i])).sort((a,b)=>limits.costs[a]-limits.costs[b])[0];
 if(idx!==undefined){while(limits.costs[idx]>u.mp)idx=limits.prev[idx];move(u,idx,limits)}
 direct=wagonTargets(u)[0];if(direct)deliver(u,direct.i)
}
function defensiveUnit(c,trained,threat){
 const f=c.f,list=army(f),stock=G.ps[f].stock.iron;
 const count=k=>list.filter(u=>u.type===k).length;
 const nearEnemies=list.length?G.units.filter(u=>war(f,u.f)&&dist(c.i,u.i)<=4):[];
 if(buildable(c,"spear")&&nearEnemies.some(u=>u.type==="horse")&&count("spear")<2)return "spear";
 if(buildable(c,"bow")&&count("bow")<Math.ceil((trained+1)/4))return "bow";
 if(!threat&&buildable(c,"siege")&&!count("siege")&&trained>=4)return "siege";
 if(canPay14(f,"horse")&&buildable(c,"horse")&&!count("horse")&&trained>=3&&armyStyle(f))return "horse";
 if(buildable(c,"galley")&&G.type==="islands"&&!count("galley"))return "galley";
 return buildable(c,"heavy")&&stock>=2?"heavy":"guard"
}
