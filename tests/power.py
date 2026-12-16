"""Smoke-test the accelerated power demo via local file controls. CHROMIUM=/path/to/chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM"),args=[
        "--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    for lang in ["zh","en"]:
        p=browser.new_page(offline=True,viewport={"width":1440,"height":900})
        p.set_default_timeout(45000)
        errors=[]
        p.on("pageerror",lambda exc:errors.append(str(exc)))
        p.on("requestfailed",lambda req:errors.append(req.url))
        p.on("request",lambda req:errors.append(req.url) if req.url.startswith(("http:","https:")) else None)
        def act(key):
            p.locator('[data-act="'+key+'"]:visible').first.evaluate("(el)=>{if(el.disabled) throw Error(el.textContent); el.click()}")
        try:
            view="2d" if os.environ.get("VIEW_2D") else "3d"
            p.goto((root/"index.html").as_uri()+"?view="+view+"&lang="+lang)
            p.locator("#importer").set_input_files(root/"examples/中后期供电演示.json")
            act("load")
            p.wait_for_function("v=>document.querySelector('#chart').dataset.view===v",arg=view)
            act("empire")
            city=p.evaluate("towns(0)[0].i")
            act("town:"+str(city))
            act("h7Tab:building")
            card=p.locator('[data-act="queue:'+str(city)+':convertNuclear"]:visible').first.locator("xpath=ancestor::article")
            text=card.inner_text()
            assert ("铀" if lang=="zh" else "Uranium") in text,text
            assert p.evaluate("Buildings12.report(towns(0)[0]).power.oil===2&&valid(G)")
            act("queue:"+str(city)+":convertNuclear")
            act("rush:"+str(city))
            assert p.evaluate("G.ps[0].inspired.tech.includes('nuclearFusion')&&Buildings12.report(towns(0)[0]).power.uranium===2&&valid(decode(JSON.stringify(G)))")
            act("h7Tab:building")
            ledger=p.locator(".h7Prod details.box:visible").first
            ledger.locator("summary").evaluate("el=>el.click()")
            text=ledger.inner_text()
            assert ("核电站" if lang=="zh" else "Nuclear Power Plant") in text,text
            assert ("发电 −1" if lang=="zh" else "power −1") in text,text
            print(view,lang,text,flush=True)
            assert not errors,errors
        finally:
            if errors:print(errors)
            p.close()
    browser.close()
