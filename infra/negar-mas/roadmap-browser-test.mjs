import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const allowed={'/':['roadmap.html','text/html; charset=utf-8'],'/roadmap-view.mjs':['roadmap-view.mjs','text/javascript'],'/roadmap.json':['roadmap.json','application/json']}
const server=createServer(async(req,res)=>{const route=allowed[req.url];if(!route){res.writeHead(404);res.end();return}try{res.setHeader('Content-Type',route[1]);res.end(await readFile(new URL('./'+route[0],import.meta.url)))}catch{res.writeHead(500);res.end()}})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:390,height:844}})
 await page.goto('http://127.0.0.1:'+server.address().port+'/')
 await page.waitForFunction(()=>document.querySelector('#version').textContent.includes('0.3'))
 await page.selectOption('#node','A2')
 assert.match(await page.locator('#details').innerText(),/احراز شده/)
 assert.match(await page.locator('#evidence').getAttribute('href'),/53115300297/)
 await page.selectOption('#question','depends');await page.click('#ask')
 assert.match(await page.locator('#answer').innerText(),/۵۰ عامل/)
 await page.selectOption('#node','B3');await page.selectOption('#question','status');await page.click('#ask')
 assert.match(await page.locator('#answer').innerText(),/شاهد اجرایی ثبت نشده/)
 await page.click('#left')
 assert.match(await page.locator('#observations').innerText(),/505 ms/)
 assert.match(await page.locator('#metrics').innerText(),/اندازه‌گیری نشده/)
 await page.route('**/roadmap.json',r=>r.fulfill({status:503,body:'unavailable'}));await page.reload()
 await page.waitForFunction(()=>document.querySelector('#ask').disabled)
 assert.match(await page.locator('#version').innerText(),/خطا/)
 console.log('MAS-ROADMAP-BROWSER: mobile viewport, evidence selection, dependency answer, unknown state, rotation and failure closed PASS')
}finally{await browser.close();await new Promise(r=>server.close(r))}
