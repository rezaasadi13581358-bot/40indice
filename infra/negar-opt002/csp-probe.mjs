import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {startBff as baseline} from './bff-baseline.mjs'
import {startBff as fixed} from './bff.mjs'
const origin='http://localhost:3000'
const browser=await chromium.launch()
let externalHits=0
const external=createServer((req,res)=>{externalHits++;res.setHeader('Access-Control-Allow-Origin','*');res.end('external')})
await new Promise(r=>external.listen(0,'127.0.0.1',r))
const externalUrl='http://127.0.0.1:'+external.address().port
async function probe(start,corrected){
 const server=await start(null,{})
 const ctx=await browser.newContext()
 try{
 const page=await ctx.newPage()
 const response=await page.goto(origin)
 const csp=response.headers()['content-security-policy']
 assert.ok(csp.includes("default-src 'none'")&&csp.includes("frame-ancestors 'none'")&&csp.includes("base-uri 'none'"))
 assert.equal(csp.includes("connect-src 'self'"),corrected)
 const result=await page.evaluate(async({externalUrl})=>{
 const violations=[]
 document.addEventListener('securitypolicyviolation',e=>violations.push({directive:e.effectiveDirective,blocked:e.blockedURI}))
 const attempt=async url=>{try{return (await fetch(url)).status}catch(e){return e.name}}
 const same=await attempt('/api/context'),foreign=await attempt(externalUrl)
 await new Promise(r=>setTimeout(r,100))
 return {same,foreign,violations}
 },{externalUrl})
 assert.equal(result.same,corrected?401:'TypeError')
 assert.equal(result.foreign,'TypeError')
 assert.ok(result.violations.some(v=>v.directive==='connect-src'&&v.blocked.startsWith(externalUrl)))
 assert.equal(result.violations.some(v=>v.directive==='connect-src'&&v.blocked.startsWith(origin)),!corrected)
 assert.equal(externalHits,0)
 console.log(corrected?'OPT-FIX01: same-origin HTTP reaches BFF (401 unauthenticated); foreign origin blocked by CSP':'OPT-FIX01: original same-origin fetch TypeError reproduced with connect-src violation')
 }finally{await ctx.close();await new Promise(r=>server.close(r))}
}
try{await probe(baseline,false);await probe(fixed,true)}finally{await browser.close();await new Promise(r=>external.close(r))}
