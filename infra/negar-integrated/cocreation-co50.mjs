import assert from 'node:assert/strict'
import {randomBytes,createHash,randomUUID} from 'node:crypto'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import pg from 'pg'
import {verifyAccessToken} from './compiled/identity.server.mjs'
import {graphHandler} from './cocreation-http.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const issuer='http://localhost:8080/realms/smart-territory',clientId='kh-we-local',redirect='http://localhost:3000/auth/callback'
const policy={issuer,audience:'kh-api',clientId,keys:(await fetch(issuer+'/protocol/openid-connect/certs').then(r=>r.json())).keys}
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:55})
const prefix='synthetic:003:co:co50:',workspace=prefix+'workspace',geo=prefix+'geo',mission=prefix+'mission'
const actor=i=>prefix+'actor-'+i,rep=i=>prefix+'rep-'+i
const pending=new Set(),handler=graphHandler(pool,policy)
const view=await readFile(new URL('./cocreation-view.mjs',import.meta.url))
const server=createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost:3000')
 if(u.pathname.startsWith('/api/co/'))return void handler(req,res)
 res.setHeader('Cache-Control','no-store')
 if(u.pathname==='/auth/callback'&&req.method==='GET'&&u.searchParams.get('code')&&pending.delete(u.searchParams.get('state'))){res.end('Sandbox callback accepted');return}
 if(u.pathname==='/view.mjs'){res.setHeader('Content-Type','text/javascript');res.end(view);return}
 if(u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="fa"><meta charset="utf-8"><title>KB08 sandbox</title><main id="root"></main></html>');return}
 res.writeHead(404);res.end()
})
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3000,'127.0.0.1',resolve)})
const browser=await chromium.launch({headless:true})
async function login(i){
 const context=await browser.newContext(),page=await context.newPage()
 const verifier=randomBytes(32).toString('base64url'),state=randomBytes(32).toString('base64url')
 pending.add(state)
 const q=new URLSearchParams({client_id:clientId,response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
 await page.goto(issuer+'/protocol/openid-connect/auth?'+q)
 await page.locator('#username').fill('nm003-'+i);await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await Promise.all([page.waitForURL(redirect+'?**'),page.locator('#kc-login').click()])
 assert.equal(await page.locator('body').innerText(),'Sandbox callback accepted')
 const params=new URL(page.url()).searchParams;assert.equal(params.get('state'),state)
 const response=await fetch(issuer+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,redirect_uri:redirect,code:params.get('code'),code_verifier:verifier})})
 assert.equal(response.status,200)
 const token=(await response.json()).access_token,identity=verifyAccessToken(token,policy)
 await page.goto('http://localhost:3000/')
 await page.evaluate(async({workspace,actor,token})=>{const {mountCocreation}=await import('/view.mjs');window.co=mountCocreation(document.querySelector('#root'),{workspace,actor,getToken:async()=>token})},{workspace,actor:actor(i),token})
 return {context,page,identity,token}
}
const propose=(u,kind,operation,parents,title)=>u.page.evaluate(x=>window.co.propose(x),{kind,operation,parents,body:{title}})
const refresh=u=>u.page.evaluate(()=>window.co.refresh())
try{
 // Test identities are separate real Keycloak sessions, not human field participants.
 const users=[]
 for(let i=0;i<50;i+=5)users.push(...await Promise.all(Array.from({length:5},(_,j)=>login(i+j))))
 assert.equal(new Set(users.map(u=>u.identity.subject)).size,50)
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'synthetic',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query('INSERT INTO nm_registry.mission VALUES($1,true)',[mission])
 const fast=prefix+'append-only'
 const spaces=users.map((_,i)=>prefix+'private-'+i)
 for(const w of [workspace,fast,...spaces]){
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,$3,true,'{}')",[w,geo,mission])
 await admin.query('INSERT INTO nm_co.workspace(id) VALUES($1)',[w])
 }
 for(const [i,u] of users.entries()){
 const ident=(await admin.query('SELECT id FROM nm_registry.identity WHERE issuer=$1 AND subject=$2',[u.identity.issuer,u.identity.subject])).rows[0].id
 await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actor(i)])
 await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[rep(i),ident,actor(i)])
 for(const w of [workspace,fast,spaces[i]])for(const action of ['read','edit'])await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,$6,now()-interval '1 hour',now()+interval '1 hour',NULL,$7,'synthetic:proof')",[rep(i)+':'+w+':'+action,rep(i),geo,mission,w,action,actor(i)])
 }
 async function write(i,w,revision,id,operation='propose',parents=[],mode='strict'){
 const start=performance.now()
 const response=await fetch('http://localhost:3000/api/co/proposal',{method:'POST',headers:{Authorization:'Bearer '+users[i].token,'Content-Type':'application/json'},body:JSON.stringify({workspace:w,actor:actor(i),id,kind:'capability',operation,parents,expectedRevision:revision,mode,body:{title:'synthetic:co50:'+i}})})
 const result=await response.json()
 return {status:response.status,result,ms:performance.now()-start}
 }
 async function graph(i,w){
 const response=await fetch('http://localhost:3000/api/co/graph?'+new URLSearchParams({workspace:w,actor:actor(i)}),{headers:{Authorization:'Bearer '+users[i].token}})
 return {status:response.status,body:await response.json()}
 }
 const start=performance.now()
 const separate=await Promise.all(users.map((_,i)=>write(i,spaces[i],0,randomUUID())))
 assert.equal(separate.filter(x=>x.status===201).length,50)
 const times=separate.map(x=>x.ms).sort((a,b)=>a-b)
 console.log('CO50-INDEPENDENT: 50/50 commits; elapsed_ms='+Math.round(performance.now()-start)+' p95_ms='+Math.round(times[47]))
 assert.equal((await graph(0,spaces[1])).status,403)
 const ids=users.map(()=>randomUUID())
 let collisions=0
 // Bounded optimistic retry; do not overwrite another participant's contribution.
 async function append(i,id,operation='propose',parents=[]){
 for(let attempt=0;attempt<100;attempt++){
 const g=await graph(i,workspace);assert.equal(g.status,200)
 const x=await write(i,workspace,g.body.revision,id,operation,parents)
 if(x.status===201||x.status===200)return x.result
 assert.equal(x.status,409);collisions++
 }
 throw Error('Retry budget exhausted')
 }
 const sharedStart=performance.now()
 const shared=await Promise.all(ids.map((id,i)=>append(i,id)))
 assert.equal(new Set(shared.map(x=>x.revision)).size,50)
 const critiques=users.map(()=>randomUUID())
 await Promise.all(critiques.map((id,i)=>append(i,id,'critique',[ids[(i+1)%50]])))
 const combined=await append(0,randomUUID(),'combine',[ids[0],critiques[1]])
 assert.equal(combined.revision,101)
 const counts=(await admin.query('SELECT (SELECT count(*)::int FROM nm_co.proposal WHERE workspace_id=$1) proposals,(SELECT count(*)::int FROM nm_co.lineage WHERE workspace_id=$1) edges,(SELECT count(*)::int FROM nm_co.evidence WHERE workspace_id=$1) evidence',[workspace])).rows[0]
 assert.deepEqual(counts,{proposals:101,edges:52,evidence:101})
 console.log('CO50-SHARED: 50 proposals + 50 cross-critiques + 1 combination; 52 lineage edges; 101 evidence; conflicts='+collisions+' elapsed_ms='+Math.round(performance.now()-sharedStart))
 // Same workload, same users and database, separate fresh workspace, no client retry.
 const fastStart=performance.now(),fastIds=users.map(()=>randomUUID())
 const first=await Promise.all(fastIds.map((id,i)=>write(i,fast,0,id,'propose',[],'append-only')))
 assert.ok(first.every(x=>x.status===201))
 const fastCritiques=users.map(()=>randomUUID())
 const second=await Promise.all(fastCritiques.map((id,i)=>write(i,fast,50,id,'critique',[fastIds[(i+1)%50]],'append-only')))
 assert.ok(second.every(x=>x.status===201))
 const combinedId=randomUUID(),third=await write(0,fast,100,combinedId,'combine',[fastIds[0],fastCritiques[1]],'append-only')
 assert.equal(third.status,201);assert.equal(third.result.revision,101)
 const fastMs=Math.round(performance.now()-fastStart)
 const fastCounts=(await admin.query('SELECT (SELECT count(*)::int FROM nm_co.proposal WHERE workspace_id=$1) proposals,(SELECT count(*)::int FROM nm_co.lineage WHERE workspace_id=$1) edges,(SELECT count(*)::int FROM nm_co.evidence WHERE workspace_id=$1) evidence',[fast])).rows[0]
 assert.deepEqual(fastCounts,counts)
 const replay=await write(0,fast,100,combinedId,'combine',[fastIds[0],fastCritiques[1]],'append-only')
 assert.equal(replay.status,200);assert.equal(replay.result.replayed,true)
 assert.equal((await write(0,fast,102,randomUUID(),'propose',[],'append-only')).status,409)
 assert.equal((await write(0,fast,101,randomUUID(),'critique',[ids[0]],'append-only')).status,400)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(1)+':'+fast+':read'])
 assert.equal((await write(1,fast,101,randomUUID(),'critique',[fastIds[0]],'append-only')).status,403)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(1)+':'+fast+':edit'])
 assert.equal((await write(1,fast,101,randomUUID(),'propose',[],'append-only')).status,403)
 assert.equal((await admin.query('SELECT revision FROM nm_co.workspace WHERE id=$1',[fast])).rows[0].revision,101)
 console.log('CO50-APPEND: 101/101 contributions; 52 lineage; 101 evidence; workload conflicts=0; elapsed_ms='+fastMs+'; replay, future revision, foreign parent, read/edit revocation PASS')
 await users[1].context.close()
 const recovered=await login(1);await refresh(recovered)
 assert.match(await recovered.page.locator('#root p').first().innerText(),/101 پیشنهاد/)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(1)+':'+workspace+':edit'])
 assert.equal((await write(1,workspace,101,randomUUID())).status,403)
 console.log('CO50-RECOVERY: fresh browser login recovered 101 proposals; revoked edit denied PASS')
}finally{await browser.close();await new Promise(r=>server.close(r));await pool.end();await admin.end()}
