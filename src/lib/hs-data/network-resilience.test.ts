import {describe,it,expect} from 'vitest'
import {runNetwork,resilienceFixture,compareNetwork} from './network-resilience'
describe('synthetic dependency network',()=>{
 it('propagates shock with a one-tick lag and tests a voluntary alternate route',()=>{
 const r=compareNetwork(resilienceFixture(true))
 const health=(t:number)=>r.baseline.trace[t].states.find(s=>s.id==='health')!.output
 expect(health(2)).toBe(10);expect(health(4)).toBe(0)
 expect(r.alternative.activated).toEqual(['local-route'])
 expect(r.comparison.find(n=>n.id==='health')!.additionalService).toBeGreaterThan(0)
 expect(r.alternative.executionAllowed).toBe(false)
 })
 it('blocks adaptation without consent or permission and respects shared pool',()=>{
 for(const [c,p] of [[false,true],[true,false]])expect(runNetwork(resilienceFixture(true,c,p)).activated).toEqual([])
 const r=runNetwork(resilienceFixture(true))
 for(const t of r.trace.slice(2))expect(t.states.filter(s=>['transport','local'].includes(s.id)).reduce((n,s)=>n+s.output,0)+t.actions.length).toBeLessThanOrEqual(6.000001)
 })
 it('rejects invalid references and is deterministic',()=>{
 const m=resilienceFixture(true);expect(runNetwork(m)).toEqual(runNetwork(m))
 m.nodes[0].dependencies=['missing'];expect(()=>runNetwork(m)).toThrow('INVALID_NODE')
 })
})
