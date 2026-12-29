import { describe, it, expect } from 'vitest'
import { permits, type Actor, type RecordScope } from './access'
const farmer: Actor = {id:'a',role:'farmer',active:true,scopes:['g']}
const row: RecordScope = {ownerId:'a',geographyId:'g',status:'draft'}
describe('KH-WE scoped access',()=>{
 it('denies anonymous and inactive actors',()=>{expect(permits(null,row,'read')).toBe(false);expect(permits({...farmer,active:false},row,'read')).toBe(false)})
 it('denies cross-owner and cross-scope reads',()=>{expect(permits(farmer,{...row,ownerId:'b'},'read')).toBe(false);expect(permits(farmer,{...row,geographyId:'h'},'read')).toBe(false)})
 it('allows own draft edit only',()=>{expect(permits(farmer,row,'edit')).toBe(true);expect(permits(farmer,{...row,status:'submitted'},'edit')).toBe(false)})
 it('requires independent scoped reviewer',()=>{const reviewer: Actor={...farmer,id:'b',role:'reviewer'};expect(permits(reviewer,{...row,status:'submitted'},'review')).toBe(true);expect(permits({...reviewer,id:'a'},{...row,status:'submitted'},'review')).toBe(false)})
 it('does not grant admin implicit access',()=>expect(permits({...farmer,role:'admin'},row,'read')).toBe(false))
})
