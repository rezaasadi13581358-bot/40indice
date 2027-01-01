import { useState } from 'react'
import { ArrowRight, RotateCw, RotateCcw, MessageCircle, GitBranch, ExternalLink } from 'lucide-react'
import registry from '../../infra/negar-mas/roadmap.json'
import './mas-roadmap.css'
import { MasSessionPanel } from './MasSessionPanel'

type Node = {id:string;title:string;state:string;scope?:string;evidence?:string;depends?:string[];stream:number;order:number}
const nodes:Node[]=registry.streams.flatMap((s,stream)=>s.nodes.map((n,order)=>({...n,stream,order})))
const labels:Record<string,string>={'verified-sandbox':'احراز در سندباکس','implemented-unverified':'در اعتبارسنجی','partial-unverified':'ناقص / احراز نشده','specified':'تعریف شده','planned':'برنامه‌ریزی'}
const colors:Record<string,string>={'verified-sandbox':'#087f65','implemented-unverified':'#b76b10','partial-unverified':'#b76b10','specified':'#b76b10','planned':'#8193a3'}
const fa=(n:number)=>n.toLocaleString('fa-IR')
const questions=[{id:'status',label:'چه چیزی تحقق یافته؟'},{id:'depends',label:'به چه مراحل دیگری وابسته است؟'},{id:'limits',label:'چه چیزی هنوز احراز نشده؟'},{id:'next',label:'گام‌های بعدی مرتبط چیست؟'}]
function evidenceLink(value?:string){try{const u=new URL(value??'');return u.protocol==='https:'&&u.hostname==='github.com'?u.href:null}catch{return null}}
export function MasRoadmap({onBack,sessionEnabled=false}:{onBack:()=>void;sessionEnabled?:boolean}){
 const [selected,setSelected]=useState('A2'),[angle,setAngle]=useState(.4),[filter,setFilter]=useState('all'),[question,setQuestion]=useState('status'),[answer,setAnswer]=useState(''),[draft,setDraft]=useState('')
 const active=nodes.find(n=>n.id===selected)??nodes[0]
 const obs=registry.observations.at(-1)!
 const visible=nodes.filter(n=>filter==='all'||String(n.stream)===filter)
 const points=visible.map(n=>{const a=n.stream*2*Math.PI/3+angle,d=1+Math.sin(a)*.19;return {...n,x:450+Math.cos(a)*265/d,y:390-(n.order*(300/Math.max(1,...registry.streams.map(s=>s.nodes.length-1)))+35)/d,d}})
 const by=new Map(points.map(p=>[p.id,p]))
 const link=evidenceLink(active.evidence)
 function choose(id:string){setSelected(id);setAnswer('');setDraft('')}
 function ask(){
 const dependencies=(active.depends??[]).map(id=>nodes.find(n=>n.id===id)).filter((n):n is Node=>!!n)
 const next=nodes.filter(n=>n.depends?.includes(active.id))
 const describe=(list:Node[])=>list.map(n=>n.title+' — '+labels[n.state]).join('؛ ')||'رابطه‌ای در رجیستر ثبت نشده است.'
 setAnswer(question==='depends'?describe(dependencies):question==='next'?describe(next):question==='limits'?(active.scope??'شاهد کافی ثبت نشده است.')+'؛ نتیجه به محیط عملیاتی تعمیم داده نمی‌شود.':labels[active.state]+(link?'؛ شاهد قابل مراجعه است.':'؛ شاهد اجرایی ثبت نشده است.'))
 }
 return <main className="mas-workspace" dir="rtl">
 <header className="mas-header"><div><span className="mas-kicker">نگار من / آزمایشگاه پیشرفت</span><h1>نقشه راه هم‌آفرینی</h1><p>از معرفت و قابلیت تا معماری چندعاملی</p></div><button onClick={onBack}><ArrowRight size={18}/> بازگشت به اطلس</button></header>
 <div className="mas-note" role="status">نسخه {registry.version} · شواهد ثبت‌شده در سندباکس؛ نه وضعیت زنده یا انتشار عمومی</div>
 <div className="mas-kpis"><div><span>هویت‌های آزموده‌شده</span><strong>{fa(obs.independentCommits)}</strong></div><div><span>مشارکت‌های محفوظ</span><strong>{fa(obs.sharedContributions)}</strong></div><div><span>زمان ثبت افزایشی</span><strong>{obs.appendElapsedMs==null?'اندازه‌گیری نشده':fa(obs.appendElapsedMs)+' ms'}</strong></div><div><span>تعارض در بار افزایشی</span><strong>{obs.appendConflicts==null?'نامعلوم':fa(obs.appendConflicts)}</strong></div></div>
 <div className="mas-layout"><section className="mas-panel"><div className="mas-toolbar"><h2><GitBranch size={20}/> مسیرهای موازی</h2><div><button aria-label="چرخش راست" onClick={()=>setAngle(a=>a+.25)}><RotateCw size={18}/></button><button aria-label="چرخش چپ" onClick={()=>setAngle(a=>a-.25)}><RotateCcw size={18}/></button></div></div>
 <div className="mas-filters"><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>همه مسیرها</button>{registry.streams.map((s,i)=><button key={s.id} aria-pressed={filter===String(i)} onClick={()=>{setFilter(String(i));choose(s.nodes[0].id)}}>{s.title}</button>)}</div>
 <svg viewBox="0 0 900 460" className="mas-scene" role="img" aria-label="نقشه راه سه‌بعدی پرسپکتیو"><path d="M70 390 L450 450 L830 390 L450 320Z" fill="#e6eef3" stroke="#afc1cc"/>{points.flatMap(p=>(p.depends??[]).map(id=>{const q=by.get(id);return q?<line key={p.id+id} x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke="#92aabb" strokeWidth="2"/>:null}))}{[...points].sort((a,b)=>b.d-a.d).map(p=><g key={p.id} onClick={()=>choose(p.id)} role="button" tabIndex={0} aria-label={p.title} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(p.id)}}} style={{cursor:'pointer'}}><circle cx={p.x} cy={p.y} r={selected===p.id?13:9} fill={colors[p.state]??'#8193a3'} stroke={selected===p.id?'#163044':'white'} strokeWidth="3"/><text x={p.x} y={p.y-19} textAnchor="middle" fontSize="15" fill="#163044">{p.id} · {p.title}</text></g>)}</svg>
 <div className="mas-legend">سبز: احراز در سندباکس · نارنجی: در آزمون یا ناقص · خاکستری: برنامه‌ریزی</div>
 <label>انتخاب گره<select value={selected} onChange={e=>{setFilter('all');choose(e.target.value)}}>{nodes.map(n=><option key={n.id} value={n.id}>{n.id} — {n.title}</option>)}</select></label></section>
 <aside className="mas-panel"><span className="mas-state" style={{color:colors[active.state]}}>{labels[active.state]}</span><h2>{active.title}</h2><p>{active.scope??'محدوده اعتبارسنجی هنوز ثبت نشده است.'}</p>{link&&<a href={link} target="_blank" rel="noreferrer">مشاهده شاهد <ExternalLink size={15}/></a>}<hr/><h2><MessageCircle size={19}/> گفت‌وگوی موقعیت‌مند</h2><p>از گره انتخابی درباره مسیر و شواهد سؤال کنید.</p><label>پرسش<select value={question} onChange={e=>setQuestion(e.target.value)}>{questions.map(q=><option key={q.id} value={q.id}>{q.label}</option>)}</select></label><button className="mas-primary" onClick={ask}>دریافت پاسخ مستند</button><p aria-live="polite" className="mas-answer">{answer||'پاسخ اینجا نمایش داده می‌شود.'}</p><small>پاسخ ساخت‌یافته است؛ مدل زبانی هنوز متصل نیست.</small><hr/>{sessionEnabled?<MasSessionPanel node={active.id}/>:<><h2>پیش‌نویس هم‌آفرینی</h2><textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="پیشنهاد یا نقد درباره این گره…"/><small>فقط در حافظه همین صفحه؛ ثبت سروری تا اتصال نشست و اختیار فعال نیست.</small><button disabled>ثبت در حافظه مشترک (غیرفعال)</button></>}</aside></div>
 <section className="mas-panel"><h2>شواهد و سنجش پیشرفت</h2><div className="mas-observations">{registry.observations.map(o=><div key={o.run}><a href={evidenceLink(o.evidence)??undefined} target="_blank" rel="noreferrer">Run {o.run}</a><p>{o.sharedElapsedMs} ms / {fa(o.sharedConflicts)} تعارض</p>{'appendElapsedMs' in o&&<p>ثبت افزایشی: {o.appendElapsedMs} ms</p>}</div>)}</div><details><summary>۱۲ شاخص جهت و شتاب</summary>{registry.metrics.map(m=><p key={m.id}>{m.id} · {m.definition} — {m.value===null?'اندازه‌گیری نشده':m.value}</p>)}</details></section>
 </main>
}
