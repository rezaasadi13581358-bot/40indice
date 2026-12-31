import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const origin='http://localhost:3000'
const browser=await chromium.launch()
try{
for(const [name,actor] of [['farmer','farmer'],['facilitator','facilitator'],['reviewer','coop'],['admin-role',null],['outsider',null]]){
 const context=await browser.newContext(),page=await context.newPage()
 try{
 assert.equal((await context.request.get(origin+'/api/me')).status(),401)
 assert.equal((await context.request.get(origin+'/auth/callback?state=forged&code=forged')).status(),403)
 await page.goto(origin);await page.getByText('ورود آزمایشی').click()
 await page.locator('#username').fill('sandbox-'+name);await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await Promise.all([page.waitForURL(origin+'/'),page.locator('#kc-login').click()])
 const me=await context.request.get(origin+'/api/me');assert.equal(me.status(),200);assert.deepEqual((await me.json()).actors,actor?[actor]:[])
 const probe=(a,t='khomein',op='read')=>context.request.get(origin+'/api/authorize?'+new URLSearchParams({actor:a,territory:t,mission:'water',action:op,resource:'farm'}))
 assert.equal((await probe(actor||'farmer')).status(),actor?200:403)
 assert.equal((await probe(actor==='farmer'?'coop':'farmer')).status(),403)
 assert.equal((await probe(actor||'farmer','ahvaz')).status(),403)
 assert.equal((await probe(actor||'farmer','khomein','write')).status(),403)
 assert.equal((await context.request.post(origin+'/auth/logout',{headers:{origin},form:{csrf:'forged'}})).status(),403)
 const cookies=await context.cookies(origin);const session=cookies.find(c=>c.name==='nm_session');assert.ok(session?.httpOnly);assert.equal(session.sameSite,'Lax')
 await page.getByRole('button',{name:'خروج'}).click();await page.getByText('ورود آزمایشی').waitFor()
 assert.equal((await context.request.get(origin+'/api/me')).status(),401)
 await context.addCookies([{name:'nm_session',value:session.value,url:origin}]);assert.equal((await context.request.get(origin+'/api/me')).status(),401)
 console.log(name+': login, scoped actor, forged callback, cross-scope, write denial, CSRF, logout and replay passed')
 }finally{await context.close()}
}
}finally{await browser.close()}
