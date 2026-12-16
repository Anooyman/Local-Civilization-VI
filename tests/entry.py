"""Offline smoke test. Install Python Playwright and a Chromium browser for this optional test only.
Use CHROMIUM to specify a local executable; set VIEW_2D=1 to test the fallback."""
import json, os, tempfile, re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    b = pw.chromium.launch(headless=True, executable_path=os.environ.get('CHROMIUM'),
        args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    p = b.new_page(viewport={'width':1366, 'height':768},offline=True)
    p.set_default_timeout(30000)
    errors, net = [], []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('requestfailed',lambda r: errors.append(r.url))
    p.on('request',lambda r: net.append(r.url) if r.url.startswith(('http:','https:')) else None)
    def ck(s): p.locator(s+':visible').first.click()
    def act(a): ck('[data-act="'+a+'"]')
    def audit():
        assert not errors and not net,(errors,net)
        assert p.evaluate('valid(G)&&valid(decode(JSON.stringify(G)))&&G.version===14')
    try:
        two=bool(os.environ.get('VIEW_2D'))
        p.goto((root/'index.html').as_uri()+('?view=2d' if two else ''))
        p.evaluate("localStorage.setItem('test-unrelated-save','keep-old')")
        assert p.locator('[data-leader]').count()==12
        ck('[data-leader="rome"]')
        for k,v in [('size','small'),('mode',0),('speed','quick'),('type','heartland'),('ai',2)]:
            ck(f'[data-config="{k}"][data-val="{v}"]')
        p.locator('#lvSeed').fill('1'); ck('#lvPlay')
        p.wait_for_function("v=>document.querySelector('#chart').dataset.view===v",arg='2d' if two else '3d')
        print("Rendering",p.locator('#chart').get_attribute('data-view'),flush=True)
        assert p.evaluate("beforeCapital(0)&&Intel.others().length===0&&MAX===250")
        assert p.locator('[data-act="gov"],[data-act="people"]').count()==0
        act('civ');act('policyInspect:urban')
        assert '城市规划' in p.locator('.polDetail').inner_text()
        act('close')
        for a,n in [('research',77),('civics',61)]:
            act(a)
            assert p.locator('#content [data-rx-node]').count()==n
            act('close')
        act('victory')
        assert p.locator('#content section').count()==6
        assert p.locator('#content button').count()==0
        act('close');act('settle');audit()
        assert p.evaluate("towns(0).length===1&&towns(0)[0].b.includes('farm')")
        for k,key in [('tech','pottery'),('civic','law')]:
            act('quicklist:'+k);act('quick:'+k+':'+key)
            assert p.evaluate('(k)=>RESEARCH.status(0,k).target',k)==key
        p.keyboard.press("Shift+Enter")
        act('forceEndConfirm')
        audit()
        assert p.evaluate("G.turn===2")
        act('file')
        with p.expect_download() as result: act('export')
        file=Path(folder)/'存档 1.json'
        result.value.save_as(file)
        raw=json.loads(file.read_text())
        assert raw['version']==14 and raw['turn']==2
        assert p.evaluate("localStorage.getItem('test-unrelated-save')==='keep-old'")
        p.locator('#importer').set_input_files({'name':'older.json','mimeType':'application/json','buffer':b'{"version":9}'})
        p.wait_for_function("document.querySelector('#title').textContent.includes('无法导入')")
        assert '不兼容' in p.locator('#content').inner_text()
        assert p.evaluate('G.turn===2&&valid(G)')
        act('close');act('file');p.locator('#importer').set_input_files(str(file));act('load');audit()
        assert p.evaluate("G.turn===2&&localStorage.getItem('test-unrelated-save')==='keep-old'")
        p.reload();ck('#lvResume');audit()
        assert p.evaluate("G.turn===2&&G.ps[0].target==='pottery'&&G.seed===1")
        print('entry: policy detail, 77/61, six conditions, capital, turn, export, reject incompatible save, import, reload; no network or errors')
    finally:
        b.close()
