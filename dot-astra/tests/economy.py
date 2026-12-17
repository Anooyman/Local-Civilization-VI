"""Run with Python + Playwright. Set CHROMIUM to a local Chromium binary if needed.
Uses the file:// 2D client and DOM controls. Research and Production are accelerated,
country contact is staged and the Builder is positioned to exercise each resource.
No saved fixture, network access or public service is required.
"""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
path=(Path(__file__).resolve().parents[1]/'index.html').as_uri()
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu','--disable-webgl','--no-sandbox'])
 snaps=[]
 for lang in ['zh','en']:
  ctx=b.new_context(offline=True,viewport={'width':1440,'height':900});p=ctx.new_page();p.set_default_timeout(12000)
  p.on('pageerror',lambda err:errors.append(str(err)))
  p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
  p.goto(path+'?view=2d&lang='+lang)
  def e(expr,*a):
    assert not errors,errors
    return p.evaluate(expr,*a)
  def click(a):
    sel=p.locator(('#modal ' if e('modal.open') else '')+'[data-act="'+a+'"]:visible').first
    sel.click()
  def audit(tag):
    assert e('valid(G)&&valid(decode(JSON.stringify(G)))'),tag
    if lang=='en':
      string=p.locator('#content' if e('modal.open') else '#detail').inner_text()
      assert not re.search('[\u4e00-\u9fff]',string),(tag,string[:700])
  p.click('[data-leader="england"]')
  for k,v in [('size','small'),('mode',0),('type','coast'),('speed','quick'),('ai',2),('startStyle','founding')]:p.click(f'[data-config="{k}"][data-val="{v}"]')
  p.fill('#lvSeed','3');p.click('#lvPlay');p.wait_for_function('!inLobby&&G&&G.turn===1')
  click('settle');audit('settle')
  city=e('towns(0)[0].i');print(lang,'city',city,e('towns(0)[0].name'),e('G.log'))
  snap=e('JSON.stringify({...G,log:[]})');snaps.append(snap)
  assert e('!productionUnlocked(towns(0)[0],"college")&&!productionUnlocked(towns(0)[0],"school")&&!productionUnlocked(towns(0)[0],"bow")')
  e('TidalFlow.focusCity(towns(0)[0])')
  assert not p.locator('[data-act*=":college"],[data-act*=":school"],[data-act*=":bow"]').count()
  assert e('document.querySelectorAll("#detail .h7Project").length')==5
  print('initial',e('[...document.querySelectorAll("#detail .h7Project strong")].map(a=>a.textContent)'))
  audit('initial production')
  e('''()=>{const c=towns(0)[0],p=G.ps[0];window.grant=(k,t)=>{if(p[k].includes(t))return;RESEARCH[k][t][2].forEach(u=>grant(k,u));p[k].push(t)};grant('tech','lens');TidalFlow.focusCity(c)}''')
  click('h7Tab:district')
  audit('writing')
  assert e('productionUnlocked(towns(0)[0],"college")&&!productionUnlocked(towns(0)[0],"school")')
  tile=e('towns(0)[0].land.find(i=>legalSite(towns(0)[0],"college",i))')
  click(f'citySite:{city}:college');click(f'cityPick:{tile}');audit('site');click(f'cityConfirm:{tile}')
  assert e('''()=>{const c=towns(0)[0];c.work=ITEMS.college[1];const good=spawn(c);flip(c.i,false);TidalFlow.focusCity(c);return good&&productionUnlocked(c,"school")&&!productionUnlocked(c,"upcollege1")}''')
  click('h7Tab:building');audit('campus')
  click('queue:'+str(city)+':school')
  assert e('''()=>{const c=towns(0)[0];c.work=ITEMS.school[1];const good=spawn(c);flip(c.i,false);return good&&done(c,"school")}''')
  audit('library')
  print('library',e('Buildings12.panel(towns(0)[0])'))
  e('act("cityPlan:"+towns(0)[0].i)');audit('planner')
  click('close')
  e('act("wonder:"+towns(0)[0].i)');audit('wonders');click('close')
  e('act("labour:"+towns(0)[0].i)');audit('citizens')
  click('supplies');audit('warehouse');click('close')
  for kind in ['iron','salt','silk','fish','stone','reef','geothermal','coal','oil','uranium','aluminum','horses','niter','ivory','marble','wheat','sheep']:
   result=e('''k=>{
     const test=(t,i)=>Resource14.known(i,0)===k||t.feature===k;
     for(let seed=1;seed<=90;seed++){
       newMap({seed,civ:'england',size:'small',mode:0,type:'coast',ai:2,speed:'quick',startStyle:'developed'});
       const c=towns(0)[0],p=G.ps[0];
       const add=(k,t)=>{if(p[k].includes(t))return;RESEARCH[k][t][2].forEach(u=>add(k,u));p[k].push(t)};
       if(Resource14.defs[k]?.tech)add('tech',Resource14.defs[k].tech);
       if(k==='fish')add('tech','sailing');
       p.gold=9999;
       for(let r=2;r<=3;r++)for(const i of cells)if(dist(c.i,i)===r&&!buyReason(c,i))buyLand(c,i);
       const i=c.land.find(i=>!G.map[i].s&&test(G.map[i],i)&&(!at(i)||at(i).type==='builder'));
       if(i===undefined)continue;
       flip(i,false,true);const source=resourceCard13(i);if(!source)throw Error('missing info '+i+' '+k);
       if(['reef','geothermal'].includes(k))return {i,seed,source};
       const u=army(0).find(q=>q.type==='builder');u.i=i;flip(i,true);const opt=improvement(i),gate=RESEARCH.improvementReason(0,opt);
       if(gate&&!document.querySelector('[data-act=improve]').disabled)throw Error('should be blocked');
       if(gate)add('tech',gate.key);
       flip(i,true);
       return {i,seed,source,opt,gate:gate?.key};
     }
   }''',kind)
   assert result,kind
   print(kind,result['seed'],result.get('gate'),re.sub('<[^>]+>',' ',result['source'])[:230])
   audit(kind)
   if 'opt' in result:
    click('improve')
    assert e('i=>G.map[i].imp',result['i'])==result['opt']
    audit(kind+' improved')
    if kind in ['salt','iron','silk']:
      assert e('k=>production(0)[k]>=1',kind)
    if kind=='coal':
      assert e('Buildings12.grid(0).produced>=2')
   assert e('''i=>{visible.delete(i);const h=resourceCard13(i);visible.add(i);return h===""}''',result['i'])
  # Establish one contact, prove the other initially remains unknown.
  e("""()=>{
    newMap({seed:3,civ:'england',size:'small',mode:0,type:'coast',ai:2,speed:'quick',startStyle:'developed'});
    G.ps[0].stock.salt=1;const c=towns(1)[0];visible.add(c.i);G.seen[c.i]=true;Intel.recordCity(c);Intel.consume();
    flip(towns(0)[0].i,false,true);act('diplomacy')
  }""")
  audit('diplomacy')
  assert e('Intel.met(1)&&!Intel.met(2)')
  assert p.locator('#content [data-act="deal:2"]').count()==0
  click('deal:1')
  audit('pre-trade')
  click('dealAmt:give:salt:u')
  click('dealCounter')
  audit('counter')
  old=e('G.ps[0].stock.salt')
  click('dealSign')
  audit('confirmed')
  assert e('G.ps[0].stock.salt')==old-1
  print('trade',e('G.log[0]'))
  click('diplomacy');click('offer:1:war');audit('war preview');click('declare:1')
  audit('war');assert e('war(0,1)')
  ctx.close()
 assert snaps[0]==snaps[1],'save mismatch'
 print('PASS: identical non-log founding saves; production gates, campus/library live UI, stockpiles, land, 17 resource/feature cases, trade and war',errors)
 b.close()
