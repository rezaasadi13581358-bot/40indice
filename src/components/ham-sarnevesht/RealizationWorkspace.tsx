import {useRef,useState} from 'react'
import {PossibilitySpacePanel} from './PossibilitySpacePanel'
import {abbasabadRealization} from '../../lib/hs-data/abbasabad-realization'
import {analyzeRealization,prepareCollaborationDraft,type Realization} from '../../lib/hs-data/function-realization'
const stages={C:'ظرفیت',A:'دسترسی',U:'استفاده',E:'تجربه',O:'پیامد'}
export function RealizationWorkspace(){
 const [a,setA]=useState<File|null>(null),[l,setL]=useState<File|null>(null),[f,setF]=useState('FS-02.1'),[data,setData]=useState<Realization|null>(null),[error,setError]=useState('')
 const generation=useRef(0)
 function reset(){generation.current++;setData(null);setError('')}
 async function load(){
  if(!a||!l)return;reset();const seq=generation.current
  try{if(a.size>5_000_000||l.size>1_000_000)throw Error('SOURCE_TOO_LARGE');const [aa,ll]=await Promise.all([a.text(),l.text()]);const next=abbasabadRealization(JSON.parse(aa),JSON.parse(ll),f);analyzeRealization(next);if(seq===generation.current)setData(next)}
  catch{if(seq===generation.current)setError('منبع نیازمند بازبینی است')}
 }
 const result=data?analyzeRealization(data):null
 function download(id:string){if(!data)return;const blob=new Blob([JSON.stringify(prepareCollaborationDraft(data,id),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='HS-COLLAB-DRAFT-001.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <section dir="rtl" lang="fa" className="hs-panel" style={{maxWidth:1000,margin:'24px auto',padding:16}}>
 <h2>موتور شناخت تحقق کارکرد</h2><p>آزمایشی · منابع محلی · نه مجوز اجرا</p>
 <label>منبع نظام‌نگار<input type="file" accept=".json" onChange={e=>{reset();setA(e.target.files?.[0]??null)}}/></label>
 <label>منبع اطلس محله<input type="file" accept=".json" onChange={e=>{reset();setL(e.target.files?.[0]??null)}}/></label>
 <label>کارکرد<select value={f} onChange={e=>{reset();setF(e.target.value)}}><option value="FS-02.1">دسترسی به درمان</option><option value="FS-02.2">پیشگیری</option><option value="FS-02.3">بازتوانی</option></select></label>
 <button disabled={!a||!l} onClick={()=>void load()}>تحلیل تحقق کارکرد</button>{error&&<p role="alert">{error}</p>}
 {result&&data&&<>
 <h3>زنجیره کیفیت تحقق</h3>{result.profile.map(p=><p key={p.stage}>{stages[p.stage]}: {p.value===null?'نامعلوم':p.value}</p>)}
 <h3>سازمان موجود، مطلوب و ممکن</h3><p>سازمان موجود احراز نشده؛ مطلوب نیازمند توافق؛ موارد زیر سرنخ امکان هستند.</p>
 {result.elements.map(n=><p key={n.id}>{n.name} · {n.fieldConfirmed?'تأیید میدانی':'نیازمند بررسی'}</p>)}
 <h3>گلوگاه‌ها</h3><p>خلأ داده با گلوگاه اثبات‌شده یکسان نیست. {result.evidenceGaps.length} مرحله فاقد سنجه معتبر.</p>
 <h3>امکان‌های همکاری</h3>{result.possibilities.map(p=><article key={p.id}><strong>{p.title}</strong><p>{p.mechanism}</p><p>معیار ابطال: {p.falsification}</p><p>توقف: {p.stop}</p><button onClick={()=>download(p.id)}>دریافت پیش‌نویس بررسی هم‌میدان</button></article>)}
 <PossibilitySpacePanel data={data}/>
 </>}
 </section>
}
