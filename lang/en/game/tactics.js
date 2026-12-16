/* 单机棋盘的行动与交锋核算。预览和实际模拟共用，不能改动地图、关系或单位。 */
const Tactics=(()=>{
 'use strict';
 const SQ=Math.sqrt(3),landName=t=>terrainLabel(t);
 const wg=()=>typeof G==="undefined"?null:G;
 const xy=i=>[SQ*(X(i)+(Y(i)%2)*.5),Y(i)*1.5];
 // Same river centreline used by renderer/terrain3d.js. A parallel move or touching
 // a bank at the shared edge is not a crossing.
 let riverMap=null,riverMemo=new Map();
 function crosses(from,to){
   const map=wg()?.map;if(!map||!map[from]?.river&&!map[to]?.river)return false;
   if(map!==riverMap){riverMap=map;riverMemo=new Map()}
   const key=Math.min(from,to)*map.length+Math.max(from,to);
   if(!riverMemo.has(key))riverMemo.set(key,rawCrosses(from,to));
   return riverMemo.get(key)
 }
 function rawCrosses(from,to){
   let g=wg(),m=g?.map;if(!m?.[from]||!m[to]||dist(from,to)!==1||
     m[from].type==="sea"||m[to].type==="sea"||!m[from].river&&!m[to].river)return false;
   if(from>to)[from,to]=[to,from];
   const [ax,az]=xy(from),[bx,bz]=xy(to),dx=bx-ax,dz=bz-az;
   const cr=(x,z)=>dx*(z-az)-dz*(x-ax),along=(x,z)=>((x-ax)*dx+(z-az)*dz)/3;
   for(const i of [from,to]){
     let t=m[i];if(!t.river||!m[t.out])continue;
     const [x,z]=xy(i),[u,v]=xy(t.out),ox=(u-x)*.5,oz=(v-z)*.5;
     const up=m[t.up]&&xy(t.up),ix=up?(up[0]-x)*.5:-ox*.45,iz=up?(up[1]-z)*.5:-oz*.45;
     const bend=(i%2?1:-1)*.31, c1=(oz-iz)*bend*2,c2=-(ox-ix)*bend*2;
     let px=x+ix,pz=z+iz,sign=cr(px,pz);
     for(let j=1;j<=16;j++){
       const s=j/16,r=1-s,q=x+ix*r*r+ox*s*s+c1*r*s,k=z+iz*r*r+oz*s*s+c2*r*s,side=cr(q,k);
       if(Math.abs(sign)>1e-8&&Math.abs(side)>1e-8&&sign*side<0){
         const f=sign/(sign-side), alongPath=along(px+(q-px)*f,pz+(k-pz)*f);
         if(alongPath>.045&&alongPath<.955)return true
       }
       if(Math.abs(side)>1e-8){sign=side;px=q;pz=k}
     }
   }
   return false
 }
 function baseTerrain(u,j){
   const t=G.map[j];return t.type==="sea"?(navy(u)?1:2):u.type!=="scout"&&["hill","forest"].includes(t.type)?2:1;
 }
 function civTerrain(u,j,a){
   return G.map[j].type==="sea"?(navy(u)?1:CIV.canSea(u)?CIV.cost(u,j,a):a):CIV.cost(u,j,a);
 }
 function terrainCost(u,j,from=u.i){
   if(!G.map[j]||!G.map[from])return Infinity;
   if(navy(u))return canNavigate(u,j)&&navalEdge(G,from,j)?1:Infinity;
   const b=civTerrain(u,j,baseTerrain(u,j));
   return b+(crosses(from,j)?Math.max(0,Math.min(1,speed(u)-b)):0)
 }
 function travelStep(u,j,from=u.i){
   const t=G.map[j],src=G.map[from];if(!t||!src)return {cost:Infinity,details:[],crosses:false};
   if(navy(u)){
     const cost=terrainCost(u,j,from),name=t.type==="sea"?(shallowAt(j)?"Shallow Water":"Ocean"):builtCanal(G,j)?"Canal":"City Center";
     return {cost,details:[{name,value:cost,detail:"Sail into "+name}],crosses:false,transition:"",sea:true,name};
   }
   const a=baseTerrain(u,j),b=civTerrain(u,j,a);
   const sea=t.type==="sea",before=src.type==="sea",rv=crosses(from,j),name=sea?(shallowAt(j)?"Shallow Water":"Ocean"):landName(t);
   const details=[{name,value:a,detail:sea!==before?(sea?"Embark":"Disembark"):"Enter "+name}];
   if(b!==a)details.push({name:"Civilization mobility",value:b-a});
   const extra=rv?Math.max(0,Math.min(1,speed(u)-b)):0;
   if(rv)details.push({name:"River crossing",value:extra,detail:extra?"Crossing a river":"Full movement cost reached"});
   return {cost:b+extra,details,crosses:rv,transition:sea!==before?(sea?"embark":"land"):"",sea,name}
 }
 function reasons(u,v,i,defend){
   const terms=[],add=(name,value)=>{if(value)terms.push({name,value})};
   const a=ITEMS[u.type][5],raw=power(u);
   add("Base strength",a);add("Civilization / unique unit",CIV.power(u));
   add("Unit upgrade",u.grade?1:0);
   add("Other bonuses",raw-terms.reduce((s,t)=>s+t.value,0));
   const ms=matchups(u,v,i,defend),k=terms.length;
   if(inBoat(u))add("Embarked",-3);
   if(u.type==="spear"&&v?.type==="horse")add("Anti-cavalry",5);
   if(u.type==="spear"&&defend&&(city(i)||G.map[i].type==="hill"))add("Spearman defense",1);
   if(u.type==="horse"&&v&&["bow","siege"].includes(v.type))add("Cavalry vs. ranged",3);
   if(u.type==="siege"&&v&&!civilian(v)&&!city(i))add("Siege in open terrain",-2);

   add("Other modifiers",ms-terms.slice(k).reduce((s,t)=>s+t.value,0));
   return terms
 }
 function physical(u,i){
   if(!u||!G.map[i]||!u.mp||civilian(u)||inBoat(u))return false;
   const n=dist(u.i,i);
   if(!n||n>firingRange(u))return false;
   return !navy(u)||navalTarget(u,i);
 }
 function report(u,i){
   const v=at(i),c=city(i),target=v||c,ranged=firingRange(u)>1;
   if(!target)return {hit:0,loss:0,ranged,attacker:[],defender:[],attack:0,defense:0,retaliates:false};
   const attacker=reasons(u,v,i,false),cover=Number(["forest","hill"].includes(G.map[i].type));
   const defender=v?reasons(v,u,i,true):[{name:"Base city defense",value:5}];
   const crossed=!ranged&&!navy(u)&&crosses(u.i,i);
   if(crossed)attacker.push({name:"Melee across a river",value:-2});
   if(v&&c)defender.push({name:"Garrison",value:2});
   if(v&&cover)defender.push({name:"Woods / Hills cover",value:cover});
   if(v?.fort)defender.push({name:"Fortified",value:v.fort*2});
   if(!v&&done(c,"wall"))defender.push({name:"Walls",value:2});
   const attack=attacker.reduce((n,x)=>n+x.value,0),defense=defender.reduce((n,x)=>n+x.value,0);
   let effects=[],hit,loss;
   if(ranged){
     const mod=c&&!v?(u.type==="siege"?6:-2):0;
     if(mod)effects.push({name:mod>0?"Siege against defenses":"Ranged vs. city",value:mod});
     if(cover)effects.push({name:"Terrain cover",value:-cover});
     hit=Math.max(2,Math.round(attack+2-defense*.48-cover)+mod);
     loss=0 // ranged attacks do not receive an immediate counterstrike
   }else{
     const mod=!v&&u.type==="heavy"?2:0;
     if(mod)effects.push({name:"Swordsman vs. city",value:mod});
     hit=Math.max(2,Math.round(attack+2-defense*.45))+mod;
     loss=v&&civilian(v)?0:Math.max(1,Math.round(defense*.82-attack*.2))
   }
   const defenderGone=target.hp<=hit,attackerGone=u.hp<=loss,unprotected=!v||!c;
   const advance=defenderGone&&!attackerGone&&unprotected&&!ranged&&canNavigate(u,i);
   const cityFloor=!!(c&&!v&&defenderGone&&!advance);
   return {hit,loss,ranged,attack,defense,attacker,defender,cover,crossed,retaliates:loss>0,effects,targetKind:v?"unit":"city",
     attackerAfter:Math.max(0,u.hp-loss),defenderAfter:cityFloor?1:Math.max(0,target.hp-hit),
     attackerGone,defenderGone:defenderGone&&!cityFloor,advance,capture:!!(advance&&!v&&c),garrison:!!(v&&c),cityFloor,newFortHp:advance&&!v&&c?Math.ceil(maxcity(c)/2):null}
 }
 function path(prev,from,to){
   const nodes=[];let i=to;
   for(let hops=0;hops<SZ&&i!==from;hops++){
     const j=prev?.[i];if(!Number.isInteger(j)||!adj[j]?.includes(i))return null;
     nodes.push(i);i=j
   }
   return i===from?[from,...nodes.reverse()]:null
 }
 function itinerary(u,nodes){
   let mp=u.mp,turn=1,cost=0;const segments=[],bag=occupancy();
   for(let n=1;n<nodes.length;n++){
     const step=travelStep(u,nodes[n],nodes[n-1]);
     if(step.cost>speed(u))return null;
     if(step.cost>mp){turn++;mp=speed(u)}
     mp-=step.cost;
     const stop=zone(u,nodes[n],bag),wait=stop?mp:0;
     if(stop){step.details.push({name:"Enemy zone of control",value:wait,detail:"Entry uses all remaining movement"});mp=0}
     cost+=step.cost+wait;
     segments.push({...step,from:nodes[n-1],to:nodes[n],turn,mp,stop,spent:step.cost+wait})
   }
   return {segments,turn,mp,cost,path:nodes}
 }

 // Shared movement graph. A controlled destination is an end-of-turn node, not an
 // impassable tile. Riding units can pass; naval/ranged/bombard units do not project land control.
 const MAX_ROUTE=180;
 const occupants=i=>G.units.filter(v=>v.i===i);
 function occupancy(){
   const out=new Map();for(const v of G.units){let a=out.get(v.i);if(a)a.push(v);else out.set(v.i,[v])}return out
 }
 function slotBlock(u,i,bag){
   const list=bag?bag.get(i)||[]:occupants(i);
   return list.some(v=>v.id!==u.id)
 }
 function heldBy(i){return city(i)||holding(i)}
 function foreignCity(u,i){const c=city(i);return !!(c&&c.f!==u.f)}
 function permit(u,j,bag){
   if(!G.map[j]||(!u.f&&!visible?.has(j))||!canNavigate(u,j)||slotBlock(u,j,bag)||foreignCity(u,j)||blocked(u.f,j))return false;
   return !territoryBlock(u.f,j)||tradeAccess(u,holding(j)?.f)
 }
 // A multi-step route can start only if at least one adjacent tile is legal
 // and affordable now. The movement graph uses these exact same predicates.
 function canMoveNow(u){
   return !!u&&u.mp>0&&!!adj[u.i]?.some(j=>permit(u,j)&&terrainCost(u,j,u.i)<=u.mp)
 }
 function zone(u,j,bag){
   if(!u||navy(u)||!G.map[j]||u.type==="horse"||G.map[j].type==="sea")return false;
   for(const a of adj[j]){
     if((u.f===0&&!visible?.has(a))||G.map[a].type==="sea")continue;
     const units=bag?bag.get(a)||[]:occupants(a);
     if(units.some(v=>v.f!==u.f&&war(u.f,v.f)&&!civilian(v)&&!navy(v)&&firingRange(v)===1)&&!crosses(a,j))return true;
   }
   return false
 }
 function flood(u,limit=u.mp){
   limit=Math.min(500,Math.max(0,Number.isFinite(limit)?Math.floor(limit):0));
   const initial=Math.max(0,u.mp),full=Math.max(1,speed(u)),reported=new Int8Array(SZ),stops=new Int8Array(SZ);
   const costs=Array(SZ).fill(Infinity),prev=[],flags=new Uint8Array(SZ);
   const heap=Array.from({length:limit+1},()=>[]);
   if(!G.map[u.i])return {costs,prev,stops:flags,tactics:true};
   heap[0].push(u.i);costs[u.i]=0;
   const bag=occupancy();
   for(let rank=0;rank<=limit;rank++)for(const i of heap[rank]){
     if(rank!==costs[i])continue;
     const left=rank<initial?initial-rank:full-(rank-initial)%full;
     for(const j of adj[i]){
       if(j===u.i)continue;
       if(!reported[j])reported[j]=permit(u,j,bag)?1:-1;
       if(reported[j]<0)continue;
       const cost=terrainCost(u,j,i);
       if(cost>full)continue;
       const wait=cost>left?left:0,rest=(wait?full:left)-cost;
       if(!stops[j])stops[j]=zone(u,j,bag)?1:-1;
       const n=rank+wait+cost+(stops[j]>0?rest:0);
       if(n>limit||n>=costs[j])continue;
       costs[j]=n;prev[j]=i;flags[j]=Number(stops[j]>0);heap[n].push(j)
     }
   }
   return {costs,prev,stops:flags,tactics:true}
 }
 function routeState(u,i){
   const tile=G.map[i],owner=tile.owner,c=heldBy(i),f=c?.f??-1;
   const stamp=k=>k>=0&&k!==u.f?(rel(u.f,k)?.state||"-")+"-"+Number(DEAL.canEnter(u.f,k)):"-";
   return [owner,f,stamp(owner),stamp(f)].join("/")
 }
 const reasonsForStop=Object.freeze({
   manual:"Paused manually",
   fog:"Next tile out of sight",
   occupied:"Unit blocking the next tile",
   borders:"Borders or access changed",
   naval:"Terrain inaccessible",
   enemy:"Enemy unit or hostile territory ahead",
   attack:"Unit attacked",
   objective:"Tribal village ahead; enter manually",
   route:"Route blocked"
 });
 function beforeMarch(u,j,stamp){
   if(!adj[u.i]?.includes(j))return "route";
   if(!visible.has(j))return "fog";
   if(routeState(u,j)!==stamp)return "borders";
   if(!canNavigate(u,j)||navy(u)&&!navalEdge(G,u.i,j))return "naval";
   if(occupants(j).some(v=>war(u.f,v.f)))return "enemy";
   if(slotBlock(u,j)||foreignCity(u,j))return "occupied";
   if(!permit(u,j))return "borders";
   const t=G.map[j],holder=heldBy(j);
   if(holder&&war(u.f,holder.f))return "enemy";
   const bag=occupancy();
   if(zone(u,j,bag))return "enemy";
   for(const k of [j,...adj[j]])if(visible.has(k)){
     if((bag.get(k)||[]).some(v=>war(u.f,v.f)&&!civilian(v)))return "enemy";
     const c=city(k);if(c&&war(u.f,c.f))return "enemy"
   }
   return ""
 }
 function siege(c){
   if(!c||!adj[c.i])return {besieged:false,cut:0,total:0,open:0};
   const bag=occupancy(),ring=adj[c.i],fake={f:c.f,type:"guard"};
   const cut=ring.filter(i=>(bag.get(i)||[]).some(v=>war(c.f,v.f)&&!civilian(v)&&
     (G.map[i].type!=="sea"||navy(v)))||zone(fake,i,bag)).length;
   return {besieged:ring.length>0&&cut===ring.length,cut,total:ring.length,open:ring.length-cut}
 }
 function ordered(u){return !!(u?.fort||u?.march&&!u.march.paused)}
 function clearFort(u){if(u.fort)delete u.fort}
 function drop(u){
   if(!u)return;
   if(u.march)delete u.march;
   clearFort(u)
 }
 function fortifiable(u){return !!(u&&!civilian(u)&&!navy(u)&&u.type!=="horse"&&!inBoat(u))}
 function fortify(u){
   if(!u||!G.units.includes(u)||G.end||!u.mp||!fortifiable(u)||u.fort)return false;
   if(u.march)delete u.march;
   u.fort=1;u.mp=0;
   if(!u.f)note(unitName(u)+" fortified. +2 Defense now, +4 if it holds until next turn.");
   return true
 }
 function awake(u){
   if(!u?.fort)return false;clearFort(u);return true
 }
 function announce(u,msg){if(!u.f)note(unitName(u)+" · "+msg)}
 function halt(u,why){
   if(!u?.march)return false;
   u.march.paused=true;u.march.reason=why;
   announce(u,"March paused: "+(reasonsForStop[why]||"Choose new orders")+".");
   return true
 }
 function pause(u){return !!u?.march&&!u.march.paused&&halt(u,"manual")}
 function interrupted(u){return !!u?.march&&!u.march.paused&&halt(u,"attack")}
 function cancel(u){
   if(!u?.march)return false;delete u.march;announce(u,"Route canceled.");return true
 }
 function resume(u){
   if(!u?.march||!u.march.paused)return false;
   u.march.guard=u.march.path.map((i,k)=>visible.has(i)?routeState(u,i):u.march.guard[k]);
   u.march.paused=false;u.march.reason="";
   return advanceMarch(u)
 }
 function finalizeTravel(u,trace,before){
   if(trace.length<=1)return false;
   if(!u.f)researchEvent(0,"move");
   if(typeof chartMotion==="function")chartMotion({kind:"move",unit:{...u},from:trace[0],to:u.i,path:trace.slice(),visible:before});
   if(!u.f)vision();
   return true
 }
 function commit(u,i,plan=flood(u)){
   if(!u||!G.units.includes(u)||!u.mp||u.i===i||!Number.isFinite(plan?.costs[i])||plan.costs[i]>u.mp)return false;
   const seq=path(plan.prev,u.i,i);
   if(!seq||seq.length<2)return false;
   const trace=[u.i],before=visible;
   for(const j of seq.slice(1)){
     const step=permit(u,j)?terrainCost(u,j,u.i):Infinity;
     if(!u.mp||step>u.mp)break;
     if(trace.length===1)drop(u);
     u.mp-=step;acquire(u,j);trace.push(j);
     // A newly revealed hostile adjacent to the destination can stop a real move,
     // but is never used to disclose a hidden unit during preview.
     if(!u.f)vision();
     if(zone(u,j)){u.mp=0;announce(u,"Entered an enemy zone of control. Movement ends this turn.");break}
   }
   return finalizeTravel(u,trace,before)
 }
 function advanceMarch(u){
   const o=u?.march;if(!o||u.f||!G.units.includes(u)||o.paused||G.end)return false;
   o.turn=G.turn;
   const trace=[u.i],before=visible;
   while(o.path.length&&u.mp>0){
     const j=o.path[0],why=beforeMarch(u,j,o.guard[0]);
     if(why){halt(u,why);break}
     const step=terrainCost(u,j,u.i);
     if(step>u.mp)break;
     clearFort(u);u.mp-=step;acquire(u,j);
     trace.push(j);o.path.shift();o.guard.shift();
     vision();
     // Stop at the first new threat rather than queueing an attack against it.
     if(zone(u,j)){u.mp=0;if(o.path.length)halt(u,"enemy");break}
     if(o.path.length){
       const caution=beforeMarch(u,o.path[0],o.guard[0]);
       if(caution){halt(u,caution);break}
     }
   }
   if(!o.path.length){delete u.march;announce(u,"Destination reached.")}
   return finalizeTravel(u,trace,before)||!!u.march
 }
 function issue(u,nodes){
   if(!u||u.f||G.end||!G.units.includes(u)||!Array.isArray(nodes)||nodes[0]!==u.i||nodes.length<2||nodes.length>MAX_ROUTE||new Set(nodes).size!==nodes.length)return false;
   const upcoming=nodes.slice(1);const prev=nodes.slice(0,-1);
   if(upcoming.some((i,k)=>!adj[prev[k]]?.includes(i)||!visible.has(i)||!permit(u,i)))return false;
   const path=upcoming,guard=path.map(i=>routeState(u,i));
   u.march={path,guard,paused:false,reason:"",turn:G.turn};
   clearFort(u);
   announce(u,"Route set to "+(X(path.at(-1))+1)+" / "+(Y(path.at(-1))+1)+".");
   return advanceMarch(u)
 }
 function afterTurn(){
   if(G.end)return;
   for(const u of G.units){
     if(u.fort===1)u.fort=2;
     if(!u.f&&u.march&&!u.march.paused&&u.march.turn<G.turn)advanceMarch(u)
   }
 }
 function validUnit(u,s){
   if(u.fort!==undefined&&u.fort!==1&&u.fort!==2)return false;
   const o=u.march;
   if(o===undefined)return true;
   if(u.f||u.fort||!o||!Array.isArray(o.path)||!o.path.length||o.path.length>=MAX_ROUTE||new Set([u.i,...o.path]).size!==o.path.length+1||
      !Array.isArray(o.guard)||o.guard.length!==o.path.length||o.guard.some(x=>typeof x!=="string"||!/^(-1|[0-7])\/(-1|[0-7])\/(-|(?:peace|trade|truce|war)-[01])\/(-|(?:peace|trade|truce|war)-[01])$/.test(x)||x.length>35)||
      !Number.isInteger(o.turn)||o.turn<1||o.turn>s.turn||typeof o.paused!=="boolean"||
      (o.paused?!Object.hasOwn(reasonsForStop,o.reason):o.reason!==""))return false;
   return o.path.every((i,k)=>Number.isInteger(i)&&i>=0&&i<SZ&&adj[k?o.path[k-1]:u.i]?.includes(i))
 }

 return Object.freeze({report,physical,travelStep,terrainCost,crosses,path,itinerary,flood,commit,zone,permit,canMoveNow,slotBlock,issue,
   afterTurn,drop,ordered,validUnit,pause,interrupted,resume,cancel,fortify,fortifiable,awake,siege,reasonsForStop})
})();
