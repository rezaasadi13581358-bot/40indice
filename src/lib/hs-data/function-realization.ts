// HS-DATA-010 — analysis contract, not an authorization or execution engine.
export const STAGES=['C','A','U','E','O'] as const
export type Stage=typeof STAGES[number]
export type State='existing'|'desired'|'possible'
export type Evidence={id:string;source:string;version:string;territoryId:string;functionId:string;period:string;group:string;status:'reported'|'reviewed'|'rejected';kind:'field'|'administrative'|'historical'|'synthetic'}
export type Element={id:string;kind:'actor'|'place'|'resource'|'capability';name:string;state:State;evidenceIds:string[]}
export type Relation={id:string;from:string;to:string;kind:string;state:State;status:'hypothesis'|'reported'|'reviewed';evidenceIds:string[]}
export type StageValue={stage:Stage;value:number|null;definitionId:string;definitionVersion:string;unit:string;comparableScaleId:string;evidenceIds:string[]}
export type Possibility={id:string;title:string;mechanism:string;requiredElements:string[];assumptions:string[];falsification:string;stop:string}
export type Realization={territoryId:string;functionId:string;referenceVersion:string;period:string;group:string;elements:Element[];relations:Relation[];evidence:Evidence[];profile:StageValue[];possibilities:Possibility[]}
function index<T extends {id:string}>(items:readonly T[]){
 const out=new Map<string,T>();for(const item of items){if(!item.id.trim()||out.has(item.id))throw Error('INVALID_OR_DUPLICATE_ID');out.set(item.id,item)}return out
}
export function analyzeRealization(input:Realization){
 if([input.territoryId,input.functionId,input.referenceVersion,input.period,input.group].some(v=>!v.trim()))throw Error('INVALID_SCOPE')
 const elements=index(input.elements),evidence=index(input.evidence);index(input.relations);index(input.possibilities)
 if(input.evidence.some(e=>e.territoryId!==input.territoryId||e.functionId!==input.functionId||e.period!==input.period||e.group!==input.group||!e.source.trim()||!e.version.trim()))throw Error('EVIDENCE_SCOPE_MISMATCH')
 function refs(ids:string[]){if(ids.some(id=>!evidence.has(id)))throw Error('UNKNOWN_EVIDENCE')}
 function reviewed(ids:string[]){return ids.some(id=>{const e=evidence.get(id);return e?.status==='reviewed'&&(e.kind==='field'||e.kind==='administrative')})}
 for(const n of input.elements){refs(n.evidenceIds);if(!n.name.trim())throw Error('INVALID_ELEMENT')}
 for(const r of input.relations){
  refs(r.evidenceIds)
  if(!elements.has(r.from)||!elements.has(r.to))throw Error('DANGLING_RELATION')
  if(r.status==='reviewed'&&(r.state!=='existing'||!reviewed(r.evidenceIds)))throw Error('UNSUPPORTED_REVIEWED_RELATION')
 }
 if(input.profile.length!==STAGES.length||new Set(input.profile.map(p=>p.stage)).size!==STAGES.length||input.profile.some(p=>!STAGES.includes(p.stage)))throw Error('INVALID_PROFILE')
 const profile=STAGES.map(stage=>{
  const p=input.profile.find(x=>x.stage===stage)!
  refs(p.evidenceIds)
  if(p.value!==null&&(!Number.isFinite(p.value)||p.value<0||p.value>100||p.unit!=='percent'||!p.definitionId||!p.definitionVersion||!p.comparableScaleId||!reviewed(p.evidenceIds)))throw Error('UNSUPPORTED_MEASUREMENT')
  return {...p}
 })
 // A comparable numeric drop is a screening signal only, never a causal bottleneck.
 const transitions=profile.slice(1).map((p,i)=>{
  const a=profile[i]
  const comparable=a.value!==null&&p.value!==null&&a.comparableScaleId===p.comparableScaleId&&a.unit===p.unit
  return {from:a.stage,to:p.stage,drop:comparable?a.value!-p.value!:null,status:comparable?'SCREENING_ONLY' as const:'INSUFFICIENT_EVIDENCE' as const}
 })
 const possibilities=input.possibilities.map(p=>{
  if(!p.title.trim()||!p.mechanism.trim()||!p.assumptions.length||!p.falsification.trim()||!p.stop.trim()||p.requiredElements.some(id=>!elements.has(id)))throw Error('INVALID_POSSIBILITY')
  return {...p,status:'UNTESTED' as const,unverifiedElements:p.requiredElements.filter(id=>{const n=elements.get(id)!;return n.state!=='existing'||!reviewed(n.evidenceIds)})}
 })
 return {scope:{territoryId:input.territoryId,functionId:input.functionId,period:input.period,group:input.group,referenceVersion:input.referenceVersion},profile,transitions,
  evidenceGaps:profile.filter(p=>p.value===null).map(p=>p.stage),unreviewedRelations:input.relations.filter(r=>r.status!=='reviewed').map(r=>r.id),
  elements:input.elements.map(n=>({...n,fieldConfirmed:n.state==='existing'&&reviewed(n.evidenceIds)})),relations:input.relations,possibilities,decision:'REVIEW_REQUIRED' as const}
}
export function prepareCollaborationDraft(input:Realization,possibilityId:string){
 const result=analyzeRealization(input),p=result.possibilities.find(x=>x.id===possibilityId)
 if(!p)throw Error('UNKNOWN_POSSIBILITY')
 return {schema:'HS-COLLAB-DRAFT-001',scope:result.scope,title:p.title,mechanism:p.mechanism,assumptions:p.assumptions,falsification:p.falsification,stop:p.stop,requiredElements:p.requiredElements,unverifiedElements:p.unverifiedElements,evidenceGaps:result.evidenceGaps,evidenceRefs:input.evidence.map(e=>({id:e.id,source:e.source,version:e.version,status:e.status})),status:'DRAFT_REVIEW_ONLY',authority:'NOT_EVALUATED',executionAllowed:false} as const
}
