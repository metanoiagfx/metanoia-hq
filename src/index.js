import html from './shell.js'
import app from './app.js'
export function entries(xml,source){
  return xml.split('<entry>').slice(1,9).flatMap(e=>{
    const id=e.match(/<yt:videoId>([\w-]{11})</)?.[1]
    const date=e.match(/<published>(\d{4}-\d\d-\d\d)T/)?.[1]
    const title=e.match(/<title>([^<]+)</)?.[1]?.replaceAll('&amp;','&')
    return id&&date&&title?[{title,date,source,url:'https://www.youtube.com/watch?v='+id}]:[]
  })
}
async function sources(request){
 const authorization=request.headers.get('Authorization')
 const deny=()=>new Response(null,{status:401,headers:{'Cache-Control':'no-store'}})
 if(!authorization?.startsWith('Bearer '))return deny()
 try{
 const r=await fetch('https://dixbzyfakdbxzstdbroy.supabase.co/rest/v1/hq_trend_feeds?select=source,feed,fetched_at',{
 headers:{authorization,apikey:app.match(/key='(sb_publishable_[^']+)'/)[1]},redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!r.ok)return deny()
 const rows=await r.json()
 if(!rows.length)return deny()
 const videos=rows.flatMap(row=>entries(row.feed||'',row.source)).sort((a,b)=>b.date.localeCompare(a.date))
 const dates=rows.map(row=>row.fetched_at).filter(Boolean).sort()
 return Response.json({videos,partial:dates.length!==2,updated:dates[0]||null},{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }catch{return new Response(null,{status:503})}
}
export default {async fetch(request){
 const path=new URL(request.url).pathname
 if(request.method!=='GET')return new Response(null,{status:405})
 if(path==='/sources')return sources(request)
 const pair=path==='/'?[html,'text/html']:path==='/app.js'?[app,'text/javascript']:null
 if(!pair)return new Response(null,{status:404})
 return new Response(pair[0],{headers:{
 'Content-Type':pair[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self' https://dixbzyfakdbxzstdbroy.supabase.co; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
 }})
}}
