import { useState } from 'react';
import { groups, actors, entries, visibleEntries, addDemoEntry } from '../lib/iran-stronger/club';
import type { Entry, EntryKind, Visibility } from '../lib/iran-stronger/club';

const labels: Record<EntryKind,string> = {experience:'تجربه',need:'نیاز',capability:'قابلیت',proposal:'پیشنهاد'};
export default function IranStrongerClubDemo() {
 const [groupId,setGroupId]=useState(groups[0].id);
 const [items,setItems]=useState<Entry[]>([...entries]);
 const [query,setQuery]=useState('');
 const [kind,setKind]=useState<EntryKind>('experience');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [visibility,setVisibility]=useState<Visibility>('public');
 const [error,setError]=useState('');
 const group=groups.find(g=>g.id===groupId)!;
 return <main dir="rtl" style={{maxWidth:960,margin:'auto',padding:16,lineHeight:1.8}}>
 <h1>باشگاه گروه‌ها و کنشگران</h1>
 <p role="status">نمونه مصنوعی محلی؛ اطلاعات واقعی وارد نکنید. انتخاب گروه شبیه‌سازی است، نه احراز هویت.</p>
 <label>جست‌وجوی گروه <input value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <nav aria-label="گروه‌های آزمایشی" style={{display:'flex',flexWrap:'wrap',gap:8}}>
 {groups.filter(g=>[g.name,g.field,g.territory].join(' ').includes(query)).map(g=><button type="button" key={g.id} aria-pressed={groupId===g.id} onClick={()=>{setGroupId(g.id);setTitle('');setDescription('');setError('');}}>{g.name}</button>)}
 </nav>
 <section><h2>{group.name}</h2><p>{group.mission} | {group.territory} | {group.field}</p>
 <h3>کنشگران آزمایشی</h3>{actors.filter(a=>a.groupId===groupId).map(a=><p key={a.id}>{a.alias} — {a.skill} — {a.role}</p>)}
 <h3>مدخل‌های گروه</h3>{visibleEntries(items,groupId).filter(e=>e.groupId===groupId).map(e=><article key={e.id}><strong>{labels[e.kind]}: {e.title}</strong><p>{e.description} — {e.visibility==='public'?'عمومی':'خصوصی آزمایشی'}</p></article>)}</section>
 <section><h2>ثبت مدخل مصنوعی</h2><form style={{display:'grid',gap:12}} onSubmit={e=>{e.preventDefault();try{setItems(addDemoEntry(items,groupId,{id:crypto.randomUUID(),groupId,kind,title,description,visibility}));setTitle('');setDescription('');setError('');}catch{setError('ثبت ناموفق؛ اطلاعات را بررسی کنید.');}}}>
 <label>نوع <select value={kind} onChange={e=>setKind(e.target.value as EntryKind)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>عنوان <input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>شرح <textarea required maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <label>نمایش <select value={visibility} onChange={e=>setVisibility(e.target.value as Visibility)}><option value="public">عمومی</option><option value="private">خصوصی آزمایشی</option></select></label>
 <button type="submit">ثبت آزمایشی</button>{error&&<p role="alert">{error}</p>}
 </form></section><p>داده‌ها فقط در حافظه این صفحه باقی می‌مانند.</p></main>;
}
