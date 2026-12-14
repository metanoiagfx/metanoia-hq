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
async function videos(){
 const sources={'The Futur':'UC-b3c7kxa5vU-bnmaROgvog','Chris Do':'UCWqGiF72rubTwZLNoKT9Y1A'}
 const results=await Promise.all(Object.entries(sources).map(async ([name,id])=>{
   try{
    const r=await fetch('https://www.youtube.com/feeds/videos.xml?channel_id='+id,{signal:AbortSignal.timeout(6000),cf:{cacheEverything:true,cacheTtl:21600}})
    return r.ok?entries(await r.text(),name):[]
   }catch{return []}
 }))
 return JSON.stringify({partial:results.some(x=>!x.length),videos:results.flat().sort((a,b)=>b.date.localeCompare(a.date))})
}
async function member(request){
 const authorization=request.headers.get('Authorization')
 if(!authorization?.startsWith('Bearer '))return false
 try{
 const r=await fetch('https://dixbzyfakdbxzstdbroy.supabase.co/rest/v1/hq_members?select=active&active=eq.true&limit=1',{
 headers:{authorization,apikey:app.match(/key='(sb_publishable_[^']+)'/)[1]},redirect:'error',signal:AbortSignal.timeout(6000)})
 return r.ok&&(await r.json())[0]?.active===true
 }catch{return false}
}
export default {async fetch(request){
 const path=new URL(request.url).pathname
 if(request.method!=='GET')return new Response(null,{status:405})
 if(path==='/sources'&&!await member(request))return new Response(null,{status:401,headers:{'Cache-Control':'no-store'}})
 const pair=path==='/'?[html,'text/html']:path==='/app.js'?[app,'text/javascript']:path==='/sources'?[await videos(),'application/json']:null
 if(!pair)return new Response(null,{status:404})
 return new Response(pair[0],{headers:{
 'Content-Type':pair[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self' https://dixbzyfakdbxzstdbroy.supabase.co; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
 }})
}}
