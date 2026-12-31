import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const origin='http://localhost:3000'
const browser=await chromium.launch()
try{
for(const [name,actor,width] of [['farmer','farmer',360],['facilitator','facilitator',390],['reviewer','coop',768],['admin-role',null,1440],['outsider',null,390]]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage()
 const errors=[],external=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(![origin,'http://localhost:8080'].includes(new URL(r.url()).origin))external.push('unexpected origin')})
 try{
 const query=(a,t='khomein',app='village')=>origin+'/api/workspace?'+new URLSearchParams({actor:a,territory:t,app})
 assert.equal((await context.request.get(query('farmer'))).status(),401)
 await page.goto(origin)
 assert.equal(await page.locator('.nm-tile').count(),8)
 await page.getByRole('button',{name:'ورود به میز کار من'}).click()
 await page.getByText('ورود آزمایشی').click()
 await page.locator('#username').fill('sandbox-'+name)
 await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await Promise.all([page.waitForURL(origin+'/'),page.locator('#kc-login').click()])
 await page.getByRole('button',{name:'ورود به میز کار من'}).click()
 await page.getByText('هویت تأیید شد؛ اختیار مستقل بررسی می‌شود.').waitFor()
 const me=await context.request.get(origin+'/api/workspace-session');assert.equal(me.status(),200)
 const data=await me.json();assert.deepEqual(data.options,actor?[{actor,territory:'khomein',app:'village'}]:[])
 assert.deepEqual(Object.keys(data).sort(),['csrf','options','synthetic'])
 if(actor){
  await page.getByLabel('عامل و قلمرو مجاز').selectOption(actor)
  await page.getByRole('button',{name:'گشودن میز کار مجاز'}).click()
  await page.getByText('میز کار مصنوعی: آب و کشاورزی — فقط خواندن').waitFor()
 }else await page.getByText('برای این محیط اختیار تعریف نشده است.').waitFor()
 assert.equal((await context.request.get(query(actor||'farmer'))).status(),actor?200:403)
 assert.equal((await context.request.get(query(actor==='farmer'?'coop':'farmer'))).status(),403)
 assert.equal((await context.request.get(query(actor||'farmer','ahvaz'))).status(),403)
 assert.equal((await context.request.get(query(actor||'farmer','khomein','system'))).status(),403)
 assert.equal((await context.request.get(query('__proto__'))).status(),403)
 await page.getByRole('button',{name:'بازگشت به نگارها ←'}).click()
 for(let i=0;i<8;i++){
  await page.locator('.nm-tile').nth(i).click()
  if(i===1&&actor)await page.getByLabel('عامل و قلمرو مجاز').waitFor()
  else await page.getByText('برای این محیط اختیار تعریف نشده است.').waitFor()
  await page.getByRole('button',{name:'بازگشت به نگارها ←'}).click()
 }
 await page.getByRole('button',{name:'ورود به میز کار من'}).click()
 const old=(await context.cookies(origin)).find(c=>c.name==='nm_session');assert.ok(old?.httpOnly)
 const p=page.waitForResponse(r=>r.url()===origin+'/auth/logout'&&r.request().method()==='POST')
 await page.getByRole('button',{name:'خروج',exact:true}).click()
 assert.equal((await p).status(),303)
 await page.getByRole('button',{name:'ورود به میز کار من'}).click()
 await page.getByText('ورود آزمایشی').waitFor()
 assert.equal((await context.request.get(query(actor||'farmer'))).status(),401)
 await context.addCookies([{name:'nm_session',value:old.value,url:origin}])
 assert.equal((await context.request.get(query(actor||'farmer'))).status(),401)
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 console.log(name+' '+width+': integrated gateway, eight environments, scoped workspace, direct denial, logout and replay passed')
 }finally{await context.close()}
}
}finally{await browser.close()}
