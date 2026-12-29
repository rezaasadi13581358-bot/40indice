import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
const base='http://localhost:8080/realms/smart-territory'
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
