"""Playwright offline entry check. Optionally set CHROMIUM to your browser executable.
This test grants late research, production and a launch facility as fixtures. All
four project start buttons and the real pre/post-game victory dialogs are used.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1440,'height':900},offline=True)
 p.set_default_timeout(25000)
 errors=[];req=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:req.append(r.url) if r.url.startswith(('https:','http:')) else None)
 def ck(s):
  p.locator(s+':visible').first.click()
 def act(a):ck('[data-act="'+a+'"]')
 try:
  p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
  ck('[data-leader="rome"]')
  for k,v in [('size','small'),('mode',0),('speed','quick'),('type','heartland'),('ai',2),('startStyle','developed')]:
   ck(f'[data-config="{k}"][data-val="{v}"]')
  p.locator('#lvSeed').fill("1"); ck('#lvPlay')
  print(p.evaluate('[G.version,valid(G),G.speed,Intel.others().length]'))
  act('victory')
  t=p.locator('#content').inner_text()
  print(t)
  assert len(p.locator('#content button').all())==0 and t.count('本版未开放')==3 and len(p.locator('#content section').all())==6
  assert '排名' not in t and '总分最高' in t
  act('close')
  cid=p.evaluate("""() => {
   const c=towns(0)[0],p=G.ps[0];
   const grant=t=>{if(!p.tech.includes(t)){TECH[t][2].forEach(grant);p.tech.push(t)}};
   ["power","satellites","nanotech","smartMaterials"].forEach(grant);
   if(!assignZone(c,"spaceport",territory(c).find(i=>legalSite(c,"spaceport",i))))throw Error('zone');
   c.work=ITEMS.spaceport[1];if(!spawn(c)||!valid(G))throw Error("port");
   flip(c.i,false,true);return c.i;
  }""")
  for key in ('satelliteLaunch','moonLanding','marsColony','exoplanet'):
   p.evaluate('TidalHUD7.city(towns(0)[0])')
   act("h7Tab:end")
   act(f'queue:{cid}:{key}')
   print("selected",p.evaluate('towns(0)[0].q'))
   assert p.evaluate("towns(0)[0].q")==key
   assert p.evaluate('''() => {const c=towns(0)[0];c.work=ITEMS[c.q][1];return spawn(c)&&valid(G)&&!G.end}''')
  assert p.evaluate('''() => {G.turn+=24;finale(0);return !G.end&&valid(G)}''')
  assert p.evaluate('''() => {G.turn+=1;finale(0);update();return G.end?.route==="science"&&valid(G)}''')
  act('victory');assert '罗马获胜' in p.locator('#content').inner_text()
 finally:
  print('external requests:',req,'errors:',errors)
  assert not errors and not req
  b.close()
