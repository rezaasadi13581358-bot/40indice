// HS-DATA-011: bounded compositional screening adapter, not the full TPE or GPLA.
import {analyzeRealization,type Realization} from './function-realization'
export type Range={min:number;max:number}
export type Constraint={id:string;label:string;state:'unknown'|'satisfied'|'blocked';evidenceIds:string[]}
export type Resource={id:string;unit:string;available:Range|null}
export type Option={id:string;label:string;kind:'reuse'|'new-role'|'new-actor'|'new-capability';elementIds:string[];requires:string[];demands:Record<string,Range|null>}
export type Slot={id:string;label:string;options:Option[]}
export type SpaceInput={realization:Realization;slots:Slot[];constraints:Constraint[];resources:Resource[]}
const checkRange=(r:Range|null)=>{if(r!==null&&(!Number.isFinite(r.min)||!Number.isFinite(r.max)||r.min<0||r.max<r.min))throw Error('INVALID_RANGE')}
function unique(ids:string[]){if(ids.some(id=>!id.trim())||new Set(ids).size!==ids.length)throw Error('INVALID_OR_DUPLICATE_ID')}
export function generatePossibilitySpace(input:SpaceInput,limit=128){
 const analysis=analyzeRealization(input.realization)
 if(!Number.isInteger(limit)||limit<1||limit>256||!input.slots.length||input.slots.length>6||input.slots.some(s=>!s.options.length)||input.slots.reduce((n,s)=>n+s.options.length,0)>64)throw Error('INVALID_SEARCH_BOUND')
 unique(input.slots.map(s=>s.id));unique(input.slots.flatMap(s=>s.options.map(o=>o.id)));unique(input.constraints.map(c=>c.id));unique(input.resources.map(r=>r.id))
 const elements=new Map(analysis.elements.map(n=>[n.id,n])),evidence=new Map(input.realization.evidence.map(e=>[e.id,e]))
 const constraints=new Map(input.constraints.map(c=>[c.id,c])),resources=new Map(input.resources.map(r=>[r.id,r]))
 for(const c of input.constraints){
  if(!['unknown','satisfied','blocked'].includes(c.state)||!c.label.trim()||c.evidenceIds.some(id=>!evidence.has(id)))throw Error('INVALID_CONSTRAINT')
  if(c.state==='satisfied'&&!c.evidenceIds.some(id=>{const e=evidence.get(id)!;return e.status==='reviewed'&&['field','administrative'].includes(e.kind)}))throw Error('UNSUPPORTED_CONSTRAINT')
 }
 for(const r of input.resources){if(!r.unit.trim())throw Error('INVALID_RESOURCE');checkRange(r.available)}
 for(const o of input.slots.flatMap(s=>s.options)){
  if(!['reuse','new-role','new-actor','new-capability'].includes(o.kind)||!o.label.trim()||o.elementIds.some(id=>!elements.has(id))||o.requires.some(id=>!constraints.has(id))||!o.requires.length||Object.keys(o.demands).some(id=>!resources.has(id)))throw Error('INVALID_OPTION')
  unique(o.elementIds);unique(o.requires)
  if(o.kind==='reuse'&&!o.elementIds.length)throw Error('UNBOUND_REUSE')
  for(const r of Object.values(o.demands))checkRange(r)
 }
 const total=input.slots.reduce((n,s)=>n*s.options.length,1)
 function evaluate(choices:Option[]){
  const blockers:string[]=[],unknowns:string[]=[],conditional:string[]=[]
  const ids=[...new Set(choices.flatMap(o=>o.elementIds))]
  for(const id of ids)if(!elements.get(id)!.fieldConfirmed)unknowns.push('element:'+id)
  for(const o of choices)if(o.kind!=='reuse')unknowns.push('emergence:'+o.id)
  for(const c of input.constraints){ // mandatory global constraints, even if no option names them
   if(c.state==='blocked')blockers.push('constraint:'+c.id)
   if(c.state==='unknown')unknowns.push('constraint:'+c.id)
  }
  const balances=input.resources.map(r=>{
   const demands=choices.map(o=>Object.hasOwn(o.demands,r.id)?o.demands[r.id]:{min:0,max:0})
   const demand=demands.some(d=>d===null)?null:{min:demands.reduce((n,d)=>n+d!.min,0),max:demands.reduce((n,d)=>n+d!.max,0)}
   if(demand&&(!Number.isFinite(demand.min)||!Number.isFinite(demand.max)))throw Error('INVALID_TOTAL')
   if(!demand||!r.available)unknowns.push('resource:'+r.id)
   else if(demand.min>r.available.max)blockers.push('resource:'+r.id)
   else if(demand.max>r.available.min)conditional.push('resource:'+r.id)
   return {id:r.id,unit:r.unit,demand,available:r.available}
  })
  const status=blockers.length?'BLOCKED':unknowns.length?'INSUFFICIENT_EVIDENCE':conditional.length?'CONDITIONAL':'CONSTRAINTS_MET_IN_MODEL'
  // New entities and edges are proposal-local IDs. No automatic registration or rights.
  return {id:JSON.stringify(choices.map(o=>o.id)),choices:choices.map((o,i)=>({slotId:input.slots[i].id,...o})),elementIds:ids,
   proposedRelations:choices.slice(1).map((o,i)=>({from:choices[i].id,to:o.id,kind:'coordination-hypothesis',status:'UNTESTED' as const})),
   blockers,unknowns,conditional,balances,status,authority:'NOT_EVALUATED' as const,executionAllowed:false}
 }
 const candidates:ReturnType<typeof evaluate>[]=[]
 function visit(i:number,choices:Option[]){
  if(candidates.length>=limit)return
  if(i===input.slots.length){candidates.push(evaluate(choices));return}
  for(const o of input.slots[i].options){visit(i+1,[...choices,o]);if(candidates.length>=limit)break}
 }
 visit(0,[])
 return {scope:analysis.scope,candidates,total,examined:candidates.length,truncated:candidates.length<total,method:'BOUNDED_ENUMERATION' as const,ranking:'NONE' as const}
}
