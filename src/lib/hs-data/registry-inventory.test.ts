// @vitest-environment node
import {describe,it,expect} from 'vitest'
import {INDICATORS} from '../nexus/config'
import {inventoryNexus} from './registry-inventory.server'
describe('existing Nexus registry source inventory',()=>{
 it('preserves all 40 existing IDs, full definitions, eight capital families, original records and provisional status',()=>{
  const x=inventoryNexus()
  expect(x.records).toHaveLength(40)
  expect(new Set(x.records.map(r=>r.definition.capital)).size).toBe(8)
  expect(new Set(x.records.map(r=>r.sourceId))).toEqual(new Set(INDICATORS.map(d=>d.code)))
  expect(x.records.every(r=>r.sourceId===r.original.code&&r.scientificStatus==='REVIEW_REQUIRED'&&r.crosswalkStatus==='UNMAPPED')).toBe(true)
  expect(x.activation).toBe('HOLD')
 })
 it('content revision stable under reorder and sensitive to definition change',()=>{
  const a=inventoryNexus()
  expect(inventoryNexus([...INDICATORS].reverse()).revision).toBe(a.revision)
  expect(inventoryNexus(INDICATORS.map((d,i)=>i===0?{...d,definition:d.definition+' revised'}:d)).revision).not.toBe(a.revision)
 })
 it('rejects duplicated and unknown source IDs',()=>{
  expect(()=>inventoryNexus([...INDICATORS,INDICATORS[0]])).toThrow('DUPLICATE_OR_INVALID_SOURCE_ID')
  expect(()=>inventoryNexus([{...INDICATORS[0],code:'UNVERIFIED'}])).toThrow('UNMAPPED_SOURCE_ID')
 })
})
