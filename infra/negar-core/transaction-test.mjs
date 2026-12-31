import assert from 'node:assert/strict'
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto'
import pg from 'pg'
import {actors} from './compiled/sandbox.mjs'
import {identityKey} from './compiled/identity.server.mjs'
import {G08_SYNTHETIC_TERRITORY as geo} from './compiled/g08-cycle.server.mjs'
import {execute,revokeSynthetic} from './transaction.mjs'
assert.equal(process.env.PGHOST,'localhost')
assert.equal(process.env.PGDATABASE,'nm_core_test')
const pool=new pg.Pool({max:55})
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://synthetic.invalid/realm',audience:'kh-api',clientId:'kh-local',keys:[{kid:'test',kty:'RSA',n:jwk.n,e:jwk.e}]}
const now=Math.floor(Date.now()/1000),key=sub=>identityKey(policy.issuer,sub)
function token(sub){
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:policy.issuer,aud:policy.audience,azp:policy.clientId,sub,typ:'Bearer',iat:now-5,exp:now+3600})
 return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
}
const id='synthetic:nm-core-cycle'
const members=[{sub:'farmer',actor:'farmer',local:'local-farmer',role:'farmer',actions:['edit','submit','read','simulate']},{sub:'reviewer',actor:'water',local:'local-reviewer',role:'reviewer',actions:['review','approve','reject']}]
const authority={actors,representations:members.map((m,i)=>({id:'r'+i,identity:key(m.sub),actorId:m.actor,from:now-60,until:now+3600})),grants:members.flatMap((m,i)=>m.actions.map(action=>({representationId:'r'+i,territory:geo,mission:'water',resource:id,action,from:now-60,until:now+3600}))),bindings:members.map(m=>({identityKey:key(m.sub),registryActorId:m.actor,localActorId:m.local,actor:{id:m.local,role:m.role,active:true,scopes:[geo]}}))}
const initial={submission:{id,ownerId:'local-farmer',geographyId:geo,mission:'water',status:'draft',requestId:randomUUID(),revision:1,payload:{retained:'synthetic:prior-data'}},origin:{identityKey:key('farmer'),registryActorId:'farmer',localActorId:'local-farmer'},transitions:[]}
const plan={synthetic:true,version:'kh-we-water-income-v1',intervention:'cooperative-marketing',sourceRef:'synthetic:source-1',baseline:{netIncomeRialsPerSeason:100000000,netWaterDepletionM3PerSeason:1000},projected:{netIncomeRialsPerSeason:110000000,netWaterDepletionM3PerSeason:950}}
const cmd=(kind,rev,actorId='farmer')=>({kind,actorId,recordId:id,requestId:randomUUID(),expectedRevision:rev,...(kind==='edit'?{plan}:{})})
const farmer=token('farmer'),reviewer=token('reviewer')
const run=(t,c,h)=>execute(pool,policy,t,c,h)
async function snapshot(){
 const r=await pool.query('SELECT revision,snapshot,(SELECT count(*)::int FROM nm_core.receipt) AS receipts,(SELECT count(*)::int FROM nm_core.evidence) AS evidence FROM nm_core.state WHERE id=$1',[id])
 return r.rows[0]
}
try{
 await pool.query('INSERT INTO nm_core.authority VALUES(1,$1)',[JSON.stringify(authority)])
 await pool.query('INSERT INTO nm_core.state VALUES($1,1,$2)',[id,JSON.stringify(initial)])
 await assert.rejects(run(token('outsider'),cmd('edit',1)),/Forbidden/)
 const rollback=cmd('edit',1)
 await assert.rejects(run(farmer,rollback,()=>{throw Error('Injected failure')}),/Injected failure/)
 let s=await snapshot();assert.equal(s.revision,1);assert.equal(s.receipts,0);assert.equal(s.evidence,0)
 console.log('G08-C rollback: state, receipt and evidence unchanged')
 const commands=Array.from({length:50},()=>cmd('edit',1))
 const race=await Promise.allSettled(commands.map(c=>run(farmer,c)))
 const winners=race.flatMap((r,i)=>r.status==='fulfilled'?[i]:[])
 assert.equal(winners.length,1);assert.equal(race.filter(r=>r.status==='rejected'&&/Conflict/.test(String(r.reason))).length,49)
 const winning=commands[winners[0]]
 const replays=await Promise.all(Array.from({length:50},()=>run(farmer,winning)))
 assert.ok(replays.every(r=>r.replayed&&r.next.submission.revision===2))
 s=await snapshot();assert.equal(s.revision,2);assert.equal(s.receipts,1);assert.equal(s.evidence,1)
 console.log('G08-C 50 concurrent distinct commands: 1 commit / 49 conflicts; 50 idempotent retries: 0 extra commits')
 await assert.rejects(run(farmer,{...winning,plan:{...plan,sourceRef:'synthetic:different'}}),/Conflict/)
 await assert.rejects(run(reviewer,winning),/Conflict/)
 const submitted=await run(farmer,cmd('submit',2));assert.equal(submitted.next.submission.status,'submitted')
 await assert.rejects(run(farmer,cmd('approve',3)),/Forbidden/)
 const approved=await run(reviewer,cmd('approve',3,'water'));assert.equal(approved.next.submission.status,'verified')
 const simulated=await run(farmer,cmd('simulate',4));assert.equal(simulated.simulation.decision,'CANDIDATE')
 s=await snapshot();assert.equal(s.revision,5);assert.equal(s.receipts,4);assert.equal(s.evidence,4);assert.equal(s.snapshot.submission.payload.retained,'synthetic:prior-data')
 await revokeSynthetic(pool,'r0','edit')
 await assert.rejects(run(farmer,winning),/Forbidden/)
 const after=await snapshot();assert.deepEqual(after,s)
 console.log('G08-C lifecycle, exact request binding, independent approval, live grant revocation and evidence integrity passed')
 // Fresh pool proves committed data is not merely retained in application memory.
 const second=new pg.Pool({max:1});try{const result=await second.query('SELECT revision FROM nm_core.state WHERE id=$1',[id]);assert.equal(result.rows[0].revision,5)}finally{await second.end()}
 console.log('G08-C durable read from independent connection passed')
}finally{await pool.end()}
