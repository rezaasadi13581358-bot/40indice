// Isolated synthetic prototype. No HTTP endpoint or production credentials.
import {createHash} from 'node:crypto'
import {coordinateG08} from './compiled/g08-cycle.server.mjs'
import {verifyAccessToken,identityKey} from './compiled/identity.server.mjs'
import {SandboxRegistry} from './compiled/sandbox.mjs'
function canonical(v){
 if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v)))return JSON.stringify(v)
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
 if(v&&Object.getPrototypeOf(v)===Object.prototype)return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
 throw Error('Invalid command')
}
export async function execute(pool,policy,token,command,afterState=()=>{}){
 if(!command||typeof command.recordId!=='string'||!command.recordId.startsWith('synthetic:')||
 typeof command.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(command.requestId))throw Error('Forbidden')
 const principal=verifyAccessToken(token,policy)
 const key=identityKey(principal.issuer,principal.subject)
 const hash=createHash('sha256').update(canonical(command)).digest('hex')
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  // Revocation and every command serialize on the same authority row.
  const a=(await db.query('SELECT snapshot FROM nm_core.authority WHERE id=1 FOR UPDATE')).rows[0]?.snapshot
  if(!a)throw Error('Forbidden')
  const registry=new SandboxRegistry()
  for(const item of a.actors)registry.add(item)
  const deps={policy,registry,representations:a.representations,grants:a.grants,
   resolveLocal:(identity,actorId)=>a.bindings.find(b=>b.identityKey===identityKey(identity.issuer,identity.subject)&&b.registryActorId===actorId)||null}
  const row=(await db.query('SELECT revision,snapshot FROM nm_core.state WHERE id=$1 FOR UPDATE',[command.recordId])).rows[0]
  if(!row)throw Error('Forbidden')
  const prior=(await db.query('SELECT principal,command_hash,prior_state,result FROM nm_core.receipt WHERE record_id=$1 AND request_id=$2',[command.recordId,command.requestId])).rows[0]
  if(prior){
   if(prior.principal!==key||prior.command_hash!==hash)throw Error('Conflict')
   // Retry must still satisfy current authority; prior success is not a grant.
   coordinateG08(token,deps,prior.prior_state,command)
   await db.query('COMMIT')
   return {replayed:true,...prior.result}
  }
  const result=coordinateG08(token,deps,row.snapshot,command)
  const changed=await db.query('UPDATE nm_core.state SET revision=$2,snapshot=$3 WHERE id=$1 AND revision=$4',[command.recordId,result.next.submission.revision,JSON.stringify(result.next),command.expectedRevision])
  if(changed.rowCount!==1)throw Error('Conflict')
  await afterState() // trusted fault-injection hook; no user-controlled callback
  await db.query('INSERT INTO nm_core.receipt(record_id,request_id,principal,command_hash,prior_state,result) VALUES($1,$2,$3,$4,$5,$6)',[command.recordId,command.requestId,key,hash,JSON.stringify(row.snapshot),JSON.stringify(result)])
  await db.query('INSERT INTO nm_core.evidence(record_id,request_id,revision,event) VALUES($1,$2,$3,$4)',[command.recordId,command.requestId,result.evidenceIntent.nextRevision,JSON.stringify(result.evidenceIntent)])
  await db.query('COMMIT')
  return {replayed:false,...result}
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
export async function revokeSynthetic(pool,rep,action){
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  const a=(await db.query('SELECT snapshot FROM nm_core.authority WHERE id=1 FOR UPDATE')).rows[0].snapshot
  const matching=a.grants.filter(g=>g.representationId===rep&&g.action===action)
  if(matching.length!==1)throw Error('Unknown synthetic grant')
  matching[0].revoked=true
  await db.query('UPDATE nm_core.authority SET snapshot=$1 WHERE id=1',[JSON.stringify(a)])
  await db.query('COMMIT')
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
