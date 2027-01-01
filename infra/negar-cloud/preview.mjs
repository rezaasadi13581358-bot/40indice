import pg from 'pg'
import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
const pool=process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:3000,query_timeout:3000,idleTimeoutMillis:10000}):null
let pending=null;
pool?.on('error',()=>console.warn('NM RC4 idle database connection error'));
async function probe(){
 if(!pool)return 'missing';
 if(!pending)pending=(async()=>{try{
 const r=await pool.query("SELECT current_database() = $1 AS expected, 1 AS probe",[process.env.EXPECTED_DATABASE_NAME||'negar_rc4_sandbox_db']);
 return r.rows[0]?.expected&&r.rows[0]?.probe===1?'connected':'wrong_database';
 }catch{return 'unreachable'}})().finally(()=>{pending=null});
 return pending;
}
console.log('NM RC4 database probe:',await probe())
const root=resolve('dist-render')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
createServer(async(req,res)=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 const p=new URL(req.url,'http://localhost').pathname
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}
 if(p==='/healthz'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok',mode:'preview',identity:false}))}
 if(p==='/readyz'){const db=await probe();res.writeHead(db==='connected'?200:503,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:db==='connected'?'ready':'not_ready',mode:'preview',identity:false,database:db==='connected',databaseProbe:db}))}
 if(p.startsWith('/api/')||p.startsWith('/auth/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end('{"error":"integration_not_enabled"}')}
 try{const f=resolve(root,'.'+decodeURIComponent(p==='/'?'/index.html':p));if(!f.startsWith(root+sep)||!(await stat(f)).isFile())throw Error();const data=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data)}catch{res.writeHead(404);res.end()}
}).listen(Number(process.env.PORT||10000),'0.0.0.0')
