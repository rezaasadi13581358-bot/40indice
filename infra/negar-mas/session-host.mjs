import {randomBytes,createHash,randomUUID} from 'node:crypto'
import {verifyAccessToken} from './compiled/identity.server.mjs'
import {readGraph,appendProposal} from './cocreation.mjs'
import {agents,createAgent} from './mas/agent-contract.mjs'
const nonce=()=>randomBytes(32).toString('base64url')
const cookie=(req,key)=>String(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1)
const setCookie=(res,key,value,age)=>res.setHeader('Set-Cookie',key+'='+value+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age)
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
const go=(res,path)=>{res.writeHead(303,{Location:path});res.end()}
async function body(req){let size=0;const chunks=[];if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Error('Invalid content type');for await(const x of req){size+=x.length;if(size>16384)throw Error('Invalid size');chunks.push(x)}return JSON.parse(Buffer.concat(chunks).toString())}
export function sessionHost({pool,policy,workspace,resolveActor,assets,registry,provider=null}){
 // HTTP cookies are permissible ONLY on disposable loopback. Never deploy this host.
 if(process.env.PGHOST!=='localhost'||process.env.PGDATABASE!=='nm_core_test'||!workspace.startsWith('synthetic:003:co:'))throw Error('Sandbox only')
 const origin='http://localhost:3000',redirect=origin+'/auth/callback',pending=new Map(),sessions=new Map()
 return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'")
 try{
 if(req.headers.host!=='localhost:3000')return send(res,400,{error:'Invalid host'})
 const u=new URL(req.url,origin),now=Date.now()
 for(const [k,v] of pending)if(v.until<now)pending.delete(k)
 for(const [k,v] of sessions)if(v.until<now)sessions.delete(k)
 if(req.method==='GET'&&u.pathname==='/auth/login'){
 if(pending.size>=100)return send(res,429,{error:'Busy'})
 const state=nonce(),verifier=nonce();pending.set(state,{verifier,until:now+300000})
 setCookie(res,'nm_state',state,300)
 return go(res,policy.issuer+'/protocol/openid-connect/auth?'+new URLSearchParams({client_id:policy.clientId,response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url'),prompt:'login'}))
 }
 if(req.method==='GET'&&u.pathname==='/auth/callback'){
 const state=u.searchParams.get('state'),p=pending.get(state)
 if(!p||cookie(req,'nm_state')!==state||!u.searchParams.get('code'))return send(res,401,{error:'Invalid state'})
 pending.delete(state)
 const response=await fetch(policy.issuer+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:policy.clientId,redirect_uri:redirect,code:u.searchParams.get('code'),code_verifier:p.verifier}),signal:AbortSignal.timeout(10000)})
 if(!response.ok)return send(res,401,{error:'Login failed'})
 const token=(await response.json()).access_token,identity=verifyAccessToken(token,policy),actor=await resolveActor(identity)
 if(!actor)return send(res,403,{error:'Forbidden'})
 if(sessions.size>=100)return send(res,429,{error:'Busy'})
 sessions.delete(cookie(req,'nm_session'))
 const id=nonce();sessions.set(id,{token,actor,until:now+600000})
 setCookie(res,'nm_session',id,600);return go(res,'/')
 }
 if(req.method==='GET'&&assets[u.pathname]){const a=assets[u.pathname];res.writeHead(200,{'Content-Type':a.type});return res.end(a.data)}
 if(!u.pathname.startsWith('/api/'))return send(res,404,{error:'Not found'})
 const sid=cookie(req,'nm_session'),s=sessions.get(sid)
 if(!s)return send(res,401,{error:'Unauthorized'})
 verifyAccessToken(s.token,policy)
 if(req.method==='POST'&&req.headers.origin!==origin)return send(res,403,{error:'Origin denied'})
 if(req.method==='POST'&&u.pathname==='/api/mas/logout'){sessions.delete(sid);setCookie(res,'nm_session','',0);return send(res,200,{ok:true})}
 const query={workspace,actor:s.actor}
 if(req.method==='GET'&&u.pathname==='/api/mas/session')return send(res,200,{actor:s.actor,provider:provider?'fixture':'unavailable'})
 if(req.method==='GET'&&u.pathname==='/api/mas/graph')return send(res,200,await readGraph(pool,policy,s.token,{...query,limit:200,after:Number(u.searchParams.get('after')??0)}))
 if(req.method==='POST'&&u.pathname==='/api/mas/proposal'){
 const b=await body(req)
 if(typeof b.text!=='string'||!b.text.trim()||b.text.length>4000||!registry.streams.some(x=>x.nodes.some(n=>n.id===b.node)))throw Error('Invalid proposal')
 // Actor and workspace always derived server-side; no authority from client.
 const result=await appendProposal(pool,policy,s.token,{...query,id:b.id,expectedRevision:b.revision,mode:'append-only',kind:'capability',operation:b.operation,parents:b.parents,body:{title:b.text,node:b.node}})
 return send(res,result.replayed?200:201,result)
 }
 if(req.method==='POST'&&u.pathname==='/api/mas/ask'){
 const b=await body(req),node=registry.streams.flatMap(x=>x.nodes).find(n=>n.id===b.node)
 if(!node||typeof b.question!=='string'||!b.question.trim()||b.question.length>2000)throw Error('Invalid question')
 await readGraph(pool,policy,s.token,{...query,limit:1})
 if(!provider)return send(res,503,{error:'Model unavailable'})
 const task={id:randomUUID(),question:b.question,evidence:[{id:node.id,text:JSON.stringify(node)}],messages:[]}
 const runtime=agents.map(a=>createAgent(a,provider))
 const first=await runtime[0].run(task)
 const pair=await Promise.allSettled(runtime.slice(1).map(a=>a.run({...task,messages:[first]})))
 return send(res,200,{mode:'fixture',drafts:[first,...pair.map((p,i)=>p.status==='fulfilled'?p.value:{from:runtime[i+1].id,error:'agent failed'})]})
 }
 return send(res,404,{error:'Not found'})
 }catch(e){const m=e.message??'';return send(res,m==='Forbidden'?403:m==='Unauthorized'?401:m==='Conflict'?409:/^Invalid |JSON/.test(m)?400:500,{error:m==='Forbidden'?'Forbidden':m==='Unauthorized'?'Unauthorized':m==='Conflict'?'Conflict':'Request failed'})}
 }
}
