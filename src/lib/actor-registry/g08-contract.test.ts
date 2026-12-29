import {generateKeyPairSync,sign} from 'node:crypto'
import {describe,it,expect} from 'vitest'
import {authorizeG08} from './g08-contract.server'
import {identityKey} from './identity.server'
import {SandboxRegistry,actors} from './sandbox'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://sandbox.invalid/realm',audience:'kh-api',clientId:'kh-local',keys:[{kid:'test',kty:'RSA',n:jwk.n!,e:jwk.e!}]}
const now=Math.floor(Date.now()/1000)
function token(sub='synthetic',issuer=policy.issuer){
 const enc=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:issuer,aud:policy.audience,azp:policy.clientId,typ:'Bearer',sub,iat:now-10,exp:now+3600})
 return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
}
function fixture(){
 const registry=new SandboxRegistry();actors.forEach(a=>registry.add(a))
 const deps={policy,registry,representations:[{id:'r',identity:identityKey(policy.issuer,'synthetic'),actorId:'coop',from:now-60,until:now+3600}],grants:[{representationId:'r',territory:'khomein',mission:'water',action:'edit',resource:'record-1',from:now-60,until:now+3600}]}
 const request={actorId:'coop',territory:'khomein',mission:'water',action:'edit',resource:'record-1'}
 const actor={id:'local-1',role:'farmer' as const,active:true,scopes:['khomein']}
 const record={id:'record-1',mission:'water',ownerId:'local-1',geographyId:'khomein',status:'draft' as const}
 const binding={registryActorId:'coop',localActorId:'local-1'}
 return {deps,request,actor,record,binding}
}
describe('G08-A sandbox composition',()=>{
 it('allows only intersection of explicit grant and local policy',()=>{const f=fixture();expect(authorizeG08(token(),f.deps,f.request,f.actor,f.record,'edit',f.binding)).toBe(true)})
 it('rejects invalid token, outsider and foreign issuer',()=>{const f=fixture();for(const t of ['invalid',token('outsider'),token('synthetic','foreign')])expect(authorizeG08(t,f.deps,f.request,f.actor,f.record,'edit',f.binding)).toBe(false)})
 it('rejects mismatched record, mission, territory and action',()=>{const f=fixture();for(const c of [{resource:'record-2'},{mission:'health'},{territory:'ahvaz'},{action:'read'}])expect(authorizeG08(token(),f.deps,{...f.request,...c},f.actor,f.record,'edit',f.binding)).toBe(false)})
 it('rejects missing or mismatched binding',()=>{const f=fixture();for(const b of [null,{...f.binding,localActorId:'other'},{...f.binding,registryActorId:'group'}])expect(authorizeG08(token(),f.deps,f.request,f.actor,f.record,'edit',b)).toBe(false)})
 it('rejects revoked grant and inactive local actor',()=>{const f=fixture();expect(authorizeG08(token(),{...f.deps,grants:f.deps.grants.map(g=>({...g,revoked:true}))},f.request,f.actor,f.record,'edit',f.binding)).toBe(false);expect(authorizeG08(token(),f.deps,f.request,{...f.actor,active:false},f.record,'edit',f.binding)).toBe(false)})
 it('rejects cross-owner edits even with registry grant',()=>{const f=fixture();expect(authorizeG08(token(),f.deps,f.request,f.actor,{...f.record,ownerId:'other'},'edit',f.binding)).toBe(false)})
})
