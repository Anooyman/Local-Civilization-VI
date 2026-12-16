/* No dependencies. Run: node tests/motion.cjs */
'use strict';
const assert=require('node:assert/strict');
require('../renderer/motion.js');
require('../art/art.js');
const SQ=Math.sqrt(3),anchors=[[0,0],[SQ,0],[1.5*SQ,1.5],[2.5*SQ,1.5]];
let sight=new Set([0,1,2,3]),osReduce=false,alive=true;
function track(type='scout',mode='normal',rough=true,foreign=false){
  const event={kind:'move',unit:{id:6,i:3,type,f:+foreign},from:0,to:3,path:[0,1,2,3],visible:new Set(sight)};
  const engine=TerrainMotion.create({size:()=>anchors.length,now:()=>0,visible:i=>sight.has(i),reduce:()=>osReduce,
    exists:()=>alive,locate:(u,i)=>({x:anchors[i][0],z:anchors[i][1],tile:i,wet:type==='galley',yaw:.28,scale:1,rough:rough&&i===2})});
  engine.set(mode);return {engine,event}
}
const row=[];
for(const [type,gait] of Object.entries({scout:'walk',horse:'gallop',caravan:'wheel',galley:'sail'})){
  const durations={};
  for(const mode of ['normal','fast','reduced','off']){
    const {engine,event}=track(type,mode),before=JSON.stringify(event);
    assert.equal(engine.put(event),mode!=='off');
    const poses=[];
    for(let j=0;j<=3000 && engine.active();j+=7){
      const a=engine.sample(j).poses.get(6);if(a)poses.push(a);
    }
    assert.equal(JSON.stringify(event),before);assert.equal(engine.active(),false);
    durations[mode]=poses.length;
    if(mode==='off'){assert.equal(poses.length,0);continue}
    if(mode==='reduced'){
      assert.ok(poses.every(a=>a.still&&a.tile===3&&a.amplitude===0));
      continue;
    }
    assert.ok(poses.every(p=>p.gait===gait&&[p.x,p.z,p.roll,p.yaw,p.amplitude,p.scale,p.phase].every(Number.isFinite)));
    assert.deepEqual([...new Set(poses.map(p=>p.edge))],[0,1,2]);
    assert.deepEqual([...new Set(poses.map(p=>p.tile))],[0,1,2,3]);
    for(let j=1;j<poses.length;j++){
      const a=poses[j-1],b=poses[j],delta=b.yaw-a.yaw;
      assert.ok(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.28,'spin jump');
      assert.ok(b.traveled>=a.traveled-1e-8,'nonmonotone track');
      assert.ok(Math.hypot(b.x-a.x,b.z-a.z)<.17,'positional jump')
    }
    assert.ok(poses.some(p=>Math.abs(p.roll)>.5)&&poses.some(p=>p.settle>.87));
    const end=poses.at(-1);
    assert.equal(end.amplitude,0);
    assert.ok(Math.hypot(end.x-anchors[3][0],end.z-anchors[3][1])<1e-6);
    if(type==='galley')assert.equal(Math.max(...poses.map(p=>p.foam?.length||0)),8)
  }
  assert.ok(durations.normal>2.3*durations.fast);
  row.push({type,...durations})
}
{
 const {engine,event}=track();
 engine.put(event);
 // There is a fixed 86ms turn before the first step and a 24% longer uphill edge.
 const stamps=[0,86+411,86+411+411*1.24,86+411*3.24];
 for(let i=0;i<4;i++){
   const a=engine.sample(stamps[i]).poses.get(6);
   assert.ok(Math.hypot(a.x-anchors[i][0],a.z-anchors[i][1])<1e-7,'missed committed hex '+i)
 }
 engine.reset();assert.equal(engine.facing(6),undefined);
 assert.equal(engine.put({...event,path:[0,8,3]}),false);
 assert.equal(engine.put({...event,path:[0,2]}),false);
 engine.put(event);engine.set('off');assert.equal(engine.active(),false)
}
{
 const {engine,event}=track('horse','normal',true,true);
 const old=new Set([0,2,3]);
 assert.ok(!engine.put({...event,visible:old}),'enemy replay through previously hidden edge');
 sight.delete(1);assert.ok(!engine.put(event),'enemy replay through currently hidden edge');
 sight.add(1);assert.ok(engine.put(event));assert.ok(engine.sample(3).poses.size);
 sight.delete(2);assert.equal(engine.sample(40).poses.size,0);assert.equal(engine.facing(6),undefined);
 sight.add(2);assert.equal(engine.sample(70).poses.size,0,'no replay after sight returns');
 assert.ok(engine.put(event));alive=false;assert.equal(engine.sample(20).poses.size,0);alive=true;
}
{
 osReduce=true;const {engine,event}=track();engine.put(event);
 assert.equal(engine.sample(32).poses.get(6).still,true);
 osReduce=false
}
for(const type of ['scout','horse','galley','caravan','settler','builder']){
 function mesh(phase,mini){
   const points=[];
   TidalArt.build({kind:'unit',mini,id:type,phase,amplitude:1,u:{type},t:{type:type==='galley'?'sea':'grass'}},
     (p,q,r)=>points.push(...p,...q,...r));
   assert.ok(points.length>100&&points.every(Number.isFinite));return points
 }
 for(const mini of [true,false]){
   const start=mesh(0,mini),end=mesh(.25,mini);
   assert.ok(start.some((x,i)=>Math.abs(x-end[i])>.016),'no independent mesh action for '+type)
 }
}
console.table(row);
console.log('PASS: 7ms cadence, every waypoint, 2 turns, 4 modes, fog before/after, cancellation, 12 gait meshes');
