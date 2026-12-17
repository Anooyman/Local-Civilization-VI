"""Playwright smoke test with accelerated new districts, actual offline entry.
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
        click('[data-leader="norway"]')
        for field,value in [("size","small"),("mode",0),("speed","quick"),("type","coast"),("ai",2)]:
            click(f'[data-config="{field}"][data-val="{value}"]')
        p.locator("#lvSeed").fill("3");click("#lvPlay")
        p.wait_for_function("v=>document.querySelector('#chart').dataset.view===v",arg=view)
        act("settle");audit()

        city=p.evaluate("""()=>{
          const c=towns(0)[0],p=G.ps[0];c.pop=13;p.gold=5500;
          const grant=(k,t)=>{if(p[k].includes(t))return;RESEARCH[k][t][2].forEach(u=>grant(k,u));p[k].push(t)};
          grant("tech","flight");grant("civic","mysticism");grant("civic","urbanization");
          const i=cells.find(j=>dist(c.i,j)===2&&!buyReason(c,j)&&!zoneTerrainReason(G,c,"preserve",j)&&preserveClaims12(c,j).length);
          if(!buyLand(c,i))throw Error("cannot prepare preserve");
          flip(c.i,false);return c.i
        }""")
        audit()
        for district in ["preserve","neighborhood","aerodrome"]:
            tile=p.evaluate("""k=>{
                const c=towns(0)[0]; return c.land.find(j=>legalSite(c,k,j));
            }""",district)
            assert isinstance(tile,int),(district,tile)
            p.evaluate("()=>TidalCityUI.act('cityPlan:'+towns(0)[0].i)")
            act(f"citySite:{city}:{district}");act(f"cityPick:{tile}")
            txt=p.locator("#content").inner_text()
            print(view,district,txt[:175],flush=True)
            assert "本城净变化" in txt
            if district!="aerodrome":assert "魅力" in txt and "住房" in txt
            if district=="preserve":assert "可纳入" in txt
            act(f"cityConfirm:{tile}")
            assert p.evaluate("""k=>{const c=towns(0)[0];if(c.q!==k)return false;
                const n=c.land.length;
                c.work=ITEMS[k][1];const ok=spawn(c);flip(c.i,false);
                return ok&&(k!=="preserve"||c.land.length>n)}""",district)
            audit()
        assert p.evaluate("usedZones(towns(0)[0])===2&&GS12.districts.length===35&&GS12.buildings.length===85")
        print(view,"offline GS12 catalog, placement, Appeal, neutral land, population and save validation OK.",flush=True)
    finally:browser.close()
