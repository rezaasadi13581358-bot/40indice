import {createServer} from 'node:http'
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
import {verifyAccessToken} from './compiled/identity.server.mjs'
import {execute,contextOptions} from './service-opt.mjs'
const origin=process.env.NM_PUBLIC_ORIGIN||'http://localhost:3000',redirect=origin+'/auth/callback',clientId=process.env.NM_OIDC_CLIENT||'kh-we-local'
const cloud=process.env.NM_CLOUD==='1';if(cloud&&(!origin.startsWith('https://')||!process.env.NM_OIDC_CLIENT))throw Error('Cloud configuration required')
const random=()=>randomBytes(32).toString('base64url')
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
export async function startBff(pool,policy){
 const pending=new Map(),sessions=new Map()
 const cookie=(req,k)=>req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(k+'='))?.slice(k.length+1)
 const set=(k,v,age)=>k+'='+v+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(cloud?'; Secure':'')
 const server=createServer(async(req,res)=>{
 const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 const move=(url,c)=>{res.writeHead(303,{'Location':url,'Set-Cookie':c});res.end()}
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
 try{
 if(req.headers.host!==new URL(origin).host)return send(403,{error:'host'})
 for(const map of [pending,sessions])for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)
 const u=new URL(req.url,origin),sid=cookie(req,'nm_session'),s=sessions.get(sid)
 if(req.method==='GET'&&u.pathname==='/auth/login'){
 if(pending.size>=1000)return send(503,{error:'busy'})
 const key=random(),state=random(),verifier=random();pending.set(key,{state,verifier,until:Date.now()+180000})
 return move(policy.issuer+'/protocol/openid-connect/auth?'+new URLSearchParams({client_id:clientId,response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')}),[set('nm_pending',key,180)])
 }
 if(req.method==='GET'&&u.pathname==='/auth/callback'){
 const key=cookie(req,'nm_pending'),p=pending.get(key);pending.delete(key)
 if(!p||!equal(p.state,u.searchParams.get('state'))||!u.searchParams.get('code'))return send(403,{error:'callback'})
 const r=await fetch(policy.issuer+'/protocol/openid-connect/token',{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,redirect_uri:redirect,code:u.searchParams.get('code'),code_verifier:p.verifier})})
 if(!r.ok)return send(403,{error:'token'})
 const t=await r.json();verifyAccessToken(t.access_token,policy)
 if(sessions.size>=1000)return send(503,{error:'busy'})
 sessions.delete(sid);const next=random();sessions.set(next,{access:t.access_token,refresh:t.refresh_token,csrf:random(),until:Date.now()+180000,revision:0,busy:false})
 return move('/',[set('nm_pending','',0),set('nm_session',next,180)])
 }
 if(u.pathname==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<html><body>NM OPT 002 synthetic workspace</body></html>')}
 if(!s)return send(401,{error:'session'})
 let identity;try{identity=verifyAccessToken(s.access,policy)}catch{sessions.delete(sid);return send(401,{error:'session'})}
 if(req.method==='GET'&&u.pathname==='/api/context'){
 const options=await contextOptions(pool,policy,s.access)
 if(s.active&&!options.some(o=>o.id===s.active.id)){s.active=null;s.revision++}
 return send(200,{subject:identity.subject,csrf:s.csrf,revision:s.revision,active:s.active||null,options})
 }
 if(req.method!=='POST')return send(404,{error:'route'})
 if(req.headers.origin!==origin||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||!req.headers['content-type']?.startsWith('application/json'))return send(403,{error:'origin'})
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16000)return send(413,{error:'size'})}
 const body=JSON.parse(raw)
 if(!equal(s.csrf,body.csrf))return send(403,{error:'csrf'})
 if(sessions.get(sid)!==s||s.until<=Date.now())return send(401,{error:'session'})
 if(s.busy)return send(409,{error:'busy'})
 s.busy=true
 try{
 if(u.pathname==='/auth/logout'){
 sessions.delete(sid);res.setHeader('Set-Cookie',set('nm_session','',0))
 const r=await fetch(policy.issuer+'/protocol/openid-connect/logout',{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({client_id:clientId,refresh_token:s.refresh})})
 return send(r.ok?200:502,{closed:true})
 }
 if(body.revision!==s.revision)return send(409,{error:'context revision'})
 if(u.pathname==='/api/context'){
 const options=await contextOptions(pool,policy,s.access),active=options.find(o=>o.id===body.id)
 if(!active)return send(403,{error:'context'})
 s.active=active;s.revision++;return send(200,{active,revision:s.revision})
 }
 if(u.pathname==='/api/action'){
 if(!s.active||body.id!==s.active.id||!body.command||body.command.actorId!==s.active.actor||body.command.recordId!==s.active.resource)return send(403,{error:'context'})
 const result=await execute(pool,policy,s.access,s.active,body.command)
 return send(200,result)
 }
 return send(404,{error:'route'})
 }finally{s.busy=false}
 }catch(e){return send(e.message==='Conflict'?409:e.message==='Forbidden'?403:500,{error:e.message==='Conflict'?'Conflict':e.message==='Forbidden'?'Forbidden':'Internal'})}
 })
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(cloud?Number(process.env.PORT||10000):3000,cloud?'0.0.0.0':'127.0.0.1',resolve)})
 return server
}
