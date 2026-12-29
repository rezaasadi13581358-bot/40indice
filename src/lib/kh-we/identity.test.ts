import { describe,it,expect,vi } from 'vitest'
import { requireActor } from './identity'
describe('verified identity boundary',()=>{
 it('rejects missing session before lookup',async()=>{
  const loadActor=vi.fn()
  await expect(requireActor({verifySession:async()=>null,loadActor})).rejects.toThrow('Unauthorized')
  expect(loadActor).not.toHaveBeenCalled()
 })
 it('rejects unregistered identity',async()=>{
  await expect(requireActor({verifySession:async()=>({issuer:'test',subject:'a'}),loadActor:async()=>null})).rejects.toThrow('Unauthorized')
 })
 it('loads role and scope from trusted lookup',async()=>{
  const actor={id:'a',role:'farmer' as const,active:true,scopes:['g']}
  const loadActor=vi.fn(async()=>actor)
  expect(await requireActor({verifySession:async()=>({issuer:'test',subject:'a'}),loadActor})).toEqual(actor)
  expect(loadActor).toHaveBeenCalledWith('test','a')
 })
})
