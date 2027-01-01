import {useRef,useState} from 'react'
import {importTerritorialSlice,type LocalLead} from '../../lib/hs-data/territorial-atlas'
type Slice=ReturnType<typeof importTerritorialSlice>
const lenses=['سازمان اجتماعی','شبکه همکاری فرضی','سازمان فضایی','کارکرد و کیفیت','حکمرانی و اختیار','منابع و خلأها'] as const
export function TerritorialAtlasWorkspace(){
 const [atlasFile,setAtlasFile]=useState<File|null>(null),[localFile,setLocalFile]=useState<File|null>(null),[data,setData]=useState<Slice|null>(null),[error,setError]=useState('')
 const [lens,setLens]=useState<typeof lenses[number]>(lenses[0]),[func,setFunc]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState<LocalLead|null>(null)
 const generation=useRef(0)
 function reset(){generation.current++;setData(null);setError('');setSelected(null)}
 async function load(){
  if(!atlasFile||!localFile)return
  reset();const seq=generation.current
  try{if(atlasFile.size>5_000_000||localFile.size>1_000_000)throw Error('SOURCE_TOO_LARGE')
   const [a,l]=await Promise.all([atlasFile.text(),localFile.text()])
   const result=importTerritorialSlice(JSON.parse(a),JSON.parse(l))
   if(seq===generation.current){setData(result);setFunc('');setQuery('')}
  }catch{if(seq===generation.current)setError('منبع نامعتبر یا نیازمند بازبینی است')}
 }
 const matching=data?.leads.filter(l=>(!func||data.links.some(x=>x.functionId===func&&x.leadId===l.id))&&JSON.stringify(l).includes(query))??[]
 const functions=data?.functions.filter(f=>!func||f['شناسه']===func)??[]
 return <section dir="rtl" lang="fa" className="hs-panel" style={{maxWidth:1000,margin:'24px auto',padding:16,overflowWrap:'anywhere'}}>
  <h2>عباس‌آباد | تحقق محلی نظام سلامت</h2><p>منبع محلی؛ پیوندهای پیشنهادی و آزمون‌نشده. هیچ اختیار یا رابطه واقعی از این فایل اثبات نمی‌شود.</p>
  <label>رجیستر نظام‌نگار<input type="file" accept=".json" onChange={e=>{reset();setAtlasFile(e.target.files?.[0]??null)}}/></label>
  <label>اطلس اجتماعی محله<input type="file" accept=".json" onChange={e=>{reset();setLocalFile(e.target.files?.[0]??null)}}/></label>
  <button type="button" disabled={!atlasFile||!localFile} onClick={()=>void load()}>بررسی و اتصال محلی منابع</button>
  {error&&<p role="alert">{error}</p>}
  {data&&<>
   <p>{data.leads.length} سرنخ · {data.links.length} فرضیه همکاری · بدون مختصات احرازشده</p>
   <label>کارکرد سلامت<select value={func} onChange={e=>{setFunc(e.target.value);setSelected(null)}}><option value="">همه</option>{data.functions.map(f=><option key={f['شناسه']} value={f['شناسه']}>{f['کارکرد']}</option>)}</select></label>
   <label>جست‌وجوی اطلس<input value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}}/></label>
   <div style={{display:'flex',flexWrap:'wrap',gap:8}}>{lenses.map(l=><button type="button" key={l} aria-pressed={lens===l} onClick={()=>{setLens(l);setSelected(null)}}>{l}</button>)}</div>
   {lens==='سازمان اجتماعی'&&matching.map(l=><article key={l.id}><button type="button" onClick={()=>setSelected(l)}>{l.name}</button><p>{l.evidence_level} · {l.status}</p></article>)}
   {selected&&<article><h3>{selected.name}</h3><p>{selected.note}</p><p>{selected.source} · {selected.date}</p></article>}
   {lens==='شبکه همکاری فرضی'&&functions.map(f=><article key={f['شناسه']}><h3>{f['کارکرد']}</h3><p>پیوند پیشنهادی، نه رابطه واقعی:</p>{matching.filter(l=>data.links.some(x=>x.leadId===l.id&&x.functionId===f['شناسه'])).map(l=><p key={l.id}>{l.id} · {l.name}</p>)}</article>)}
   {lens==='سازمان فضایی'&&<article><p>مرز، مختصات مقصد و مسیر قابل پیمایش احراز نشده‌اند؛ نقشه یا زمان سفر محاسبه نمی‌شود.</p>{matching.map(l=><p key={l.id}>{l.name} · {l.area} · موقعیت نامعلوم</p>)}</article>}
   {lens==='کارکرد و کیفیت'&&functions.map(f=><article key={f['شناسه']}><h3>{f['کارکرد']}</h3><p>{f['غایت اصلی']} · {f['نیاز']} · {f['قابلیت لازم']}</p><p>{f['سنجه پیشنهادی']} · فاقد مشاهده معتبر</p></article>)}
   {lens==='حکمرانی و اختیار'&&data.governance.map(g=><article key={g['شناسه جدید']}><h3>{g['سطح جدید']}</h3><p>{g['نوع اختیار یا نقش']} · {g['حد مسئولیت']}</p><p>مبنای تاریخی؛ اختیار محلی احراز نشده</p></article>)}
   {lens==='منابع و خلأها'&&matching.map(l=><article key={l.id}><h3>{l.name}</h3><p>{l.source} · {l.date}</p><p>{l.note}</p></article>)}
  </>}
 </section>
}
