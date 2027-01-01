import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
export function evaluateRelease(registry,{ai=true}={}){
 const required=['R01','R02','R03','R04','R05','R07','R08',...(ai?['R06']:[])]
 const blocked=required.filter(id=>{const g=registry.gates.find(x=>x.id===id);return !g||g.state!=='verified'||!g.evidence||!g.scope||(id!=='R01'&&/synthetic only|disposable CI/i.test(g.scope))})
 return {decision:blocked.length?'HOLD':'GO',blocked}
}
const registry=JSON.parse(await readFile(new URL('./release-gates.json',import.meta.url),'utf8'))
const result=evaluateRelease(registry)
assert.equal(result.decision,'HOLD')
assert.deepEqual(result.blocked,['R02','R03','R04','R05','R07','R08','R06'])
assert.equal(evaluateRelease(registry,{ai:false}).decision,'HOLD')
assert.equal(evaluateRelease({gates:[]}).decision,'HOLD')
console.log('MAS-RELEASE-GATE: '+JSON.stringify(result)+'; no real-user or public deployment')
if(process.argv.includes('--require-go')&&result.decision!=='GO')process.exitCode=1
