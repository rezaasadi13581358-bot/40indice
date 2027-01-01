import {parseAtlas,rows,type Atlas} from './semantic-atlas'
export type LocalLead={id:string;name:string;kind:string;area:string;source:string;date:string;status:string;lat:number|null;lon:number|null;note:string;evidence_level:string;source_urls:string[];history:unknown[]}
export const PROPOSED_LINKS:Readonly<Record<string,readonly string[]>>=Object.fromEntries([
 [1,['FS-02.1']],[2,['FS-02.1','FS-02.3']],[3,['FS-02.1','FS-02.3']],[4,['FS-02.1']],[5,['FS-02.1']],[6,['FS-02.1']],[7,['FS-02.1','FS-02.2']],[8,['FS-02.1']],[9,['FS-02.1']],[10,['FS-02.1','FS-02.2']],[11,['FS-02.1']],[12,['FS-02.2','FS-02.3']],[13,['FS-02.1']],[14,['FS-02.1']],[15,['FS-02.1']]
 ].map(([id,codes])=>['AB-ATLAS-'+String(id).padStart(2,'0'),codes])) as Record<string,readonly string[]>
export function parseLeads(input:unknown):LocalLead[]{
 if(!Array.isArray(input)||input.length!==15)throw Error('INVALID_LOCAL_SOURCE')
 const ids=new Set<string>()
 for(const item of input){
  if(!item||typeof item!=='object')throw Error('INVALID_LOCAL_SOURCE')
  for(const k of ['id','name','kind','area','source','date','status','note','evidence_level'])if(typeof item[k]!=='string'||!item[k].trim())throw Error('INVALID_LOCAL_FIELD')
  if(!Object.hasOwn(PROPOSED_LINKS,item.id)||ids.has(item.id))throw Error('INVALID_LOCAL_ID')
  ids.add(item.id)
  if(item.status!=='در انتظار اعتبارسنجی'||item.lat!==null||item.lon!==null||!Array.isArray(item.source_urls)||item.source_urls.some((u:unknown)=>typeof u!=='string')||!Array.isArray(item.history))throw Error('UNREVIEWED_SOURCE_CHANGE')
 }
 return input as LocalLead[]
}
export function territorialSlice(atlas:Atlas,leads:LocalLead[]){
 const functions=rows(atlas,'functions').filter(r=>r['کد نظام']==='FS-02')
 const ids=new Set(functions.map(f=>f['شناسه']))
 const links=leads.flatMap(l=>PROPOSED_LINKS[l.id].map(functionId=>{
  if(!ids.has(functionId))throw Error('DANGLING_FUNCTION')
  return {leadId:l.id,functionId,status:'PROPOSED_UNTESTED' as const}
 }))
 return {functions,links,leads,governance:rows(atlas,'governance').filter(r=>r['شناسه جدید'].startsWith('FS-02-G')),
 quality:functions.map(f=>({functionId:f['شناسه'],definition:f['سنجه پیشنهادی'],observedValue:null,status:'PROPOSED_UNMAPPED' as const})),
 spatialStatus:'NO_VERIFIED_COORDINATES' as const}
}
export function importTerritorialSlice(a:unknown,l:unknown){return territorialSlice(parseAtlas(a),parseLeads(l))}
