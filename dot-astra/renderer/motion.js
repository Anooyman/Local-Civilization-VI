/* 离线版《文明 VI》 v1.0 · presentation only. The simulation owns every coordinate, hit and death. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const PI=Math.PI,TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const yaw=(a,b,t)=>a+((b-a+PI*3)%TAU-PI)*t;
const gait=u=>u.type==='horse'?'gallop':u.type==='galley'?'sail':u.type==='siege'||u.type==='caravan'||u.type==='settler'?'wheel':'walk';
// Movement is a presentation of a committed trace, not a second pathfinder.
// Segment weights stretch uphill steps; tangents are shared at hex centres and
// become zero at the ends. Every recorded waypoint is reached exactly.
function route(base,dirs,unit){
  const n=dirs.length,kind=gait(unit),edges=[],tangents=[];
  let total=0,travel=0;
  for(let i=0;i<n;i++){
    const a=base[i],b=base[i+1],wet=a.wet||b.wet||kind==='sail';
    const dt=(wet?462:kind==='gallop'?319:kind==='wheel'?473:411)
      *(a.wet!==b.wet?1.23:!wet&&b.rough?1.24:1);
    const len=Math.hypot(b.x-a.x,b.z-a.z);
    edges.push({t0:total,t1:total+dt,dt,d0:travel,len});
    total+=dt;travel+=len
  }
  for(let i=0;i<=n;i++){
    let dx=0,dz=0;
    if(i&&i<n){
      const a=base[i-1],b=base[i+1],scale=.87/(edges[i-1].dt+edges[i].dt);
      dx=(b.x-a.x)*scale;dz=(b.z-a.z)*scale
    }
    tangents.push({dx,dz})
  }
  const depart=86,settle=kind==='sail'?206:157;
  return {edges,tangents,kind,depart,settle,total,duration:depart+total+settle}
}
function travelPose(m,t,pos){
  const {base,dirs,route:r}=m,{depart,settle,total,edges,tangents}=r,n=edges.length;
  const stamp=t*r.duration,walk=clamp(stamp-depart,0,total),landing=clamp((stamp-depart-total)/settle,0,1);
  let i=0;
  while(i<n-1&&walk>edges[i].t1)i++;
  const e=edges[i],a=base[i],b=base[i+1],f=clamp((walk-e.t0)/e.dt,0,1);
  // Cubic Hermite interpolation with clamped side excursions. The route never
  // reveals a new tile or changes which hex owns the unit.
  const h=ease(f),l=e.dt*f*(1-f)*(1-f),k=-e.dt*f*f*(1-f);
  const p=pos(a,b,h);
  p.x+=l*tangents[i].dx+k*tangents[i+1].dx;
  p.z+=l*tangents[i].dz+k*tangents[i+1].dz;
  const bend=(j)=>Math.atan2(Math.sin(dirs[j+1]-dirs[j]),Math.cos(dirs[j+1]-dirs[j]));
  let turn=0;
  p.yaw=dirs[i];
  if(!i)p.yaw=yaw(m.heading,dirs[i],ease(clamp(stamp/(depart+.23*e.dt),0,1)));
  else if(f<.38){const w=ease(f/.38);turn=bend(i-1)*(1-w);p.yaw-=.5*turn}
  if(i<n-1&&f>.62){turn=bend(i)*ease((f-.62)/.38);p.yaw+=.5*turn}
  const dist=e.d0+Math.hypot(p.x-a.x,p.z-a.z),drive=ease(clamp(walk/119,0,1))*(1-ease(clamp((stamp-depart-total+95)/166,0,1)));
  p.amplitude=drive;
  p.speed=drive;
  p.phase=dist*(r.kind==='gallop'?.86:r.kind==='wheel'?1.26:r.kind==='sail'?.62:1.3);
  p.roll=clamp(turn,-1,1)*drive;
  p.settle=landing;
  p.weight=Math.sin(landing*PI*2)*(1-landing);
  p.progress=walk/total;p.edge=i;p.fraction=f;p.traveled=dist;
  p.startTile=a.tile;p.endTile=b.tile;p.blend=h;
  p.walk=true;p.gait=r.kind;
  return p
}
function create({size,locate,visible,reduce,exists,max=18,now=()=>performance.now()}){
 const byId=new Map(),heads=new Map();
 let mode=reduce?.()?'reduced':'normal',lastTime=0;
 function clear(){byId.clear()}
 function reset(){clear();heads.clear()}
 function speed(){return mode==='fast'?2.4:1}
 function set(v){if(['normal','fast','reduced','off'].includes(v)){if(v!==mode)clear();mode=v}return mode}
 function isOff(){return mode==='off'}
 function safe(e,pts){
   if(!e.unit.f)return true;
   return pts.every(i=>e.visible?.has(i)&&visible(i))
 }
 function put(e){
   if(isOff()||!e?.unit||!Number.isInteger(e.unit.id))return false;
   const move=e.kind==='move',strike=e.kind==='attack';
   if(!move&&!strike)return false;
   const {from,to,unit}=e,limit=size();
   if(![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<limit)||from===to)return false;
   const path=move&&Array.isArray(e.path)?e.path.slice():[from,to];
   if(path[0]!==from||path[path.length-1]!==to||path.length<2||path.length>limit)return false;
   if(path.some(i=>!Number.isInteger(i)||i<0||i>=limit))return false;
   if(!safe(e,path)){byId.delete(unit.id);heads.delete(unit.id);return false}
   // Reduced motion means no camera/body displacement; a brief arrival mark
   // replaces the travel. The OS preference also wins over older saved modes.
   const still=mode==='reduced'||!!reduce?.();
   if(still&&!move){byId.delete(unit.id);return false}
   const dir=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
   const land=Number.isInteger(e.landing)&&e.landing>=0&&e.landing<limit?e.landing:from;
   const start=locate(unit,from),end=locate(unit,move?to:land);
   if(!start||!end)return false;
   const base=move?path.map((i,k)=>locate(unit,i,k>0&&k<path.length-1)): [start,locate(unit,to,true),end];
   if(base.some(x=>!x))return false;
   const dirs=base.slice(1).map((b,j)=>dir(base[j],b));
   if(still)byId.delete(unit.id);else if(move)heads.set(unit.id,dirs[dirs.length-1]);else if(!e.dead)heads.set(unit.id,dirs[0]);
   // AI events are simultaneous, short, and are never queued beyond a single visible turn.
   if(!byId.has(unit.id)&&byId.size>=max){
     if(unit.f)return false;
     const oldest=[...byId.entries()].find(([,q])=>q[0].u.f);
     if(oldest)byId.delete(oldest[0]);else byId.delete(byId.keys().next().value);
   }
   const track=move&&!still?route(base,dirs,unit):null;
   const timing=still?260:(strike?(e.ranged||['ranged','siege','naval'].includes(e.hitKind)?590:510)
     :Math.min(2580,track.duration))/speed()*(unit.f?.73:1);
   const q=byId.get(unit.id)||[];
   if(q.length>=3)q.length=0;
   const previous=q[q.length-1],t0=Math.max(now(),previous?.end||0),heading=(previous?.kind==='move'?previous.dirs.at(-1):previous?.dirs[0])??start.yaw??.18;
   q.push({kind:e.kind,u:{...unit},dead:!!e.dead,lethal:!!e.lethal,tgt:e.targetUnit?{...e.targetUnit}:null,from,to,land,base,path,dirs,
           route:track,still,t0,end:t0+timing,heading,ranged:!!e.ranged||['ranged','siege','naval'].includes(e.hitKind),hit:e.hitKind||'melee'});
   byId.set(unit.id,q);return true
 }
 function active(){return byId.size>0}
 function sample(clock=now()){
   const poses=new Map(),missiles=[],impacts=[],dying=new Map();lastTime=clock;
   if(isOff()){clear();return {poses,missiles,impacts,dying}}
   const pos=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),tile:t<.5?a.tile:b.tile,wet:(t<.53?a.wet:b.wet),scale:mix(a.scale,b.scale,t)});
   for(const [id,q] of byId){
     while(q.length&&clock>=q[0].end)q.shift();
     if(!q.length){byId.delete(id);continue}
     const m=q[0],{u,base}=m;
     if(exists&&!m.dead&&!exists(u)){byId.delete(id);heads.delete(id);continue}
     if(u.f&&!m.path.every(visible)){byId.delete(id);heads.delete(id);continue}
     let t=clamp((clock-m.t0)/(m.end-m.t0),0,1),p;
     if(m.still){
       p={...base.at(-1),phase:0,amplitude:0,still:true,settle:t};
     }else if(m.kind==='move'){
       p=travelPose(m,t,pos);
       if(p.wet&&p.amplitude>.02){
         p.foam=[];
         for(let i=0;i<8;i++){
           const stamp=t-(86+i*47)/m.route.duration;
           if(stamp<0)break;
           const a=travelPose(m,stamp,pos);
           if(!a.wet||a.traveled<.024)break;
           p.foam.push(a)
         }
       }
     }else{
       const [a,b,c]=base,side=m.ranged?.095:.64,impact=m.ranged?.68:.43;
       if(m.ranged)p=pos(a,c,ease(clamp((t-.72)*3.58,0,1)));
       else{
         const attack=ease(clamp(t/impact,0,1)),stride=pos(a,b,side*attack);
         p=t<impact?stride:pos(stride,c,ease((t-impact)/(1-impact)));
       }
       p.yaw=yaw(m.heading,m.dirs[0],ease(clamp(6*t,0,1)));
       p.phase=t*(m.ranged?1:2.2);p.amplitude=m.ranged?.25:Math.min(1,t*5.3,(1-t)*3.1);p.attack=t;
       if(m.ranged&&t>.22&&t<impact){
         const f=clamp((t-.22)/(impact-.22),0,1);
         missiles.push({a,b,f,kind:m.hit})
       }
       if(t>=impact&&t<impact+.27)impacts.push({at:b,k:(t-impact)/.27,kind:m.hit});
       if(m.dead){p.scale*=1-ease(clamp((t-impact)*3.5,0,1));p.dead=true}
       if(m.lethal&&m.tgt&&m.tgt.id!==u.id){
         const tar=locate(m.tgt,m.to);
         if(tar&&(!m.tgt.f||visible(m.to)))dying.set(m.tgt.id,{...tar,u:m.tgt,yaw:heads.get(m.tgt.id)||.18,amplitude:0,phase:0,scale:tar.scale*(1-ease(clamp((t-impact)*3.4,0,1))),dead:true})
       }
     }
     p.u=u;p.moving=true;poses.set(id,p)
   }
   for(const [id,p] of dying)if(!poses.has(id))poses.set(id,p);
   return {poses,missiles,impacts,dying}
 }
 function facing(id){return heads.get(id)}
 return {put,set,reset,clear,sample,active,facing,mode:()=>mode,info:()=>({active:byId.size,clock:lastTime})}
}
root.TerrainMotion=Object.freeze({create})
})(typeof window==='undefined'?globalThis:window);
