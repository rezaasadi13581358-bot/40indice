// HS-DATA-003: internal only. No public server function or production route.
import { authorizeSandbox } from '../actor-registry/identity.server'
import { CAPITAL_IDS, authorizeRead, type ApprovedSource, type Definition, type ExploreQuery, type ExploreSlice, type ReadScope } from './contract'
type Authority = Parameters<typeof authorizeSandbox>
export type SourceBinding = { geographyId:string; timePeriod:string; capitalId:ExploreQuery['capitalId']; mission:string; resource:string; source:ApprovedSource }
export type AuthoritySnapshot = {
  revision:string; policy:Authority[1]; registry:Authority[2]; representations:Authority[3]; grants:Authority[4]; bindings:readonly SourceBinding[]
}
export type MetadataSnapshot = { revision:string; definitions:readonly Definition[] }
// Trusted server constructs these dependencies. No caller-supplied authority or metadata over HTTP.
export type GatewayDeps = {
  loadAuthority:()=>Promise<AuthoritySnapshot>; loadMetadata:()=>Promise<MetadataSnapshot>;
  read:(query:ExploreQuery,scope:ReadScope,definitions:readonly Definition[])=>Promise<ExploreSlice>
}
export type ExploreRequest=ExploreQuery & {actorId:string}
export function parseExploreRequest(input:unknown):ExploreRequest {
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_QUERY')
  const v=input as Record<string,unknown>
  const keys=['actorId','geographyId','timePeriod','capitalId']
  if(Object.keys(v).some(k=>!keys.includes(k))||keys.some(k=>typeof v[k]!=='string')||
    !/^[A-Za-z0-9:_-]{1,80}$/.test(v.actorId as string)||! /^[A-Za-z0-9:_-]{1,80}$/.test(v.geographyId as string)||
    !(v.timePeriod as string).trim()||(v.timePeriod as string).length>40||
    !CAPITAL_IDS.includes(v.capitalId as ExploreQuery['capitalId']))throw Error('INVALID_QUERY')
  return {actorId:v.actorId as string,geographyId:v.geographyId as string,timePeriod:v.timePeriod as string,capitalId:v.capitalId as ExploreQuery['capitalId']}
}
function scopeFor(token:string,r:ExploreRequest,a:AuthoritySnapshot):ReadScope {
  if(!a.revision)throw Error('DENIED')
  // Each resource id must identify exactly one immutable approved tuple.
  const resources=new Set<string>()
  for(const b of a.bindings){if(!b.resource||!b.mission||resources.has(b.resource))throw Error('DENIED');resources.add(b.resource)}
  const sources=a.bindings.filter(b=>b.geographyId===r.geographyId&&b.timePeriod===r.timePeriod&&b.capitalId===r.capitalId&&
    authorizeSandbox(token,a.policy,a.registry,a.representations,a.grants,{actorId:r.actorId,territory:r.geographyId,mission:b.mission,action:'read',resource:b.resource}))
    .map(b=>({id:b.source.id,version:b.source.version,accessLevel:b.source.accessLevel}))
  const scope={geographyId:r.geographyId,timePeriod:r.timePeriod,sources}
  authorizeRead(r,scope)
  return scope
}
function sourceKey(s:ApprovedSource){return JSON.stringify([s.id,s.version,s.accessLevel])}
function sameScope(a:ReadScope,b:ReadScope){return JSON.stringify(a.sources.map(sourceKey).sort())===JSON.stringify(b.sources.map(sourceKey).sort())}
export async function loadAuthorizedExplore(token:string,input:unknown,deps:GatewayDeps){
  const r=parseExploreRequest(input)
  const q:ExploreQuery={geographyId:r.geographyId,timePeriod:r.timePeriod,capitalId:r.capitalId}
  const a=await deps.loadAuthority()
  const scope=scopeFor(token,r,a)
  const m=await deps.loadMetadata()
  if(!m.revision||!m.definitions.length)throw Error('METADATA_UNAVAILABLE')
  // Snapshot contains only explicitly reviewed, displayable definitions. No invented scientific definitions.
  const result=await deps.read(q,scope,m.definitions)
  // Fail closed when authority or metadata changes while reading. Not a distributed atomic guarantee.
  const current=await deps.loadMetadata()
  const latest=await deps.loadAuthority()
  const checked=scopeFor(token,r,latest)
  if(a.revision!==latest.revision||!sameScope(scope,checked)||m.revision!==current.revision)throw Error('STALE_CONTEXT')
  return {metadataRevision:m.revision,slice:result}
}
