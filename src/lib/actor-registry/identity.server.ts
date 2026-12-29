import { createPublicKey, verify } from 'node:crypto'
import { permits, type SandboxRegistry, type Representation, type Grant } from './sandbox'
type Policy = {issuer:string; audience:string; clientId:string; keys:readonly {kid:string; kty:string; n:string; e:string; alg?:string; use?:string}[]}
function decode(s:string):Record<string,unknown>{
 if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Unauthorized')
 const v=JSON.parse(Buffer.from(s,'base64url').toString('utf8'))
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Unauthorized')
 return v
}
export function verifyAccessToken(token:string,policy:Policy,now=Math.floor(Date.now()/1000)){
 if(token.length>16384||!Number.isFinite(now))throw Error('Unauthorized')
 const parts=token.split('.');if(parts.length!==3)throw Error('Unauthorized')
 const [h,p,s]=parts
 const header=decode(h), claims=decode(p)
 if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit!==undefined||! /^[A-Za-z0-9_-]+$/.test(s))throw Error('Unauthorized')
 const keys=policy.keys.filter(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'))
 if(keys.length!==1)throw Error('Unauthorized')
 const {n,e}=keys[0]
 const key=createPublicKey({key:{kty:'RSA',n,e},format:'jwk'})
 if((key.asymmetricKeyDetails?.modulusLength??0)<2048||!verify('RSA-SHA256',Buffer.from(h+'.'+p),key,Buffer.from(s,'base64url')))throw Error('Unauthorized')
 const aud=claims.aud
 if(claims.iss!==policy.issuer||claims.azp!==policy.clientId||claims.typ!=='Bearer'||!(aud===policy.audience||(Array.isArray(aud)&&aud.includes(policy.audience)))||typeof claims.sub!=='string'||!claims.sub||typeof claims.exp!=='number'||!Number.isFinite(claims.exp)||claims.exp<=now||typeof claims.iat!=='number'||!Number.isFinite(claims.iat)||claims.iat>now||(claims.nbf!==undefined&&(typeof claims.nbf!=='number'||!Number.isFinite(claims.nbf)||claims.nbf>now)))throw Error('Unauthorized')
 return {issuer:policy.issuer,subject:claims.sub}
}
export const identityKey=(issuer:string,subject:string)=>JSON.stringify([issuer,subject])
// All policy, registry, representations and grants must be supplied by trusted server code.
export function authorizeSandbox(token:string,policy:Policy,registry:SandboxRegistry,reps:Representation[],grants:Grant[],request:{actorId:string;territory:string;mission:string;action:string;resource:string}){
 const at=Math.floor(Date.now()/1000)
 try{const id=verifyAccessToken(token,policy,at);return permits(registry,reps,grants,{...request,identity:identityKey(id.issuer,id.subject),at})}catch{return false}
}
