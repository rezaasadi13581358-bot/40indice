// HS-DATA-012: deterministic, discrete-time synthetic experiment. Not field prediction.
export type Group={id:string;arrivals:number}
export type Agent={id:string;capacity:number;benefit:number;effortCost:number;reservation:number;consent:boolean;permission:boolean}
export type Organization={id:string;agents:Agent[];sharedCapacity:number;allocation:'equal-coverage'|'priority';priority:string[]}
export type Shock={id:string;from:number;baselineFactor:number;sharedFactor:number;agentFactor:number;withdraw:string[];revoke:string[]}
export type Experiment={ticks:number;groups:Group[];baselineCapacity:number;organizations:Organization[];shocks:Shock[]}
type GroupState={id:string;arrived:number;served:number;backlog:number;queueExposure:number}
const integer=(n:number,max=10000)=>Number.isInteger(n)&&n>=0&&n<=max
const finite=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=10000
const unique=(ids:string[])=>ids.every(x=>typeof x==='string'&&x.trim())&&new Set(ids).size===ids.length
function validate(x:Experiment){
 if(!integer(x.ticks,60)||x.ticks===0||!x.groups.length||x.groups.length>20||!unique(x.groups.map(g=>g.id))||x.groups.some(g=>!integer(g.arrivals))||!integer(x.baselineCapacity)||!x.organizations.length||x.organizations.length>32||!unique(x.organizations.map(o=>o.id))||x.organizations.some(o=>o.id==='no-action')||!x.shocks.length||x.shocks.length>16||!unique(x.shocks.map(s=>s.id)))throw Error('INVALID_EXPERIMENT')
 for(const o of x.organizations){
  if(!o.agents.length||o.agents.length>16||!unique(o.agents.map(a=>a.id))||!integer(o.sharedCapacity)||!['equal-coverage','priority'].includes(o.allocation)||!unique(o.priority)||o.priority.length!==x.groups.length||o.priority.some(id=>!x.groups.some(g=>g.id===id)))throw Error('INVALID_ORGANIZATION')
  if(o.agents.some(a=>!integer(a.capacity)||![a.benefit,a.effortCost,a.reservation].every(finite)||a.effortCost<0||typeof a.consent!=='boolean'||typeof a.permission!=='boolean'))throw Error('INVALID_AGENT')
 }
 for(const s of x.shocks){
  if(!integer(s.from,x.ticks)||![s.baselineFactor,s.sharedFactor,s.agentFactor].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||!unique(s.withdraw)||!unique(s.revoke)||[...s.withdraw,...s.revoke].some(id=>!x.organizations.some(o=>o.agents.some(a=>a.id===id))))throw Error('INVALID_SHOCK')
 }
}
function simulate(x:Experiment,o:Organization|null,s:Shock){
 const groups:GroupState[]=x.groups.map(g=>({id:g.id,arrived:0,served:0,backlog:0,queueExposure:0}))
 const trace=[] as {tick:number;served:number;backlog:number;baselineServed:number;extraServed:number;agentDecisions:{id:string;active:boolean;reason:string}[]}[]
 let eligibleOffers=0,acceptedOffers=0,forcedActions=0
 function allocate(capacity:number,policy:'equal-coverage'|'priority',priority:string[]){
  let served=0
  while(capacity>0){
   const waiting=groups.filter(g=>g.backlog>0)
   if(!waiting.length)break
   waiting.sort((a,b)=>policy==='priority'?priority.indexOf(a.id)-priority.indexOf(b.id):a.served/a.arrived-b.served/b.arrived||a.id.localeCompare(b.id))
   const g=waiting[0];g.backlog--;g.served++;served++;capacity--
  }
  return served
 }
 for(let tick=1;tick<=x.ticks;tick++){
  const stressed=s.from>0&&tick>=s.from
  groups.forEach((g,i)=>{g.arrived+=x.groups[i].arrivals;g.backlog+=x.groups[i].arrivals})
  const baselineServed=allocate(Math.floor(x.baselineCapacity*(stressed?s.baselineFactor:1)),'equal-coverage',groups.map(g=>g.id))
  const decisions=(o?.agents??[]).map(a=>{
   const consent=a.consent&&!(stressed&&s.withdraw.includes(a.id))
   const permission=a.permission&&!(stressed&&s.revoke.includes(a.id))
   const utility=a.benefit-a.effortCost*(stressed?2:1)
   const active=consent&&permission&&utility>=a.reservation
   if(consent&&permission)eligibleOffers++
   if(active)acceptedOffers++
   if(active&&(!consent||!permission))forcedActions++
   return {id:a.id,active,reason:!consent?'DECLINED':!permission?'REVOKED':!active?'UTILITY_BELOW_RESERVATION':'VOLUNTARY',capacity:active?Math.floor(a.capacity*(stressed?s.agentFactor:1)):0}
  })
  // All required agents form a serial service chain; no substitution is presumed.
  const extra=o&&decisions.length?Math.min(Math.floor(o.sharedCapacity*(stressed?s.sharedFactor:1)),...decisions.map(a=>a.capacity)):0
  const extraServed=allocate(extra,o?.allocation??'equal-coverage',o?.priority??groups.map(g=>g.id))
  groups.forEach(g=>{g.queueExposure+=g.backlog})
  trace.push({tick,served:baselineServed+extraServed,backlog:groups.reduce((n,g)=>n+g.backlog,0),baselineServed,extraServed,agentDecisions:decisions.map(({id,active,reason})=>({id,active,reason}))})
 }
 const arrived=groups.reduce((n,g)=>n+g.arrived,0),served=groups.reduce((n,g)=>n+g.served,0)
 const coverage=groups.map(g=>g.arrived?g.served/g.arrived:null),known=coverage.filter((v):v is number=>v!==null)
 return {organizationId:o?.id??'no-action',shockId:s.id,arrived,served,unmet:arrived-served,coverage:arrived?served/arrived:null,
  groupMetrics:groups.map((g,i)=>({...g,coverage:coverage[i]})),worstGroupCoverage:known.length?Math.min(...known):null,equityGap:known.length>1?Math.max(...known)-Math.min(...known):null,
  eligibleOffers,acceptedOffers,voluntaryAcceptance:eligibleOffers?acceptedOffers/eligibleOffers:null,forcedActions,trace}
}
export function runProgressLab(x:Experiment){
 validate(x)
 const runs=x.shocks.flatMap(s=>{const b=simulate(x,null,s);return [b,...x.organizations.map(o=>simulate(x,o,s))]})
 const comparisons=x.organizations.map(o=>{
  const paired=x.shocks.map(s=>{
   const b=runs.find(r=>r.organizationId==='no-action'&&r.shockId===s.id)!,a=runs.find(r=>r.organizationId===o.id&&r.shockId===s.id)!
   return {shockId:s.id,additionalServed:a.served-b.served,groupDelta:a.groupMetrics.map(g=>({id:g.id,servedDelta:g.served-b.groupMetrics.find(k=>k.id===g.id)!.served})),equityGapDelta:a.equityGap===null||b.equityGap===null?null:a.equityGap-b.equityGap}
  })
  return {organizationId:o.id,paired,worstAdditionalServed:Math.min(...paired.map(p=>p.additionalServed)),anyGroupHarmed:paired.some(p=>p.groupDelta.some(g=>g.servedDelta<0)),status:'MODEL_ONLY' as const}
 })
 return {runs,comparisons,calibration:'SYNTHETIC_UNCALIBRATED' as const,decision:'NO_AUTOMATIC_SELECTION' as const,executionAllowed:false}
}
export function labFixture(candidateId:string):Experiment{
 const agent=(id:string,benefit:number,effortCost:number,reservation:number):Agent=>({id,capacity:5,benefit,effortCost,reservation,consent:true,permission:true})
 const groups=[{id:'گروه الف',arrivals:4},{id:'گروه ب',arrivals:6}]
 return {ticks:8,groups,baselineCapacity:5,organizations:[
 {id:candidateId,agents:[agent('coord',4,1,1),agent('support',3,2,1),agent('followup',5,1,1)],sharedCapacity:4,allocation:'equal-coverage',priority:groups.map(g=>g.id)},
 {id:'comparison-priority',agents:[agent('coord',4,1,1),agent('support',5,1,1),agent('followup',5,1,1)],sharedCapacity:4,allocation:'priority',priority:[groups[0].id,groups[1].id]}],
 shocks:[{id:'normal',from:0,baselineFactor:1,sharedFactor:1,agentFactor:1,withdraw:[],revoke:[]},
 {id:'resource-loss',from:4,baselineFactor:.6,sharedFactor:.5,agentFactor:.6,withdraw:[],revoke:[]},
 {id:'withdrawal',from:4,baselineFactor:1,sharedFactor:1,agentFactor:1,withdraw:['support'],revoke:[]},
 {id:'revocation',from:4,baselineFactor:1,sharedFactor:1,agentFactor:1,withdraw:[],revoke:['followup']}]}
}
