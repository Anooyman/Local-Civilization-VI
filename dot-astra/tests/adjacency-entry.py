"""Playwright smoke test with an accelerated English river port, actual offline entry.
Set CHROMIUM to a local Chromium executable. VIEW_2D=1 tests the fallback."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.environ.get("CHROMIUM"),
        args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    p=browser.new_page(offline=True,viewport={"width":1440,"height":900})
    p.set_default_timeout(45000)
    errors=[]
    p.on("pageerror",lambda exc:errors.append(str(exc)))
    p.on("requestfailed",lambda req:errors.append(req.url))
    p.on("request",lambda req:errors.append(req.url) if req.url.startswith(("http:","https:")) else None)
    def click(sel):
        # Trigger the live, visible DOM controls without depending on animation frame rate.
        p.locator(sel+":visible").first.evaluate("(el)=>{if(el.disabled)throw new Error('disabled: '+el.textContent);el.click()}")
    def act(action):click('[data-act="'+str(action)+'"]')
    def audit():assert not errors and p.evaluate("valid(G)&&valid(decode(JSON.stringify(G)))"),errors
    try:
        view="2d" if os.environ.get("VIEW_2D") else "3d"
        p.goto((root/"index.html").as_uri()+("?view=2d" if view=="2d" else ""))
        click('[data-leader="england"]')
        for field,value in [("size","small"),("mode",0),("speed","quick"),("type","coast"),("ai",2)]:
            click(f'[data-config="{field}"][data-val="{value}"]')
        p.locator("#lvSeed").fill("3");click("#lvPlay")
        p.wait_for_function("v=>document.querySelector('#chart').dataset.view===v",arg=view)
        act("settle");audit()
        city,hub,port=p.evaluate("""()=>{
          const c=towns(0)[0],p=G.ps[0];c.pop=7;
          const grant=(k,t)=>{if(p[k].includes(t))return;RESEARCH[k][t][2].forEach(u=>grant(k,u));p[k].push(t)};
          grant("tech","currency");grant("tech","celestialNavigation");grant("civic","trade");grant("civic","labor");
          const i=c.land.find(j=>G.map[j].river&&legalSite(c,"commercial",j)&&
                     adj[j].some(n=>legalSite(c,"harbor",n)));
          const h=adj[i].find(n=>legalSite(c,"harbor",n));flip(c.i,false);return [c.i,i,h]
        }""")
        audit()
        for district,tile in [("commercial",hub),("harbor",port)]:
            p.evaluate("()=>TidalCityUI.act('cityPlan:'+towns(0)[0].i)")
            act(f"citySite:{city}:{district}")
            act(f"cityPick:{tile}")
            txt=p.locator("#content").inner_text()
            print(view,district,txt,flush=True)
            assert "本城净变化" in txt and "金币" in txt
            if district=="harbor":assert "商业中心 金币 +2 → +5" in txt
            else:assert "临河 ×1 +2" in txt
            act(f"cityConfirm:{tile}")
            assert p.evaluate("""k=>{const c=towns(0)[0];if(c.q!==k)return false;
                c.work=ITEMS[k][1];const ok=spawn(c);flip(c.i,false);return ok}""",district)
            audit()
        check=p.evaluate("""()=>{const c=towns(0)[0],limit=routeLimit(0),gold=income(c).gold;
            for(const k of ["market","upharbor1"]){
              if(!switchTo(c,k))return false;c.work=ITEMS[k][1];if(!spawn(c)||routeLimit(0)!==limit+1)return false
            }
            return income(c).gold===gold+2&&zoneBreakdown(c.ds.find(d=>d.k==="commercial"),c.ds,c).amount===5
        }""")
        assert check
        audit()
        print("Offline map placement, cross-district preview, production, shared trade route and saves OK",flush=True)
    finally:browser.close()
