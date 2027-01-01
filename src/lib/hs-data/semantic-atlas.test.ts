import {describe,it,expect} from 'vitest'
import {parseAtlas,systemSlice,TABLES} from './semantic-atlas'
function fixture(){
 const tables={
 [TABLES.systems]:[['کد','عنوان مبنا'],['FS-01','الف'],['FS-02','ب']],
 [TABLES.functions]:[['شناسه','کد نظام','کارکرد','غایت اصلی','نیاز','قابلیت لازم','سنجه پیشنهادی'],['FS-01.1','FS-01','کارکرد','غایت','نیاز','قابلیت','سنجه']],
 [TABLES.links]:[['شناسه','کارکرد','نظام','نقش'],['l1','FS-01.1','FS-01','مبدأ'],['l2','FS-01.1','FS-02','همکار پیشنهادی']],
 [TABLES.governance]:[['شناسه جدید','نظام','سطح جدید','نوع اختیار یا نقش','سنجه مشترک پیشنهادی','واحد'],['FS-01-G1','الف','محله','پیشنهادی','سنجه','نفر']],
 [TABLES.relations]:[['نظام','نوع','مقصد','منشأ','اعتبار'],['FS-01','دستگاه','D1','FS-01-G1','نامزد']],
 [TABLES.devices]:[['کد','نام'],['D1','دستگاه']],
 [TABLES.decisions]:[['کد','عنوان مبنا'],['FS-01','الف']],
 [TABLES.future]:[['کد','کارکرد'],['P1','آینده']],
 [TABLES.trials]:[['شناسه','میدان پیشنهادی'],['T1','آزمون']],
 [TABLES.sources]:[['منبع','کد مرجع'],['S','1']]
 }
 return {id:'NM-SEM-CORE-001',version:'0.1',status:'historical_source_extraction_not_empirical_validation',source:{filename:'fixture',sha256:'a'.repeat(64)},tables,limitations:[]}
}
describe('historical atlas local import',()=>{
 it('keeps multi-system relations and proposals separate from observations',()=>{
  const a=parseAtlas(fixture()),s=systemSlice(a,'FS-01')
  expect(s.functions).toHaveLength(1);expect(s.partners[0]['نظام']).toBe('FS-02');expect(s.devices[0]['کد']).toBe('D1')
  expect(s.qualityProposals[0]).toMatchObject({observedValue:null,status:'PROPOSED_UNMAPPED'})
  expect(systemSlice(a,'FS-02').functions[0]['شناسه']).toBe('FS-01.1')
 })
 it('rejects dangling references, duplicate rows and misrepresented source status',()=>{
  const a=fixture();a.tables[TABLES.links][1][2]='MISSING';expect(()=>parseAtlas(a)).toThrow('DANGLING_REFERENCE')
  const b=fixture();b.tables[TABLES.systems].push([...b.tables[TABLES.systems][1]]);expect(()=>parseAtlas(b)).toThrow('DUPLICATE_ROW')
  expect(()=>parseAtlas({...fixture(),status:'verified'})).toThrow('INVALID_SOURCE')
 })
})
