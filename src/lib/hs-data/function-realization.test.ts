import {describe,it,expect} from 'vitest'
import {analyzeRealization,prepareCollaborationDraft,STAGES,type Realization} from './function-realization'
function fixture():Realization{
 return {territoryId:'synthetic:other',functionId:'FS-test',referenceVersion:'0.1',period:'2026',group:'aggregate',elements:[{id:'a',kind:'actor',name:'fixture',state:'possible',evidenceIds:['e1']},{id:'b',kind:'place',name:'fixture',state:'existing',evidenceIds:['e1']}],relations:[{id:'r1',from:'a',to:'b',kind:'collaboration',state:'possible',status:'hypothesis',evidenceIds:['e1']}],evidence:[{id:'e1',source:'fixture',version:'1',territoryId:'synthetic:other',functionId:'FS-test',period:'2026',group:'aggregate',status:'reported',kind:'synthetic'}],profile:STAGES.map(stage=>({stage,value:null,definitionId:'',definitionVersion:'',unit:'',comparableScaleId:'',evidenceIds:[]})),possibilities:[{id:'p1',title:'fixture',mechanism:'test',requiredElements:['a','b'],assumptions:['test'],falsification:'test fails',stop:'stop'}]}
}
describe('generic realization contract',()=>{
 it('keeps unknown values, proposed links and possibilities separate from action',()=>{
  const x=fixture(),r=analyzeRealization(x)
  expect(r.evidenceGaps).toEqual(STAGES);expect(r.transitions.every(t=>t.drop===null)).toBe(true)
  expect(r.possibilities[0].unverifiedElements).toEqual(['a','b'])
  expect(prepareCollaborationDraft(x,'p1')).toMatchObject({status:'DRAFT_REVIEW_ONLY',executionAllowed:false,authority:'NOT_EVALUATED'})
 })
 it('rejects false confirmation, cross-scope evidence and dangling relations',()=>{
  const x=fixture();x.profile[0].value=0;expect(()=>analyzeRealization(x)).toThrow('UNSUPPORTED_MEASUREMENT')
  const y=fixture();y.evidence[0].territoryId='wrong';expect(()=>analyzeRealization(y)).toThrow('EVIDENCE_SCOPE_MISMATCH')
  const z=fixture();z.relations[0].to='missing';expect(()=>analyzeRealization(z)).toThrow('DANGLING_RELATION')
  const w=fixture();w.relations[0].state='existing';w.relations[0].status='reviewed';expect(()=>analyzeRealization(w)).toThrow('UNSUPPORTED_REVIEWED_RELATION')
 })
 it('distinguishes true zero from missing and prohibits unlike scale comparisons',()=>{
  const x=fixture();x.evidence[0].status='reviewed';x.evidence[0].kind='field'
  for(const [i,p] of x.profile.entries()){if(i<3)Object.assign(p,{value:i===0?0:i===1?20:10,definitionId:'d'+i,definitionVersion:'1',unit:'percent',comparableScaleId:i<2?'same':'different',evidenceIds:['e1']})}
  const r=analyzeRealization(x);expect(r.profile[0].value).toBe(0);expect(r.transitions[0].drop).toBe(-20);expect(r.transitions[1].drop).toBeNull()
 })
})
