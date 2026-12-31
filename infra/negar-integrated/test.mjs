import assert from 'node:assert/strict'
import {randomUUID,randomBytes,createHash} from 'node:crypto'
import pg from 'pg'
import {chromium} from 'playwright'
import {verifyAccessToken,identityKey} from './compiled/identity.server.mjs'
import {execute} from './service.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const issuer='http://localhost:8080/realms/smart-territory',clientId='kh-we-local',redirect='http://localhost:3000/auth/callback'
const policy={issuer,audience:'kh-api',clientId,keys:(await fetch(issuer+'/protocol/openid-connect/certs').then(r=>r.json())).keys}
const admin=new pg.Pool({max:4}),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:55})
const prefix='synthetic:003:',geo='synthetic:kh-we:khomein',mission=prefix+'water',recordId=prefix+'record'
const browser=await chromium.launch({headless:true})
const identityId=i=>prefix+'identity-'+i,actorId=i=>prefix+'actor-'+i,repId=i=>prefix+'rep-'+i
const localId=i=>prefix+'local-'+i
const context=i=>({id:prefix+'context-'+i,actor:actorId(i),resource:recordId,territory:geo,mission:'water'})
const cmd=(i,kind,rev)=>({actorId:actorId(i),recordId,kind,requestId:randomUUID(),expectedRevision:rev,...(kind==='edit'?{plan:{synthetic:true,version:'kh-we-water-income-v1',intervention:'cooperative-marketing',sourceRef:'synthetic:nm003',baseline:{netIncomeRialsPerSeason:100000000,netWaterDepletionM3PerSeason:1000},projected:{netIncomeRialsPerSeason:110000000,netWaterDepletionM3PerSeason:950}}}:{})})
async function login(i){
 const ctx=await browser.newContext()
 try{
 const page=await ctx.newPage(), verifier=randomBytes(32).toString('base64url'),state=randomBytes(32).toString('base64url')
 const p=new URLSearchParams({client_id:clientId,response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
 await page.route(redirect+'?**',route=>route.fulfill({status:200,body:'sandbox callback'}))
 await page.goto(issuer+'/protocol/openid-connect/auth?'+p)
 await page.locator('#username').fill('nm003-'+i);await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await Promise.all([page.waitForURL(redirect+'?**'),page.locator('#kc-login').click()])
 const q=new URL(page.url()).searchParams;assert.equal(q.get('state'),state);assert.ok(q.get('code'))
 const response=await fetch(issuer+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,redirect_uri:redirect,code:q.get('code'),code_verifier:verifier})})
 assert.equal(response.status,200);const token=(await response.json()).access_token
 return {token,identity:verifyAccessToken(token,policy)}
 }finally{await ctx.close()}
}
try{
 const users=[]
 // Batch browser authentication to avoid exhausting CI memory.
 for(let i=0;i<50;i+=5)users.push(...await Promise.all(Array.from({length:5},(_,j)=>login(i+j))))
 assert.equal(new Set(users.map(u=>u.identity.subject)).size,50)
 console.log('NM003: 50 independent Keycloak authorization-code/PKCE identities verified')
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'synthetic',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query("INSERT INTO nm_registry.mission VALUES('water',true) ON CONFLICT DO NOTHING")
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,'water',true,'{\"synthetic\":true}')",[recordId,geo])
 for(let i=0;i<50;i++){
  const u=users[i].identity,role=i===0?'farmer':i===1?'reviewer':'facilitator'
  await admin.query('INSERT INTO nm_registry.identity VALUES($1,$2,$3,true)',[identityId(i),u.issuer,u.subject])
  await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actorId(i)])
  await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[repId(i),identityId(i),actorId(i)])
  await admin.query('INSERT INTO nm_tx.binding VALUES($1,$2,$3,$4)',[repId(i),localId(i),role,geo])
  const actions=i===0?['read','edit','submit','simulate']:i===1?['read','review','approve','reject']:['read','edit']
  for(const action of actions)await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,'water',$4,$5,now()-interval '1 hour',now()+interval '1 hour',NULL,$6,'synthetic:proof')",[repId(i)+':'+action,repId(i),geo,recordId,action,actorId(0)])
 }
 const initial={submission:{id:recordId,ownerId:localId(0),geographyId:geo,mission:'water',status:'draft',requestId:randomUUID(),revision:1,payload:{retained:true}},origin:{identityKey:identityKey(users[0].identity.issuer,users[0].identity.subject),registryActorId:actorId(0),localActorId:localId(0)},transitions:[]}
 await admin.query('INSERT INTO nm_tx.state VALUES($1,1,$2)',[recordId,JSON.stringify(initial)])
 const role=(await pool.query('SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];assert.equal(role.rolsuper,false);assert.equal(role.rolbypassrls,false)
 const run=(i,c,h)=>execute(pool,policy,users[i].token,context(i),c,h)
 const snap=async()=> (await admin.query('SELECT revision,snapshot,(SELECT count(*)::int FROM nm_tx.evidence) AS evidence,(SELECT count(*)::int FROM nm_tx.receipt) AS receipts FROM nm_tx.state WHERE id=$1',[recordId])).rows[0]
 await assert.rejects(run(0,cmd(2,'edit',1)),/Forbidden/)
 await assert.rejects(run(0,cmd(0,'edit',1),()=>{throw Error('fault')}),/fault/)
 assert.equal((await snap()).revision,1);assert.equal((await snap()).evidence,0);assert.equal((await snap()).receipts,0)
 const requests=users.map((_,i)=>cmd(i,i===1?'approve':'edit',1))
 const race=await Promise.allSettled(requests.map((c,i)=>run(i,c)))
 const winners=race.flatMap((r,i)=>r.status==='fulfilled'?[i]:[])
 assert.equal(winners.length,1);assert.equal((await snap()).revision,2);assert.equal((await snap()).evidence,1)
 assert.equal(race.filter(r=>r.status==='rejected').length,49)
 const w=winners[0];assert.equal((await run(w,requests[w])).replayed,true)
 console.log('NM003: 50 independent identities submitted concurrently, 1 commit / 49 denied or conflicting, replay adds no evidence')
 // Revoke first while the shared lock is held, then ensure action cannot pass after commit.
 const revoker=await admin.connect()
 try{
 await revoker.query('BEGIN');await revoker.query("UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1",[repId(2)+':edit'])
 const attempt=run(2,cmd(2,'edit',2)).then(()=>false,e=>/Forbidden/.test(String(e)))
 await new Promise(r=>setTimeout(r,100));await revoker.query('COMMIT');assert.equal(await attempt,true)
 }finally{revoker.release()}
 // Action wins lock first: revocation waits until commit, then retry is denied.
 let enter,release;const entered=new Promise(r=>enter=r),hold=new Promise(r=>release=r)
 const action=cmd(3,'edit',2)
 const running=run(3,action,async()=>{enter();await hold})
 await entered
 let revoked=false
 const revoke=admin.query("UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1",[repId(3)+':edit']).then(()=>{revoked=true})
 await new Promise(r=>setTimeout(r,100));assert.equal(revoked,false);release();await running;await revoke
 await assert.rejects(run(3,action),/Forbidden/)
 console.log('NM003: both revocation/action lock orderings passed')
 await run(0,cmd(0,'submit',3))
 // Reviewer did not edit and is independent.
 await run(1,cmd(1,'approve',4))
 const result=await run(0,cmd(0,'simulate',5));assert.equal(result.simulation.decision,'CANDIDATE')
 const end=await snap();assert.equal(end.revision,6);assert.equal(end.evidence,5);assert.equal(end.receipts,5)
 for(const sql of ['UPDATE nm_tx.evidence SET event=event','DELETE FROM nm_tx.evidence','TRUNCATE nm_tx.evidence','UPDATE nm_tx.receipt SET result=result','DELETE FROM nm_tx.receipt','ALTER TABLE nm_tx.evidence DISABLE ROW LEVEL SECURITY'])await assert.rejects(pool.query(sql),e=>e.code==='42501')
 assert.deepEqual(await snap(),end)
 console.log('NM003: independent review, lifecycle, atomic evidence and mutation denial passed')
}finally{await browser.close();await pool.end();await admin.end()}
