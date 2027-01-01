import {describe,it,expect} from 'vitest'
import {abbasabadSpace} from './abbasabad-possibilities'
import {STAGES,type Realization} from './function-realization'
import {PROPOSED_LINKS} from './territorial-atlas'
function fixture(functionId:string):Realization{
 return {territoryId:'synthetic:test',functionId,referenceVersion:'test',period:'test',group:'test',
 elements:Object.entries(PROPOSED_LINKS).filter(([,ids])=>ids.includes(functionId)).map(([id])=>({id,name:id,kind:'capability',state:'possible',evidenceIds:[]})),evidence:[],relations:[],possibilities:[],
 profile:STAGES.map(stage=>({stage,value:null,definitionId:'',definitionVersion:'',unit:'',comparableScaleId:'',evidenceIds:[]}))}
}
describe('pilot transformation possibilities',()=>{
 it('composes 12, 9 and 9 hypotheses without claiming evidence or permission',()=>{
  for(const [id,n] of [['FS-02.1',12],['FS-02.2',9],['FS-02.3',9]] as const){
   const s=abbasabadSpace(fixture(id));expect(s.total).toBe(n);expect(s.candidates.every(c=>c.status==='INSUFFICIENT_EVIDENCE'&&!c.executionAllowed)).toBe(true)
   expect(abbasabadSpace(fixture(id),'no-consent').candidates.every(c=>c.status==='BLOCKED')).toBe(true)
   expect(abbasabadSpace(fixture(id),'no-permission').candidates.every(c=>c.status==='BLOCKED')).toBe(true)
  }
 })
})
