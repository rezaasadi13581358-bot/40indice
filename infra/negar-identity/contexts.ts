import {authorizeG08,type G08Dependencies} from '../../src/lib/actor-registry/g08-contract.server'
import type {Actor,RecordScope} from '../../src/lib/kh-we/access'
export type ContextSpec={id:string;actor:string;territory:string;app:string;mission:string;resource:string;local:Actor;record:RecordScope&{id:string;mission:string}}
export class ActivityContexts{
 private readonly catalog:Map<string,ContextSpec>
 constructor(specs:ContextSpec[],private deps:G08Dependencies){
  this.catalog=new Map(specs.map(s=>[s.id,structuredClone(s)]))
  if(this.catalog.size!==specs.length)throw Error('Duplicate context')
 }
 allows(token:string,id:string){
  const s=this.catalog.get(id);if(!s)return false
  return authorizeG08(token,this.deps,{actorId:s.actor,territory:s.territory,mission:s.mission,resource:s.resource,action:'read'},s.local,s.record,'read',{registryActorId:s.actor,localActorId:s.local.id})
 }
 options(token:string){return [...this.catalog.values()].filter(s=>this.allows(token,s.id)).map(s=>({id:s.id,actor:s.actor,territory:s.territory,app:s.app}))}
 read(token:string,id:string){
  const s=this.catalog.get(id)
  if(!s||!this.allows(token,id))return null
  return {synthetic:true,actor:s.actor,territory:s.territory,app:s.app,mission:s.mission,resource:s.resource,action:'read'}
 }
}
