import {describe,it,expect} from 'vitest'
import {labFixture,runProgressLab} from './progress-lab'
describe('synthetic progress laboratory',()=>{
 it('pairs same demand and baseline shocks, conserves requests, capacity, and never authorizes',()=>{
  const x=labFixture('candidate'),r=runProgressLab(x)
  expect(r.runs).toHaveLength(12);expect(r.executionAllowed).toBe(false)
  expect(r.runs.every(s=>s.arrived===80&&s.served+s.unmet===80&&s.forcedActions===0)).toBe(true)
  for(const run of r.runs){expect(run.groupMetrics.every(g=>g.arrived===g.served+g.backlog)).toBe(true);expect(run.trace.every(t=>t.extraServed<=4)).toBe(true)}
  expect(r.runs.find(s=>s.organizationId==='no-action'&&s.shockId==='normal')?.served).toBe(40)
  expect(r.runs.find(s=>s.organizationId==='candidate'&&s.shockId==='normal')?.served).toBe(72)
  expect(r.comparisons[0].worstAdditionalServed).toBe(12)
 })
 it('withdrawal, revocation and conflicting utility stop extra service at the affected step',()=>{
  const r=runProgressLab(labFixture('candidate'))
  for(const id of ['withdrawal','revocation','resource-loss']){
   const run=r.runs.find(s=>s.organizationId==='candidate'&&s.shockId===id)!
   expect(run.trace.slice(3).every(t=>t.extraServed===0)).toBe(true)
  }
  const revoked=r.runs.find(s=>s.organizationId==='candidate'&&s.shockId==='revocation')!
  expect(revoked.trace[3].agentDecisions.find(a=>a.id==='followup')?.reason).toBe('REVOKED')
 })
 it('deterministic and rejects impossible inputs; zero demand is unknown coverage',()=>{
  const x=labFixture('candidate');expect(runProgressLab(x)).toEqual(runProgressLab(x))
  x.groups.forEach(g=>g.arrivals=0);expect(runProgressLab(x).runs.every(r=>r.coverage===null&&r.equityGap===null)).toBe(true)
  x.organizations[0].sharedCapacity=-1;expect(()=>runProgressLab(x)).toThrow('INVALID_ORGANIZATION')
 })
})
