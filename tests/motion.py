"""Isolated file:// Playwright test. CHROMIUM may set a local Chrome executable.
These are movement fixtures on an actual generated map, not trainer commands.
The browser uses a private, ephemeral profile. No player's saves are accessed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
hooks=r"""
window.paths=[]; window.samples=[];
let api;
Object.defineProperty(window,'TerrainMotion',{get(){return api},set(source){
  api={create(options){
    let m=source.create(options),sample=m.sample,put=m.put;
    m.put=e=>{ if(!e.unit.f && e.kind==="move")paths.push(e.path.slice());return put(e) };
    m.sample=(...args)=>{
      const data=sample(...args);
      for(const p of data.poses.values())if(!p.u.f)samples.push({
       edge:p.edge,tile:p.tile,x:p.x,z:p.z,gait:p.gait,foam:p.foam?.length||0,
       yaw:p.yaw,roll:p.roll,settle:p.settle,still:p.still||false});
      return data
    };
    return m;
  }}
}})
"""
fixture=r"""([type,mode])=>{
 stopChartMotion();
 G=JSON.parse(window.initMotionFixture);
 motionMode=mode;syncMotionMode();
 if(type==='galley'&&!G.ps[0].tech.includes('sailing'))G.ps[0].tech.push('sailing');
 const pick={type,f:0};
 let chosen=null;
 for(const i of cells.slice().sort((i,j)=>dist(i,cap[0])-dist(j,cap[0]))){
   if(at(i)||city(i)||!canNavigate(pick,i)||G.map[i].s||territoryBlock(0,i))continue;
   const v=unit(0,i,type);
   vision();const plan=flood(v);
   for(const j of cells){
     if(j===i||!Number.isFinite(plan.costs[j])||plan.costs[j]>v.mp)continue;
     const path=[j];while(path[0]!==i)path.unshift(plan.prev[path[0]]);
     const ts=path.map(t=>G.map[t].type);
     if(path.length<3||ts.some((t,k)=>k&&G.map[path[k]].s))continue;
     if(type==='horse'&&!ts.slice(1).some(t=>t==='hill'||t==='forest'))continue;
     if(type==='galley'&&!ts.every(t=>t==='sea'))continue;
     chosen={i,j,id:v.id,path,ts,mp:v.mp};break
   }
   if(chosen)break;
   G.units.pop();G.next--
 }
 if(!chosen)throw new Error('fixture unavailable '+type);
 // Rebuild on the fixture, not on the game cursor; real order + real fog.
 boot();flip(chosen.i,true,true);scaleBy(1.51);
 window.paths=[];window.samples=[];
 clickTile(chosen.j);
 const v=G.units.find(u=>u.id===chosen.id);
 window.justCommitted=JSON.stringify(G);
 return {...chosen,mode,view:mapMode(),active:movingOnChart(),actual:v.i,remaining:v.mp,paths,valid:valid(G)}
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM'),
     args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
           '--disable-accelerated-2d-canvas','--disable-gpu-compositing'])
    page=browser.new_page(viewport={'width':1152,'height':720},offline=True,reduced_motion='no-preference')
    page.add_init_script(hooks)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto((root/'index.html').as_uri())
    page.locator('[data-leader="rome"]').click()
    for k,v in (('size','small'),('mode',0),('speed','quick'),('type','heartland'),('ai',2)):
        page.locator(f'[data-config="{k}"][data-val="{v}"]').click()
    page.locator('#lvSeed').fill('3');page.locator('#lvPlay').click()
    ev=page.evaluate
    ev('window.initMotionFixture=JSON.stringify(G);true')
    gold={}
    for view in ('3d','2d'):
        if ev('mapMode()')!=view: ev('toggleMap()')
        assert ev('mapMode()')==view,errors
        for typ in ('horse','galley','caravan','scout'):
            for mode in ('normal','off'):
                r=ev(fixture,[typ,mode])
                assert r['view']==view and r['actual']==r['j'] and r['paths']==[r['path']],(r,errors)
                assert r['active']==(mode!='off') and r['valid'],(r,errors)
                page.wait_for_function('!movingOnChart()',timeout=15000)
                assert ev('JSON.stringify(G)===justCommitted'),r
                state=ev('justCommitted')
                assert gold.setdefault(typ,state)==state,(r,'animation changed game state')
                screen=ev('samples')
                assert not errors,errors
                if mode=='off':
                    assert not screen
                    continue
                edges={x['edge'] for x in screen}
                assert edges==set(range(len(r['path'])-1)),(r,len(screen),edges)
                assert len({(x['x'],x['z']) for x in screen})>2,(r,screen[:3])
                assert {x['gait'] for x in screen}=={{'horse':'gallop','galley':'sail','caravan':'wheel','scout':'walk'}[typ]}
                if typ=='galley':assert max(x['foam'] for x in screen)>2
                print(view,typ,r['path'],r['ts'],r['mp'],'->',r['remaining'],len(screen),'samples',
                      max(x['foam'] for x in screen),'wake sections',flush=True)
        for mode in ('fast','reduced'):
            r=ev(fixture,['horse',mode]); page.wait_for_function('!movingOnChart()',timeout=15000)
            assert ev('JSON.stringify(G)')==gold['horse']
            screen=ev('samples')
            assert screen and all(x['still']==(mode=='reduced') for x in screen),screen[:1]
            if mode=='reduced':assert {x['tile'] for x in screen}=={r['j']}
        for cancel in ('flip(army(0)[0].i,true)','boot()','stopChartMotion()','toggleMap()'):
            assert ev('()=>{const r=('+fixture+')(["horse","normal"]);'+cancel+';return r.active&&!movingOnChart()}'),cancel
    assert not errors,errors
    print('PASS: real committed paths, 4 modes, full serialized state unchanged, selection/boot/skip/view resets')
    browser.close()
