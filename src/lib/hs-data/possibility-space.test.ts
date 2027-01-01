import {describe,it,expect} from 'vitest'
import {generatePossibilitySpace,type SpaceInput,type Option} from './possibility-space'
import {STAGES} from './function-realization'
function fixture():SpaceInput{
 const scope={territoryId:'synthetic:water',functionId:'TEST',referenceVersion:'1',period:'2026',group:'aggregate'}
 const option=(id:string,kind:Option['kind'],min:number,max:number):Option=>({id,label:id,kind,elementIds:['a'],requires:['consent'],demands:{hours:{min,max}}})
 return {realization:{...scope,evidence:[{...scope,id:'e',source:'test-only',version:'1',status:'reviewed',kind:'field'}],elements:[{id:'a',kind:'actor',name:'test-only',state:'existing',evidenceIds:['e']}],relations:[],profile:STAGES.map(stage=>({stage,value:null,definitionId:'',definitionVersion:'',unit:'',comparableScaleId:'',evidenceIds:[]})),possibilities:[]},
 constraints:[{id:'consent',label:'consent',state:'satisfied',evidenceIds:['e']}],resources:[{id:'hours',unit:'h',available:{min:4,max:6}}],
 slots:[{id:'s1',label:'one',options:[option('a1','reuse',1,1),option('a2','new-actor',1,1)]},{id:'s2',label:'two',options:[option('b1','reuse',1,2),option('b2','reuse',6,7),option('b3','reuse',3,5)]}]}
}
describe('bounded transformation possibility screening',()=>{
 it('enumerates distinct combinations, emergent actor, resource bounds and no authority',()=>{
  const r=generatePossibilitySpace(fixture())
  expect(r.total).toBe(6);expect(r.examined).toBe(6);expect(r.truncated).toBe(false)
  expect(r.candidates.map(c=>c.status)).toEqual(['CONSTRAINTS_MET_IN_MODEL','BLOCKED','CONDITIONAL','INSUFFICIENT_EVIDENCE','BLOCKED','INSUFFICIENT_EVIDENCE'])
  expect(r.candidates.every(c=>!c.executionAllowed&&c.authority==='NOT_EVALUATED')).toBe(true)
  expect(r.candidates[3].unknowns).toContain('emergence:a2')
  expect(r.candidates[0].proposedRelations).toHaveLength(1)
 })
 it('does not treat missing capacity as zero; honors explicit blockers and bounded enumeration',()=>{
  const x=fixture();x.resources[0].available=null;x.constraints[0].state='unknown'
  const r=generatePossibilitySpace(x,2);expect(r.truncated).toBe(true);expect(r.examined).toBe(2)
  expect(r.candidates.every(c=>c.status==='INSUFFICIENT_EVIDENCE')).toBe(true)
  x.constraints[0].state='blocked';expect(generatePossibilitySpace(x).candidates.every(c=>c.status==='BLOCKED')).toBe(true)
 })
 it('fails closed on invalid ranges, unbound options and unsupported satisfied claims',()=>{
  const x=fixture();x.resources[0].available={min:5,max:1};expect(()=>generatePossibilitySpace(x)).toThrow('INVALID_RANGE')
  const y=fixture();y.slots[0].options[0].elementIds=['other'];expect(()=>generatePossibilitySpace(y)).toThrow('INVALID_OPTION')
  const z=fixture();z.constraints[0].evidenceIds=[];expect(()=>generatePossibilitySpace(z)).toThrow('UNSUPPORTED_CONSTRAINT')
 })
})
