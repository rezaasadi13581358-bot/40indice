import { describe,expect,it } from 'vitest'
import { authorizeRead,projectSlice,type Definition,type ExploreQuery,type ObservationRow,type ReadScope } from './contract'
const q:ExploreQuery={geographyId:'synthetic:pilot',timePeriod:'2026',capitalId:'human'}
const scope:ReadScope={geographyId:q.geographyId,timePeriod:q.timePeriod,sources:[{id:'synthetic-source',version:'1',accessLevel:'test'}]}
const def:Definition={code:'TEST-1',capital:'human',nameFa:'سنجه مصنوعی',definition:'test',unit:'percent',version:'1',calibration:'PROVISIONAL',frequency:'annual'}
const row:ObservationRow={id:'o1',indicatorId:def.code,capitalId:'human',geographyId:q.geographyId,timePeriod:q.timePeriod,rawValue:57,unit:'percent',sourceId:'synthetic-source',sourceVersion:'1',accessLevel:'test',sourceName:'synthetic',validationStatus:'VALID',missingness:'SIMULATED',calculationVersion:'1',uncertainty:.1,qualityFlags:[]}
describe('HS–DATA–001 projection (synthetic only)',()=>{
 it('renders registry-driven cards including a newly supplied definition without UI changes',()=>{
   const x=projectSlice(q,scope,[def,{...def,code:'TEST-2',nameFa:'سنجه جدید'}],[row])
   expect(x.cards.map(c=>c.definition.code)).toEqual(['TEST-1','TEST-2'])
   expect(x.cards[1].observations).toEqual([])
 })
 it('preserves zero and distinguishes missing data',()=>{
   expect(projectSlice(q,scope,[def],[{...row,rawValue:0}]).cards[0].observations[0].value).toBe(0)
   expect(projectSlice(q,scope,[def],[]).status).toBe('NO_AUTHORIZED_DATA')
 })
 it('rejects wrong scope, empty grants and invalid identifier',()=>{
   expect(()=>authorizeRead({...q,geographyId:'other'},scope)).toThrow('DENIED')
   expect(()=>authorizeRead(q,{...scope,sources:[]})).toThrow('DENIED')
   expect(()=>authorizeRead({...q,geographyId:"x';DROP"},scope)).toThrow('INVALID_QUERY')
 })
 it('excludes cross-territory, wrong period and unauthorized source/version/access',()=>{
   const wrong=[{...row,geographyId:'other'},{...row,timePeriod:'2025'},{...row,sourceId:'other'},{...row,sourceVersion:'2'},{...row,accessLevel:'other'}]
   expect(projectSlice(q,scope,[def],wrong).cards[0].observations).toEqual([])
 })
 it('does not display invalid values, withheld observations or incompatible units',()=>{
   const bad=[{...row,validationStatus:'INVALID'},{...row,missingness:'WITHHELD'},{...row,unit:'count'},{...row,rawValue:NaN}]
   expect(projectSlice(q,scope,[def],bad).cards[0].observations.map(o=>o.value)).toEqual([null,null,null,null])
 })
 it('reflects a fresh observation and keeps its provenance',()=>{
   const a=projectSlice(q,scope,[def],[row]);const b=projectSlice(q,scope,[def],[{...row,rawValue:67,calculationVersion:'2'}])
   expect(a.cards[0].observations[0].value).toBe(57);expect(b.cards[0].observations[0]).toMatchObject({value:67,sourceVersion:'1',calculationVersion:'2',missingness:'SIMULATED'})
 })
 it('flags unmapped and truncated slices; rejects duplicate definitions',()=>{
   expect(projectSlice(q,scope,[def],[{...row,indicatorId:'UNKNOWN'}],true)).toMatchObject({unmappedCount:1,truncated:true})
   expect(()=>projectSlice(q,scope,[def,def],[row])).toThrow('DUPLICATE_DEFINITION')
 })
})
