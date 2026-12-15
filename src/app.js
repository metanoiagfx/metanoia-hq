export default String.raw`
const originDB='https://dixbzyfakdbxzstdbroy.supabase.co', key='sb_publishable_er6jp23VK2Rk30qHWkfoKg_lhAY0K_I'
const departments=['Executive Office','Creative','Marketing & Communications','Commercial','Finance','Operations','People & Knowledge','Technology & Governance'];const systems=['OMO Control Room','Mission Control','METANOIA Academy','Innovation Playground','METANOIA Global',"Founder’s Office",'Website Control Center'];
const $=id=>document.getElementById(id)
const node=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
function btn(label,fn,cls='secondary'){
 const b=node('button',label,cls)
 b.type='button'
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){warn(e)}finally{b.disabled=false}}
 return b
}
function warn(e){
 const area=$('modal').open?$('issue'):$('error')
 area.hidden=false;area.textContent=e.message||String(e)
}
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Amsterdam'})
const money=c=>new Intl.NumberFormat('en-NL',{style:'currency',currency:'EUR'}).format(c/100)
const cents=v=>Math.round(Number(v||0)*100)
const total=r=>Math.round(cents(r.fields.Amount)*(100+Number(r.fields.VAT||0))/100)
const definitions={
 Task:[-1,'To do|In progress|Done','Department'],
 Decision:[0,'Proposed|Approved|Declined','Impact'],
 Goal:[0,'Planned|Active|Reached','Target,Progress'],
 Project:[1,'Brief|Design|Proof|Production|Delivered','Client,Request,Deliverable,Material,Units'],
 Concept:[1,'Idea|Testing|Approved','Source,Audience'],
 Campaign:[2,'Draft|Scheduled|Published','Platform,Presenter,URL,Views,Clicks'],
 Trend:[2,'Trending Now|Emerging Trends|Viral Breakdown|METANOIA Remix|Competitor Watch|Seasonal Opportunities|Weekly Creative Picks','Source,URL,Published,Hook,Remix'],
 Client:[3,'Lead|Active|Returning|Inactive','Email,Phone,Company'],
 Opportunity:[3,'Prospect|Contacted|Negotiating|Won|Lost','Client,Email,Amount,Market'],
 Quote:[3,'Draft|Approved|Sent|Accepted|Declined','Reference,Client,Email,Request,Amount,VAT'],
 Invoice:[4,'Draft|Issued|Paid|Cancelled','Reference,Client,Email,Request,Amount,VAT,Payment'],
 Expense:[4,'Planned|Paid','Supplier,Amount,VAT'],
 Stock:[5,'In use|Archived','Quantity,Minimum,Supplier,Cost'],
 Supplier:[5,'Prospect|Active|Inactive','Email,Phone,URL'],
 'Review follow-up':[3,'To do|Sent|Done','Request,Client,Email'],
 Shipment:[5,'Packing|Shipped|Delivered','Client,Request,Tracking,Packaging,Size'],
 Lesson:[6,'To study|Learning|Completed','Source,URL'],
 Procedure:[6,'Draft|Active|Review','Owner,URL'],
 Audit:[7,'Open|Resolved','System,Risk'],
 Market:[8,'Research|Active|On hold','Region,Language,Currency'],
 Journal:[9,'Private','Topic']
}
const special=[[],[],['Lesson','Procedure'],['Concept'],['Market','Opportunity'],['Journal','Decision'],[]]
const web={studio_requests:'Requests',studio_guest_briefs:'Guest briefs',studio_catalog:'Products',studio_content:'Pages',studio_reviews:'Reviews',studio_availability:'Availability',studio_customers:'Customers'}
let manager=false,token='',uid='',page='Overview',rows=[],site={},epoch=0,expiry,feed,activeFilter='',search='',loaded=0
function lock(){
 epoch++;manager=false;clearTimeout(expiry);token=uid='';rows=[];site={};feed=null;page='Overview';activeFilter=search=''
 $('modal').close();$('side').hidden=$('hq').hidden=true;$('login').hidden=false
 for(const name of ['view','form','nav','paper','heading'])$(name).replaceChildren()
 $('form').onsubmit=null;$('login').reset();$('error').hidden=true
}
async function api(path,method='GET',body){
 const run=epoch
 const res=await fetch(originDB+path,{method,headers:{apikey:key,...token?{Authorization:'Bearer '+token}:{},'Content-Type':'application/json',Prefer:'return=representation'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(18000)})
 if(run!==epoch)throw Error('Session closed.')
 if(path.startsWith('/auth/v1/token')&&!res.ok){
 const err=await res.json().catch(()=>({}))
 if(err.error_code==='email_not_confirmed')throw Error('Confirm your email first. You can resend the confirmation below.')
 throw Error(res.status===429?'Too many attempts. Try later.':'Check your email and password.')
 }
 if(res.status===401){lock();throw Error('Sign in again.')}
 if(!res.ok)throw Error(res.status===409?'Duplicate reference or linked record.':res.status===403?'Access denied.':'Request failed ('+res.status+'). Check your details and refresh.')
 const raw=await res.text();const data=raw?JSON.parse(raw):null
 if(run!==epoch)throw Error('Session closed.')
 return data
}
const db=(path,...args)=>api('/rest/v1/'+path,...args)
async function list(table){
 const out=[],order=table==='studio_availability'?'day,service':table==='studio_customers'?'user_id':'id'
 for(;;){
 const batch=await db(table+'?order='+order+'&limit=100&offset='+out.length)
 out.push(...batch);if(batch.length<100)return out
 }
}
async function refresh(){
 const turn=++loaded
 const access=await db('hq_members?select=user_id&active=eq.true')
 if(!uid||!access.some(m=>m.user_id===uid)){lock();throw Error('Private workspace. Access denied.')}
 const admins=await db('studio_admins?select=user_id')
 const allowed=admins.some(a=>a.user_id===uid)
 const [tasks,records,...sources]=await Promise.all([list('hq_tasks'),list('hq_records'),...Object.keys(web).map(k=>allowed?list(k):[])])
 if(turn!==loaded||!token)return
 manager=allowed
 site=Object.fromEntries(Object.keys(web).map((k,i)=>[k,sources[i]]))
 rows=tasks.map(t=>({...t,kind:'Task',fields:{Department:t.department}})).concat(records).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z')||b.created_at.localeCompare(a.created_at))
 $('login').hidden=true;$('side').hidden=$('hq').hidden=false;$('error').hidden=true
 draw()
}
$('login').onsubmit=async e=>{
 e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true
 try{
 const auth=await api('/auth/v1/token?grant_type=password','POST',Object.fromEntries(new FormData(f)))
 f.reset();token=auth.access_token;uid=auth.user.id
 expiry=setTimeout(()=>{lock();warn('Session expired. Sign in again.')},Math.max(1,auth.expires_in-15)*1000)
 await refresh()
 }catch(err){lock();warn(err)}finally{b.disabled=false}
}
$('resend').onclick=async e=>{
 const input=$('login').elements.email
 if(!input.reportValidity())return
 if(!confirm('Request a confirmation email for '+input.value+'?'))return
 const b=e.currentTarget;b.disabled=true
 try{
 await api('/auth/v1/resend','POST',{type:'signup',email:input.value.trim()})
 warn('If your account needs verification, check your inbox and spam folder. Return here after confirming.')
 }catch{warn('Confirmation could not be requested. Please try later.')}
 finally{setTimeout(()=>{b.disabled=false},60000)}
}
$('logout').onclick=()=>{api('/auth/v1/logout?scope=local','POST').catch(()=>{});lock()}
$('sync').onclick=()=>refresh().catch(warn)
$('menu').onclick=()=>$('side').classList.add('open')
$('closeNav').onclick=()=>$('side').classList.remove('open')
$('error').onclick=()=>$('error').hidden=true
window.addEventListener('pagehide',lock)
function go(p,k=''){page=p;activeFilter=k;search='';$('side').classList.remove('open');draw();scrollTo(0,0)}
const card=()=>node('section','','card')
const bar=()=>node('div','','actions')
function field(name,value='',options,type='text',required=false){
 const l=node('label'),i=node(options?'select':type==='textarea'?'textarea':'input')
 if(options)for(const opt of options)i.append(new Option(opt,opt))
 else if(type!=='textarea')i.type=type
 if(type==='number'){i.min=0;i.step='0.01';i.max='10000000'}
 i.name=name;i.required=required;i.value=value??''
 if(name==='Title')i.maxLength=160
 l.append(node('span',name),i);$('form').append(l);return i
}
function dialog(title,build,save){
 const f=$('form');f.replaceChildren(node('h3',title));build()
 const issue=node('p');issue.id='issue';issue.role='alert'
 const saveBtn=node('button','Save','primary'),actions=bar()
 actions.append(saveBtn,btn('Cancel',()=>$('modal').close()))
 f.append(issue,actions)
 f.onsubmit=async e=>{
 e.preventDefault();if(saveBtn.disabled)return
 saveBtn.disabled=true
 try{await save(Object.fromEntries(new FormData(f)));$('modal').close();await refresh()}
 catch(err){warn(err)}finally{saveBtn.disabled=false}
 }
 $('modal').showModal()
}
async function write(path,data,editing=false){
 const result=await db(path,editing?'PATCH':'POST',data)
 if(!result.length)throw Error('Record changed or access expired. Refresh first.')
}
const table=k=>k==='Task'?'hq_tasks':'hq_records'
const target=r=>table(r.kind)+'?id=eq.'+r.id+(r.version?'&version=eq.'+r.version:'')
const packaging={
 'The METANOIA Envelope':'Voor platte, kleine bestellingen zoals kaarten, stickers en uitnodigingen.',
 'The METANOIA Mini':'Pillow box voor kleine driedimensionale producten en cadeautjes.',
 'The METANOIA Bag':'Draagtas voor afhalen of persoonlijke bezorging.',
 'The METANOIA Delivery Box':'Kraft verzenddoos in S, M of L voor reguliere fysieke orders, feestartikelen en bulk.',
 'The Visionary Box':'Premium presentatie voor branding, PR en luxe celebrations. Gebruik een beschermende buitenverzenddoos.',
 'The Little Studio':'Het huisje met luifel voor bijzondere giftsets en collecties. Voeg transportbescherming toe voor verzending.',
 'The Digital Delivery':'Digitale levering via e-mail of portaal. Optioneel met Omo-unboxing.'
}
function editor(kind,r={}){
 const [dept,states,keys]=definitions[kind],fields=r.fields||{}
 dialog((r.id?'Edit ':'New ')+kind,()=>{
 field('Title',r.title,null,'text',true)
 field('Status',r.status||states.split('|')[0],kind==='Quote'&&fields.Request?['Draft','Approved']:states.split('|'))
 field('Due date',r.due,null,'date')
 for(const k of keys.split(',')){
 if(k==='Packaging'){
 const pick=field(k,fields[k]||'',['',...Object.keys(packaging)])
 const note=node('p',packaging[pick.value]||'','muted');$('form').append(note)
 pick.onchange=()=>{note.textContent=packaging[pick.value]||'';const size=$('form').elements.Size;if(size){size.disabled=pick.value!=='The METANOIA Delivery Box';size.required=!size.disabled;if(size.disabled)size.value=''}}
 continue
 }
 if(k==='Size'){const size=field(k,fields.Size||'',['','S','M','L']);size.disabled=fields.Packaging!=='The METANOIA Delivery Box';size.required=!size.disabled;continue}
 if(k==='Material'){
 const i=field('Material','',[''])
 for(const m of rows.filter(x=>x.kind==='Stock'&&(x.status!=='Archived'||x.id===fields.Material)))i.append(new Option(m.title+' · '+available(m)+' free',m.id))
 i.value=fields.Material||''
 continue
 }
 const t=['Units','Amount','VAT','Cost','Minimum','Quantity','Clicks','Views'].includes(k)?'number':k==='Email'?'email':k==='URL'?'url':k==='Published'?'date':'text'
 const v=fields[k]??(k==='Department'?(departments.includes(page)?page:departments[0]):k==='Reference'?kind[0]+'-'+today().replaceAll('-','')+'-'+crypto.randomUUID().slice(0,6):'')
 const i=field(k,v,k==='Department'?departments:null,t,['Reference','Quantity','Minimum','Amount','VAT'].includes(k))
 if(k==='Request'&&r.id&&fields.Request)i.readOnly=true
 if(k==='Amount')i.placeholder='EUR excluding VAT'
 if(k==='VAT'){i.max='100';i.placeholder='Rate in %'}
 if(k==='Client'||k==='Supplier'){
 const dl=node('datalist');dl.id='pick'+k
 rows.filter(x=>x.kind===k).forEach(x=>dl.append(new Option(x.title,x.title)))
 i.setAttribute('list',dl.id);$('form').append(dl)
 }
 }
 if(kind==='Quote')$('form').append(node('p','The customer can read the quote notes.','muted'))
 field('Notes',r.notes,null,'textarea').maxLength=kind==='Task'?2000:16000
 },async d=>{
 const values={title:d.Title.trim(),status:d.Status,due:d['Due date']||null,notes:d.Notes}
 if(!values.title)throw Error('Enter a title.')
 if(kind==='Task')values.department=d.Department
 else{
 values.fields=Object.fromEntries(keys.split(',').map(k=>[k,d[k]]))
 if(kind==='Project'){
 const f=values.fields,m=rows.find(x=>x.kind==='Stock'&&x.id===f.Material)
 if((m&&!(Number(f.Units)>0))||(!m&&Number(f.Units)))throw Error('Choose a material and units together.')
 if(m&&Number(f.Units)>available(m)+(fields.Material===m.id?Number(fields.Units||0):0))throw Error('Not enough stock.')
 }
 if(r.id)values.version=crypto.randomUUID();else values.kind=kind
 }
 await write(r.id?target(r):table(kind),values,!!r.id)
 })
}
function printDoc(r){
 const p=$('paper'),f=r.fields
 p.replaceChildren(node('h1','METANOIA.'),node('h2',r.kind+' · '+f.Reference),node('p',r.status+' / '+r.created_at.slice(0,10)),node('h3',f.Client),node('p',f.Email),node('h3',r.title),node('pre',r.notes),node('p','Subtotal '+money(cents(f.Amount))+' · VAT '+f.VAT+'% '+money(total(r)-cents(f.Amount))),node('h3','Total '+money(total(r))),node('p',r.due?'Due '+r.due:''),node('p',f.Payment||''))
 window.print()
}
function link(title,url){
 if(!/^https:\/\//i.test(url))return node('span',title)
 return Object.assign(node('a',title),{href:url,target:'_blank',rel:'noopener noreferrer'})
}
function line(title,sub){
 const item=node('div','','item'),body=node('div')
 body.append(node('strong',title),node('p',sub,'muted'));item.append(body);return item
}
function row(r){
 const f=r.fields,info=[r.kind,r.status,r.due,f.Client,f.Reference,f.Amount&&money(total(r)),r.kind==='Stock'?'Available '+available(r)+' of '+f.Quantity:''].filter(Boolean).join(' · ')
 const item=line(r.title,info)
 if(f.URL)item.firstChild.append(link('Open source ↗',f.URL))
 if(!(r.kind==='Quote'&&f.Request&&!['Draft','Approved'].includes(r.status)))item.append(btn('Edit',()=>editor(r.kind,r)))
 if(['Invoice','Quote'].includes(r.kind))item.append(btn('Print',()=>printDoc(r)))
 if(r.kind==='Quote'&&r.status==='Accepted'&&!rows.some(x=>x.kind==='Invoice'&&f.Request&&x.fields.Request===f.Request))item.append(btn('Invoice',()=>editor('Invoice',{title:r.title,fields:{...f,Reference:undefined},notes:r.notes})))
 if(r.kind==='Review follow-up'&&typeof f.Email==='string'&&/^[\w.+-]+@[\w.-]+$/.test(f.Email)){
 const note='Dank je wel voor je bestelling bij METANOIA! We horen graag hoe je de samenwerking hebt ervaren.'
 item.append(Object.assign(node('a','Draft review invite'),{href:'mailto:'+f.Email+'?subject=Jouw%20METANOIA-ervaring&body='+encodeURIComponent(note)}))
 }
 if(r.kind==='Trend')item.append(btn('Plan remix',()=>editor('Campaign',{title:r.title,notes:f.Remix,fields:{URL:f.URL,Presenter:'Omo'}})))
 if(r.kind==='Project'&&f.Request)item.append(btn('Prepare delivery',()=>editor('Shipment',{title:r.title,fields:{Client:f.Client,Request:f.Request}})))
 if(!(r.kind==='Quote'&&f.Request))item.append(btn('Delete',async()=>{
 if(r.kind==='Stock'&&rows.some(x=>x.fields.Material===r.id))throw Error('This item is linked to a project. Archive it instead.')
 if(!confirm('Permanently delete '+r.title+'?'))return
 if(!(await db(target(r),'DELETE')).length)throw Error('Refresh first.')
 await refresh()
 }))
 return item
}
function websiteEditor(k,r={}){
 const availability=k==='studio_availability',catalog=k==='studio_catalog',edit=!!(r.id||r.day)
 dialog(web[k],()=>{
 if(!availability)field('Title',r.title,null,'text',true)
 if((availability&&!edit)||catalog)field('Service',r.service,null,'text',true)
 if(availability){
 if(!edit)field('Day',null,null,'date',true)
 field('Available',String(!!r.available),['false','true'])
 }else{
 if(catalog){
 field('Type',r.item_type||'product',null,'text',true)
 field('Price',r.price_cents==null?'':r.price_cents/100,null,'number')
 }else field('Category',r.category||'page',['page','journal','settings','reward','feature'])
 field('Text',catalog?r.description:r.body,null,'textarea')
 field('Published',String(!!r.published),['false','true'])
 }
 },async d=>{
 const values=availability?{available:d.Available==='true',...edit?{}:{day:d.Day,service:d.Service}}:{title:d.Title,published:d.Published==='true',...catalog?{description:d.Text,item_type:d.Type,price_cents:d.Price===''?null:cents(d.Price),service:d.Service}:{category:d.Category,body:d.Text}}
 if(!confirm('Save to the customer website database?'))throw Error('Cancelled')
 await write(k+(edit?availability?'?day=eq.'+r.day+'&service=eq.'+encodeURIComponent(JSON.stringify(r.service)):'?id=eq.'+r.id:''),values,edit)
 })
}
function brief(k,r){
 const guest=k==='studio_guest_briefs',d=r.details||{},name=String(d.name||d.email||r.id),path=k+'?id=eq.'+r.id+'&status=eq.'+r.status
 const it=line(name,r.status+' · '+r.created_at.slice(0,10)+' · '+(r.deadline||''))
 const detail=node('details');detail.append(node('summary','Brief'),node('pre',JSON.stringify(d,null,2)))
 it.firstChild.append(detail)
 const quote=rows.find(x=>x.kind==='Quote'&&x.fields.Request===r.id)
 if(quote)it.firstChild.append(node('p',quote.fields.Reference+' · '+quote.status+(quote.fields.Amount?' · '+money(total(quote)):''),'muted'))
 if(!quote||['Draft','Approved'].includes(quote.status))it.append(btn(quote?'View quote':'Draft quote',()=>editor('Quote',quote||{title:String(d.service||'Custom design').slice(0,160),fields:{Client:name,Email:d.email,Request:r.id,Amount:r.quote_cents==null?'':r.quote_cents/100}})))
 if(quote?.status==='Approved'&&r.status==='received'){
 it.append(btn(guest?'Mark quote shared':'Publish quote',async()=>{
 if(!confirm(guest?'Confirm this approved quote has been shared with the guest?':'Show '+money(total(quote))+' in the client portal?'))return
 await write(path,{...guest?{}:{quote_cents:total(quote)},status:'quoted'},true);await refresh()
 }))
 }
 if(!guest&&r.status==='quoted'){
 const url=location.origin+'/offer#'+r.id
 it.append(btn('Copy customer link',async()=>{await navigator.clipboard.writeText(url);warn('Customer link copied. Sign-in is required.')}))
 const recipient=typeof d.email==='string'&&/^[\w.+-]+@[\w.-]+$/.test(d.email)?d.email:''
 it.append(Object.assign(node('a','Draft offer email'),{href:'mailto:'+recipient+'?subject=Je%20METANOIA-offerte&body='+encodeURIComponent('Je offerte staat klaar. Log in om deze te bekijken en je keuze door te geven. '+url)}))
 }
 it.append(btn('Update',()=>dialog('Request status',()=>{
 field('Status',r.status,[r.status,...({received:['cancelled'],quoted:['accepted','cancelled'],accepted:['in_progress','completed'],in_progress:['completed']}[r.status]||[])])
 if(!guest)field('Deadline',r.deadline,null,'date')
 },async data=>{
 if(!guest&&data.Status==='quoted'&&r.status!=='quoted')throw Error('Publish an approved quote first.')
 if(data.Status!==r.status&&!confirm('Confirm customer status change to '+data.Status+'?'))throw Error('Cancelled')
 await write(path,{status:data.Status,...guest?{}:{deadline:data.Deadline||null}},true)
 })))
 if(['accepted','in_progress','completed'].includes(r.status)){
 if(!rows.some(x=>x.kind==='Project'&&x.fields.Request===r.id))it.append(btn('Start project',()=>editor('Project',{title:name,due:r.deadline,fields:{Client:name,Request:r.id}})))
 if(!guest)it.append(btn('Omo tracking',()=>dialog('Delivery journey',()=>{
 const j=d.journey||{}
 field('Delivery',j.type||'shipping',['shipping','pickup','meeting','digital'])
 field('Phase',String(j.step||0),['0','1','2','3'])
 field('Instructions',j.note,null,'textarea').maxLength=250
 },v=>db('rpc/studio_set_journey','POST',{request:r.id,delivery:v.Delivery,phase:Number(v.Phase),instructions:v.Instructions}))))
 }
 if(r.status==='completed'&&typeof d.email==='string'&&/^[\w.+-]+@[\w.-]+$/.test(d.email)){
 it.append(Object.assign(node('a','Draft review invite'),{href:'mailto:'+d.email+'?subject=METANOIA%20review&body='+encodeURIComponent('Thank you for choosing METANOIA! Would you share your experience with us?')}))
 }
 return it
}
function website(v){
 const tabs=bar()
 for(const k of Object.keys(web))tabs.append(btn(web[k]+' · '+site[k].length,()=>go(page,k),activeFilter===k?'primary':'secondary'))
 v.append(tabs)
 const k=activeFilter||'studio_requests',box=card()
 box.append(node('h3',web[k]))
 if(['studio_availability','studio_catalog','studio_content'].includes(k))box.append(btn('+ Add',()=>websiteEditor(k)))
 for(const r of site[k].slice().sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''))){
 if(r.kind==='gift-card')continue
 if(r.details){box.append(brief(k,r));continue}
 const it=line(r.title||r.display_name||r.service||r.user_id,[r.day,r.available===true?'Open':r.available===false?'Closed':'',r.published===true?'Published':r.published===false?'Private':'',r.stars&&r.stars+' / 5',r.story,r.locked?'Locked':''].filter(Boolean).join(' · '))
 if(k==='studio_reviews')it.append(btn(r.published?'Hide':'Publish',async()=>{
 if(!confirm('Change public review visibility?'))return
 await write(k+'?id=eq.'+r.id,{published:!r.published},true);await refresh()
 }))
 else if(k!=='studio_customers')it.append(btn('Edit',()=>websiteEditor(k,r)))
 else it.append(btn('Add to CRM',()=>editor('Client',{title:r.display_name,notes:r.user_id})))
 box.append(it)
 }
 if(!site[k].length)box.append(node('p','No entries.'))
 v.append(box)
}
function available(r){
 return Number(r.fields.Quantity)-rows.filter(x=>x.kind==='Project'&&x.fields.Material===r.id).reduce((n,x)=>n+Number(x.fields.Units||0),0)
}
function pipeline(v){
 const pending=['studio_guest_briefs','studio_requests'].flatMap(k=>site[k].filter(r=>['accepted','in_progress'].includes(r.status)&&!rows.some(x=>x.kind==='Project'&&x.fields.Request===r.id)).map(r=>[k,r]))
 if(!pending.length)return
 const c=card();c.append(node('h3','Ready for production'))
 for(const [k,r] of pending)c.append(brief(k,r))
 v.append(c)
}
function clipStudio(v){
 const box=card(),file=node('input'),video=node('video'),start=node('input'),end=node('input'),notice=node('p'),output=node('div')
 file.type='file';file.accept='video/*';video.controls=true;video.playsInline=true;video.width=320
 start.type=end.type='number';start.min=end.min=0;start.step=end.step=0.1
 let url,download,recorder,stream
 function clear(){
 if(recorder?.state==='recording')recorder.stop()
 stream?.getTracks().forEach(t=>t.stop())
 video.pause();if(url)URL.revokeObjectURL(url);if(download)URL.revokeObjectURL(download)
 }
 const observer=new MutationObserver(()=>{if(!box.isConnected){clear();observer.disconnect()}})
 observer.observe(v,{childList:true})
 file.onchange=()=>{
 clear();output.replaceChildren();if(!file.files[0])return
 url=URL.createObjectURL(file.files[0]);video.src=url;notice.textContent=''
 }
 video.onloadedmetadata=()=>{start.value=0;end.value=video.duration.toFixed(2)}
 video.onerror=()=>notice.textContent='Cannot read this format.'
 const exportBtn=btn('Export clip',async()=>{
 const from=Number(start.value),until=Number(end.value)
 if(!video.captureStream||!window.MediaRecorder){notice.textContent='Export requires a compatible desktop browser.';return}
 if(!video.duration||from<0||until<=from||until>video.duration+.01){notice.textContent='Check clip times.';return}
 video.pause();video.playbackRate=1
 if(video.currentTime!==from)await new Promise(resolve=>{video.onseeked=resolve;video.currentTime=from})
 stream=video.captureStream()
 const parts=[]
 recorder=new MediaRecorder(stream)
 return new Promise((resolve,reject)=>{
 recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
 recorder.onstop=()=>{
 video.controls=true;file.disabled=false
 stream.getTracks().forEach(t=>t.stop())
 if(!parts.length||!box.isConnected){notice.textContent='No clip recorded.';resolve();return}
 if(download)URL.revokeObjectURL(download)
 download=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType}))
 output.replaceChildren(Object.assign(node('a','Download clip'),{download:'metanoia.'+(recorder.mimeType.includes('mp4')?'mp4':'webm'),href:download}))
 notice.textContent='Check playback before sharing.';resolve()
 }
 video.ontimeupdate=()=>{if(video.currentTime>=until&&recorder.state==='recording'){video.pause();recorder.stop()}}
 video.onended=()=>{if(recorder.state==='recording')recorder.stop()}
 video.controls=false;file.disabled=true;notice.textContent='Recording in real time. Keep this tab open.'
 recorder.start();video.play().catch(e=>{clear();reject(e)})
 })
 })
 box.append(node('h3','Clip studio'),node('p','Local trim · approximate times in seconds. Your original stays on this device.'),file,video,node('p','Start'),start,node('p','End'),end,exportBtn,notice,output)
 v.append(box)
}

function attention(r){
 if(r.kind==='Stock')return r.status!=='Archived'&&available(r)<=Number(r.fields.Minimum)
 return r.due&&r.due<=today()&&!['Done','Paid','Cancelled','Completed','Declined','Delivered','Lost','Won','Resolved','Reached','Accepted','Published'].includes(r.status)
}
function dashboard(v){
 const urgent=rows.filter(attention),incoming=['studio_requests','studio_guest_briefs'].flatMap(k=>site[k].filter(r=>r.status==='received'&&r.kind!=='gift-card').map(r=>[k,r]))
 const sum=k=>rows.filter(r=>r.kind===k&&r.status==='Paid').reduce((s,r)=>s+cents(r.fields.Amount),0)
 const hero=node('div','','hero')
 hero.append(node('div','OMO / DAILY BRIEF','eyebrow'),node('h3',incoming.length?'Review your incoming briefs.':urgent.length?'A few things need your eye.':'Your desk is clear.'),btn(incoming.length?'Open inbox ↗':'Plan the week ↗',()=>incoming.length?go(systems[6],incoming[0][0]):go('Calendar')))
 const grid=node('div','','grid')
 for(const [title,count,p,k] of [['New requests',incoming.length,systems[6],incoming[0]?.[0]],['Needs attention',urgent.length,systems[0]],['Paid sales · ex VAT',money(sum('Invoice')),departments[4],'Invoice'],['Sales less costs · ex VAT',money(sum('Invoice')-sum('Expense')),departments[4]]]){
 const b=btn(title,()=>go(p,k),'card');b.append(node('span',String(count),'metric'));if(manager||title!=='New requests')grid.append(b)
 }
 v.append(hero,grid)
 const focus=card();focus.append(node('h3','Today & overdue'))
 for(const r of urgent)focus.append(row(r))
 for(const [k,r] of incoming)focus.append(brief(k,r))
 if(!urgent.length&&!incoming.length)focus.append(node('p','No open alerts.'))
 v.append(focus)
}
async function radar(v){
 const box=card();box.append(node('h3','Trend Radar'),node('p','Recent design videos · editorial sources, no popularity ranking','muted'));v.append(box)
 try{
 const run=epoch
 if(feed?.day!==today()){
 const sources=await db('hq_trend_feeds?select=source,feed,fetched_at')
 const dates=sources.map(row=>row.fetched_at).filter(Boolean).sort()
 const videos=sources.flatMap(row=>entries(row.feed||'',row.source)).sort((a,b)=>b.date.localeCompare(a.date))
 const result={videos,partial:dates.length!==2,updated:dates.at(-1)||null,stale:sources.filter(row=>!row.fetched_at||Date.now()-Date.parse(row.fetched_at)>26*3600000).map(row=>row.source)}
 if(run!==epoch)return
 feed={day:today(),...result}
 }
 if(feed.updated)box.append(node('p','Last successful sync · '+new Date(feed.updated).toLocaleString('en-GB',{timeZone:'Europe/Amsterdam'})+' Amsterdam','muted'))
 if(feed.stale.length)box.append(node('p','Showing the last available videos from '+feed.stale.join(', ')+'.','muted'))
 if(feed.partial)box.append(node('p','Some feeds are unavailable.'))
 for(const video of feed.videos){
 const it=line(video.source,video.date)
 it.firstChild.append(link(video.title,video.url))
 it.append(btn('Save idea',()=>editor('Trend',{title:video.title.slice(0,160),status:'Emerging Trends',fields:{URL:video.url,Published:video.date,Source:video.source}})));box.append(it)
 }
 if(!feed.videos.length)throw Error()
 }catch{feed=null;box.append(node('p','No videos loaded. Try again later.'))}
}
const deskHelp={
 'Overview':'Bekijk eerst open aanvragen, deadlines en voorraadmeldingen. Via een kaart open je de bijbehorende werkplek.',
 'OMO Control Room':'Omo verzamelt open acties. Prijzen en btw vul je zelf in. Een offerte verschijnt voor de klant nadat je haar goedkeurt en publiceert.',
 'Mission Control':'Plan taken, projecten en deadlines. Gebruik de zoekbalk om op klant of project te filteren.',
 'METANOIA Academy':'Bewaar een les of procedure met bronlink en houd je voortgang bij.',
 'Innovation Playground':'Bewaar een concept met doelgroep, bron en testresultaten. Werk een goedgekeurd idee uit in een campagne.',
 'METANOIA Global':'Leg per markt de regio, taal en valuta vast. Koppel commerciële kansen aan een markt.',
 'Founder’s Office':'Leg je besluiten en persoonlijke aantekeningen vast. Beide bevestigde HQ-accounts delen deze werkruimte.',
 'Website Control Center':'Open een aanvraag, vul prijs en btw in en keur de offerte goed. Na publicatie kun je de klantlink kopiëren. Een gast krijgt de offerte via jouw eigen bericht.',
 'Trend Radar':'Open de bronvideo en bewaar een idee. Met Plan remix maak je er een METANOIA-campagne van.',
 'Calendar':'De agenda groepeert items op de datum die je bij Due date invult.'
}
function playbook(v,sys){
 const c=card()
 if(sys===1){
 c.append(node('h3','Production schedule'))
 const projects=rows.filter(r=>r.kind==='Project'&&r.status!=='Delivered')
 for(const r of projects)c.append(row(r))
 if(!projects.length)c.append(node('p','Accepted orders appear here.','muted'))
 }else if(sys===2){
 c.append(node('h3','Studio lessons'))
 const lessons=[
 ['From brief to approved quote','Open Website Control Center, review the brief and confirm the deliverables. Set price and VAT, approve the draft, then publish.'],
 ['Choose order packaging','Use Operations → Packaging guide. Check product size, delivery method and presentation. Record the choice in a shipment.'],
 ['Build a campaign from a video','Open Trend Radar, watch the source and save your idea. Add a hook and a METANOIA remix, then choose Plan remix.']]
 for(const [title,notes] of lessons){const lesson=line(title,notes);const saved=rows.find(r=>r.kind==='Lesson'&&r.title===title)
 lesson.append(btn(saved?'Open lesson':'Start lesson',()=>editor('Lesson',saved||{title,notes,status:'Learning'})));c.append(lesson)}
 }else if(sys===3){
 c.append(node('h3','Creative experiments'))
 for(const r of rows.filter(r=>r.kind==='Concept'&&r.status==='Approved')){
 const idea=line(r.title,r.fields.Audience||'');idea.append(btn('Plan campaign',()=>editor('Campaign',{title:r.title,notes:r.notes,fields:{Presenter:'Omo'}})));c.append(idea)}
 if(c.childElementCount===1)c.append(node('p','Approve a concept to turn it into a campaign.','muted'))
 }else return
 v.append(c)
}
function draw(){
 const nav=$('nav'),v=$('view')
 nav.replaceChildren();v.replaceChildren()
 $('date').textContent='Studio / '+today();$('heading').textContent=page
 for(const [name,items] of [['Desk',['Overview','Calendar','Trend Radar']],['Departments',departments],['Systems',systems]]){
 nav.append(node('small',name.toUpperCase()))
 for(const item of items){
 const b=btn(item,()=>go(item),'');b.setAttribute('aria-current',String(item===page));nav.append(b)
 }
 }
 const help=node('details');help.append(node('summary','Uitleg in het Nederlands'),node('p',deskHelp[page]||'Maak een item aan met de knoppen hieronder. Via Edit wijzig je de gegevens. Sla je wijzigingen op met Save.'));v.append(help)
 if(page===systems[6])return manager?website(v):v.append(node('p','Sign in with the studio admin account to manage the customer website.','notice'))
 const dept=departments.indexOf(page),sys=systems.indexOf(page)
 const actions=bar()
 const types=dept>=0?Object.keys(definitions).filter(k=>definitions[k][0]===dept||k==='Task'):page==='Trend Radar'?['Trend']:sys>1?special[sys]:['Task','Project','Client','Quote']
 for(const k of types)actions.append(btn('+ '+k,()=>editor(k),k===types[0]?'primary':'secondary'))
 v.append(actions);playbook(v,sys)
 if(page==='Overview'||sys===0||page===departments[4])dashboard(v)
 if(sys===0||page==='Overview'||dept===5)pipeline(v)
 if(dept===1)clipStudio(v)
 if(dept===5){
 const guide=node('details','','card');guide.append(node('summary','Packaging guide'))
 for(const [name,use] of Object.entries(packaging))guide.append(line(name,use))
 v.append(guide)
 }
 if(page==='Trend Radar')radar(v)
 const c=card(),listBox=node('div'),query=node('input')
 query.type='search';query.placeholder='Search this view';query.value=search
 const selected=rows.filter(r=>dept>=0?r.kind==='Task'?r.department===page:definitions[r.kind]?.[0]===dept:page==='Calendar'?r.due:page==='Trend Radar'?r.kind==='Trend':sys>1?types.includes(r.kind):sys===0?attention(r):true)
 const filters=bar()
 for(const k of ['',...new Set(selected.map(r=>r.kind))])filters.append(btn(k||'All',()=>go(page,k),activeFilter===k?'primary':'secondary'))
 function render(){
 listBox.replaceChildren()
 const matches=selected.filter(r=>(!activeFilter||activeFilter===r.kind)&&JSON.stringify([r.title,r.notes,r.fields,r.status,r.due,r.kind]).toLowerCase().includes(search.toLowerCase()))
 let day=''
 for(const r of matches){
 if(page==='Calendar'&&day!==r.due){day=r.due;listBox.append(node('h3',day))}
 listBox.append(row(r))
 }
 if(!matches.length)listBox.append(node('p','No matching entries.','muted'))
 }
 query.oninput=()=>{search=query.value;render()}
 c.append(node('h3',page==='Calendar'?'Agenda':'Workspace'),query,filters,listBox);v.append(c);render()
}
setInterval(()=>{if(token&&page!==departments[1]&&!$('modal').open&&document.visibilityState==='visible'&&document.activeElement===document.body)refresh().catch(warn)},300000)
`
