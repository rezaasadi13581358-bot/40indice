import assert from 'node:assert/strict'
import {trial,modes} from './benchmark.mjs'
const task={id:'synthetic:budget',question:'Compare evidence',evidence:[{id:'e1',text:'fixture A'},{id:'e2',text:'fixture B'}],expected:[{id:'a',refs:['e1']},{id:'b',refs:['e2']}]}
const provider=async({phase})=>({claims:phase===2?task.expected:[task.expected[phase]]})
const results=await Promise.all(modes.map(mode=>trial({mode,task,provider})))
assert.ok(results.every(r=>r.calls===3&&r.valid===2&&r.invalid===0&&r.recall===1))
const failure=await trial({mode:'peer',task,provider:async x=>{if(x.phase===1)throw Error('fixture failure');return provider(x)}})
assert.equal(failure.callFailures,1);assert.equal(failure.valid,2)
const invalid=await trial({mode:'single',task,provider:async()=>({claims:[{id:'bad',refs:['invented']}]})})
assert.equal(invalid.valid,0);assert.equal(invalid.callFailures,3)
console.log('MAS-BENCH-FIXTURE: three modes, 3 call opportunities each, provenance and failure accounting PASS; no real-model quality claim')
