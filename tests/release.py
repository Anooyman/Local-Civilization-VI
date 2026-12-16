"""Playwright offline smoke test. Optional arguments: known-good save JSON files.
Use CHROMIUM for Chromium path and CAPTURES for an optional output folder.
Tests use a fresh browser context, never the player's own auto-save."""
from pathlib import Path
import json, os, sys, tempfile
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
dest=os.getenv('CAPTURES')
if dest: Path(dest).mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-compositing'])
    page=browser.new_page(viewport={'width':1366,'height':768},offline=True)
    fail,ext=[],[]
    page.on('pageerror',lambda e:fail.append(str(e)))
    page.on('requestfailed',lambda req:fail.append(req.url))
    page.on('request',lambda req:ext.append(req.url) if req.url.startswith(('http:','https:')) else None)
    page.set_default_timeout(45000)
    ev=page.evaluate
    def press(a): page.locator('[data-act="'+a+'"]:visible').first.click()
    def shot(k):
        if dest:
            page.mouse.move(750,30)
            page.screenshot(path=str(Path(dest)/(k+'.png')))
    def verify():
        assert not fail and not ext, (fail,ext)
        assert ev('valid(G)&&valid(decode(JSON.stringify(G)))&&DATA==="hex-civilizations-v1"')
        assert ev("['slot-a','slot-b','other-style'].every(k=>localStorage.getItem('hex-civilizations-'+k)==='unchanged')")
    try:
        page.goto((root/'index.html').as_uri())
        ev("['slot-a','slot-b','other-style'].forEach(k=>localStorage.setItem('hex-civilizations-'+k,'unchanged'))")
        page.locator('[data-leader="rome"]').click()
        for key,val in [('size','small'),('mode',0),('speed','quick'),('type','heartland'),('ai',2)]:
            page.locator(f'[data-config="{key}"][data-val="{val}"]').click()
        page.locator('#lvSeed').fill('3')
        page.locator('#lvPlay').click()
        assert ev('mapMode()==="3d"&&terrain.style()==="natural"&&chart.dataset.palette==="natural"')
        press('settle'); press('plus'); press('plus'); verify()
        initial=ev('G')
        shot('rome-natural')
        camera=ev('terrain.state()')
        page.keyboard.press('m')
        assert ev('terrain.style()==="ink"&&chart.dataset.palette==="ink"')
        shot('rome-ink')
        page.locator('#stylePicker').click()
        assert page.locator('#styleDeck button:visible').count()==4
        shot('art-picker')
        page.locator('[data-style-choice=mini]').click()
        assert ev('terrain.style()==="mini"&&chart.dataset.palette==="mini"')
        shot('rome-mini')
        press('mapTheme')
        assert ev('terrain.style()==="classic"&&chart.dataset.palette==="classic"')
        shot('rome-classic')
        assert ev('terrain.state()')==camera
        page.keyboard.press('l')
        assert ev('terrainNames')
        page.keyboard.press('a')
        assert page.locator('[data-rule]').count()==ev('Object.keys(ZONES).length')==17
        assert '商业中心 +5' in page.locator('.districtExample').inner_text()
        shot('trade-guide')
        page.locator('[data-example="industrial"]').click()
        assert '工业区 +5' in page.locator('.districtExample').inner_text()
        shot('water-guide')
        page.locator('[data-example=catalog]').click()
        assert page.locator('[data-district-ref]').count()==ev('GS12.districts.length')
        assert ev("GS12.buildings.every(x=>GS12.districts.some(d=>x.district===d.id||d.buildings.includes(x.id)))")
        seen=ev("""()=>{let a=new Set();for(const b of document.querySelectorAll('[data-district-ref]')){
           b.click();document.querySelectorAll('[data-building-ref]').forEach(c=>a.add(c.dataset.buildingRef))}
           return a.size}""")
        assert seen==ev('GS12.buildings.length')
        q=page.locator('#catalogQuery')
        for query in ['市场','工厂','灯塔','购物商场','体育场']:
            q.fill(query)
            assert query in page.locator('#catalogDetails').inner_text(),query
        q.fill('工厂')
        assert page.locator('[data-building-ref]').first.get_attribute('data-building-ref')=='building_factory'
        shot('industry')
        page.locator('[data-building-ref=building_factory] summary').click()
        assert '生产力' in page.locator('[data-building-ref=building_factory] dl').inner_text()
        page.select_option('#catalogFilter','local')
        assert page.locator('[data-building-ref=building_electronics_factory]').count()==0
        page.locator('[data-building-ref=building_factory] .localBuildLink').click()
        assert '工作坊' in page.locator('.ta-focus').inner_text()
        page.locator('.ta-focus [data-act=catalog]').click()
        assert page.locator('#catalogQuery').is_visible()
        q.fill('<img src=x onerror=alert(1)>')
        assert page.locator('[data-district-ref]').count()==0
        q.fill('')
        page.select_option('#catalogFilter','reference')
        assert page.locator('[data-district-ref]').count()>0
        assert ev("Array.from(document.querySelectorAll('[data-building-ref] small[data-status]')).every(el=>el.dataset.status==='reference')")
        page.select_option('#catalogFilter','')
        page.locator('[data-example=trade]').click()
        press('close')
        assert ev('G')==initial
        page.reload()
        page.locator('#lvResume').click()
        assert ev('terrain.style()==="classic"&&chart.dataset.palette==="classic"')
        page.keyboard.press('m')
        assert ev('terrain.style()==="natural"&&chart.dataset.palette==="natural"')
        press('mapStyle')
        assert ev('mapMode()==="2d"') and page.locator('[data-act="mapTheme"]').is_disabled()
        press('plus')
        shot('rome-flat'); verify()
        print('PASS: offline natural/ink/mini/classic/2D, theme persistence, A/L/M, both layout guides, searchable catalog, rules, autosave isolation',flush=True)
        for arg in [*sorted((root/"examples").glob("*.json")), *sys.argv[1:]]:
            source=Path(arg).resolve()
            data=source.read_bytes()
            print('Checking',source.name,flush=True)
            old=json.loads(data)
            v=old['version'];assert v in (10,11,12,13,14)
            press('file')
            with page.expect_file_chooser() as fc:press('import')
            fc.value.set_files(str(source))
            press('load')
            verify()
            new=ev('G')
            assert new['version']==14
            old['version']=14
            if v<14:
                old["resources14"]=False
                for prev,now in zip(old["ps"],new["ps"]):
                    for key in ("stock","support","lux"):
                        for k,val in now[key].items():
                            if k not in prev[key]:
                                assert val=={"stock":0,"support":True,"lux":False}[key]
                                prev[key][k]=val
            for tile in old['map']:
                if v==10 and tile['river'] and not tile.get('feature') and tile['type'] in ['grass','sand']:tile['floodplain']=True
            assert old==new, [k for k in old if old[k]!=new[k]]
            assert data==source.read_bytes()
            press('file')
            with page.expect_download() as dl:press('export')
            assert 'HexCivilizations-v1.0-' in dl.value.suggested_filename
            file=Path(tmp)/'converted.json';dl.value.save_as(file)
            assert new==json.loads(file.read_bytes())
            page.locator('#importer').set_input_files(str(file))
            press('load');verify()
            assert ev('G')==new
            print(f'PASS: schema {v} > JSON round trip',source.name,'T',new['turn'],len(new['map']),'tiles',flush=True)
            if source.name == '罗马-港口选址-T39.json':
                # Exercise the bundled tutorial with its actual production queue.
                assert ev('G.turn === 39 && income(towns(0)[0]).gold === 5')
                center, site = ev('[towns(0)[0].i, pos(12,11)]')
                ev('TidalFlow.focusCity(towns(0)[0])')
                if ev('mapMode()==="2d"'):
                    press('mapStyle')
                ev("TidalCityUI.act('cityPlan:'+towns(0)[0].i)")
                page.locator(f'#modal [data-act="citySite:{center}:harbor"]').click()
                press(f'cityPick:{site}')
                preview = ev('zonePreview(towns(0)[0],"harbor",pos(12,11))')
                assert preview['adjacency'] == 4 and preview['delta']['gold'] == 7
                assert '商业中心 金币 +2 → +5' in page.locator('#content').inner_text()
                shot('harbor-preview')
                press(f'cityConfirm:{site}')
                for turn, expected in [(40, 5), (41, 12)]:
                    page.keyboard.press('Shift+Enter')
                    if ev('G.turn') != turn:
                        press('forceEndConfirm')
                    assert ev('G.turn') == turn
                    assert ev('income(towns(0)[0]).gold') == expected
                    verify()
                ev('TidalFlow.focusCity(towns(0)[0])')
                shot('harbor-complete')
                print('PASS: Rome harbor, T39–41, city gold 5 → 5 → 12')
        verify()
    finally:
        browser.close()
