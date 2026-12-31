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
 let failure
 try{await login(0)}catch(e){failure=e}
 assert.ok(failure&&/ERR_CONNECTION_REFUSED/.test(String(failure)), 'Original callback failure was not reproduced')
 console.log('FIX01-A: original browser callback ERR_CONNECTION_REFUSED reproduced without listener')
}finally{await browser.close();await pool.end();await admin.end()}
