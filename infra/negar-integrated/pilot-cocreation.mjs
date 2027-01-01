// Pilot candidate: no deployment entrypoint. Retain sandbox service unchanged.
import {createHash} from 'node:crypto'
import {verifyAccessToken,identityKey} from './compiled/identity.server.mjs'
const kinds=new Set(['actor','role','relation','capability','organization','function','fabric'])
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function canonical(v){
 if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v)))return JSON.stringify(v)
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
 if(v&&Object.getPrototypeOf(v)===Object.prototype)return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
 throw Error('Invalid JSON')
}
async function authorize(db,policy,token,workspace,actor,action){
 if(typeof actor!=='string'||!actor.startsWith('pilot:mas:'))throw Error('Forbidden')
 const identity=verifyAccessToken(token,policy)
 const q=await db.query(`SELECT 1 FROM nm_registry.authority_grant g
 JOIN nm_registry.representation r ON r.id=g.representation_id
 JOIN nm_registry.identity i ON i.id=r.identity_id
 JOIN nm_registry.actor a ON a.id=r.actor_id
 JOIN nm_registry.resource s ON s.id=g.resource_id
 JOIN nm_registry.territory t ON t.id=g.territory_id
 JOIN nm_registry.mission m ON m.id=g.mission_id
 WHERE i.issuer=$1 AND i.subject=$2 AND a.id=$3 AND s.id=$4 AND g.action=$5
 AND i.active AND a.active AND s.active AND t.active AND m.active
 AND r.revoked_at IS NULL AND g.revoked_at IS NULL
 AND r.valid_from<=clock_timestamp() AND clock_timestamp()<r.valid_until
 AND g.valid_from<=clock_timestamp() AND clock_timestamp()<g.valid_until`,
 [identity.issuer,identity.subject,actor,workspace,action])
 if(!q.rowCount)throw Error('Forbidden')
 return identityKey(identity.issuer,identity.subject)
}
export async function appendProposal(pool,policy,token,input,hook=async()=>{}){
 if(!input||typeof input.workspace!=='string'||!input.workspace.startsWith('pilot:mas:')||
 typeof input.actor!=='string'||!uuid.test(input.id)||!kinds.has(input.kind)||
 !Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||
 (input.mode!==undefined&&!['strict','append-only'].includes(input.mode))||
 !Array.isArray(input.parents)||input.parents.length>32||input.parents.some(x=>typeof x!=='string'||!uuid.test(x))||
 !input.body||Object.getPrototypeOf(input.body)!==Object.prototype)throw Error('Invalid command')
 const c={workspace:input.workspace,actor:input.actor,id:input.id.toLowerCase(),kind:input.kind,operation:input.operation,expectedRevision:input.expectedRevision,parents:input.parents.map(x=>x.toLowerCase()).sort(),body:structuredClone(input.body)}
 // Opt-in additive mode: immutable proposals, never overwrite existing state.
 const additive=input.mode==='append-only'
 if(additive)c.mode='append-only'
 const n=c.parents.length
 if(new Set(c.parents).size!==n||c.parents.includes(c.id)||!((c.operation==='propose'&&n===0)||(['critique','evolve'].includes(c.operation)&&n===1)||(c.operation==='combine'&&n>=2)))throw Error('Invalid lineage')
 const data=canonical(c);if(Buffer.byteLength(data)>65536)throw Error('Payload too large')
 const hash=createHash('sha256').update(data).digest('hex')
 const db=await pool.connect()
 try{
 await db.query('BEGIN')
 await db.query('SELECT pg_advisory_xact_lock_shared(93003)')
 const principal=await authorize(db,policy,token,c.workspace,c.actor,'edit')
 if(n)await authorize(db,policy,token,c.workspace,c.actor,'read')
 const w=(await db.query('SELECT revision FROM nm_co_pilot.workspace WHERE id=$1 FOR UPDATE',[c.workspace])).rows[0]
 if(!w)throw Error('Forbidden')
 const prior=(await db.query('SELECT revision,principal,command_hash FROM nm_co_pilot.proposal WHERE workspace_id=$1 AND id=$2',[c.workspace,c.id])).rows[0]
 if(prior){if(prior.principal!==principal||prior.command_hash!==hash)throw Error('Conflict');await authorize(db,policy,token,c.workspace,c.actor,'edit');if(n)await authorize(db,policy,token,c.workspace,c.actor,'read');await db.query('COMMIT');return {id:c.id,revision:prior.revision,replayed:true}}
 if(additive ? w.revision<c.expectedRevision : w.revision!==c.expectedRevision)throw Error('Conflict')
 if(n){const p=await db.query('SELECT id FROM nm_co_pilot.proposal WHERE workspace_id=$1 AND id=ANY($2::uuid[])',[c.workspace,c.parents]);if(p.rowCount!==n)throw Error('Invalid lineage')}
 const rev=w.revision+1
 await db.query('INSERT INTO nm_co_pilot.proposal(workspace_id,id,revision,kind,operation,actor_id,principal,body,command_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[c.workspace,c.id,rev,c.kind,c.operation,c.actor,principal,JSON.stringify(c.body),hash])
 for(const parent of c.parents)await db.query('INSERT INTO nm_co_pilot.lineage VALUES($1,$2,$3)',[c.workspace,c.id,parent])
 await hook()
 await db.query('INSERT INTO nm_co_pilot.evidence VALUES($1,$2,$3)',[c.workspace,c.id,JSON.stringify({kind:c.kind,operation:c.operation,actor:c.actor,principal,parents:c.parents,revision:rev,commandHash:hash,...(additive?{mode:c.mode,observedRevision:c.expectedRevision}:{})})])
 await db.query('UPDATE nm_co_pilot.workspace SET revision=$2 WHERE id=$1',[c.workspace,rev])
 await authorize(db,policy,token,c.workspace,c.actor,'edit')
 if(n)await authorize(db,policy,token,c.workspace,c.actor,'read')
 await db.query('COMMIT');return {id:c.id,revision:rev,replayed:false}
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}

/** Bounded consistent graph page. No identity-provider subject or command hash exposed. */
export async function readGraph(pool,policy,token,input){
 const {workspace,actor,after=0,limit=100}=input??{}
 if(typeof workspace!=='string'||!workspace.startsWith('pilot:mas:')||typeof actor!=='string'||!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error('Invalid query')
 const db=await pool.connect()
 try{
 await db.query('BEGIN')
 await db.query('SELECT pg_advisory_xact_lock_shared(93003)')
 await authorize(db,policy,token,workspace,actor,'read')
 const w=(await db.query('SELECT revision FROM nm_co_pilot.workspace WHERE id=$1 FOR SHARE',[workspace])).rows[0]
 if(!w)throw Error('Forbidden')
 const nodes=(await db.query('SELECT id,revision,kind,operation,actor_id,body,created_at FROM nm_co_pilot.proposal WHERE workspace_id=$1 AND revision>$2 ORDER BY revision LIMIT $3',[workspace,after,limit])).rows
 const edges=(await db.query('SELECT child,parent FROM nm_co_pilot.lineage WHERE workspace_id=$1 AND child=ANY($2::uuid[]) ORDER BY child,parent',[workspace,nodes.map(n=>n.id)])).rows
 await authorize(db,policy,token,workspace,actor,'read')
 await db.query('COMMIT')
 const cursor=nodes.at(-1)?.revision??after
 return {workspace,revision:w.revision,nodes,edges,cursor,hasMore:cursor<w.revision}
 }catch(e){await db.query('ROLLBACK');throw e}finally{db.release()}
}
