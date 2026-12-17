"""Offline Playwright regression. Uses real UI controls for policies; no research or yield cheats.
Set CHROMIUM to use an installed Chromium; POL_SHOTS optionally saves screenshots for review."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':720},offline=True)
 p.set_default_timeout(10000)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.on("request",lambda r:errors.append(r.url) if r.url.startswith(('https:','http:')) else None)
 def ck(s):p.locator(s+':visible').first.click()
 def act(a):ck('[data-act="'+a+'"]')
 def shot(n):
  if os.environ.get("POL_SHOTS"):
   p.screenshot(path=str(Path(os.environ["POL_SHOTS"])/(n+".png")))
 try:
  p.goto((root/'index.html').as_uri()+'?view=2d')
  ck('[data-leader="rome"]')
  for k,v in [('size','small'),('mode',0),('speed','quick'),('type','heartland'),('ai',2),('startStyle','founding')]:ck(f'[data-config="{k}"][data-val="{v}"]')
  p.locator('#lvSeed').fill("1");ck('#lvPlay')
  assert p.evaluate('valid(G)&&beforeCapital(0)&&!G.ps[0].pol.length')
  assert p.evaluate('Policy.kList.length===49&&Object.keys(Policy.governments).length===13')
  assert p.evaluate('Object.values(Policy.entries).flatMap(row=>[row[2],row[4]].flat()).every(key=>!key||RESEARCH.civic[key])')
  assert p.evaluate('Object.values(Policy.governments).every(g=>!g[1]||RESEARCH.civic[g[1]])')
  act("civ")
  assert "先建立首都" in p.locator('#p8Reason').inner_text()
  assert p.locator('[data-act=enact]').is_disabled()
  act("policyInspect:urban")
  assert "城市规划" in p.locator(".polDetail").inner_text()
  act("tree:civic:law")
  act("policyFocus:urban")
  shot("locked")
  assert p.locator(".polCard.inspected").count()==1
  act("tree:gov")
  assert p.locator(".rx-gov-cards article").count()==13
  act("atlas:council")
  assert p.locator("#p8Reason").is_visible()
  act("close");act("settle")
  assert p.evaluate('''()=>{const s=JSON.parse(JSON.stringify(G));s.ps[0].pol=["urban"];return !valid(s)&&!choosePolicy(0,["urban"])&&valid(G)}''')
  for k,key in [('tech','pottery'),('civic','law')]:
   act('quicklist:'+k);act('quick:'+k+':'+key)
   assert p.evaluate('(k)=>RESEARCH.status(0,k).target',k)==key
  for _ in range(30):
   if p.evaluate('G.ps[0].civic.includes("law")'):break
   p.keyboard.press("Shift+Enter");act("forceEndConfirm")
   assert p.evaluate("valid(G)")
  assert p.evaluate('G.ps[0].civic.includes("law")')
  print("Code of Laws:",p.evaluate("[G.turn,Policy.cost(0),total(0)]"))
  start=p.evaluate("income(towns(0)[0]).prod")
  p.keyboard.press("p")
  assert p.locator(".polCard:not(.locked)").count()==4
  assert p.locator(".polSlot.pol-e").count()==p.locator(".polSlot.pol-m").count()==1
  act("policy:godKing")
  assert '信仰值 +1' in p.locator(".polYield").inner_text()
  act("policy:urban")
  assert '生产力 +1' in p.locator(".polYield").inner_text()
  assert p.evaluate("draft.join(',')==='urban'&&G.ps[0].pol.length===0")
  act("policy:discipline");act("policy:survey")
  assert p.evaluate("draft.length===2&&draft.includes('survey')")
  act("policyRemove:survey")
  assert p.evaluate("draft.join(',')==='urban'")
  shot("draft")
  act("enact")
  assert p.evaluate("valid(G)&&valid(decode(JSON.stringify(G)))&&G.ps[0].pol.join(',')==='urban'")
  assert p.evaluate("income(towns(0)[0]).prod")==start+1
  print("Urban Planning:",start,"→",start+1)
  for invalid in (["urban","urban"],["urban","godKing"],["agoge"],["unknown"]):
   assert p.evaluate('a=>{const s=JSON.parse(JSON.stringify(G));s.ps[0].pol=a;return !valid(s)&&!choosePolicy(0,a)}',invalid)
  save=p.evaluate('JSON.stringify(G)')
  p.reload();ck("#lvResume")
  assert p.evaluate('JSON.stringify(G)')==save
  assert p.evaluate("income(towns(0)[0]).prod")==start+1
  act("civ");act("policyTab:ready")
  assert p.locator(".polCard").count()==4
  assert p.locator('[data-act=enact]').is_disabled()
  act("policy:godKing")
  before,fee=p.evaluate('[G.ps[0].gold,Policy.cost(0)]')
  assert fee>0 and fee<=before
  act("enact");assert p.evaluate("G.ps[0].gold")==before-fee
  assert p.evaluate("total(0).faith===1&&valid(G)&&G.ps[0].pol.join(',')==='godKing'")
  p.keyboard.press('Shift+Enter');act('forceEndConfirm')
  assert p.evaluate('valid(G)&&G.ps[0].faith===1')
  print('PASS: locked preview, civic and government links, 4 law cards, draft, +1, costs, valid save, faith.')
 finally:
  if errors:print("Runtime errors:",errors)
  b.close()
  assert not errors
