// Synthetic synchronous dependency model; no operational control.
export type Node={id:string;capacity:number;dependencies:string[];pool:string;demand:[number,number]}
export type Pool={id:string;capacity:number}
export type Shock={from:number;nodeFactors:Record<string,number>;poolFactors:Record<string,number>}
export type Alternative={id:string;node:string;replace:string;with:string;actor:string;consent:boolean;permission:boolean;cost:number;pool:string}
export type Model={ticks:number;nodes:Node[];pools:Pool[];shock:Shock;alternatives:Alternative[];adapt:boolean}
const valid=(v:number)=>Number.isFinite(v)&&v>=0&&v<=10000
const unique=(ids:string[])=>ids.every(s=>s.trim())&&new Set(ids).size===ids.length
export function runNetwork(m:Model){
 const nodes=new Map(m.nodes.map(n=>[n.id,n])),pools=new Map(m.pools.map(p=>[p.id,p]))
 if(!Number.isInteger(m.ticks)||m.ticks<1||m.ticks>60||!m.nodes.length||m.nodes.length>32||m.pools.length>32||m.alternatives.length>32||!unique(m.nodes.map(n=>n.id))||!unique(m.pools.map(p=>p.id))||!unique(m.alternatives.map(a=>a.id))||!Number.isInteger(m.shock.from)||m.shock.from<1||m.shock.from>m.ticks+1)throw Error('INVALID_MODEL')
 for(const p of m.pools)if(!valid(p.capacity))throw Error('INVALID_POOL')
 for(const n of m.nodes)if(!valid(n.capacity)||!pools.has(n.pool)||n.demand.length!==2||!n.demand.every(valid)||!unique(n.dependencies)||n.dependencies.some(d=>!nodes.has(d)||d===n.id))throw Error('INVALID_NODE')
 for(const [id,v] of Object.entries(m.shock.nodeFactors))if(!nodes.has(id)||!valid(v)||v>1)throw Error('INVALID_SHOCK')
 for(const [id,v] of Object.entries(m.shock.poolFactors))if(!pools.has(id)||!valid(v)||v>1)throw Error('INVALID_SHOCK')
 for(const a of m.alternatives)if(!nodes.get(a.node)?.dependencies.includes(a.replace)||!nodes.has(a.with)||a.with===a.node||a.with===a.replace||!pools.has(a.pool)||!valid(a.cost)||!a.actor.trim()||typeof a.consent!=='boolean'||typeof a.permission!=='boolean')throw Error('INVALID_ALTERNATIVE')
 let previous=new Map(m.nodes.map(n=>[n.id,1]))
 const trace=[]
 const activated=new Set<string>()
 for(let tick=1;tick<=m.ticks;tick++){
  const stressed=tick>=m.shock.from
  const remaining=new Map(m.pools.map(p=>[p.id,p.capacity*(stressed?(m.shock.poolFactors[p.id]??1):1)]))
  const replacements=new Map<string,string>()
  const actions:string[]=[]
  // Alternatives are predeclared, voluntary, permission-gated, and consume a shared pool each tick.
  if(m.adapt&&stressed)for(const a of [...m.alternatives].sort((a,b)=>a.id.localeCompare(b.id))){
   const key=JSON.stringify([a.node,a.replace])
   if(!a.consent||!a.permission||replacements.has(key)|| (previous.get(a.with)??0)<=(previous.get(a.replace)??0)||remaining.get(a.pool)!<a.cost)continue
   remaining.set(a.pool,remaining.get(a.pool)!-a.cost);replacements.set(key,a.with);actions.push(a.id);activated.add(a.id)
  }
  const requests=m.nodes.map(n=>{
   const deps=n.dependencies.map(d=>replacements.get(JSON.stringify([n.id,d]))??d)
   const factor=Math.min(1,...deps.map(d=>previous.get(d)!))
   return {n,deps,request:n.capacity*(stressed?(m.shock.nodeFactors[n.id]??1):1)*factor}
  })
  const next=new Map<string,number>()
  const states=requests.map(({n,deps,request})=>{
   const total=requests.filter(r=>r.n.pool===n.pool).reduce((s,r)=>s+r.request,0)
   const output=request*Math.min(1,total?remaining.get(n.pool)!/total:1)
   next.set(n.id,n.capacity?output/n.capacity:0)
   const demand=n.demand[0]+n.demand[1],served=Math.min(output,demand)
   const coverage=n.demand.map(d=>d&&demand?served/demand:null)
   return {id:n.id,output,deps,coverage,served,demand}
  })
  previous=next;trace.push({tick,states,actions})
 }
 return {trace,activated:[...activated],calibration:'SYNTHETIC_UNCALIBRATED' as const,executionAllowed:false}
}
export function resilienceFixture(adapt:boolean,consent=true,permission=true):Model{
 return {ticks:8,adapt,pools:[{id:'energy',capacity:10},{id:'mobility',capacity:10},{id:'service',capacity:10}],nodes:[
 {id:'power',capacity:5,dependencies:[],pool:'energy',demand:[2,3]},
 {id:'transport',capacity:5,dependencies:['power'],pool:'mobility',demand:[2,3]},
 {id:'local',capacity:5,dependencies:[],pool:'mobility',demand:[2,3]},
 {id:'health',capacity:10,dependencies:['transport'],pool:'service',demand:[4,6]}],
 shock:{from:3,nodeFactors:{power:0},poolFactors:{mobility:.6}},
 alternatives:[{id:'local-route',node:'health',replace:'transport',with:'local',actor:'synthetic-volunteer',consent,permission,cost:1,pool:'mobility'}]}
}
export function compareNetwork(m:Model){
 const baseline=runNetwork({...m,adapt:false}),alternative=runNetwork({...m,adapt:true})
 return {baseline,alternative,comparison:m.nodes.map(n=>{
 const b=baseline.trace.map(t=>t.states.find(s=>s.id===n.id)!),a=alternative.trace.map(t=>t.states.find(s=>s.id===n.id)!)
 return {id:n.id,additionalService:a.reduce((s,v,i)=>s+v.served-b[i].served,0),minimumCoverage:Math.min(...a.flatMap(v=>v.coverage.filter((c):c is number=>c!==null)),1),groupCoverageGap:n.demand.every(d=>d>0)?0:null}
 }),decision:'NO_AUTOMATIC_SELECTION' as const}
}
