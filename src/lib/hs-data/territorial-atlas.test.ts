import {describe,it,expect} from 'vitest'
import {parseLeads,PROPOSED_LINKS,territorialSlice} from './territorial-atlas'
import {TABLES,type Atlas} from './semantic-atlas'
function leads(){return Object.keys(PROPOSED_LINKS).map(id=>({id,name:id,kind:'fixture',area:'synthetic',source:'fixture',date:'2027-01-01',status:'در انتظار اعتبارسنجی',lat:null,lon:null,note:'fixture',evidence_level:'fixture',source_urls:[],history:[]}))}
describe('territorial hypothesis projection',()=>{
 it('preserves 15 leads and 20 explicitly hypothetical links with no observed values',()=>{
  const a:Atlas={id:'NM-SEM-CORE-001',version:'0.1',status:'historical_source_extraction_not_empirical_validation',source:{filename:'fixture',sha256:'a'.repeat(64)},limitations:[],tables:{[TABLES.functions]:[['شناسه','کد نظام','سنجه پیشنهادی'],...['FS-02.1','FS-02.2','FS-02.3'].map(x=>[x,'FS-02','fixture'])],[TABLES.governance]:[['شناسه جدید'],['FS-02-G1']]}}
  const s=territorialSlice(a,parseLeads(leads()))
  expect(s.links).toHaveLength(20);expect(s.links.every(l=>l.status==='PROPOSED_UNTESTED')).toBe(true)
  expect(s.quality.every(q=>q.observedValue===null)).toBe(true)
  expect(s.spatialStatus).toBe('NO_VERIFIED_COORDINATES')
 })
 it('rejects duplicate IDs, incomplete source, and silently changed location or validity',()=>{
  expect(()=>parseLeads(leads().slice(1))).toThrow('INVALID_LOCAL_SOURCE')
  const a=leads();a[1].id=a[0].id;expect(()=>parseLeads(a)).toThrow('INVALID_LOCAL_ID')
  expect(()=>parseLeads(leads().map((l,i)=>i?l:{...l,lat:33.6}))).toThrow('UNREVIEWED_SOURCE_CHANGE')
  expect(()=>parseLeads(leads().map((l,i)=>i?l:{...l,status:'verified'}))).toThrow('UNREVIEWED_SOURCE_CHANGE')
 })
})
