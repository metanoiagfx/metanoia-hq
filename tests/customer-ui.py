import os
from playwright.sync_api import sync_playwright
request_id='00000000-0000-4000-9000-000000000001'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 for width,action,expect in [(390,'Offerte afwijzen','Geannuleerd'),(820,'Offerte accepteren','Geaccepteerd')]:
  page=browser.new_page(viewport={'width':width,'height':920})
  def backend(route):
   body=route.request.post_data_json or {}
   if '/token?' in route.request.url:result={'access_token':'fixture'}
   else:
    assert body['request_id']==request_id
    decision=body.get('decision')
    if decision:assert body['seen_version']=='version-1'
    result=dict(title='Brand design',reference='Q-1',amount=12100,vat='21',notes='Twee ontwerpen',version='version-1',status={'accept':'accepted','decline':'cancelled',None:'quoted'}[decision])
   route.fulfill(json=result)
  page.route('https://*.supabase.co/**',backend)
  page.goto('http://127.0.0.1:8791/offer')
  page.get_by_text('Open de volledige link',exact=False).wait_for()
  page.goto('http://127.0.0.1:8791/offer#'+request_id);page.reload()
  page.get_by_label('E-mailadres').fill('sample@example.invalid')
  page.get_by_label('Wachtwoord').fill('fixture')
  page.get_by_role('button',name='Inloggen').click()
  page.get_by_text('121,00',exact=False).wait_for()
  page.on('dialog',lambda dialog:dialog.accept())
  page.get_by_role('button',name=action).click()
  page.get_by_text(expect,exact=True).wait_for()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.close()
  print(width,expect,'OK')
