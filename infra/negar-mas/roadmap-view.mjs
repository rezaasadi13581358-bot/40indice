const el=id=>document.getElementById(id)
const states={'verified-sandbox':'احراز شده در سندباکس','implemented-unverified':'پیاده‌سازی شده، آزمون نشده','partial-unverified':'ناقص یا احراز نشده','specified':'تعریف شده','planned':'برنامه‌ریزی شده'}
const colors={'verified-sandbox':'#16815f','implemented-unverified':'#b87518','partial-unverified':'#b87518','specified':'#b87518','planned':'#8496a5'}
let angle=.4,points=[],nodes=[],registry
const canvas=el('scene'),ctx=canvas.getContext('2d')
function draw(){
 ctx.clearRect(0,0,900,500);ctx.fillStyle='#f0f5f9';ctx.fillRect(0,0,900,500)
 points=nodes.map(n=>{const a=n.stream*2*Math.PI/3+angle,z=n.order*(340/Math.max(1,...registry.streams.map(s=>s.nodes.length-1)))+45,depth=1+Math.sin(a)*.22;return {n,x:450+Math.cos(a)*250/depth,y:445-z/depth,depth}})
 const by=new Map(points.map(p=>[p.n.id,p]))
 for(const p of points)for(const d of p.n.depends??[]){const q=by.get(d);if(q){ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(p.x,p.y);ctx.strokeStyle='#90a8ba';ctx.lineWidth=2;ctx.stroke()}}
 for(const p of [...points].sort((a,b)=>b.depth-a.depth)){ctx.beginPath();ctx.arc(p.x,p.y,p.n.id===el('node').value?12:8,0,Math.PI*2);ctx.fillStyle=colors[p.n.state]??'#8496a5';ctx.fill();ctx.fillStyle='#163044';ctx.font='15px sans-serif';ctx.textAlign='center';ctx.fillText(p.n.id+' '+p.n.title,p.x,p.y-16)}
}
function selected(){return nodes.find(n=>n.id===el('node').value)}
function select(){const n=selected();el('details').textContent=n.title+' | '+states[n.state]+'\n'+(n.scope??'محدوده اعتبارسنجی هنوز ثبت نشده است');const a=el('evidence');a.hidden=!n.evidence;if(n.evidence){const u=new URL(n.evidence);if(u.protocol==='https:'&&u.hostname==='github.com')a.href=u.href;else a.hidden=true}el('answer').textContent='';draw()}
function answer(){const n=selected(),q=el('question').value;el('answer').textContent=q==='depends'?(n.depends??[]).map(id=>{const x=nodes.find(y=>y.id===id);return x.title+' — '+states[x.state]}).join('؛ ')||'وابستگی ثبت نشده است.':q==='limits'?(n.scope??'شاهد کافی برای احراز این مرحله ثبت نشده است.')+'؛ نتیجه به محیط عملیاتی تعمیم داده نمی‌شود.':states[n.state]+(n.evidence?'؛ پیوند شاهد در همین صفحه موجود است.':'؛ شاهد اجرایی ثبت نشده است.')}
try{
 const res=await fetch('./roadmap.json',{cache:'no-store'});if(!res.ok)throw Error('registry unavailable');registry=await res.json()
 nodes=registry.streams.flatMap((s,stream)=>s.nodes.map((n,order)=>({...n,stream,order})))
 el('version').textContent='نسخه '+registry.version+' | تصویر ثبت‌شده شواهد، نه وضعیت زنده'
 for(const n of nodes){const o=document.createElement('option');o.value=n.id;o.textContent=n.id+' — '+n.title;el('node').append(o)}
 for(const o of registry.observations){const p=document.createElement('p');p.textContent='Run '+o.run+' | '+o.scope+' | strict: '+o.sharedElapsedMs+' ms / '+o.sharedConflicts+' conflicts'+(o.appendElapsedMs!=null?' | append: '+o.appendElapsedMs+' ms / '+o.appendConflicts+' conflicts':'');el('observations').append(p)}
 for(const m of registry.metrics){const p=document.createElement('p');p.textContent=m.id+' — '+m.definition+' : '+(m.value===null?'اندازه‌گیری نشده':m.value+' '+m.unit);el('metrics').append(p)}
 el('node').onchange=select;el('ask').onclick=answer;el('left').onclick=()=>{angle+=.25;draw()};el('right').onclick=()=>{angle-=.25;draw()}
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*900/r.width,y=(e.clientY-r.top)*500/r.height;const p=points.find(p=>Math.hypot(p.x-x,p.y-y)<18);if(p){el('node').value=p.n.id;select()}}
 select()
}catch{el('version').textContent='خطا: رجیستر در دسترس نیست؛ وضعیت ساختگی نمایش داده نمی‌شود.';el('ask').disabled=true}
