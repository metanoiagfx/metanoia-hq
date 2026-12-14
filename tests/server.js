import worker from '../src/index.js'
import {createServer} from 'node:http'
createServer(async(req,res)=>{
 const r=await worker.fetch(new Request('http://localhost'+req.url,{method:req.method}))
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(8791,'127.0.0.1')
