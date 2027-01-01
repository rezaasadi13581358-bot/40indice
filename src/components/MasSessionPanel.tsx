import { useEffect, useState } from 'react'
type Session={actor:string;provider:string}
type Proposal={id:string;revision:number;operation:string;body:{title?:string;node?:string}}
type Graph={revision:number;nodes:Proposal[];cursor:number;hasMore:boolean}
type Draft={from:string;text?:string;references?:string[];error?:string}
async function request<T>(path:string,data?:unknown):Promise<T>{
 const response=await fetch('/api/mas/'+path,{credentials:'same-origin',cache:'no-store',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})})
 if(!response.ok)throw Error(String(response.status))
 return response.json() as Promise<T>
}
export function MasSessionPanel({node}:{node:string}){
 const [session,setSession]=useState<Session|null>(null),[graph,setGraph]=useState<Graph|null>(null),[draft,setDraft]=useState(''),[operation,setOperation]=useState('propose'),[parent,setParent]=useState(''),[second,setSecond]=useState(''),[question,setQuestion]=useState(''),[answers,setAnswers]=useState<Draft[]>([]),[status,setStatus]=useState('در حال بررسی نشست'),[busy,setBusy]=useState(false)
 async function load(){let after=0;const nodes:Proposal[]=[];for(let i=0;i<50;i++){const g=await request<Graph>('graph?after='+after);nodes.push(...g.nodes);if(!g.hasMore){setGraph({...g,nodes});return}if(g.cursor<=after)break;after=g.cursor}throw Error('Graph limit')}
 useEffect(()=>{let active=true;request<Session>('session').then(s=>{if(active){setSession(s);setStatus('نشست معتبر');void load().catch(()=>{if(active){setGraph(null);setStatus('خواندن حافظه مجاز نیست')}})}}).catch(()=>{if(active)setStatus('ورود لازم است')});return()=>{active=false}},[])
 async function act(fn:()=>Promise<void>){setBusy(true);try{await fn()}catch(e){setStatus('درخواست انجام نشد: '+(e instanceof Error?e.message:'خطا'));setAnswers([]);setGraph(null)}finally{setBusy(false)}}
 if(!session)return <section><h2>حافظه مشترک</h2><p role="status">{status}</p><a href="/auth/login">ورود امن به محیط آزمون</a></section>
 return <section><h2>حافظه مشترک</h2><p role="status">{status}</p><button disabled={busy} onClick={()=>void act(async()=>{await request('logout',{});setSession(null);setGraph(null);setAnswers([]);setDraft('');setQuestion('');setStatus('خروج انجام شد')})}>خروج از نشست</button> <button disabled={busy} onClick={()=>void act(async()=>{await load();setStatus('حافظه بازیابی شد')})}>تازه‌سازی حافظه</button>
 <p>مشارکت‌های ثبت‌شده: {graph?.nodes.length??'نامعلوم'}</p>
 {graph?.nodes.map(n=><p key={n.id}>{n.revision} · {n.body.title} ({n.operation})</p>)}
 <label>نوع مشارکت<select value={operation} onChange={e=>setOperation(e.target.value)}><option value="propose">پیشنهاد</option><option value="critique">نقد</option><option value="combine">ترکیب</option></select></label>
 {operation!=='propose'&&<label>پیشنهاد مبنا<select value={parent} onChange={e=>setParent(e.target.value)}><option value="">انتخاب کنید</option>{graph?.nodes.map(n=><option value={n.id} key={n.id}>{n.body.title}</option>)}</select></label>}
 {operation==='combine'&&<label>پیشنهاد دوم<select value={second} onChange={e=>setSecond(e.target.value)}><option value="">انتخاب کنید</option>{graph?.nodes.map(n=><option value={n.id} key={n.id}>{n.body.title}</option>)}</select></label>}
 <textarea aria-label="متن مشارکت" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={4000}/>
 <button disabled={busy||!graph||!draft.trim()||(operation!=='propose'&&!parent)||(operation==='combine'&&(!second||parent===second))} onClick={()=>void act(async()=>{const result=await request<{revision:number}>('proposal',{node,text:draft,id:crypto.randomUUID(),revision:graph!.revision,operation,parents:operation==='propose'?[]:operation==='critique'?[parent]:[parent,second]});setDraft('');setStatus('ثبت موفق، نسخه '+result.revision);await load()})}>ثبت در حافظه مشترک</button>
 <h2>همکاران شناخت، نقد و آفرینش</h2><small>{session.provider==='fixture'?'پاسخ آزمایشی قاعده‌مند؛ نه مدل زبانی واقعی.':'مدل هوش مصنوعی هنوز در دسترس نیست.'}</small>
 <textarea aria-label="پرسش از عامل‌ها" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2000}/>
 <button disabled={busy||!question.trim()||session.provider==='unavailable'} onClick={()=>void act(async()=>{const r=await request<{drafts:Draft[]}>('ask',{node,question});setAnswers(r.drafts);setStatus('پیش‌نویس عامل‌ها دریافت شد؛ هنوز ثبت نشده است')})}>دریافت سه دیدگاه</button>
 {answers.map(a=><div key={a.from}><strong>{a.from.split(':').at(-1)}</strong><p>{a.text??'عامل ناموفق'}</p><small>{a.references?.join('، ')}</small></div>)}
 </section>
}
