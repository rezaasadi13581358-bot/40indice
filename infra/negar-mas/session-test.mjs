import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import pg from 'pg'
import {sessionHost} from './session-host.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const issuer='http://localhost:8080/realms/smart-territory'
const policy={issuer,audience:'kh-api',clientId:'kh-we-local',keys:(await fetch(issuer+'/protocol/openid-connect/certs').then(r=>r.json())).keys}
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:8})
const prefix='synthetic:003:co:session:',workspace=prefix+'workspace',geo=prefix+'geo',mission=prefix+'mission'
const actor=i=>prefix+'actor-'+i,rep=i=>prefix+'rep-'+i
const registry=JSON.parse(await readFile(new URL('./mas/roadmap.json',import.meta.url),'utf8'))
const assets={'/':{type:'text/html; charset=utf-8',data:'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/app.css"><div id="root"></div><script type="module" src="/app.js"></script></html>'},'/app.js':{type:'text/javascript',data:await readFile(new URL('./app.js',import.meta.url))},'/app.css':{type:'text/css',data:await readFile(new URL('./app.css',import.meta.url))}}
const subjects=new Map()
const provider=async({role,task})=>({text:'پیش‌نویس قاعده‌مند '+role+' · '+task.question,references:task.evidence.map(e=>e.id)})
const server=createServer(sessionHost({pool,policy,workspace,assets,registry,provider,resolveActor:async identity=>subjects.get(identity.subject)}))
const browser=await chromium.launch()
try{
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'synthetic',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query('INSERT INTO nm_registry.mission VALUES($1,true)',[mission])
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,$3,true,'{}')",[workspace,geo,mission])
 await admin.query('INSERT INTO nm_co.workspace(id) VALUES($1)',[workspace])
 for(let i=0;i<2;i++){
 const subject='00000000-0000-4000-9000-'+String(i+1).padStart(12,'0')
 const ident=(await admin.query('SELECT id FROM nm_registry.identity WHERE issuer=$1 AND subject=$2',[issuer,subject])).rows[0].id
 subjects.set(subject,actor(i))
 await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actor(i)])
 await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[rep(i),ident,actor(i)])
 for(const action of ['read','edit'])await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,$6,now()-interval '1 hour',now()+interval '1 hour',NULL,$7,'synthetic:proof')",[rep(i)+':'+action,rep(i),geo,mission,workspace,action,actor(i)])
 }
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(3000,'127.0.0.1',resolve)})
 assert.equal((await fetch('http://localhost:3000/api/mas/graph')).status,401)
 async function login(i){
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage()
 await page.goto('http://localhost:3000/')
 await page.getByRole('link',{name:'ورود امن به محیط آزمون'}).click()
 await page.locator('#username').fill('nm003-'+i);await page.locator('#password').fill(process.env.KC_TEST_PASSWORD)
 await page.locator('#kc-login').click()
 await page.getByRole('button',{name:'خروج از نشست'}).waitFor()
 assert.ok((await context.cookies()).some(c=>c.name==='nm_session'&&c.httpOnly))
 assert.ok(!(await page.evaluate(()=>document.cookie)).includes('nm_session'))
 return {context,page}
 }
 const a=await login(0)
 async function submit(u,text,op='propose',parents=[]){
 await u.page.getByLabel('نوع مشارکت').selectOption(op)
 if(op!=='propose')await u.page.getByLabel('پیشنهاد مبنا').selectOption(parents[0])
 if(op==='combine')await u.page.getByLabel('پیشنهاد دوم').selectOption(parents[1])
 await u.page.getByLabel('متن مشارکت').fill(text)
 await u.page.getByRole('button',{name:'ثبت در حافظه مشترک',exact:true}).click()
 await u.page.getByText(text+' ('+op+')',{exact:false}).waitFor()
 }
 await submit(a,'شبکه سلامت')
 const p=(await admin.query('SELECT id FROM nm_co.proposal WHERE workspace_id=$1 AND revision=1',[workspace])).rows[0].id
 const b=await login(1)
 await b.page.getByText('شبکه سلامت (propose)',{exact:false}).waitFor()
 await submit(b,'نقد استقلال عامل','critique',[p])
 const q=(await admin.query('SELECT id FROM nm_co.proposal WHERE workspace_id=$1 AND revision=2',[workspace])).rows[0].id
 await a.page.getByRole('button',{name:'تازه‌سازی حافظه'}).click()
 await a.page.getByText('نقد استقلال عامل (critique)',{exact:false}).waitFor()
 await submit(a,'ترکیب مشترک','combine',[p,q])
 await a.page.getByLabel('پرسش از عامل‌ها').fill('راه بعدی چیست؟')
 await a.page.getByRole('button',{name:'دریافت سه دیدگاه'}).click()
 await a.page.getByText('پیش‌نویس قاعده‌مند creation · راه بعدی چیست؟').waitFor()
 assert.equal((await admin.query('SELECT revision FROM nm_co.workspace WHERE id=$1',[workspace])).rows[0].revision,3)
 await a.page.getByRole('button',{name:'خروج از نشست'}).click()
 await a.page.getByRole('link',{name:'ورود امن به محیط آزمون'}).waitFor()
 assert.equal(await a.page.evaluate(async()=> (await fetch('/api/mas/graph')).status),401)
 const recovered=await login(0)
 await recovered.page.getByText('ترکیب مشترک (combine)',{exact:false}).waitFor()
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[rep(0)+':edit'])
 await recovered.page.getByLabel('متن مشارکت').fill('denied')
 await recovered.page.getByRole('button',{name:'ثبت در حافظه مشترک',exact:true}).click()
 await recovered.page.getByText('درخواست انجام نشد: 403').waitFor()
 assert.equal((await admin.query('SELECT revision FROM nm_co.workspace WHERE id=$1',[workspace])).rows[0].revision,3)
 const counts=(await admin.query('SELECT (SELECT count(*)::int FROM nm_co.lineage WHERE workspace_id=$1) lineage,(SELECT count(*)::int FROM nm_co.evidence WHERE workspace_id=$1) evidence',[workspace])).rows[0]
 assert.deepEqual(counts,{lineage:3,evidence:3})
 console.log('MAS-SESSION-UI: real Keycloak PKCE server session, HttpOnly cookie, 2 React users, proposal/critique/combine, draft-only fixture, logout/relogin, revocation PASS')
}finally{await browser.close();if(server.listening)await new Promise(r=>server.close(r));await pool.end();await admin.end()}
