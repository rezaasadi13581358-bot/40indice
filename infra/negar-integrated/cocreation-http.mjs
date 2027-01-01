import {readGraph,appendProposal} from './cocreation.mjs'
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
function reply(res,status,data){res.writeHead(status,headers);res.end(JSON.stringify(data))}
async function body(req){
 const chunks=[];let size=0
 for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error('Payload too large');chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('Invalid JSON')}
}
// Mount only in isolated host; trusted policy and database pool injected by server.
// No cookies, no cross-origin permission, no fallback principal.
export function graphHandler(pool,policy){
 return async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost')
 const method=req.method
 if(!((method==='GET'&&url.pathname==='/api/co/graph')||(method==='POST'&&url.pathname==='/api/co/proposal')))return reply(res,404,{error:'Not found'})
 const auth=req.headers.authorization
 if(typeof auth!=='string'||!/^Bearer [A-Za-z0-9_.-]+$/.test(auth)||auth.length>16391)return reply(res,401,{error:'Unauthorized'})
 const token=auth.slice(7)
 if(method==='GET'){
 const q=url.searchParams
 const result=await readGraph(pool,policy,token,{workspace:q.get('workspace'),actor:q.get('actor'),after:Number(q.get('after')??0),limit:Number(q.get('limit')??100)})
 return reply(res,200,result)
 }
 if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return reply(res,415,{error:'Unsupported media type'})
 const result=await appendProposal(pool,policy,token,await body(req))
 return reply(res,result.replayed?200:201,result)
 }catch(e){
 const m=e instanceof Error?e.message:''
 const status=m==='Unauthorized'?401:m==='Forbidden'?403:m==='Conflict'?409:m==='Payload too large'?413:/^Invalid /.test(m)?400:500
 return reply(res,status,{error:status===500?'Internal error':m})
 }
 }
}
