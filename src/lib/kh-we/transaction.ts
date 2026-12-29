import { permits, type Actor, type RecordScope } from './access'
export type Submission = RecordScope & {id:string; requestId:string; revision:number; payload:Record<string,unknown>}
export interface Transaction {
  insertOnce(row: Submission): Promise<Submission | null>
  findRequest(ownerId:string,requestId:string): Promise<Submission | null>
  appendRevision(row:Submission,actorId:string): Promise<void>
}
export interface Store { transaction<T>(fn:(tx:Transaction)=>Promise<T>):Promise<T> }
function canonical(v:unknown):string {
 if(v===null || typeof v==='boolean' || typeof v==='string' || (typeof v==='number' && Number.isFinite(v))) return JSON.stringify(v)
 if(Array.isArray(v)) return '['+v.map(canonical).join(',')+']'
 if(v && typeof v==='object' && Object.getPrototypeOf(v)===Object.prototype) return '{'+Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>JSON.stringify(k)+':'+canonical(x)).join(',')+'}'
 throw Error('Invalid JSON')
}
// Store adapter must use a real database transaction and ON CONFLICT DO NOTHING.
export async function submitDraft(store:Store,actor:Actor,input:{id:string;requestId:string;geographyId:string;payload:Record<string,unknown>}):Promise<Submission>{
 const row:Submission={...input,ownerId:actor.id,status:'draft',revision:1}
 if(!permits(actor,row,'edit')) throw Error('Forbidden')
 const encoded=canonical(row.payload)
 if(new TextEncoder().encode(encoded).length>65536) throw Error('Payload too large')
 return store.transaction(async tx=>{
  const inserted=await tx.insertOnce(row)
  if(inserted){await tx.appendRevision(inserted,actor.id);return inserted}
  const prior=await tx.findRequest(actor.id,row.requestId)
  if(!prior || prior.geographyId!==row.geographyId || canonical(prior.payload)!==encoded || !permits(actor,prior,'read')) throw Error('Conflict')
  return prior
 })
}
