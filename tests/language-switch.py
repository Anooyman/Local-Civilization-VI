"""Local file smoke test using fresh, offline browser contexts only.
Set CHROMIUM for an installed executable. Set FLAT=1 to skip WebGL.
Set CAPTURES to a scratch directory for optional screenshots.
"""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
dest=os.getenv("CAPTURES")
if dest:Path(dest).mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    errors=[]
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM"),args=[
        "--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",
        "--disable-dev-shm-usage","--disable-gpu-compositing","--disable-accelerated-2d-canvas"])
    for view in (["2d"] if os.getenv("FLAT") else ["2d","3d"]):
        p=browser.new_page(offline=True,viewport={"width":1280,"height":720})
        p.set_default_timeout(15000)
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.on("requestfailed",lambda r:errors.append(r.url))
        p.on("request",lambda r:errors.append(r.url) if r.url.startswith(("http:","https:")) else None)
        ev=p.evaluate
        def click(selector):
            p.locator(selector).first.click()
        def config(k,v):
            click('[data-config="%s"][data-val="%s"]'%(k,v))
        def switch(selector,expect):
            with p.expect_navigation(wait_until="load"):
                click(selector)
            assert ev("HexLocale.code")==expect
            assert not errors, errors
        def capture(name):
            if dest:p.screenshot(path=str(Path(dest)/(view+"-"+name+".png")))
        link=(root/"index.html").as_uri()+("?view=2d" if view=="2d" else "")
        p.goto(link)
        assert ev("inLobby && !G && HexLocale.code==='zh'")
        assert p.title().startswith("离线版《文明 VI》 v1.0 ·")
        click("#lvRandom")
        for k,v in [("size","huge"),("ai",7),("speed","quick"),("mode",0),("type","coast"),("startStyle","developed")]:config(k,v)
        p.locator('#lvSeed').fill("0")
        original=ev("Array.from(lobby.querySelectorAll('[data-config][aria-pressed=true]'),el=>el.dataset.val)")
        switch("#lvLanguage","en")
        assert p.title().startswith("Civilization VI Offline v1.0 ·")
        assert ev("inLobby && !G && $('lvSeed').value==='0' && $('lvRandom').getAttribute('aria-pressed')==='true'")
        assert original==ev("Array.from(lobby.querySelectorAll('[data-config][aria-pressed=true]'),el=>el.dataset.val)")
        click('[data-leader="rome"]')
        for k,v in [("size","small"),("type","heartland"),("startStyle","founding")]:config(k,v)
        p.locator("#lvSeed").fill("3")
        capture("lobby")
        click("#lvPlay")
        assert ev("!inLobby && valid(G) && G.civ==='rome'")
        assert ev("mapMode()")==view
        click('[data-act="settle"]')
        assert ev("towns(0).length===1 && valid(G)")
        ev("()=>TidalFlow.focusCity(towns(0)[0])")
        assert p.locator(".h7List").count()==1
        assert ev("!productionUnlocked(towns(0)[0],'school')&&!productionUnlocked(towns(0)[0],'college')&&!productionUnlocked(towns(0)[0],'upforge1')")
        click('[data-act="h7Tab:district"]')
        assert not p.locator(".h7List").get_by_text("Campus",exact=True).count()
        click('[data-act="h7Tab:building"]')
        assert not p.locator(".h7List").get_by_text("Library",exact=True).count()
        capture("production")
        click("#mapLegend")
        # Only researched strategics may appear in the resource drawer.
        assert p.locator("[data-symbol]").count()==40
        assert not p.locator('[data-family="strategic"]').count()
        assert "Uranium" not in p.locator(".map-key").inner_text()
        assert not ev("Array.from(document.querySelectorAll('[data-locate]')).some(b=>!G.seen[+b.dataset.locate]||Intel.site(+b.dataset.locate)?.s!=='ruin')")
        assert "22 Gold" in p.locator("#mk-info").inner_text()
        capture("legend")
        assert p.locator("[data-locate]").count()>0
        beforeJump=ev("JSON.stringify(G)")
        target=int(p.locator("[data-locate]").first.get_attribute("data-locate"))
        click("[data-locate]")
        assert ev("selected")==target and beforeJump==ev("JSON.stringify(G)")
        assert ev("document.activeElement.id!=='mapLegend'")
        click("#mapLegend")
        for kind in ["silk","salt","stone","fish","jade"]:
            click("[data-symbol="+kind+"]")
            assert ev("Array.from(document.querySelectorAll('[data-locate]')).every(b=>G.seen[+b.dataset.locate])")
        assert not p.locator("[data-symbol=coal],[data-symbol=iron],[data-symbol=uranium]").count()
        click("#modalTitle [data-act=close]")
        if view=="3d":
            for act in ("mapTheme","rotateL","tilt","plus"):click("[data-act="+act+"]")
        else:click("[data-act=plus]")
        for act in ("grid","yieldLens","terrainNames","motion"): click("[data-act="+act+"]")
        def pose():
            return ev("""()=>{let a=mapMode()==='3d'?terrain.state():{cx,cy,zoom};return [mapMode(),paintStyle,motionMode,mapGrid,yieldLens,terrainNames,selected,selId,...[a.cx,a.cy,a.zoom,a.tilt||0,a.angle||0].map(n=>+n.toFixed(5))]}""")
        initial=pose()
        raw=ev("JSON.stringify(G)")
        for code in ("zh","en"):
            switch("#hudLanguage",code)
            assert ev("!inLobby&&valid(G)&&G.turn===1")
            assert initial==pose(),(initial,pose())
            assert raw==ev("JSON.stringify(G)"),"Switch changed the serialized match"
            click("#mapLegend")
            assert ("22 Gold" if code=="en" else "22 金币") in p.locator("#mk-info").inner_text()
            click("#modalTitle [data-act=close]")
        capture("resume")
        click('header .nav [data-act=file]')
        click('[data-act=lobby]')
        assert ev("inLobby && G.turn===1")
        click('[data-leader=maya]')
        switch("#lvLanguage","zh")
        assert ev("inLobby && valid(G) && G.civ==='rome' && document.querySelector('[data-leader=maya]').getAttribute('aria-pressed')==='true'")
        click("#lvResume")
        assert ev("!inLobby && G.civ==='rome' && valid(G)")
        assert raw==ev("JSON.stringify(G)")
        p.reload()
        assert ev("inLobby&&G&&HexLocale.code==='zh'")
        assert not errors,errors
        p.close()
        print("PASS",view,"draft, locked production, resource key, camera, exact save, lobby and resume")
    browser.close()
