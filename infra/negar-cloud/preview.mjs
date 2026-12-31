import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
const root=resolve('dist-render')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
createServer(async(req,res)=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 const p=new URL(req.url,'http://localhost').pathname
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}
 if(p==='/healthz'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok',mode:'preview',identity:false,database:false}))}
 if(p.startsWith('/api/')||p.startsWith('/auth/')){res.writeHead(503,{'Content-Type':'application/json'});return res.end('{"error":"integration_not_enabled"}')}
 try{const f=resolve(root,'.'+decodeURIComponent(p==='/'?'/index.html':p));if(!f.startsWith(root+sep)||!(await stat(f)).isFile())throw Error();const data=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:data)}catch{res.writeHead(404);res.end()}
}).listen(Number(process.env.PORT||10000),'0.0.0.0')
