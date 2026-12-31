import {createHash} from 'node:crypto'
import {verifyAccessToken,identityKey} from './compiled/identity.server.mjs'
import {SandboxRegistry} from './compiled/sandbox.mjs'
import {coordinateG08} from './compiled/g08-cycle.server.mjs'
import {ActivityContexts} from './compiled/contexts.mjs'
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
async function load(db,policy,token){
 const identity=verifyAccessToken(token,policy), key=identityKey(identity.issuer,identity.subject)
 const registry=new SandboxRegistry()
 for(const a of (await db.query("SELECT id,kind FROM nm_registry.actor WHERE active")).rows)registry.add({...a,roles:[]})
 const reps=(await db.query(`SELECT r.id,r.actor_id AS "actorId",i.issuer,i.subject,extract(epoch from r.valid_from)::float8 AS "from",extract(epoch from r.valid_until)::float8 AS "until", (r.revoked_at IS NOT NULL OR NOT i.active) AS revoked,b.local_actor_id,b.local_role,b.territory_id FROM nm_registry.representation r JOIN nm_registry.identity i ON i.id=r.identity_id JOIN nm_tx.binding b ON b.representation_id=r.id`)).rows.map(r=>({...r,identity:identityKey(r.issuer,r.subject)}))
 const grants=(await db.query(`SELECT g.representation_id AS "representationId",g.territory_id AS territory,g.mission_id AS mission,g.resource_id AS resource,g.action,extract(epoch from g.valid_from)::float8 AS "from",extract(epoch from g.valid_until)::float8 AS "until",(g.revoked_at IS NOT NULL OR NOT t.active OR NOT m.active OR NOT s.active) AS revoked FROM nm_registry.authority_grant g JOIN nm_registry.territory t ON t.id=g.territory_id JOIN nm_registry.mission m ON m.id=g.mission_id JOIN nm_registry.resource s ON s.id=g.resource_id`)).rows
 const resolveLocal=(i,actorId)=>{const a=reps.find(r=>r.identity===identityKey(i.issuer,i.subject)&&r.actorId===actorId&&!r.revoked);return a?{identityKey:a.identity,registryActorId:actorId,localActorId:a.local_actor_id,actor:{id:a.local_actor_id,role:a.local_role,active:true,scopes:[a.territory_id]}}:null}
 return {key,identity,deps:{policy,registry,representations:reps,grants,resolveLocal}}
}
export async function execute(pool,policy,token,context,command,hook=async()=>{}){
 if(!context||context.actor!==command.actorId||context.resource!==command.recordId||!command.recordId.startsWith('synthetic:003:'))throw Error('Forbidden')
 const db=await pool.connect()
 try{
 await db.query('BEGIN')
 await db.query('SELECT pg_advisory_xact_lock_shared(93003)')
 const principal=verifyAccessToken(token,policy)
 const reps=await db.query('SELECT r.id FROM nm_registry.representation r JOIN nm_registry.identity i ON i.id=r.identity_id WHERE i.issuer=$1 AND i.subject=$2 AND r.actor_id=$3 ORDER BY r.id',[principal.issuer,principal.subject,command.actorId])
 for(const r of reps.rows)await db.query('SELECT pg_advisory_xact_lock_shared(93004,hashtext($1))',[r.id])
 await db.query('SELECT pg_advisory_xact_lock(93005,hashtext($1))',[command.recordId])
 const {key,identity,deps}=await load(db,policy,token)
 const row=(await db.query('SELECT snapshot FROM nm_tx.state WHERE id=$1 FOR UPDATE',[command.recordId])).rows[0]
 if(!row)throw Error('Forbidden')
 const record=row.snapshot.submission
 const local=deps.resolveLocal(identity,command.actorId)?.actor
 if(!local||record.geographyId!==context.territory||record.mission!==context.mission)throw Error('Forbidden')
 const contexts=new ActivityContexts([{id:context.id,actor:context.actor,territory:context.territory,app:'village',mission:context.mission,resource:context.resource,local,record}],deps)
 if(!contexts.allows(token,context.id))throw Error('Forbidden')
 const hash=createHash('sha256').update(canonical(command)).digest('hex')
 const prior=(await db.query('SELECT * FROM nm_tx.receipt WHERE record_id=$1 AND request_id=$2',[command.recordId,command.requestId])).rows[0]
 if(prior){if(prior.principal!==key||prior.command_hash!==hash)throw Error('Conflict');coordinateG08(token,deps,prior.prior_state,command);await db.query('COMMIT');return {...prior.result,replayed:true}}
 const result=coordinateG08(token,deps,row.snapshot,command)
 const updated=await db.query('UPDATE nm_tx.state SET revision=$2,snapshot=$3 WHERE id=$1 AND revision=$4',[command.recordId,result.next.submission.revision,JSON.stringify(result.next),command.expectedRevision])
 if(updated.rowCount!==1)throw Error('Conflict')
 await hook()
 await db.query('INSERT INTO nm_tx.receipt VALUES($1,$2,$3,$4,$5,$6)',[command.recordId,command.requestId,key,hash,JSON.stringify(row.snapshot),JSON.stringify(result)])
 await db.query('INSERT INTO nm_tx.evidence VALUES($1,$2,$3,$4)',[command.recordId,command.requestId,result.evidenceIntent.nextRevision,JSON.stringify(result.evidenceIntent)])
 // Recheck token and time-bound authority against the same trusted pre-transition state immediately before commit.
 coordinateG08(token,deps,row.snapshot,command)
 await db.query('COMMIT');return {...result,replayed:false}
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}

export async function contextOptions(pool,policy,token){
 const db=await pool.connect()
 try{
 const {identity,deps}=await load(db,policy,token)
 const rows=(await db.query('SELECT snapshot FROM nm_tx.state')).rows
 const options=[]
 for(const row of rows){
 const record=row.snapshot.submission
 for(const rep of deps.representations){
 const local=deps.resolveLocal(identity,rep.actorId)?.actor
 if(!local)continue
 const id=createHash('sha256').update(JSON.stringify([rep.actorId,record.id])).digest('hex')
 const spec={id,actor:rep.actorId,territory:record.geographyId,app:'village',mission:record.mission,resource:record.id,local,record}
 if(new ActivityContexts([spec],deps).allows(token,id))options.push({id,actor:spec.actor,territory:spec.territory,mission:spec.mission,resource:spec.resource})
 }
 }
 return options
 }finally{db.release()}
}
