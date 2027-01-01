// Experimental agent runtime, no paid provider, no production IO.
const roles=['knowledge','critique','creation']
export const agents=Object.freeze(roles.map(role=>Object.freeze({id:'synthetic:mas:'+role,role,permissions:Object.freeze(['read-evidence','emit-draft'])})))
export function createAgent(spec,provider){
 if(!agents.includes(spec)||typeof provider!=='function')throw Error('Invalid agent')
 let memory=[],busy=false
 return Object.freeze({id:spec.id,async run(task){
 if(busy)throw Error('Agent busy')
 if(!task||typeof task.id!=='string'||typeof task.question!=='string'||!Array.isArray(task.evidence)||!Array.isArray(task.messages)||task.messages.some(m=>!agents.some(a=>a.id===m.from)||m.taskId!==task.id))throw Error('Invalid task')
 busy=true
 try{
 const result=await provider(structuredClone({role:spec.role,task,memory}))
 if(!result||typeof result.text!=='string'||!Array.isArray(result.references)||result.references.some(r=>!task.evidence.some(e=>e.id===r)))throw Error('Invalid result')
 const event={from:spec.id,taskId:task.id,type:'draft',text:result.text,references:[...result.references]}
 memory.push(structuredClone(event))
 return structuredClone(event)
 }finally{busy=false}
 },history(){return structuredClone(memory)}})
}
export async function compareFixture(provider,task){
 const runtime=agents.map(a=>createAgent(a,provider))
 const single=await runtime[0].run(task)
 // Three-role collaboration: critique and creation read the first result, not each other's private memory.
 const pair=await Promise.allSettled(runtime.slice(1).map(a=>a.run({...task,messages:[single]})))
 return {single,contributions:pair.map((p,i)=>p.status==='fulfilled'?p.value:{from:runtime[i+1].id,error:'agent failed'}),scope:'synthetic contract exercise; not a quality or equal-budget benchmark'}
}
