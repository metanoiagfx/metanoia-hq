import os,subprocess
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 for width in [390,820,1440]:
  p=b.new_page(viewport={'width':width,'height':920},color_scheme='dark' if width==820 else 'light')
  p.set_default_timeout(2200)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  data={'studio_admins':[{'user_id':'one'}],'hq_members':[],'studio_requests':[dict(id='abc',details={'name':'Sample'},created_at='2026-01-01',status='received')],'hq_records':[],'hq_tasks':[]}
  data['hq_trend_feeds']=[dict(source='Sample channel',fetched_at='2026-12-14',feed='<entry><title>Design</title><published>2026-01-02T00:00</published><yt:videoId>0123456789A</yt:videoId></entry>')]
  def route(r):
   req=r.request
   k=urlparse(req.url).path.split('/')[-1]
   result=data.get(k,[]) if req.method!='OPTIONS' else []
   if k=='token':result=dict(access_token='fixture',user={'id':'one'},expires_in=3600)
   elif req.method=='POST' and k!='logout':
    item=dict(req.post_data_json,id='sample',created_at='2026-02-02')
    result.append(item);result=[item]
   elif req.method=='PATCH':result[-1].update(req.post_data_json)
   elif req.method=='DELETE':result=[result.pop()]
   r.fulfill(json=result)
  p.route('https://*.supabase.co/**',route)
  p.route('**/sources',lambda r:r.fulfill(json=dict(partial=True,videos=[])))
  p.goto('http://127.0.0.1:8791')
  click=lambda t:p.get_by_role('button',name=t,exact=True).click()
  fill=lambda k,v:p.locator('[name="'+k+'"]').fill(v)
  def login():
   fill('email','test@example.org');fill('password','fake');click('Sign in ↗')
  def nav(t):
   if width<761:click('☰ Menu')
   p.locator('nav').get_by_text(t,exact=True).click()
  login();p.get_by_text('Private workspace. Access denied.').wait_for()
  data['hq_members']=[{'user_id':'one'}]
  login();p.get_by_text('Review your incoming briefs.').wait_for()
  p.screenshot(path='/tmp/view'+str(width)+'.png')
  click('+ Task');fill('Title','Test task');fill('Due date','2099-12-01');click('Save')
  p.get_by_text('Test task',exact=True).wait_for()
  nav('Calendar');click('Edit');fill('Title','Edited');click('Save')
  p.get_by_text('Edited',exact=True).wait_for()
  p.on('dialog',lambda d:d.accept());click('Delete');p.get_by_text('Edited',exact=True).wait_for(state='detached')
  nav('Trend Radar')
  click('Save idea')
  assert p.locator('[name=Title]').input_value()=='Design'
  click('Cancel')
  nav('Website Control Center');click('Draft quote');fill('Amount','100');fill('VAT','21')
  p.locator('[name=Status]').select_option('Approved');click('Save');click('Publish quote')
  p.get_by_text('quoted',exact=False).wait_for()
  assert data['studio_requests'][0]['quote_cents']==12100
  if width==1440:
   nav('Operations');click('+ Shipment')
   assert p.locator('[name=Packaging] option').count()==8
   p.locator('[name=Packaging]').select_option('The METANOIA Delivery Box')
   assert p.locator('[name=Size]').is_enabled()
   p.locator('[name=Size]').select_option('M')
   p.locator('[name=Packaging]').select_option('The Digital Delivery')
   assert p.locator('[name=Size]').is_disabled()
   click('Cancel')
   click('+ Stock');fill('Title','Paper');fill('Minimum','3');fill('Quantity','10');click('Save')
   p.get_by_text('Available 10 of 10',exact=False).wait_for()
   nav('Creative');click('+ Project');fill('Title','Cards')
   p.locator('[name=Material]').select_option(index=1);fill('Units','8');click('Save')
   p.get_by_text('Cards',exact=True).wait_for()
   nav('Overview');p.get_by_text('Available 2 of 10',exact=False).first.wait_for()
   nav('Creative')
   subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=128x128:rate=15','-t','2','/tmp/sample.webm'],check=True)
   p.locator('[type=file]').set_input_files('/tmp/sample.webm')
   p.locator('main input[type=number]').last.evaluate('el => el.value || new Promise(resolve=>document.querySelector("video").addEventListener("loadedmetadata",()=>resolve(true)))')
   p.locator('main input[type=number]').last.fill('1')
   click('Export clip')
   with p.expect_download(timeout=6000) as down:
    p.get_by_text('Download clip').click(timeout=5000)
   down.value.save_as('/tmp/export.webm')
   subprocess.run(['ffmpeg','-v','error','-i','/tmp/export.webm','-f','null','-'],check=True)
  for t in p.locator('nav button').all_text_contents():
   nav(t)
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),t
  click('Sign out');p.locator('#login').wait_for()
  assert not errors,errors
  data['studio_admins']=[]
  login();p.locator('#hq').wait_for();assert not p.get_by_text('New requests').count()
  nav('Website Control Center');p.get_by_text('Sign in with the studio admin account',exact=False).wait_for()
  assert not errors,errors
  print(width,'OK')
  p.close()
