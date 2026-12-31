import assert from 'node:assert/strict'
import pg from 'pg'
import {SandboxRegistry,permits} from './compiled/sandbox.mjs'
import {identityKey} from './compiled/identity.server.mjs'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const clients=[]
async function connect(user,password){const c=new pg.Client({user,password});await c.connect();clients.push(c);return c}
const ids=async(c,table)=>(await c.query('SELECT id FROM nm_registry.'+table+' ORDER BY id')).rows.map(r=>r.id)
const deny=async(c,sql,code='42501')=>assert.rejects(c.query(sql),e=>e.code===code)
let count=0
function pass(label){count++;console.log('PASS '+count+': '+label)}
try{
 const admin=await connect(process.env.PGUSER,process.env.PGPASSWORD)
 const a=await connect('nm_reg_a',process.env.NM_PASS_A),b=await connect('nm_reg_b',process.env.NM_PASS_B),f=await connect('nm_reg_foreign',process.env.NM_PASS_FOREIGN),o=await connect('nm_reg_outsider',process.env.NM_PASS_OUTSIDER)
 for(const x of [a,b,f,o]){
  const role=(await x.query('SELECT current_user AS current,session_user AS session,rolsuper,rolbypassrls,rolcreaterole FROM pg_roles WHERE rolname=current_user')).rows[0]
  assert.equal(role.current,role.session);assert.equal(role.rolsuper,false);assert.equal(role.rolbypassrls,false);assert.equal(role.rolcreaterole,false)
 }
 const tables=(await admin.query("SELECT relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) AS owner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='nm_registry' AND c.relkind='r'")).rows
 assert.equal(tables.length,9);assert.ok(tables.every(t=>t.relrowsecurity&&t.relforcerowsecurity&&t.owner==='nm_reg_owner'))
 pass('four independent non-superuser logins; FORCE RLS on nine tables')
 assert.deepEqual(await ids(a,'identity'),['i-a']);assert.deepEqual(await ids(f,'identity'),['i-foreign'])
 assert.deepEqual(await ids(a,'actor'),['a-group','a-person']);assert.deepEqual(await ids(a,'representation'),['r-a','r-group'])
 assert.deepEqual(await ids(a,'resource'),['res-city','res-functional']);assert.deepEqual(await ids(b,'resource'),['res-child'])
 assert.deepEqual(await ids(f,'resource'),[]);assert.deepEqual(await ids(o,'resource'),[])
 pass('issuer plus subject, multiple actors, scoped resources, outsider denied')
 assert.deepEqual(await ids(a,'authority_grant'),['g-a','g-edit','g-group'])
 assert.deepEqual(await ids(a,'territory'),['t-city','t-functional']);assert.deepEqual(await ids(a,'mission'),['water'])
 assert.deepEqual(await ids(b,'authority_grant'),['g-b'])
 pass('no parent-to-child inheritance, mission bleed, edit-to-read inference, expired or future authority')
 await a.query("SELECT set_config('nm.identity','i-b',false)")
 await a.query("SELECT set_config('nm.actor','b-person',false)")
 assert.deepEqual(await ids(a,'resource'),['res-city','res-functional'])
 await deny(a,'SET ROLE nm_reg_b');await deny(a,'SET ROLE nm_reg_owner');await deny(a,"SET SESSION AUTHORIZATION nm_reg_b")
 await a.query('SET ROLE nm_reg_client');assert.deepEqual(await ids(a,'resource'),['res-city','res-functional']);await a.query('RESET ROLE')
 await deny(a,'SELECT * FROM nm_registry.principal');await deny(a,'SELECT * FROM nm_registry.legacy_actor_link')
 await deny(a,"UPDATE nm_registry.authority_grant SET revoked_at=NULL")
 await deny(a,"UPDATE nm_registry.resource SET payload='{}'")
 await deny(a,"DELETE FROM nm_registry.representation")
 await deny(a,"INSERT INTO nm_registry.identity VALUES ('fake','fake','fake',true)")
 await deny(a,'ALTER TABLE nm_registry.resource DISABLE ROW LEVEL SECURITY')
 pass('GUC spoof, role spoof, registry enumeration, self-grant, mutation and disabling RLS denied')
 await deny(admin,"INSERT INTO nm_registry.identity VALUES ('duplicate','https://synthetic.invalid/issuer-a','same-sub',true)",'23505')
 await deny(admin,"INSERT INTO nm_registry.territory VALUES ('dup','cities','synthetic:city','v2','city','synthetic:city',NULL,true)",'23505')
 await deny(admin,"INSERT INTO nm_registry.territory VALUES ('orphan','cities','missing','v1','city','missing',NULL,true)",'23503')
 await deny(admin,"INSERT INTO nm_registry.representation VALUES ('bad','missing','a-person',now(),now()+interval '1 hour',NULL,'synthetic:rep')",'23503')
 await deny(admin,"INSERT INTO nm_registry.representation VALUES ('bad-time','i-a','a-person',now(),now()-interval '1 hour',NULL,'synthetic:rep')",'23514')
 await deny(admin,"INSERT INTO nm_registry.authority_grant VALUES ('bad','r-a','t-district','water','res-city','read',now(),now()+interval '1 hour',NULL,'issuer','synthetic:grant')",'23503')
 pass('uniqueness, foreign key, exact resource tuple and validity constraints')
 // Independently compare database grants against the existing G08 registry predicate.
 const registry=new SandboxRegistry()
 for(const x of (await admin.query('SELECT id,kind FROM nm_registry.actor WHERE active')).rows)registry.add({...x,roles:[]})
 const reps=(await admin.query("SELECT r.id,r.actor_id AS \"actorId\",i.issuer,i.subject,extract(epoch from r.valid_from)::float8 AS \"from\",extract(epoch from r.valid_until)::float8 AS \"until\",(r.revoked_at IS NOT NULL OR NOT i.active) AS revoked FROM nm_registry.representation r JOIN nm_registry.identity i ON i.id=r.identity_id")).rows.map(x=>({...x,identity:identityKey(x.issuer,x.subject)}))
 const grants=(await admin.query("SELECT representation_id AS \"representationId\",territory_id AS territory,mission_id AS mission,resource_id AS resource,action,extract(epoch from valid_from)::float8 AS \"from\",extract(epoch from valid_until)::float8 AS \"until\",revoked_at IS NOT NULL AS revoked FROM nm_registry.authority_grant")).rows
 const tuples=[['a-person','t-city','water','res-city','read'],['a-group','t-functional','water','res-functional','read'],['a-person','t-district','water','res-child','read'],['a-person','t-city','health','res-health','read'],['a-person','t-city','water','res-edit-only','read'],['a-person','t-city','water','res-edit-only','edit']]
 for(const [actorId,territory,mission,resource,action] of tuples){
  const expected=permits(registry,reps,grants,{identity:identityKey('https://synthetic.invalid/issuer-a','same-sub'),actorId,territory,mission,resource,action,at:Math.floor(Date.now()/1000)})
  const actual=(await a.query('SELECT EXISTS(SELECT 1 FROM nm_registry.authority_grant g JOIN nm_registry.representation r ON r.id=g.representation_id WHERE r.actor_id=$1 AND g.territory_id=$2 AND g.mission_id=$3 AND g.resource_id=$4 AND g.action=$5) AS allowed',[actorId,territory,mission,resource,action])).rows[0].allowed
  assert.equal(actual,expected)
 }
 pass('six normalized grant tuples agree with existing G08 registry predicate (not full record policy)')
 await admin.query("UPDATE nm_registry.authority_grant SET revoked_at=now() WHERE id='g-group'")
 assert.deepEqual(await ids(a,'resource'),['res-city']);assert.deepEqual(await ids(a,'authority_grant'),['g-a','g-edit'])
 await admin.query("UPDATE nm_registry.representation SET revoked_at=now() WHERE id='r-a'")
 assert.deepEqual(await ids(a,'resource'),[]);assert.deepEqual(await ids(a,'representation'),[])
 assert.deepEqual(await ids(b,'resource'),['res-child'])
 await admin.query("UPDATE nm_registry.identity SET active=false WHERE id='i-b'")
 assert.deepEqual(await ids(b,'resource'),[]);assert.deepEqual(await ids(b,'identity'),[])
 pass('grant, representation and identity revocation in already-connected sessions; unaffected territory preserved')
 const again=await connect('nm_reg_a',process.env.NM_PASS_A);assert.deepEqual(await ids(again,'resource'),[])
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM nm_registry.legacy_actor_link')).rows[0].n,1)
 pass('revocation survives reconnect; explicit legacy crosswalk preserved')
 console.log('NM-CORE-002: '+count+' scenario groups passed')
}finally{await Promise.all(clients.map(c=>c.end()))}
