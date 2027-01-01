import {performance} from 'node:perf_hooks'
export const modes=['single','central','peer']
export async function trial({mode,task,provider,budget=3}){
 if(!modes.includes(mode)||budget!==3||typeof provider!=='function')throw Error('Invalid benchmark')
 const started=performance.now(),history=[],events=[]
 const publicTask={id:task.id,question:task.question,evidence:task.evidence}
 // All modes receive equal evidence and exactly three call opportunities.
 // Single: same actor; central: coordinator requests critique then synthesizes;
 // Peer: independent knowledge and critique, then creation reads both.
 const plans=mode==='single'?[['single',[]],['single',[0]],['single',[0,1]]]:mode==='central'?[['knowledge',[]],['critique',[0]],['knowledge',[0,1]]]:[['knowledge',[]],['critique',[]],['creation',[0,1]]]
 for(let i=0;i<plans.length;i++){
 const [actor,parents]=plans[i],messages=parents.map(j=>events[j]).filter(e=>e.ok)
 const state=history.filter(e=>e.actor===actor&&e.ok)
 try{
 const output=await provider(structuredClone({actor,phase:i,task:publicTask,messages,state,maxOutputTokens:256}))
 if(!output||!Array.isArray(output.claims)||output.claims.length>12||output.claims.some(c=>typeof c.id!=='string'||!Array.isArray(c.refs)))throw Error('Invalid output')
 const allowed=new Set(task.evidence.map(e=>e.id))
 if(output.claims.some(c=>!c.refs.length||c.refs.some(r=>!allowed.has(r))))throw Error('Unverified reference')
 events.push({actor,ok:true,claims:structuredClone(output.claims)})
 }catch{events.push({actor,ok:false,claims:[]})}
 history.push(events.at(-1))
 }
 const final=events.at(-1),expected=new Map(task.expected.map(x=>[x.id,x.refs])),seen=new Set()
 let valid=0,invalid=0
 for(const c of final.claims){const refs=expected.get(c.id);if(refs&&!seen.has(c.id)&&refs.every(r=>c.refs.includes(r))){valid++;seen.add(c.id)}else invalid++}
 return {mode,calls:events.length,callFailures:events.filter(e=>!e.ok).length,messageEdges:plans.reduce((s,p)=>s+p[1].length,0),valid,invalid,recall:valid/expected.size,elapsedMs:performance.now()-started,scope:'fixture rubric; reference IDs do not prove semantic entailment; not LLM quality evidence'}
}
