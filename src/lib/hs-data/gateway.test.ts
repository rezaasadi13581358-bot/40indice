// @vitest-environment node
import {generateKeyPairSync,sign} from 'node:crypto'
import {describe,it,expect,vi} from 'vitest'
import {SandboxRegistry} from '../actor-registry/sandbox'
import {identityKey} from '../actor-registry/identity.server'
import {loadAuthorizedExplore,type AuthoritySnapshot,type GatewayDeps,type ExploreRequest} from './gateway.server'
import {projectSlice,type Definition,type ObservationRow} from './contract'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const jwk=publicKey.export({format:'jwk'})
const policy={issuer:'https://sandbox.invalid/realm',audience:'hs-api',clientId:'hs-test',keys:[{kid:'test',kty:'RSA',n:jwk.n!,e:jwk.e!}]}
function token(sub='one',expired=false){
 const now=Math.floor(Date.now()/1000);const enc=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:policy.issuer,aud:policy.audience,azp:policy.clientId,typ:'Bearer',sub,iat:now-100,exp:expired?now-1:now+600})
 return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url')
}
const req:ExploreRequest={actorId:'actor-one',geographyId:'synthetic:pilot',timePeriod:'2026',capitalId:'human'}
const def:Definition={code:'TEST-1',capital:'human',nameFa:'سنجه مصنوعی',definition:'test',unit:'percent',version:'1',calibration:'PROVISIONAL',frequency:'annual'}
const row:ObservationRow={id:'visible',indicatorId:def.code,capitalId:'human',geographyId:req.geographyId,timePeriod:req.timePeriod,rawValue:57,unit:'percent',sourceId:'s1',sourceVersion:'1',accessLevel:'test',sourceName:'synthetic',validationStatus:'VALID',missingness:'SIMULATED',calculationVersion:'1',uncertainty:.1,qualityFlags:[]}
function fixture(){
 const now=Math.floor(Date.now()/1000);const registry=new SandboxRegistry()
 registry.add({id:'actor-one',kind:'person',roles:['observer']});registry.add({id:'actor-two',kind:'person',roles:['observer']})
 const authority:AuthoritySnapshot={revision:'a1',policy,registry,
 representations:[{id:'r1',identity:identityKey(policy.issuer,'one'),actorId:'actor-one',from:now-60,until:now+600},{id:'r2',identity:identityKey(policy.issuer,'two'),actorId:'actor-two',from:now-60,until:now+600}],
 grants:[{representationId:'r1',territory:req.geographyId,mission:'health-test',resource:'resource-1',action:'read',from:now-60,until:now+600}],
 bindings:[{geographyId:req.geographyId,timePeriod:req.timePeriod,capitalId:req.capitalId,mission:'health-test',resource:'resource-1',source:{id:'s1',version:'1',accessLevel:'test'}},
 {geographyId:req.geographyId,timePeriod:req.timePeriod,capitalId:req.capitalId,mission:'health-test',resource:'resource-2',source:{id:'s2',version:'1',accessLevel:'restricted'}}]}
 const loadAuthority=vi.fn(async()=>authority)
 const loadMetadata=vi.fn(async()=>({revision:'m1',definitions:[def]}))
 const read=vi.fn<GatewayDeps['read']>(async(q,s,d)=>projectSlice(q,s,d,[row,{...row,id:'private',sourceId:'s2',accessLevel:'restricted'}]))
 return {authority,deps:{loadAuthority,loadMetadata,read},read,loadAuthority,loadMetadata}
}
describe('HS-DATA-003 internal gateway',()=>{
 it('uses existing signed identity and exact explicit resource grant; excludes private source',async()=>{
  const f=fixture();const r=await loadAuthorizedExplore(token(),req,f.deps)
  expect(r.metadataRevision).toBe('m1');expect(r.slice.cards[0].observations.map(o=>o.id)).toEqual(['visible'])
  expect(f.read.mock.calls[0][1].sources).toEqual([{id:'s1',version:'1',accessLevel:'test'}])
 })
 it('rejects invalid, expired and other identity before DB access',async()=>{
  const f=fixture();for(const t of ['invalid',token('one',true),token('two')])await expect(loadAuthorizedExplore(t,req,f.deps)).rejects.toThrow('DENIED')
  expect(f.read).not.toHaveBeenCalled()
 })
 it('rejects actor, territory, period and capital substitution',async()=>{
  const f=fixture();for(const q of [{...req,actorId:'actor-two'},{...req,geographyId:'synthetic:other'},{...req,timePeriod:'2025'},{...req,capitalId:'social'}])await expect(loadAuthorizedExplore(token(),q,f.deps)).rejects.toThrow('DENIED')
  expect(f.read).not.toHaveBeenCalled()
 })
 it('rejects caller supplied grants or scope',async()=>{
  const f=fixture();await expect(loadAuthorizedExplore(token(),{...req,sources:[{id:'s2'}]},f.deps)).rejects.toThrow('INVALID_QUERY');expect(f.read).not.toHaveBeenCalled()
 })
 it('rejects revoked representation or grant and duplicate resource binding',async()=>{
  const f=fixture();f.authority.grants[0].revoked=true;await expect(loadAuthorizedExplore(token(),req,f.deps)).rejects.toThrow('DENIED')
  f.authority.grants[0].revoked=false;f.authority.representations[0].revoked=true;await expect(loadAuthorizedExplore(token(),req,f.deps)).rejects.toThrow('DENIED')
  f.authority.representations[0].revoked=false;f.authority.bindings=[...f.authority.bindings,{...f.authority.bindings[0],timePeriod:'2025'}];await expect(loadAuthorizedExplore(token(),req,f.deps)).rejects.toThrow('DENIED')
  expect(f.read).not.toHaveBeenCalled()
 })
 it('suppresses result if grant revoked during read',async()=>{
  const f=fixture();f.loadAuthority.mockResolvedValueOnce(f.authority).mockResolvedValueOnce({...f.authority,revision:'a2',grants:f.authority.grants.map(g=>({...g,revoked:true}))})
  await expect(loadAuthorizedExplore(token(),req,f.deps)).rejects.toThrow('DENIED');expect(f.read).toHaveBeenCalledOnce()
 })
 it('rejects changed metadata during read, then loads new definition without code change',async()=>{
  const f=fixture();const next={revision:'m2',definitions:[def,{...def,code:'TEST-2'}]}
  f.loadMetadata.mockResolvedValueOnce({revision:'m1',definitions:[def]}).mockResolvedValueOnce(next)
  await expect(loadAuthorizedExplore(token(),req,f.deps)).rejects.toThrow('STALE_CONTEXT')
  f.loadMetadata.mockResolvedValue(next);const r=await loadAuthorizedExplore(token(),req,f.deps)
  expect(r.metadataRevision).toBe('m2');expect(r.slice.cards.map(c=>c.definition.code)).toEqual(['TEST-1','TEST-2'])
 })
})
