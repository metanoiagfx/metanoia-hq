import {offerPage, customerOffer} from './offer.js'
import html from './shell.js'
import app from './app.js'
import {entries} from './videos.js'
export {entries}
export default {async fetch(request){
 const path=new URL(request.url).pathname
 if(request.method!=='GET')return new Response(null,{status:405})
 if(path==='/sources')return new Response(null,{status:401})
 const pair=path==='/offer'?[offerPage,'text/html']:path==='/offer.js'?['('+customerOffer.toString()+')('+JSON.stringify('https://dixbzyfakdbxzstdbroy.supabase.co')+','+JSON.stringify(app.match(/key='(sb_publishable_[^']+)'/)[1])+')','text/javascript']:path==='/'?[html,'text/html']:path==='/app.js'?[('const entries='+entries.toString()+';\n')+app,'text/javascript']:null
 if(!pair)return new Response(null,{status:404})
 return new Response(pair[0],{headers:{
 'Content-Type':pair[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self' https://dixbzyfakdbxzstdbroy.supabase.co; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
 }})
}}
