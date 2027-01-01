import {useState} from 'react'
import {parseAtlas,rows,systemSlice,type Atlas,type AtlasRow} from '../../lib/hs-data/semantic-atlas'
const lenses=['نظام‌ها','کارکردها و قابلیت‌ها','حکمرانی','روابط و دستگاه‌ها','سنجه‌های پیشنهادی','امکان و آینده','منابع'] as const
export function SemanticAtlasWorkspace(){
 const [atlas,setAtlas]=useState<Atlas|null>(null),[error,setError]=useState(''),[system,setSystem]=useState(''),[lens,setLens]=useState<typeof lenses[number]>('نظام‌ها'),[query,setQuery]=useState(''),[selected,setSelected]=useState<AtlasRow|null>(null)
 const [serial,setSerial]=useState(0)
 async function load(file:File|undefined){
  if(!file)return
  setAtlas(null);setSelected(null);setError('')
  try{if(file.size>5_000_000)throw Error('SOURCE_TOO_LARGE');const next=parseAtlas(JSON.parse(await file.text()));setAtlas(next);setSystem(rows(next,'systems')[0]?.['کد']??'');setQuery('');setLens('نظام‌ها')}
  catch{setError('فایل معتبر نیست؛ رجیستر فعال نشد')}
 }
 const s=atlas&&system?systemSlice(atlas,system):null
 let list:AtlasRow[]=[]
 if(atlas&&s)switch(lens){
 case 'نظام‌ها':list=rows(atlas,'systems');break
 case 'کارکردها و قابلیت‌ها':list=s.functions;break
 case 'حکمرانی':list=s.governance;break
 case 'روابط و دستگاه‌ها':list=[...s.partners,...s.relations,...s.devices];break
 case 'سنجه‌های پیشنهادی':list=s.qualityProposals.map(r=>({'شناسه کارکرد':r.functionId,'تعریف پیشنهادی':r.definition,'مقدار':'فاقد مشاهده معتبر','وضعیت':'نامزد؛ تطبیق علمی انجام نشده'}));break
 case 'امکان و آینده':list=[...rows(atlas,'future'),...rows(atlas,'trials')];break
 case 'منابع':list=rows(atlas,'sources');break
 }
 const matches=list.filter(row=>Object.values(row).join(' ').includes(query))
 return <section dir="rtl" lang="fa" className="hs-panel" style={{maxWidth:1000,margin:'24px auto',padding:16,overflowWrap:'anywhere'}}>
 <h2>نظام‌نگار | کاوش چندعدسی</h2>
 <p>منبع تاریخی و پیشنهادی؛ هیچ رابطه، اختیار یا مقدار میدانی از این فایل تأیید نمی‌شود.</p>
 <label>بارگذاری محلی رجیستر معرفتی<input key={serial} type="file" accept=".json,application/json" onChange={e=>void load(e.target.files?.[0])}/></label>
 <button type="button" onClick={()=>{setAtlas(null);setSelected(null);setSerial(x=>x+1);setError('')}}>پاک کردن منبع محلی</button>
 {error&&<p role="alert">{error}</p>}
 {atlas&&s&&<>
 <p>منشأ: {atlas.source.filename} · نسخه {atlas.version} · {atlas.status}</p>
 <label>نظام عملکردی<select aria-label="نظام عملکردی" value={system} onChange={e=>{setSystem(e.target.value);setSelected(null);setQuery('')}}>{rows(atlas,'systems').map(r=><option key={r['کد']} value={r['کد']}>{r['عنوان مبنا']}</option>)}</select></label>
 <div style={{display:'flex',flexWrap:'wrap',gap:8}}>{lenses.map(l=><button type="button" key={l} aria-pressed={lens===l} onClick={()=>{setLens(l);setSelected(null);setQuery('')}}>{l}</button>)}</div>
 <label>جست‌وجوی برش<input value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}}/></label>
 <p>تعداد ردیف‌های منطبق: {matches.length.toLocaleString('fa-IR')}</p>
 <div style={{display:'grid',gap:8}}>{matches.slice(0,100).map((r,i)=><button key={i} type="button" onClick={()=>setSelected(r)} style={{textAlign:'right',padding:10}}>{Object.values(r).slice(0,4).join(' · ')}</button>)}</div>
 {matches.length>100&&<p>فقط ۱۰۰ ردیف اول؛ با جست‌وجو محدود کنید.</p>}
 {selected&&<dl>{Object.entries(selected).map(([k,v])=><div key={k}><dt><strong>{k}</strong></dt><dd>{v||'—'}</dd></div>)}</dl>}
 </>}
 </section>
}
