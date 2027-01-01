import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import pg from 'pg'
import {appendProposal,readGraph} from './pilot-cocreation.mjs'
assert.equal(process.env.PGHOST,'localhost')
assert.equal(process.env.PGDATABASE,'nm_core_test')
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_pilot_app',password:process.env.NM_PILOT_PASSWORD,max:4})
const pre='pilot:mas:',ws=pre+'workspace',other=pre+'other',geo=pre+'geo',mission=pre+'mission',actor=pre+'actor',rep=pre+'rep',identity=pre+'identity'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048}),jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://synthetic.invalid/pilot',audience:'kh-api',clientId:'pilot-test',keys:[{kid:'test',kty:'RSA',n:jwk.n,e:jwk.e}]}
function token(sub){const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:policy.issuer,aud:policy.audience,azp:policy.clientId,sub,typ:'Bearer',iat:now-1,exp:now+3600});return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')}
const valid=token('member'),outsider=token('outsider')
const cmd=(rev,operation='propose',parents=[])=>({workspace:ws,actor,id:randomUUID(),kind:'capability',operation,parents,expectedRevision:rev,mode:'append-only',body:{title:'synthetic pilot proof'}})
const query={workspace:ws,actor}
const run=(c,t=valid,h)=>appendProposal(pool,policy,t,c,h)
const path=mkdtempSync(join(tmpdir(),'nm-pilot-'))
let restored
try{
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'pilot-candidate',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query('INSERT INTO nm_registry.mission VALUES($1,true)',[mission])
 await admin.query('INSERT INTO nm_registry.identity VALUES($1,$2,$3,true)',[identity,policy.issuer,'member'])
 await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actor])
 await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[rep,identity,actor])
 for(const w of [ws,other]){
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,$3,true,'{}')",[w,geo,mission])
 await admin.query('INSERT INTO nm_co_pilot.workspace(id) VALUES($1)',[w])
 }
 for(const action of ['read','edit'])await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,$6,now()-interval '1 hour',now()+interval '1 hour',NULL,$7,'synthetic:proof')",[ws+':'+action,rep,geo,mission,ws,action,actor])
 assert.equal((await pool.query("SELECT count(*)::int n FROM nm_registry.identity WHERE id LIKE 'synthetic:%'")).rows[0].n,0)
 await assert.rejects(pool.query('SELECT * FROM nm_co.proposal'),e=>e.code==='42501')
 await assert.rejects(readGraph(pool,policy,outsider,query),/Forbidden/)
 await assert.rejects(readGraph(pool,policy,valid,{...query,workspace:other}),/Forbidden/)
 await assert.rejects(readGraph(pool,policy,valid,{...query,workspace:'synthetic:003:co:workspace'}),/Invalid query/)
 const p=cmd(0);await run(p)
 const q=cmd(1,'critique',[p.id]);await run(q)
 const c=cmd(2,'combine',[p.id,q.id]);await run(c)
 assert.equal((await run(c)).replayed,true)
 await assert.rejects(run(cmd(3),valid,()=>{throw Error('fault')}),/fault/)
 await assert.rejects(pool.query('DELETE FROM nm_co_pilot.evidence'),e=>e.code==='42501')
 const before=await readGraph(pool,policy,valid,query)
 assert.equal(before.revision,3);assert.equal(before.nodes.length,3);assert.equal(before.edges.length,3)
 const evidence=(await admin.query('SELECT proposal_id,event FROM nm_co_pilot.evidence WHERE workspace_id=$1 ORDER BY proposal_id',[ws])).rows
 assert.equal(evidence.length,3)
 // Backup and restore only to a fresh, disposable database on the same isolated CI server.
 const dump=join(path,'snapshot.dump')
 execFileSync('pg_dump',['--format=custom','--file',dump,'nm_core_test'],{stdio:'pipe'})
 await admin.query('CREATE DATABASE nm_pilot_restore')
 execFileSync('pg_restore',['--exit-on-error','--dbname=nm_pilot_restore',dump],{stdio:'pipe'})
 restored=new pg.Pool({database:'nm_pilot_restore',user:'nm_pilot_app',password:process.env.NM_PILOT_PASSWORD,max:2})
 const after=await readGraph(restored,policy,valid,query)
 assert.deepEqual(after,before)
 const restoredEvidence=(await restored.query('SELECT proposal_id,event FROM nm_co_pilot.evidence WHERE workspace_id=$1 ORDER BY proposal_id',[ws])).rows
 assert.deepEqual(restoredEvidence,evidence)
 await assert.rejects(restored.query('DELETE FROM nm_co_pilot.evidence'),e=>e.code==='42501')
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[ws+':read'])
 await assert.rejects(run(cmd(3,'critique',[p.id])),/Forbidden/)
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[ws+':edit'])
 await assert.rejects(run(cmd(3)),/Forbidden/)
 console.log('MAS-PILOT: pilot/synthetic role isolation, scoped authority, lineage, rollback, replay, immutable evidence, full logical dump/restore and read/edit revocation PASS')
}finally{await restored?.end();await pool.end();await admin.query('DROP DATABASE IF EXISTS nm_pilot_restore WITH (FORCE)');await admin.end();rmSync(path,{recursive:true,force:true})}
