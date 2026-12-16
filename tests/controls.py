"""Test the actual local entry point and player-facing hints with no network.
Set CHROMIUM to a browser binary and WEBGL=1 for software-rendered WebGL.
Optional CAPTURES writes screenshots to a separate directory."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
dest=os.getenv('CAPTURES')
if dest:Path(dest).mkdir(parents=True,exist_ok=True)
webgl=os.getenv('WEBGL')=='1'
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage','--disable-gpu-compositing','--disable-accelerated-2d-canvas'])
    for lang in ('zh','en'):
        p=browser.new_page(offline=True,viewport={'width':1366,'height':768},reduced_motion='reduce')
        p.set_default_timeout(12000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('requestfailed',lambda r:errors.append(r.url))
        p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
        ev=p.evaluate
        def capture(name):
            if dest:p.screenshot(path=str(Path(dest)/(lang+'-'+name+'.png')))
        def click(s):
            p.locator(s+':visible').first.click()
            assert not errors,errors
        p.goto((root/'index.html').as_uri()+'?lang='+lang+('' if webgl else '&view=2d'))
        ev("localStorage.setItem('hex-civilizations-test-slot','unchanged')")
        click('[data-leader="rome"]')
        for k,v in [('size','small'),('speed','quick'),('type','heartland'),('startStyle','founding')]:
            click('[data-config="'+k+'"][data-val="'+v+'"]')
        p.locator('#lvSeed').fill('3')
        click('#lvPlay')
        assert ev('valid(G)&&G.version===14&&G.resources14&&valid(decode(JSON.stringify(G)))')
        assert ev("mapMode()")==('3d' if webgl else '2d')
        dock=p.locator('#tools button')
        assert dock.count()==16 and p.locator('#controlHint14').is_visible()
        state=ev('JSON.stringify(G)')
        for i in range(dock.count()):
            c=dock.nth(i)
            c.hover()
            tip=p.locator('#controlTip14')
            assert tip.is_visible(),(i,tip.inner_text())
            assert c.get_attribute('aria-label') and c.get_attribute('aria-description')
            assert tip.locator('strong').inner_text() and tip.locator('span').inner_text()
            r=tip.bounding_box()
            assert r['x']>=0 and r['x']+r['width']<=1366 and r['y']>=0 and r['y']+r['height']<=768
        capture('tooltip')
        click('#mapLegend')
        assert not p.locator('#controlTip14').is_visible()
        assert p.locator('[data-symbol=uranium]').count()==0
        assert p.locator('[data-symbol=iron]').count()==0
        assert p.locator('[data-symbol=marble]').count()==1
        click('[data-symbol=marble]')
        assert ('文化' if lang=='zh' else 'Culture') in p.locator('#mk-info').inner_text()
        capture('marble')
        click('#modalTitle [data-act=close]')
        assert ev('JSON.stringify(G)')==state
        p.mouse.move(600,475)
        p.locator('#mapLegend').focus()
        assert p.locator('#controlTip14').is_visible()
        p.keyboard.press('Escape')
        assert not p.locator('#controlTip14').is_visible()
        click('[data-act=settle]')
        ev('TidalFlow.focusCity(towns(0)[0])')
        assert '1 / 4 / 7 / 10 / 13' in p.locator('.pop14').inner_text()
        assert '2' in p.locator('.pop14').inner_text()
        assert p.locator('.pop14').get_attribute('data-free')=='1'
        capture('population')
        # Controlled transition for the same city's HUD; no changes to files.
        ev('''()=>{const c=towns(0)[0];c.pop=3;c.ds=[{k:'college',tier:0,i:c.land[0]},{k:'forge',tier:0,i:c.land[1]}];TidalFlow.focusCity(c)}''')
        hint=p.locator('.pop14').inner_text()
        assert ('人口 7' if lang=='zh' else 'at 7 population') in hint,hint
        assert p.locator('.pop14').get_attribute('data-free')=='0'
        assert ev("localStorage.getItem('hex-civilizations-test-slot')==='unchanged'")
        assert not errors,errors
        print('PASS',lang,'3D' if webgl else '2D','all dock tips, keyboard, resource guide, culture, city slots and isolated saves',flush=True)
        p.close()
    browser.close()
