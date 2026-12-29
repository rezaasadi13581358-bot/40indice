import {generateKeyPairSync,sign} from 'node:crypto'
import {describe,it,expect} from 'vitest'
import {verifyAccessToken,authorizeSandbox,identityKey} from './identity.server'
import {SandboxRegistry,actors} from './sandbox'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://sandbox.invalid/realm',audience:'kh-api',clientId:'kh-we-local',keys:[{kid:'test',kty:'RSA',n:jwk.n!,e:jwk.e!}]}
const now=Math.floor(Date.now()/1000)
const claims={iss:policy.issuer,aud:policy.audience,azp:policy.clientId,typ:'Bearer',sub:'synthetic',iat:now-10,exp:now+3600}
const enc=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url')
function token(overrides:Record<string,unknown>={},header:Record<string,unknown>={}){
 const data=enc({alg:'RS256',kid:'test',...header})+'.'+enc({...claims,...overrides})
 return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
}
describe('G05 G06 synthetic signed access tokens',()=>{
 it('accepts verified identity',()=>expect(verifyAccessToken(token(),policy,now)).toEqual({issuer:policy.issuer,subject:'synthetic'}))
 it('rejects invalid claims and algorithm',()=>{for(const c of [{iss:'other'},{aud:'other'},{azp:'other'},{exp:now},{nbf:now+1},{typ:'ID'},{sub:''}])expect(()=>verifyAccessToken(token(c),policy,now)).toThrow();expect(()=>verifyAccessToken(token({},{alg:'none'}),policy,now)).toThrow()})
 it('rejects tampered payload and unknown key',()=>{const [h,,s]=token().split('.');expect(()=>verifyAccessToken(h+'.'+enc({...claims,sub:'attacker'})+'.'+s,policy,now)).toThrow();expect(()=>verifyAccessToken(token({},{kid:'other'}),policy,now)).toThrow()})
 it('requires explicit representation and scoped grant',()=>{const registry=new SandboxRegistry();actors.forEach(a=>registry.add(a));const reps=[{id:'r',identity:identityKey(policy.issuer,'synthetic'),actorId:'coop',from:now-60,until:now+3600}];const grants=[{representationId:'r',territory:'khomein',mission:'water',action:'read',resource:'farm',from:now-60,until:now+3600}];const req={actorId:'coop',territory:'khomein',mission:'water',action:'read',resource:'farm'};expect(authorizeSandbox(token(),policy,registry,reps,grants,req)).toBe(true);expect(authorizeSandbox(token({sub:'outsider'}),policy,registry,reps,grants,req)).toBe(false);expect(authorizeSandbox(token(),policy,registry,reps,grants,{...req,actorId:'monitor'})).toBe(false);expect(authorizeSandbox(token(),policy,registry,reps,grants,{...req,territory:'ahvaz'})).toBe(false);expect(authorizeSandbox(token(),policy,registry,reps,grants.map(g=>({...g,revoked:true})),req)).toBe(false)})
})
