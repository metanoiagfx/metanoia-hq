import test from 'node:test'
import assert from 'node:assert/strict'
import worker,{entries} from '../src/index.js'
test('private shell, CSP and script',async()=>{
 const get=path=>worker.fetch(new Request('https://localhost'+path))
 const res=await get('/')
 assert.equal(res.headers.get('Cache-Control'),'no-store')
 assert.match(res.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/)
 assert.match(await res.text(),/id="hq" hidden|hidden id="hq"/)
 const js=await (await get('/app.js')).text()
 new Function(js)
 assert.doesNotMatch(js,/sb_secret_|service_role/)
 assert.equal((await get('/private')).status,404)
})
test('video attribution and malformed entries',()=>{
 const videos=entries('<entry><title>Design</title><published>2026-01-02T00:00</published><yt:videoId>0123456789A</yt:videoId></entry><entry></entry>','Source')
 assert.deepEqual(videos,[{title:'Design',date:'2026-01-02',url:'https://www.youtube.com/watch?v=0123456789A',source:'Source'}])
})
test('source feed requires a valid HQ session',async()=>{
 const r=await worker.fetch(new Request('https://localhost/sources'))
 assert.equal(r.status,401)
})
test('private feed uses approved database rows and rejects empty results',async t=>{
 const req=new Request('https://localhost/sources',{headers:{authorization:'Bearer fixture'}})
 const rows=[]
 t.mock.method(globalThis,'fetch',async(url,params)=>{
  assert.equal(params.headers.authorization,'Bearer fixture')
  assert.match(params.headers.apikey,/^sb_publishable_/)
  return Response.json(rows)
 })
 assert.equal((await worker.fetch(req)).status,401)
 rows.push({source:'Example',fetched_at:'2026-01-03',feed:'<entry><title>Studio</title><published>2026-01-02T00:00</published><yt:videoId>0123456789A</yt:videoId></entry>'})
 const response=await worker.fetch(req)
 assert.equal(response.status,200)
 assert.equal((await response.json()).videos.length,1)
})
