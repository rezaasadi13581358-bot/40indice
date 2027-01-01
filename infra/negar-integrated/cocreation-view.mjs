// Mount inside authenticated shell; getToken supplied by trusted session integration.
export function mountCocreation(root,{workspace,actor,getToken}){
 root.dir='rtl';root.replaceChildren()
 const status=document.createElement('p'), canvas=document.createElement('canvas'), detail=document.createElement('p'), controls=document.createElement('div')
 canvas.width=900;canvas.height=560;canvas.style.width='100%';canvas.style.touchAction='none'
 root.append(status,controls,canvas,detail)
 let nodes=[],edges=[],angle=.45,revision=0,selected=null,points=[]
 const ctx=canvas.getContext('2d'),kinds=['actor','role','relation','capability','organization','function','fabric'],labels=['عامل','نقش','رابطه','قابلیت','سازمان','کارکرد','بافتار']
 function draw(){
 ctx.clearRect(0,0,900,560);ctx.fillStyle='#f5f7fa';ctx.fillRect(0,0,900,560)
 points=nodes.map(n=>{const k=kinds.indexOf(n.kind),a=k*2*Math.PI/7+angle+n.revision*.17,z=Math.min(180,Math.log1p(n.revision)*35),d=600/(600+Math.sin(a)*150);return {n,x:450+Math.cos(a)*300*d,y:420-z*d+Math.sin(a)*110*d,d}})
 const by=new Map(points.map(p=>[p.n.id,p]))
 ctx.strokeStyle='#8798aa';for(const e of edges){const a=by.get(e.child),b=by.get(e.parent);if(a&&b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
 for(const p of [...points].sort((a,b)=>a.d-b.d)){ctx.beginPath();ctx.arc(p.x,p.y,p.n.id===selected?13:8,0,Math.PI*2);ctx.fillStyle=p.n.id===selected?'#b45309':'#087f8c';ctx.fill();ctx.font='14px sans-serif';ctx.fillStyle='#24364b';ctx.fillText(labels[kinds.indexOf(p.n.kind)]+' '+p.n.revision,p.x+12,p.y)}
 }
 async function request(path,options={}){const token=await getToken();if(!token)throw Error('نشست معتبر لازم است');const r=await fetch(path,{...options,headers:{...options.headers,Authorization:'Bearer '+token},cache:'no-store'});if(!r.ok)throw Error('خطای دسترسی یا تعارض: '+r.status);return r.json()}
 async function refresh(){
 try{let nextNodes=[],nextEdges=[],after=0,latest=0;for(let i=0;i<50;i++){const p=await request('/api/co/graph?'+new URLSearchParams({workspace,actor,after:String(after),limit:'100'}));nextNodes.push(...p.nodes);nextEdges.push(...p.edges);latest=p.revision;if(!p.hasMore)break;if(p.cursor<=after||i===49)throw Error('گراف بیش از سقف نمایش است');after=p.cursor}
 nodes=nextNodes;edges=nextEdges;revision=latest;status.textContent='نسخه '+revision+' | '+nodes.length+' پیشنهاد';draw()
 }catch(e){nodes=[];edges=[];selected=null;detail.textContent='';draw();status.textContent=e.message;throw e}
 }
 function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;controls.append(b)}
 button('چرخش راست',()=>{angle+=.25;draw()});button('چرخش چپ',()=>{angle-=.25;draw()});button('تازه‌سازی',()=>refresh().catch(()=>{}))
 canvas.addEventListener('click',e=>{const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*900/b.width,y=(e.clientY-b.top)*560/b.height;const p=[...points].reverse().find(p=>Math.hypot(x-p.x,y-p.y)<18);if(!p)return;selected=p.n.id;detail.textContent=labels[kinds.indexOf(p.n.kind)]+' | '+p.n.operation+' | '+JSON.stringify(p.n.body);draw()})
 return {refresh,async propose({kind,operation,parents,body,id=crypto.randomUUID()}){const result=await request('/api/co/proposal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspace,actor,id,kind,operation,parents,body,expectedRevision:revision})});await refresh();return result}}
}
