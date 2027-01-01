import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import { encodeSse, sseHeartbeat } from './infra/hs-data/sse-frame'
export default defineConfig({
 plugins:[react(),{
  name:'hs-data-loopback-fixture',
  configureServer(server){
   if(process.env.HS_BROWSER_TEST!=='1'||server.config.server.host!=='127.0.0.1')throw Error('DISPOSABLE_TEST_ONLY')
   server.middlewares.use('/__hs/events',async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    let closed=false,timer:ReturnType<typeof setInterval>|undefined,busy=false
    const stop=()=>{closed=true;if(timer)clearInterval(timer)}
    res.on('close',stop)
    try{
     if(req.method!=='GET'||req.headers.host!=='127.0.0.1:4414'||req.headers.origin&&req.headers.origin!=='http://127.0.0.1:4414')throw Error('DENIED')
     const url=new URL(req.url??'/','http://127.0.0.1:4414')
     if(new Set(url.searchParams.keys()).size!==Array.from(url.searchParams.keys()).length)throw Error('INVALID_QUERY')
     const mod=await server.ssrLoadModule('/infra/hs-data/browser-gateway.ts')
     const input=Object.fromEntries(url.searchParams)
     const session=req.headers['x-hs-test-session']
     // Capture cursor before read, so events committed during the initial read are rechecked.
     let cursor=mod.browserEventCursor()
     let last=JSON.stringify(await mod.browserRead(session,input))
     if(closed)return
     res.statusCode=200;res.setHeader('Content-Type','text/event-stream; charset=utf-8')
     res.setHeader('X-Accel-Buffering','no');res.flushHeaders()
     const emit=(event:string,data:string)=>{if(!closed)res.write(encodeSse(event,data))}
     emit('snapshot',last)
     let ticks=0
     timer=setInterval(async()=>{
      if(closed||busy)return
      busy=true
      try{
       const next=mod.browserEventCursor()
       if(next!==cursor||++ticks>=5){
        const fresh=JSON.stringify(await mod.browserRead(session,input))
        cursor=next;ticks=0
        if(fresh!==last){last=fresh;emit('snapshot',fresh)}
       }
       if(!closed)res.write(sseHeartbeat())
      }catch(e){
       emit('denied',JSON.stringify({error:'UNAVAILABLE'}));stop();res.end()
      }finally{busy=false}
     },1000)
    }catch{
     stop();res.statusCode=403;res.end('Denied')
    }
   })
   server.middlewares.use('/__hs/read',async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8')
    res.setHeader('Cache-Control','no-store')
    try{
     if(req.method!=='GET'||req.headers.host!=='127.0.0.1:4414'||req.headers.origin&&req.headers.origin!=='http://127.0.0.1:4414')throw Error('DENIED')
     const url=new URL(req.url??'/','http://127.0.0.1:4414')
     if(new Set(url.searchParams.keys()).size!==Array.from(url.searchParams.keys()).length)throw Error('INVALID_QUERY')
     const mod=await server.ssrLoadModule('/infra/hs-data/browser-gateway.ts')
     const result=await mod.browserRead(req.headers['x-hs-test-session'],Object.fromEntries(url.searchParams))
     res.statusCode=200;res.end(JSON.stringify(result))
    }catch(e){
     const message=e instanceof Error?e.message:''
     res.statusCode=message==='DENIED'?403:message==='INVALID_QUERY'?400:503
     res.end(JSON.stringify({error:res.statusCode===403?'DENIED':res.statusCode===400?'INVALID_QUERY':'UNAVAILABLE'}))
    }
   })
  }
 }],
 server:{host:'127.0.0.1',port:4414,strictPort:true}
})
