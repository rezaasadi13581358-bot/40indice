import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import {verifyAccessToken,authorizeSandbox,identityKey} from './compiled/identity.server.js'
import {SandboxRegistry,actors} from './compiled/sandbox.js'
const base='http://localhost:8080/realms/smart-territory'
const jwks=await fetch(base+'/protocol/openid-connect/certs').then(r=>{if(!r.ok)throw Error('JWKS unavailable');return r.json()})
const policy={issuer:base,audience:'kh-api',clientId:'kh-we-local',keys:jwks.keys}
const registry=new SandboxRegistry();actors.forEach(a=>registry.add(a))
const now=Math.floor(Date.now()/1000)
const names=['farmer','facilitator','reviewer','admin-role','outsider']
const subject=i=>'00000000-0000-4000-8000-00000000000'+(i+1)
const reps=[{id:'r1',identity:identityKey(base,subject(0)),actorId:'farmer',from:now-60,until:now+3600},{id:'r2',identity:identityKey(base,subject(1)),actorId:'facilitator',from:now-60,until:now+3600},{id:'r3',identity:identityKey(base,subject(2)),actorId:'coop',from:now-60,until:now+3600}]
const grants=reps.map(r=>({representationId:r.id,territory:'khomein',mission:'water',action:'read',resource:'farm',from:now-60,until:now+3600}))
const server=createServer((req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/plain');if(new URL(req.url,'http://localhost:3000').pathname!=='/auth/callback'){res.statusCode=404;res.end();return}res.end('Sandbox callback')})
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3000,resolve)})
let browser
try {
 browser=await chromium.launch({headless:true})
 for(const username of ['sandbox-farmer','sandbox-facilitator','sandbox-reviewer','sandbox-admin-role','sandbox-outsider']){
  const password=process.env.KC_TEST_PASSWORD
  if(!password) throw Error('Missing ephemeral test password')
  const context=await browser.newContext()
  try {
   const page=await context.newPage()
   const verifier=randomBytes(32).toString('base64url')
   const state=randomBytes(24).toString('base64url')
   const redirect='http://localhost:3000/auth/callback'
   const params=new URLSearchParams({client_id:'kh-we-local',response_type:'code',scope:'openid',redirect_uri:redirect,state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
   await page.goto(base+'/protocol/openid-connect/auth?'+params)
   await page.locator('#username').fill(username)
   await page.locator('#password').fill(password)
   await Promise.all([page.waitForURL(redirect+'**'),page.locator('#kc-login').click()])
   const callback=new URL(page.url())
   if(callback.searchParams.get('state')!==state || !callback.searchParams.get('code')) throw Error('Invalid callback')
   const response=await fetch(base+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:'kh-we-local',redirect_uri:redirect,code:callback.searchParams.get('code'),code_verifier:verifier})})
   if(!response.ok) throw Error('Token exchange failed')
   const token=await response.json()
   const i=names.indexOf(username.slice(8))
   const identity=verifyAccessToken(token.access_token,policy)
   if(identity.subject!==subject(i))throw Error('Unexpected subject')
   const request={actorId:i<3?reps[i].actorId:'farmer',territory:'khomein',mission:'water',action:'read',resource:'farm'}
   const allowed=(t,q,g=grants)=>authorizeSandbox(t,policy,registry,reps,g,q)
   if(allowed(token.access_token,request)!==(i<3))throw Error('Unexpected authorization')
   if(allowed(token.access_token,{...request,territory:'ahvaz'})||allowed(token.access_token,{...request,action:'write'})||allowed(token.access_token,{...request,actorId:'monitor'})||allowed(token.access_token,request,grants.map(g=>({...g,revoked:true}))))throw Error('Scope bypass')
   const [h,p,s]=token.access_token.split('.')
   const forged=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(p,'base64url').toString()),sub:subject(0),exp:now+7200})).toString('base64url')
   if(allowed(h+'.'+forged+'.'+s,{...request,actorId:'farmer'}))throw Error('Tampering accepted')
   console.log(username+': independent signature and scoped authorization passed')
   const info=await fetch(base+'/protocol/openid-connect/userinfo',{headers:{Authorization:'Bearer '+token.access_token}})
   if(!info.ok || (await info.json()).preferred_username!==username) throw Error('Identity mismatch')
   const logout=await fetch(base+'/protocol/openid-connect/logout',{method:'POST',body:new URLSearchParams({client_id:'kh-we-local',refresh_token:token.refresh_token})})
   if(!logout.ok) throw Error('Logout failed')
   const refresh=await fetch(base+'/protocol/openid-connect/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',client_id:'kh-we-local',refresh_token:token.refresh_token})})
   if(refresh.ok) throw Error('Refresh accepted after logout')
   console.log(username+': login, userinfo, logout passed')
  } finally {await context.close()}
 }
} finally {try {await browser?.close()} finally {await new Promise(resolve=>server.close(resolve))}}
