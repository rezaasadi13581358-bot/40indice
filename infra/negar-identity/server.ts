// Loopback-only synthetic OIDC sandbox. Not a production deployment.
import {createServer,type IncomingMessage,type ServerResponse} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {authorizeG08} from '../../src/lib/actor-registry/g08-contract.server'
import type {Actor as LocalActor} from '../../src/lib/kh-we/access'
import {ActivityContexts, type ContextSpec} from './contexts'
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
import {verifyAccessToken,authorizeSandbox,identityKey} from '../../src/lib/actor-registry/identity.server'
import {SandboxRegistry,actors,type Grant,type Representation} from '../../src/lib/actor-registry/sandbox'
const base='http://localhost:8080/realms/smart-territory', origin='http://localhost:3000', redirect=origin+'/auth/callback', client='kh-we-local'
const registry=new SandboxRegistry();actors.forEach(a=>registry.add(a))
const now=()=>Math.floor(Date.now()/1000), random=()=>randomBytes(32).toString('base64url')
const started=now()
const reps:Representation[]=[['farmer',1],['facilitator',2],['coop',3]].map(([actor,i])=>({id:'r'+i,actorId:String(actor),identity:identityKey(base,'00000000-0000-4000-8000-00000000000'+i),from:started-60,until:started+3600}))
const grants:Grant[]=reps.map(r=>({representationId:r.id,territory:'khomein',mission:'water',action:'read',resource:'farm',from:started-60,until:started+3600}))
const keys=await fetch(base+'/protocol/openid-connect/certs').then(r=>{if(!r.ok)throw Error('JWKS unavailable');return r.json()})
const policy={issuer:base,audience:'kh-api',clientId:client,keys:keys.keys}
type Pending={state:string;verifier:string;expires:number}
type Session={access:string;refresh:string;expires:number;csrf:string;context?:{id:string;revision:number};revision?:number}
// The existing synthetic grant is restricted to this specific read-only workspace.
const localActors:Record<string,LocalActor>={farmer:{id:'local-farmer',role:'farmer',active:true,scopes:['khomein']},facilitator:{id:'local-facilitator',role:'facilitator',active:true,scopes:['khomein']},coop:{id:'local-reviewer',role:'reviewer',active:true,scopes:['khomein']}}
const record={id:'farm',mission:'water',geographyId:'khomein',ownerId:'local-farmer',status:'draft' as const}
const deps={policy,registry,representations:reps,grants}
function workspace(access:string,actorId:string,territory:string,app:string){
 if(app!=='village'||!Object.hasOwn(localActors,actorId))return false
 const actor=localActors[actorId]
 return authorizeG08(access,deps,{actorId,territory,mission:'water',action:'read',resource:'farm'},actor,record,'read',{registryActorId:actorId,localActorId:actor.id})
}
const integrated=process.env.NM_GATEWAY==='1'
const dynamic=integrated&&process.env.NM_CONTEXT==='1'
const specs:ContextSpec[]=[
 {id:'farm-khomein',actor:'farmer',territory:'khomein',app:'village',mission:'water',resource:'farm',local:localActors.farmer,record},
 {id:'group-khomein',actor:'group',territory:'khomein',app:'collaboration',mission:'water',resource:'synthetic:group-khomein',local:{id:'local-group',role:'facilitator',active:true,scopes:['khomein']},record:{id:'synthetic:group-khomein',mission:'water',geographyId:'khomein',ownerId:'local-group',status:'draft'}},
 {id:'group-second',actor:'group',territory:'synthetic:zone-b',app:'collaboration',mission:'water',resource:'synthetic:group-second',local:{id:'local-group',role:'facilitator',active:true,scopes:['synthetic:zone-b']},record:{id:'synthetic:group-second',mission:'water',geographyId:'synthetic:zone-b',ownerId:'local-group',status:'draft'}},
 ...['facilitator','coop'].map(actor=>({id:actor+'-khomein',actor,territory:'khomein',app:'village',mission:'water',resource:'farm',local:localActors[actor],record}))
]
if(dynamic){
 reps.push({id:'r4',identity:reps[0].identity,actorId:'group',from:started-60,until:started+3600})
 for(const s of specs.filter(s=>s.actor==='group'))grants.push({representationId:'r4',territory:s.territory,mission:s.mission,resource:s.resource,action:'read',from:started-60,until:started+3600})
}
const contexts=new ActivityContexts(specs,deps)
const control=dynamic?process.env.NM_CONTROL_SECRET:undefined
if(dynamic&&(!control||control.length<32))throw Error('Missing isolated test control secret')
const root=resolve(process.cwd(),'dist-negar-sandbox')
const assets=new Map<string,{body:Buffer;type:string}>()
if(integrated){
 const types:Record<string,string>={js:'text/javascript',css:'text/css',woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf'}
 for(const name of readdirSync(resolve(root,'assets'))){
  const type=types[name.split('.').pop()||''];if(type&&/^[a-zA-Z0-9._-]+$/.test(name))assets.set('/assets/'+name,{body:readFileSync(resolve(root,'assets',name)),type})
 }
}
const pending=new Map<string,Pending>(),sessions=new Map<string,Session>()
const sweep=()=>{for(const [k,v] of pending)if(v.expires<=now())pending.delete(k);for(const [k,v] of sessions)if(v.expires<=now())sessions.delete(k)}
const cookie=(r:IncomingMessage,k:string)=>r.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(k+'='))?.slice(k.length+1)||''
const setCookie=(k:string,v:string,age:number)=>k+'='+v+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age
const equal=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
const json=(r:ServerResponse,status:number,v:unknown)=>{r.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});r.end(JSON.stringify(v))}
const move=(r:ServerResponse,url:string,c?:string[])=>{r.writeHead(303,{'Location':url,...(c?{'Set-Cookie':c}:{})});r.end()}
const html=(r:ServerResponse,s:string)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>نگار من — سندباکس هویت</title><body><h1>نگار من — سندباکس هویت</h1><p>فقط کاربران مصنوعی؛ بدون داده واقعی.</p>'+s+'</body></html>')}
async function token(form:URLSearchParams){const r=await fetch(base+'/protocol/openid-connect/token',{method:'POST',body:form});if(!r.ok)throw Error('Token exchange failed');return r.json()}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
 sweep()
 try{
 if(req.headers.host!=='localhost:3000')return json(res,403,{error:'Forbidden host'})
 const u=new URL(req.url||'/',origin),method=req.method
 const sid=cookie(req,'nm_session'),session=sessions.get(sid)
 let identity:ReturnType<typeof verifyAccessToken>|null=null
 if(session){try{identity=verifyAccessToken(session.access,policy)}catch{sessions.delete(sid)}}
 if(integrated&&method==='GET'&&assets.has(u.pathname)){
 const asset=assets.get(u.pathname)!;res.writeHead(200,{'Content-Type':asset.type});return res.end(asset.body)
 }
 if(integrated&&method==='GET'&&u.pathname==='/'){
 if(identity)res.setHeader('Referrer-Policy','same-origin')
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(readFileSync(resolve(root,'index.html')))
 }
 if(dynamic&&method==='POST'&&u.pathname==='/__test/revoke'){
 if(!control||!equal(req.headers.authorization||'','Bearer '+control)||req.headers.origin)return json(res,403,{error:'Forbidden'})
 if(u.searchParams.get('id')!=='group-second')return json(res,403,{error:'Forbidden'})
 const g=grants.find(g=>g.representationId==='r4'&&g.resource==='synthetic:group-second')
 if(!g)return json(res,404,{error:'Not found'})
 g.revoked=true
 return json(res,200,{synthetic:true,revoked:true})
 }
 if(dynamic&&u.pathname==='/api/context'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 if(method==='GET'){
  const active=session.context&&contexts.allows(session.access,session.context.id)?session.context:null
  if(!active&&session.context){delete session.context;session.revision=(session.revision||0)+1}
  return json(res,200,{synthetic:true,options:contexts.options(session.access),active,revision:session.revision||0})
 }
 if(method==='POST'){
  if(req.headers.origin!==origin||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return json(res,403,{error:'Forbidden origin'})
  let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)return json(res,413,{error:'Too large'})}
  if(sessions.get(sid)!==session||session.expires<=now())return json(res,401,{error:'Unauthorized'})
  const f=new URLSearchParams(body)
  if(!equal(f.get('csrf')||'',session.csrf))return json(res,403,{error:'Invalid CSRF'})
  if(f.get('revision')!==String(session.revision||0))return json(res,409,{error:'Stale context'})
  const id=f.get('id')||''
  if(!contexts.allows(session.access,id))return json(res,403,{error:'Forbidden'})
  session.revision=(session.revision||0)+1;session.context={id,revision:session.revision}
  return json(res,200,{synthetic:true,active:session.context})
 }
 return json(res,405,{error:'Method not allowed'})
 }
 if(dynamic&&u.pathname==='/api/context-resource'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 if(method!=='GET')return json(res,405,{error:'Method not allowed'})
 const active=session.context
 if(!active||u.searchParams.get('id')!==active.id||u.searchParams.get('revision')!==String(active.revision))return json(res,403,{error:'Inactive context'})
 const value=contexts.read(session.access,active.id)
 if(!value){delete session.context;session.revision=(session.revision||0)+1;return json(res,403,{error:'Revoked context'})}
 return json(res,200,value)
 }
 if(integrated&&method==='GET'&&u.pathname==='/api/workspace-session'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 if(dynamic)return json(res,200,{synthetic:true,options:contexts.options(session.access),csrf:session.csrf,contextMode:true})
 const options=Object.keys(localActors).filter(actor=>workspace(session.access,actor,'khomein','village')).map(actor=>({actor,territory:'khomein',app:'village'}))
 return json(res,200,{synthetic:true,options,csrf:session.csrf})
 }
 if(integrated&&method==='GET'&&u.pathname==='/api/workspace'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 const actor=u.searchParams.get('actor')||'',territory=u.searchParams.get('territory')||'',app=u.searchParams.get('app')||''
 if(dynamic||!workspace(session.access,actor,territory,app))return json(res,403,{error:'Forbidden'})
 return json(res,200,{synthetic:true,actor,territory,app,mission:'water',resource:'farm',action:'read'})
 }
 if(method==='GET'&&u.pathname==='/'){
 if(!identity||!session)return html(res,'<a href="/auth/login">ورود آزمایشی</a>')
 res.setHeader('Referrer-Policy','same-origin')
 return html(res,'<p>هویت تأیید شد؛ اختیار مستقل بررسی می‌شود.</p><a href="/api/me">میز کار آزمایشی</a><form method="post" action="/auth/logout"><input type="hidden" name="csrf" value="'+session.csrf+'"><button>خروج</button></form>')
 }
 if(method==='GET'&&u.pathname==='/auth/login'){
 if(pending.size>=1000)return json(res,503,{error:'Busy'})
 const key=random(),state=random(),verifier=random();pending.set(key,{state,verifier,expires:now()+180})
 const p=new URLSearchParams({client_id:client,response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
 return move(res,base+'/protocol/openid-connect/auth?'+p,[setCookie('nm_pending',key,180)])
 }
 if(method==='GET'&&u.pathname==='/auth/callback'){
 const key=cookie(req,'nm_pending'),p=pending.get(key);pending.delete(key)
 const state=u.searchParams.get('state')||'',code=u.searchParams.get('code')
 if(!p||p.expires<=now()||!equal(p.state,state)||!code)return json(res,403,{error:'Invalid callback'})
 const t=await token(new URLSearchParams({grant_type:'authorization_code',client_id:client,redirect_uri:redirect,code,code_verifier:p.verifier}))
 verifyAccessToken(t.access_token,policy);if(typeof t.refresh_token!=='string')throw Error('Missing refresh token')
 if(sessions.size>=1000)return json(res,503,{error:'Busy'})
 sessions.delete(sid);const next=random();sessions.set(next,{access:t.access_token,refresh:t.refresh_token,expires:now()+180,csrf:random()})
 return move(res,'/',[setCookie('nm_pending','',0),setCookie('nm_session',next,180)])
 }
 if(method==='GET'&&u.pathname==='/api/me'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 if(dynamic)return json(res,403,{error:'Use context resource'})
 const allowed=reps.filter(r=>r.identity===identityKey(identity!.issuer,identity!.subject)).filter(r=>authorizeSandbox(session.access,policy,registry,reps,grants,{actorId:r.actorId,territory:'khomein',mission:'water',action:'read',resource:'farm'})).map(r=>r.actorId)
 return json(res,200,{synthetic:true,actors:allowed})
 }
 if(method==='GET'&&u.pathname==='/api/authorize'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 const q={actorId:u.searchParams.get('actor')||'',territory:u.searchParams.get('territory')||'',mission:u.searchParams.get('mission')||'',action:u.searchParams.get('action')||'',resource:u.searchParams.get('resource')||''}
 if(dynamic)return json(res,403,{error:'Use context resource'})
 // Only a read-only synthetic authorization probe; never an operational action.
 const allowed=q.action==='read'&&authorizeSandbox(session.access,policy,registry,reps,grants,q)
 return json(res,allowed?200:403,{allowed})
 }
 if(method==='POST'&&u.pathname==='/auth/logout'){
 if(!identity||!session)return json(res,401,{error:'Unauthorized'})
 if(req.headers.origin!==origin)return json(res,403,{error:'Invalid origin'})
 if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return json(res,403,{error:'Invalid fetch site'})
 let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)return json(res,413,{error:'Too large'})}
 if(!equal(new URLSearchParams(body).get('csrf')||'',session.csrf))return json(res,403,{error:'Invalid CSRF'})
 if(sessions.get(sid)!==session)return json(res,401,{error:'Unauthorized'})
 sessions.delete(sid);res.setHeader('Set-Cookie',setCookie('nm_session','',0))
 try{
 const result=await fetch(base+'/protocol/openid-connect/logout',{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({client_id:client,refresh_token:session.refresh})})
 if(!result.ok)throw Error('Upstream logout failed')
 // The upstream refresh credential must no longer work; never log it.
 const check=await fetch(base+'/protocol/openid-connect/token',{method:'POST',signal:AbortSignal.timeout(10000),body:new URLSearchParams({grant_type:'refresh_token',client_id:client,refresh_token:session.refresh})})
 if(check.ok||check.status!==400||(await check.json()).error!=='invalid_grant')throw Error('Upstream revocation not confirmed')
 }catch{return json(res,502,{error:'Local session closed; upstream logout not confirmed'})}
 return move(res,'/')
 }
 return json(res,404,{error:'Not found'})
 }catch{return json(res,403,{error:'Request denied'})}
})
server.listen(3000,'127.0.0.1',()=>console.log('Synthetic identity sandbox ready'))
