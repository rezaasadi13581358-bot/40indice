import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import pg from 'pg'
import {appendProposal,readGraph} from './cocreation.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const admin=new pg.Pool(),pool=new pg.Pool({user:'nm_tx_app',password:process.env.NM_TX_PASSWORD,max:8})
const prefix='synthetic:003:co:',geo=prefix+'geo',mission=prefix+'mission',ws=prefix+'workspace',other=prefix+'other',actor=prefix+'actor',rep=prefix+'rep',identity=prefix+'identity'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048}),jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://synthetic.invalid/co',audience:'kh-api',clientId:'co-test',keys:[{kid:'test',kty:'RSA',n:jwk.n,e:jwk.e}]}
function token(sub){const now=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:policy.issuer,aud:policy.audience,azp:policy.clientId,sub,typ:'Bearer',iat:now-1,exp:now+3600});return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')}
const valid=token('member'), outsider=token('outsider')
const cmd=(rev,kind='fabric',operation='propose',parents=[],workspace=ws)=>({workspace,actor,id:randomUUID(),kind,operation,parents,expectedRevision:rev,body:{title:'synthetic:proposal'}})
const run=(c,t=valid,h)=>appendProposal(pool,policy,t,c,h)
async function counts(){return (await admin.query('SELECT (SELECT revision FROM nm_co.workspace WHERE id=$1) revision,(SELECT count(*)::int FROM nm_co.proposal WHERE workspace_id=$1) proposals,(SELECT count(*)::int FROM nm_co.lineage WHERE workspace_id=$1) lineage,(SELECT count(*)::int FROM nm_co.evidence WHERE workspace_id=$1) evidence',[ws])).rows[0]}
try{
 await admin.query("INSERT INTO nm_registry.territory VALUES($1,'synthetic',$1,'v1','functional',NULL,NULL,true)",[geo])
 await admin.query('INSERT INTO nm_registry.mission VALUES($1,true)',[mission])
 await admin.query('INSERT INTO nm_registry.identity VALUES($1,$2,$3,true)',[identity,policy.issuer,'member'])
 await admin.query("INSERT INTO nm_registry.actor VALUES($1,'person','synthetic:proof',true)",[actor])
 await admin.query("INSERT INTO nm_registry.representation VALUES($1,$2,$3,now()-interval '1 hour',now()+interval '1 hour',NULL,'synthetic:proof')",[rep,identity,actor])
 for(const w of [ws,other]){
 await admin.query("INSERT INTO nm_registry.resource VALUES($1,$2,$3,true,'{}')",[w,geo,mission])
 await admin.query('INSERT INTO nm_co.workspace(id) VALUES($1)',[w])
 await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,'edit',now()-interval '1 hour',now()+interval '1 hour',NULL,$6,'synthetic:proof')",[w+':edit',rep,geo,mission,w,actor])
 }
 await assert.rejects(run(cmd(0),outsider),/Forbidden/)
 const ids=[]
 for(const kind of ['actor','role','relation','capability','organization','function','fabric']){const c=cmd(ids.length,kind);await run(c);ids.push(c.id)}
 assert.equal((await counts()).proposals,7)
 const critique=cmd(7,'fabric','critique',[ids[0]]);await run(critique)
 const evolution=cmd(8,'role','evolve',[ids[1]]);await run(evolution)
 const combined=cmd(9,'organization','combine',[critique.id,evolution.id]);await run(combined)
 assert.equal((await run(combined)).replayed,true)
 await assert.rejects(run({...combined,body:{changed:true}}),/Conflict/)
 const foreign=cmd(0,'actor','propose',[],other);await run(foreign)
 await assert.rejects(run(cmd(10,'role','evolve',[foreign.id])),/Invalid lineage/)
 const before=await counts()
 await assert.rejects(run(cmd(10),valid,()=>{throw Error('fault')}),/fault/)
 assert.deepEqual(await counts(),before)
 assert.deepEqual(before,{revision:10,proposals:10,lineage:4,evidence:10})
 const outcomes=await Promise.allSettled(Array.from({length:8},()=>run(cmd(10))))
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(outcomes.filter(x=>x.status==='rejected'&&x.reason.message==='Conflict').length,7)
 const query={workspace:ws,actor}
 await assert.rejects(readGraph(pool,policy,valid,query),/Forbidden/)
 await admin.query("INSERT INTO nm_registry.authority_grant VALUES($1,$2,$3,$4,$5,'read',now()-interval '1 hour',now()+interval '1 hour',NULL,$6,'synthetic:proof')",[ws+':read',rep,geo,mission,ws,actor])
 await assert.rejects(readGraph(pool,policy,outsider,query),/Forbidden/)
 await assert.rejects(readGraph(pool,policy,valid,{...query,workspace:other}),/Forbidden/)
 const page=await readGraph(pool,policy,valid,{...query,limit:5})
 assert.equal(page.nodes.length,5);assert.equal(page.hasMore,true);assert.equal(page.revision,11)
 const second=await readGraph(pool,policy,valid,{...query,after:page.cursor})
 assert.equal(second.nodes.length,6);assert.equal(second.hasMore,false);assert.equal(second.edges.length,4)
 assert.ok([...page.nodes,...second.nodes].every(n=>!('principal' in n)&&!('command_hash' in n)))
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[ws+':read'])
 await assert.rejects(readGraph(pool,policy,valid,query),/Forbidden/)
 console.log('KB08-GRAPH: explicit read grant, workspace isolation, cursor, lineage and revocation PASS')
 await admin.query('UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id=$1',[ws+':edit'])
 await assert.rejects(run(combined),/Forbidden/)
 await assert.rejects(run(cmd(11)),/Forbidden/)
 await assert.rejects(pool.query('DELETE FROM nm_co.evidence'),e=>e.code==='42501')
 console.log('KB08-CO: seven kinds, critique/evolve/combine, lineage scope, replay, rollback, revision race, revocation and evidence mutation denial PASS')
}finally{await pool.end();await admin.end()}
