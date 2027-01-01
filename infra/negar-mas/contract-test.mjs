import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {agents,createAgent,compareFixture} from './agent-contract.mjs'
const task={id:'synthetic:test',question:'امکان همکاری',evidence:[{id:'e1',text:'synthetic evidence'}],messages:[]}
const provider=async({role,task,memory})=>({text:role+':'+memory.length+':'+task.messages.length,references:['e1']})
const a=createAgent(agents[0],provider),b=createAgent(agents[1],provider)
const x=await a.run(task)
await b.run({...task,messages:[x]})
assert.equal(a.history().length,1);assert.equal(b.history().length,1)
x.text='tampered';assert.notEqual(a.history()[0].text,x.text)
await assert.rejects(createAgent(agents[2],async()=>({text:'bad',references:['invented']})).run(task),/Invalid result/)
await assert.rejects(a.run({...task,messages:[{from:'unknown',taskId:task.id}]}),/Invalid task/)
const comparison=await compareFixture(async i=>{if(i.role==='critique')throw Error('synthetic failure');return provider(i)},task)
assert.equal(comparison.contributions[0].error,'agent failed');assert.equal(comparison.contributions[1].from,agents[2].id)
console.log('MAS-CONTRACT: independent memory, reference validation, unknown sender denial and isolated provider failure PASS')
const roadmap=JSON.parse(await readFile(new URL('./roadmap.json',import.meta.url),'utf8'))
const nodes=roadmap.streams.flatMap(s=>s.nodes),ids=new Set(nodes.map(n=>n.id))
assert.equal(ids.size,nodes.length);assert.equal(roadmap.metrics.length,12)
for(const n of nodes){for(const d of n.depends??[])assert.ok(ids.has(d));if(n.state==='verified-sandbox')assert.ok(n.evidence)}
assert.ok(roadmap.metrics.every(m=>m.value===null||typeof m.value==='number'&&m.evidence&&m.scope))
assert.equal(roadmap.observations[0].sharedConflicts,1248)
assert.equal(roadmap.metrics.find(m=>m.id==='M11').value,81/81)
console.log('MAS-EWS: roadmap reference integrity and unmeasured metric disclosure PASS')
