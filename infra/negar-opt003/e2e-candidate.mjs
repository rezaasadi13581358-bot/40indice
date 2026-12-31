import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import pg from 'pg'
import {chromium} from 'playwright'
import {startBff} from './bff-candidate.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const issuer='http://localhost:8080/realms/smart-territory',origin='http://localhost:3000',prefix='synthetic:003:'
const policy={issuer,audience:'kh-api',clientId:'kh-we-local',keys:(await fetch(issuer+'/protocol/openid-connect/certs').then(r=>r.json())).keys}
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:55})
const server=await startBff(pool,policy),browser=await chromium.launch()
const clients=[]
try{
 // New independent synthetic record; historical FIX-01 evidence remains untouched.
 const old=(await admin.query('SELECT snapshot FROM nm_tx.state WHERE id=$1',[prefix+'record'])).rows[0].snapshot
 const record=prefix+'opt003b',geo=old.submission.geographyId
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,'water',true,'{}')",[record,geo])
 await admin.query("INSERT INTO nm_registry.authority_grant SELECT id||':opt003b',representation_id,territory_id,mission_id,$1,action,now()-interval '1 hour',now()+interval '1 hour',NULL,issuer_actor_id,evidence_ref FROM nm_registry.authority_grant WHERE resource_id=$2",[record,prefix+'record'])
 const initial={origin:old.origin,submission:{id:record,ownerId:old.submission.ownerId,geographyId:geo,mission:'water',status:'draft',revision:1,requestId:randomUUID(),payload:{retained:true}},transitions:[]}
 await admin.query('INSERT INTO nm_tx.state VALUES($1,1,$2)',[record,JSON.stringify(initial)])
 async function login(i){
 const ctx=await browser.newContext(),page=await ctx.newPage();clients.push(ctx)
 await page.goto(origin+'/auth/login')
 await page.locator('#username').fill('nm003-'+i);await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await Promise.all([page.waitForURL(origin+'/'),page.locator('#kc-login').click()])
 const call=(path,body)=>page.evaluate(async({path,body})=>{const r=await fetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}},{path,body})
 const info=await call('/api/context');assert.equal(info.status,200)
 const option=info.data.options.find(o=>o.resource===record);assert.ok(option)
 const select=await call('/api/context',{csrf:info.data.csrf,revision:info.data.revision,id:option.id});assert.equal(select.status,200)
 return {ctx,page,call,info:info.data,option,revision:select.data.revision}
 }
 const users=[]
 for(let i=0;i<50;i+=5)users.push(...await Promise.all(Array.from({length:5},(_,j)=>login(i+j))))
 assert.equal(new Set(users.map(u=>u.info.subject)).size,50)
 const cookies=await Promise.all(users.map(async u=>(await u.ctx.cookies()).find(c=>c.name==='nm_session')))
 assert.ok(cookies.every(c=>c?.httpOnly&&c.sameSite==='Lax'));assert.equal(new Set(cookies.map(c=>c.value)).size,50)
 console.log('OPT-FIX01: 50 distinct authenticated browser sessions and context selections')
 const command=(u,i)=>({actorId:u.option.actor,recordId:record,kind:i===1?'approve':'edit',requestId:randomUUID(),expectedRevision:1,...(i===1?{}:{plan:{synthetic:true,version:'kh-we-water-income-v1',intervention:'cooperative-marketing',sourceRef:'synthetic:opt002',baseline:{netIncomeRialsPerSeason:100000000,netWaterDepletionM3PerSeason:1000},projected:{netIncomeRialsPerSeason:110000000,netWaterDepletionM3PerSeason:950}}})})
 const bodies=users.map((u,i)=>({csrf:u.info.csrf,revision:u.revision,id:u.option.id,command:command(u,i)}))
 assert.equal((await users[0].call('/api/action',bodies[2])).status,403)
 assert.equal((await users[0].call('/api/action',{...bodies[0],id:users[2].option.id})).status,403)
 assert.equal((await users[0].call('/api/action',{...bodies[0],command:{...bodies[0].command,recordId:prefix+'record'}})).status,403)
 assert.equal((await users[0].call('/api/action',{...bodies[0],revision:0})).status,409)
 // Independent records, same authenticated actor, actual HTTP actions.
 const extra=prefix+'opt003b-extra'
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,'water',true,'{}')",[extra,geo])
 await admin.query("INSERT INTO nm_registry.authority_grant SELECT id||':extra',representation_id,territory_id,mission_id,$1,action,valid_from,valid_until,NULL,issuer_actor_id,evidence_ref FROM nm_registry.authority_grant WHERE resource_id=$2",[extra,record])
 await admin.query('INSERT INTO nm_tx.state VALUES($1,1,$2)',[extra,JSON.stringify({...initial,submission:{...initial.submission,id:extra,requestId:randomUUID()}})])
 const u=users[2], info2=await u.call('/api/context'), option2=info2.data.options.find(o=>o.resource===extra)
 assert.ok(option2)
 const sel2=await u.call('/api/context',{csrf:u.info.csrf,revision:u.revision,id:option2.id});assert.equal(sel2.status,200)
 const other=await u.call('/api/action',{csrf:u.info.csrf,revision:sel2.data.revision,id:option2.id,command:{...bodies[2].command,recordId:extra,requestId:randomUUID()}})
 assert.equal(other.status,200)
 const back=await u.call('/api/context',{csrf:u.info.csrf,revision:sel2.data.revision,id:u.option.id});assert.equal(back.status,200);bodies[2].revision=back.data.revision
 console.log('OPT003B independent second record HTTP action passed')
 const results=await Promise.all(users.map((u,i)=>u.call('/api/action',bodies[i])))
 const counts={200:0,403:0,409:0};for(const r of results){assert.ok(Object.hasOwn(counts,r.status));counts[r.status]++}
 assert.deepEqual(counts,{200:1,403:1,409:48})
 const w=results.findIndex(r=>r.status===200)
 const snap=async()=> (await admin.query('SELECT revision,snapshot,(SELECT count(*)::int FROM nm_tx.evidence WHERE record_id=$1) AS evidence,(SELECT count(*)::int FROM nm_tx.receipt WHERE record_id=$1) AS receipts FROM nm_tx.state WHERE id=$1',[record])).rows[0]
 const before=await snap();assert.equal(before.revision,2);assert.equal(before.evidence,1);assert.equal(before.receipts,1)
 const replay=await users[w].call('/api/action',bodies[w]);assert.equal(replay.status,200);assert.equal(replay.data.replayed,true);assert.deepEqual(await snap(),before)
 await admin.query("UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE representation_id=$1 AND resource_id=$2",[prefix+'rep-'+w,record])
 assert.equal((await users[w].call('/api/action',bodies[w])).status,403)
 const revoked=await users[w].call('/api/context');assert.equal(revoked.data.active,null)
 const saved=(await users[0].ctx.cookies()).find(c=>c.name==='nm_session');assert.ok(saved.httpOnly)
 assert.equal((await users[0].call('/auth/logout',{csrf:users[0].info.csrf})).status,200)
 await users[0].ctx.addCookies([saved]);assert.equal((await users[0].call('/api/context')).status,401)
 assert.deepEqual(await snap(),before)
 console.log('NM-OPT-002: 50 distinct browser sessions; HTTP race 1/48/1; replay, context forgery, record mismatch, CSRF, revocation and logout replay denied')
}finally{await browser.close();await new Promise(r=>server.close(r));await pool.end();await admin.end()}
