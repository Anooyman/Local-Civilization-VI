"""Offline map/legend + discovery tests. Uses paint-only fixture tiles and
grants technologies in an isolated match, never saves or loads player data.
CHROMIUM points at a local Chromium binary. Optional CAPTURES for screenshots.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
captures=os.getenv("CAPTURES")
if captures:Path(captures).mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM"),args=[
        "--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",
        "--disable-dev-shm-usage","--disable-gpu-compositing","--disable-accelerated-2d-canvas"])
    for view in (["2d"] if os.getenv("FLAT") else ["2d","3d"]):
        for lang in ("zh","en"):
            errors=[]
            p=b.new_page(offline=True,viewport={"width":1366,"height":768})
            p.set_default_timeout(15000)
            p.on("pageerror",lambda err:errors.append(str(err)))
            p.on("requestfailed",lambda req: errors.append(req.url))
            p.on("request",lambda req:errors.append(req.url) if req.url.startswith(("http:","https:")) else None)
            ev=p.evaluate
            def click(s):p.locator(s).first.click()
            def capture(s):
                if captures:p.screenshot(path=str(Path(captures)/(view+'-'+lang+'-'+s+'.png')))
            p.goto((root/"index.html").as_uri()+"?lang="+lang+"&view="+view)
            click('[data-leader="rome"]')
            click('[data-config="size"][data-val="small"]')
            p.locator("#lvSeed").fill("3")
            click("#lvPlay")
            assert ev("mapMode()")==view and ev("HexLocale.code")==lang
            click("#mapLegend")
            assert p.locator("[data-symbol]").count()==40
            assert not p.locator("[data-family=strategic]").count()
            assert not p.locator("[data-symbol=uranium]").count()
            assert ("Uranium" if lang=='en' else '铀') not in p.locator('.map-key').inner_text()
            click('[data-mk-filter=luxury]')
            assert p.locator("[data-symbol]:visible").count()==28
            click('[data-symbol=jade]')
            assert ('+1 Culture' if lang=='en' else '+1文化值') in p.locator('#mk-info').inner_text()
            capture('jade')
            click('[data-mk-filter=bonus]')
            assert p.locator("[data-symbol]:visible").count()==11
            click("#modalTitle [data-act=close]")
            # Every new improvement and resource emits finite, nonempty geometry.
            ev("""()=>{
                for(const [kind,ids] of [['resource',Resource14.ids()],['improve',Object.keys(IMP)]]){
                  for(const id of ids){
                    let n=0;
                    TidalArt.build({kind,id,seed:22},(a,b,c,col)=>{
                      if(![...a,...b,...c].every(Number.isFinite)||!col)throw Error(id);
                      n++;
                    });
                    if(!n)throw Error("No model: "+id);
                  }
                }
            }""")
            ev("""()=>{
              const i=cells.find(i=>X(i)>=4&&X(i)<W-3&&Y(i)>=4&&Y(i)<H-3&&G.map[i].type==='grass'&&!at(i)&&!city(i)&&!G.map[i].feature&&!G.map[i].s);
              if(i===undefined)throw Error("Fixture");
              window.fixture=i;
              const a=G.map[i];Object.assign(a,{res:'',bonus14:'',stone:false,seaResource:'',deposit14:'',imp:''});
              G.seen[i]=true;visible.add(i);hover=-1;
              focus(i,true);yieldLens=true;terrainNames=true;frame();
              window.emptyYield=mapYield14(i).join(',');
              window.emptyDraw=map.toDataURL();
              window.emptyTooltip=tileInfo(i);
              window.strategics=Resource14.ids('strategic');
              // The AI knows these resources; the human player does not.
              G.ps[1].tech.push(...strategics.map(k=>Resource14.defs[k].tech));
              for(const k of strategics){
                a.deposit14=k;
                if(chartGood(i)||Resource14.known(i,1)!==k)throw Error('Player reveal '+k);
                if(mapYield14(i).join(',')!==emptyYield||tileInfo(i)!==emptyTooltip)throw Error('Yield '+k);
                updateTileRibbon(i);
                if($('ribbon').textContent.includes(GOODS[k]))throw Error('Ribbon '+k);
                a.imp=Resource14.defs[k].imp;
                if(Intel.site(i).imp||tileInfo(i)!==emptyTooltip)throw Error('Improvement '+k);
                a.imp='';
              }
              a.deposit14='uranium';frame();
              if(map.toDataURL()!==emptyDraw)throw Error('Hidden resource affected map overlay');
              if(mapMode()==='3d'&&terrain.resourceScreen(i))throw Error('Pre-tech mesh');
            }""")
            def pointhere():
                x,y=ev("""()=>{
                    const pt=mapMode()==='3d'?terrain.resourceScreen(fixture):null;
                    const [x,y]=pt||projectTile(fixture);
                    const box=map.getBoundingClientRect();return [box.left+x,box.top+y]
                }""")
                p.mouse.move(x+8,y+1)
                p.mouse.move(x,y)
            pointhere()
            uranium="Uranium" if lang=="en" else "铀"
            assert uranium not in p.locator('#mapHover14').text_content()
            # A single technology reveals this already explored deposit, not
            # every other strategic. The programmatic grant isolates the gate.
            ev("()=>{G.ps[0].tech.push('combinedArms');frame()}")
            assert ev("chartGood(fixture)==='uranium' && tileInfo(fixture).includes(GOODS.uranium)")
            assert ev("mapMode()!=='3d'||!!terrain.resourceScreen(fixture)")
            pointhere()
            assert p.locator('#mapHover14').is_visible(),errors
            hovertext=p.locator('#mapHover14').inner_text()
            assert uranium in hovertext and ("+2 Production" if lang=="en" else "+2生产力") in hovertext,hovertext
            capture("reveal")
            ev("""()=>{
              // Unobserved improvements must not update a tile's last sighting.
              const i=fixture;visible.delete(i);G.map[i].imp="mine";delete G.intel.sites[i];frame();
              if(chartGood(i)!=="uranium"||Intel.site(i)?.imp)throw Error('Observation');
            }""")
            click("#mapLegend")
            assert p.locator("[data-family=strategic]").count()==1
            click("[data-symbol=uranium]")
            row='[data-locate="'+str(ev("fixture"))+'"]'
            assert p.locator(row).count()==1 and "✓" not in p.locator(row).inner_text()
            assert ev("[...document.querySelectorAll('[data-locate]')].every(b=>Resource14.visible(+b.dataset.locate)==='uranium')")
            click("#modalTitle [data-act=close]")
            ev("""()=>{
                const i=fixture;G.seen[i]=false;frame();
                if(chartGood(i)||mapMode()==="3d"&&terrain.resourceScreen(i))throw Error("Unknown tile revealed");
            }""")
            click("#mapLegend");click("[data-symbol=uranium]")
            assert not p.locator(row).count()
            click("#modalTitle [data-act=close]")
            ev("""()=>{
               G.ps[0].tech.push(...strategics.filter(k=>k!=='uranium').map(k=>Resource14.defs[k].tech));
               const i=fixture;visible.add(i);G.seen[i]=true;G.map[i].imp="";
               for (const k of strategics){
                 G.map[i].deposit14=k;
                 if(chartGood(i)!==k||!tileInfo(i).includes(GOODS[k]))throw Error('Missing after reveal: '+k);
               }
               frame();
            }""")
            click("#mapLegend")
            assert ev("""()=>{
                const paths=Array.from(document.querySelectorAll('[data-symbol] svg'),e=>e.lastElementChild.getAttribute('d'));
                return paths.length===47 && !paths.includes('undefined') && new Set(paths).size===47;
            }""")
            click("#modalTitle [data-act=close]")
            if view=="3d":
                ev("""()=>{
                    for(const style of artKeys){
                      toggleTabletop(style); frame();
                      if(!terrain?.resourceScreen(fixture)||mapMode()!=='3d')throw Error(style+' fallback');
                    }
                }""")
            assert not errors, errors
            print("PASS",view,lang,"46 unique resource signs + village, meshes, 7 gates, human/AI, fog, hover, legend, map styles",flush=True)
            p.close()
    b.close()
