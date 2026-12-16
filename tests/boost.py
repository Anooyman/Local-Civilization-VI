"""Actual offline entry, both languages, using ordinary controls and unmodified game
state. Set CHROMIUM to a local executable, and WEBGL=1 for software WebGL."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

entry=Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage','--disable-gpu-compositing','--disable-accelerated-2d-canvas'])
    for lang in ('en','zh'):
        for case,seed,civ in [('sailing',24,'rome'),('sailing',11,'china'),('mine',0,'rome'),('contact',2,'rome')]:
            p=browser.new_page(offline=True,viewport={'width':1366,'height':768},reduced_motion='reduce')
            p.set_default_timeout(12000)
            errors=[]
            p.on('pageerror',lambda exc:errors.append(str(exc)))
            p.on('requestfailed',lambda req:errors.append(req.url))
            p.on('request',lambda req:errors.append(req.url) if req.url.startswith(('http:','https:')) else None)
            ev=p.evaluate
            def click(selector):
                p.locator(selector+':visible').first.click()
                assert not errors,errors
            def act(*actions):
                for action in actions:
                    click(('#modal ' if ev('modal.open') else '')+'[data-act="'+action+'"]')
            def end():
                p.locator('body').press('Shift+Enter')
                if ev('modal.open'):act('forceEndConfirm')
                assert ev('valid(G)')
            def notice(name):
                card=p.locator('.rx-eureka-toast[data-boost-id="'+name+'"]')
                card.wait_for(state='visible')
                assert '→' in card.inner_text()
                assert card.locator('small').inner_text()
                card.locator('.rx-eureka-close').click()
            def history(name,check=None):
                act('boosts:tech')
                card=p.locator('.rx-boost-entry[data-boost-id="'+name+'"][data-boost-state="earned"]')
                assert card.count()==1 and card.is_visible()
                if check:assert check in card.inner_text(),card.inner_text()
                card.click()
                assert p.locator('.rx-boost[data-boost-id="'+name+'"][data-boost-state=earned]').is_visible()
                assert p.locator('[data-rx-node="'+name+'"][aria-pressed=true]').is_visible()
                act('close')
            def scout(dest):
                start=ev('army(0).find(u=>u.type==="scout").i')
                act('empire','unit:'+str(start))
                position=ev('''i=>{const [x,y]=projectTile(i),r=map.getBoundingClientRect();return [x+r.x,y+r.y]}''',dest)
                p.mouse.click(*position,button='right')
                assert ev('army(0).find(u=>u.type==="scout").i')==dest
            view='3d' if os.getenv('WEBGL')=='1' else '2d'
            p.goto(entry.as_uri()+'?lang='+lang+('&view=2d' if view=='2d' else ''))
            click('[data-leader="'+civ+'"]')
            for field,val in [('size','small'),('mode',0),('type','coast' if case=='sailing' else 'heartland'),
                              ('speed','quick'),('ai',2),('startStyle','founding' if case=='sailing' else 'developed')]:
                click(f'[data-config="{field}"][data-val="{val}"]')
            p.locator('#lvSeed').fill(str(seed))
            click('#lvPlay')
            assert ev('mapMode()')==view and ev('valid(G)')
            if case=='sailing':
                assert ev('RESEARCH.cost(0,"tech","sailing")')==12
                act('settle')
                expected=6 if civ=='china' else 7
                assert ev('RESEARCH.cost(0,"tech","sailing")')==expected
                notice('sailing')
                history('sailing','12 → '+str(expected))
                act('boosts:tech','boosts:tech:reference')
                assert p.locator('.rx-boost-entry[data-boost-state=reference]').count()>0
                act('boosts:civic','boosts:civic:eligible')
                assert p.locator('.rx-boost-entry[data-boost-state=eligible]').count()==29
                act('close')
                key='sailing'
            elif case=='mine':
                act('quicklist:tech','quick:tech:mining')
                for _ in range(6):
                    if ev('has(0,"mining")'):break
                    end()
                assert not ev('Resource14.known(225)')
                act('quicklist:tech','quick:tech:bronze')
                for _ in range(14):
                    if ev('has(0,"bronze")'):break
                    end()
                assert ev('Resource14.visible(225)==="iron"')
                act('empire','unit:225','improve')
                assert ev('G.map[225].imp==="mine"')
                notice('wheel')
                notice('iron')
                history('wheel')
                history('iron')
                key='iron'
            else:
                for i,dest in enumerate((194,146,75)):
                    if i:end()
                    scout(dest)
                    assert ev('G.ps[0].inspired.tech.includes("lens")')==(i==2)
                notice('lens')
                history('lens')
                end();scout(78);end();scout(75)
                assert ev('G.ps[0].inspired.tech.filter(id=>id==="lens").length')==1
                assert p.locator('.rx-eureka-toast[data-boost-id=lens]').count()==0
                key='lens'
            raw=ev('JSON.stringify(G)')
            assert ev('valid(G)&&valid(decode(JSON.stringify(G)))')
            with p.expect_navigation(wait_until='load'):
                click('#hudLanguage')
            assert ev('JSON.stringify(G)')==raw and ev('HexLocale.code')!=lang
            history(key)
            p.reload()
            click('#lvResume')
            assert ev('JSON.stringify(G)')==raw
            assert p.locator('.rx-eureka-toast').count()==0
            history(key)
            assert not errors,errors
            print('PASS',view,lang,case,civ,seed)
            p.close()
    browser.close()
