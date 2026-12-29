export type Actor = {id:string; kind:'person'|'collective'|'organization'|'software'|'hybrid'; roles:string[]}
export type Representation = {id:string; identity:string; actorId:string; from:number; until:number; revoked?:boolean}
export type Grant = {representationId:string; territory:string; mission:string; action:string; resource:string; from:number; until:number; revoked?:boolean}
export const actors: Actor[] = [
{id:'farmer',kind:'person',roles:['producer']},
{id:'group',kind:'collective',roles:['cooperation']},
{id:'coop',kind:'organization',roles:['producer','intermediary']},
{id:'water',kind:'organization',roles:['regulator']},
{id:'facilitator',kind:'person',roles:['intermediary']},
{id:'monitor',kind:'software',roles:['observer']},
{id:'team',kind:'hybrid',roles:['analysis']}
]
export class SandboxRegistry {
 private records=new Map<string,Actor>()
 add(actor:Actor){if(this.records.has(actor.id))throw Error('Duplicate actor');this.records.set(actor.id,structuredClone(actor))}
 get(id:string){const a=this.records.get(id);return a?structuredClone(a):undefined}
}
export function permits(registry:SandboxRegistry, representations:Representation[], grants:Grant[], request:{identity:string; actorId:string; territory:string; mission:string; action:string; resource:string; at:number}):boolean {
 if(!registry.get(request.actorId)||!Number.isFinite(request.at))return false
 const valid=(x:{from:number;until:number;revoked?:boolean})=>!x.revoked&&x.from<=request.at&&request.at<x.until
 return representations.some(r=>r.identity===request.identity&&r.actorId===request.actorId&&valid(r)&&grants.some(g=>g.representationId===r.id&&valid(g)&&g.territory===request.territory&&g.mission===request.mission&&g.action===request.action&&g.resource===request.resource))
}
