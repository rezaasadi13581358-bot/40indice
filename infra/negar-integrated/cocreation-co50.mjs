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
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:8})
// E2E and CO50 share the CI database. Isolate every CO50 fixture, including retries.
const prefix=`synthetic:003:co:co50:${randomUUID()}:`,workspace=prefix+'workspace',geo=prefix+'geo',mission=prefix+'mission'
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
 const users=[]
 for(let i=0;i<50;i+=5) users.push(...await Promise.all(Array.from({length:5},(_,j)=>login(i+j))))
 assert.equal(new Set(users.map(u=>u.identity.subject)).size,50)
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'synthetic',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query('INSERT INTO nm_registry.mission VALUES($1,true)',[mission])
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,$3,true,'{}')",[workspace,geo,mission])
 await admin.query('INSERT INTO nm_co.workspace(id) VALUES($1)',[workspace])
 for(const [i,u] of users.entries()){
 const ident=(await admin.query('SELECT id FROM nm_registry.identity WHERE issuer=$1 AND subject=$2',[u.identity.issuer,u.identity.subject])).rows[0].id
 await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actor(i)])
 await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[rep(i),ident,actor(i)])
 for(const action of ['read','edit'])await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,$6,now()-interval '1 hour',now()+interval '1 hour',NULL,$7,'synthetic:proof')",[rep(i)+':'+action,rep(i),geo,mission,workspace,action,actor(i)])
 }
 await Promise.all(users.map(refresh))
 const results=await Promise.allSettled(users.map((u,i)=>propose(u,'capability','propose',[],'CO50-'+i)))
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(results.filter(x=>x.status==='rejected'&&/409/.test(String(x.reason))).length,49)
 const ids=[]
 for(let i=0;i<50;i++){
 if(results[i].status==='fulfilled'){ids.push(results[i].value.id);continue}
 await refresh(users[i]);ids.push((await propose(users[i],'capability','propose',[],'CO50-'+i)).id)
 }
 assert.equal(new Set(ids).size,50)
 await refresh(users[0]);const critique=await propose(users[0],'fabric','critique',[ids[1]],'CO50 critique')
 await refresh(users[1]);const combined=await propose(users[1],'organization','combine',[ids[0],critique.id],'CO50 combine')
 assert.equal(combined.revision,52)
 await users[49].context.close();const recovered=await login(49);await refresh(recovered)
 await recovered.page.getByRole('button',{name:'چرخش راست'}).click()
 assert.equal(await recovered.page.locator('canvas').count(),1)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(49)+':edit'])
 await assert.rejects(propose(recovered,'role','propose',[],'denied'),/403/)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(49)+':read'])
 await assert.rejects(refresh(recovered),/403/)
 const db=await admin.query('SELECT (SELECT count(*)::int FROM nm_co.proposal WHERE workspace_id=$1) proposals,(SELECT count(*)::int FROM nm_co.lineage WHERE workspace_id=$1) edges,(SELECT count(*)::int FROM nm_co.evidence WHERE workspace_id=$1) evidence',[workspace])
 assert.deepEqual(db.rows[0],{proposals:52,edges:3,evidence:52})
 console.log('KB08-CO50: 50 independent browser identities, 49 conflicts recovered, 52 proposals and evidence, 3 lineage edges, relogin, rotation, revocation PASS')
}finally{await browser.close();await new Promise(r=>server.close(r));await pool.end();await admin.end()}
