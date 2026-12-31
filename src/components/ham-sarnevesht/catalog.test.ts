import { describe,it,expect } from 'vitest'
import { journeys,domains,scales,validDraft } from './catalog'
describe('HS-01 prototype contract',()=>{
  it('retains six journeys, fourteen domains and nine scopes',()=>{expect(journeys.length).toBe(6);expect(domains.length).toBe(14);expect(scales.length).toBe(9)})
  it('validates each journey and rejects unknown scopes',()=>{for(const [journey] of journeys){const d={version:1 as const,journey,domain:domains[0][0],scale:'محله',text:'نمونه آزمایشی'};expect(validDraft(d)).toBe(true);expect(validDraft({...d,scale:'invalid'})).toBe(false)}})
  it('rejects empty and oversized text',()=>{const d={version:1 as const,journey:'need',domain:domains[0][0],scale:'محله',text:'  '};expect(validDraft(d)).toBe(false);expect(validDraft({...d,text:'x'.repeat(501)})).toBe(false)})
})
