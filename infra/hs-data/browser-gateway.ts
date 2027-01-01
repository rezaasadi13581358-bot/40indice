// Loopback CI fixture only. No production route or Keycloak login.
import {execFileSync} from 'node:child_process'
import {generateKeyPairSync,sign} from 'node:crypto'
import {SandboxRegistry} from '../../src/lib/actor-registry/sandbox'
import {identityKey} from '../../src/lib/actor-registry/identity.server'
import {loadAuthorizedExplore,type AuthoritySnapshot,type MetadataSnapshot} from '../../src/lib/hs-data/gateway.server'
import {readExploreSlice} from '../../src/lib/hs-data/read.server'
const dbUrl='postgresql://hs_reader:hs_reader_test_only@127.0.0.1:5432/hs_data_test'
function guard(){
 if(process.env.HS_BROWSER_TEST!=='1'||process.env.ATLAS_DB_URL!==dbUrl||process.env.PGDATABASE!=='hs_data_test'||process.env.PGHOST!=='127.0.0.1')throw Error('DISPOSABLE_TEST_ONLY')
}
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://sandbox.invalid/realm',audience:'hs-api',clientId:'hs-test',keys:[{kid:'test',kty:'RSA',n:jwk.n!,e:jwk.e!}]}
function token(sub:string){
 const now=Math.floor(Date.now()/1000),enc=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const body=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:policy.issuer,aud:policy.audience,azp:policy.clientId,typ:'Bearer',sub,iat:now-1,exp:now+60})
 return body+'.'+sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url')
}
function authority():AuthoritySnapshot{
 const now=Math.floor(Date.now()/1000),registry=new SandboxRegistry()
 const entries=[{id:'one',geo:'synthetic:pilot'},{id:'two',geo:'synthetic:other'}]
 for(const e of entries)registry.add({id:e.id,kind:'person',roles:['observer']})
 return {revision:'fixture-a1',policy,registry,
 representations:entries.map(e=>({id:'rep-'+e.id,identity:identityKey(policy.issuer,e.id),actorId:e.id,from:now-3600,until:now+3600})),
 grants:entries.map(e=>({representationId:'rep-'+e.id,territory:e.geo,mission:'fixture-health',resource:'res-'+e.id,action:'read',from:now-3600,until:now+3600})),
 bindings:entries.map(e=>({geographyId:e.geo,timePeriod:'2026',capitalId:'human',mission:'fixture-health',resource:'res-'+e.id,source:{id:'fixture-allowed',version:'1',accessLevel:'test'}}))}
}
async function metadata():Promise<MetadataSnapshot>{
 guard()
 const raw=execFileSync('psql',['-X','-At','-v','ON_ERROR_STOP=1','-c',"SELECT json_build_object('revision',revision,'definitions',definitions) FROM hs_fixture.metadata_snapshot WHERE active"],{encoding:'utf8',timeout:5000,env:{...process.env,PGUSER:'hs_reader',PGPASSWORD:'hs_reader_test_only'}})
 return JSON.parse(raw)
}
export async function browserRead(session:string|undefined,input:unknown){
 guard()
 const sub=session===process.env.HS_SESSION_ONE&&session?'one':session===process.env.HS_SESSION_TWO&&session?'two':null
 if(!sub)throw Error('DENIED')
 return loadAuthorizedExplore(token(sub),input,{loadAuthority:async()=>authority(),loadMetadata:metadata,read:readExploreSlice})
}

 // Durable event cursor is server-internal; never returned to browser. Only synthetic fixture.
export function browserEventCursor():string{
 guard()
 return execFileSync('psql',['-X','-At','-v','ON_ERROR_STOP=1','-c','SELECT coalesce(max(id),0) FROM hs_fixture.change_outbox'],{encoding:'utf8',timeout:5000,env:{...process.env,PGUSER:'hs_reader',PGPASSWORD:'hs_reader_test_only'}}).trim()
}
