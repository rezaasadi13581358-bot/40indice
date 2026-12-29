import {describe,it,expect} from 'vitest'
import {actors,SandboxRegistry,permits,type Representation,type Grant} from './sandbox'
function fixture(){
 const registry=new SandboxRegistry();actors.forEach(a=>registry.add(a))
 const reps:Representation[]=[{id:'r1',identity:'synthetic-person',actorId:'coop',from:0,until:100},{id:'r2',identity:'synthetic-person',actorId:'group',from:0,until:100}]
 const grants:Grant[]=[{representationId:'r1',territory:'khomein',mission:'water',action:'read',resource:'farm',from:0,until:50},{representationId:'r2',territory:'khomein',mission:'water',action:'read',resource:'farm',from:0,until:50}]
 const req={identity:'synthetic-person',actorId:'coop',territory:'khomein',mission:'water',action:'read',resource:'farm',at:10}
 return {registry,reps,grants,req}
}
describe('synthetic actor registry',()=>{
 it('preserves multiple roles and rejects duplicate IDs',()=>{const {registry}=fixture();expect(registry.get('coop')?.roles).toHaveLength(2);expect(()=>registry.add(actors[2])).toThrow()})
 it('allows explicit representation of two actors',()=>{const {registry,reps,grants,req}=fixture();expect(permits(registry,reps,grants,req)).toBe(true);expect(permits(registry,reps,grants,{...req,actorId:'group'})).toBe(true)})
 it('denies scope, mission, action and resource mismatch',()=>{const {registry,reps,grants,req}=fixture();for(const change of [{territory:'ahvaz'},{mission:'health'},{action:'write'},{resource:'private'}])expect(permits(registry,reps,grants,{...req,...change})).toBe(false)})
 it('denies expired or revoked grants and representations',()=>{const {registry,reps,grants,req}=fixture();expect(permits(registry,reps,grants,{...req,at:50})).toBe(false);expect(permits(registry,reps,grants.map(g=>({...g,revoked:true})),req)).toBe(false);expect(permits(registry,reps.map(r=>({...r,revoked:true})),grants,req)).toBe(false)})
 it('denies implicit software authority',()=>{const {registry,reps,grants,req}=fixture();expect(permits(registry,reps,grants,{...req,actorId:'monitor'})).toBe(false)})
})
