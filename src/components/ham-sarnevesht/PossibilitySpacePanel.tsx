import {useState} from 'react'
import {ProgressLabPanel} from './ProgressLabPanel'
import type {Realization} from '../../lib/hs-data/function-realization'
import {abbasabadSpace} from '../../lib/hs-data/abbasabad-possibilities'
const labels={unknown:'وضعیت شواهد فعلی','no-consent':'فرض آزمایشی: عدم رضایت','no-permission':'فرض آزمایشی: فقدان اختیار'} as const
export function PossibilitySpacePanel({data}:{data:Realization}){
 const [scenario,setScenario]=useState<keyof typeof labels>('unknown')
 const [selected,setSelected]=useState(0)
 const space=abbasabadSpace(data,scenario),candidate=space.candidates[selected]??space.candidates[0]
 return <section aria-label="آزمایشگاه امکان تحول" style={{marginTop:24,padding:12,border:'1px solid #bbc9c1',overflowWrap:'anywhere'}}>
 <h3>فضای امکان‌های تحول | نمونه آزمایشی TPE</h3>
 <p>ترکیب نقش، عامل و قابلیت جدید؛ هیچ گزینه‌ای مجاز یا اولویت‌بندی‌شده نیست.</p>
 <label>سناریوی آزمون<select value={scenario} onChange={e=>{setScenario(e.target.value as keyof typeof labels);setSelected(0)}}>{Object.entries(labels).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
 <p>{space.examined.toLocaleString('fa-IR')} ترکیب بررسی‌شده · {space.candidates.filter(c=>c.status==='BLOCKED').length.toLocaleString('fa-IR')} مسدود · {space.candidates.filter(c=>c.status==='INSUFFICIENT_EVIDENCE').length.toLocaleString('fa-IR')} فاقد شواهد کافی</p>
 <label>ترکیب<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{space.candidates.map((c,i)=><option key={c.id} value={i}>{i+1} — {c.choices.map(o=>o.label).join(' / ')}</option>)}</select></label>
 {candidate&&<><p role="status">{candidate.status==='BLOCKED'?'مسدود در سناریوی آزمون':'نیازمند شواهد و بررسی'}</p>{candidate.choices.map(o=><p key={o.id}>{o.label} · {o.kind==='reuse'?'سرنخ موجود':'پیدایش پیشنهادی'}</p>)}
 <p>قیود حل‌نشده: {candidate.unknowns.length} · موانع: {candidate.blockers.length}</p>
 <p>منابع زمانی: نامعلوم. اختیار واقعی: ارزیابی نشده. اجرا: ممنوع در این نمونه.</p></>}
 {candidate&&<ProgressLabPanel key={candidate.id} candidateId={candidate.id}/>}
 </section>
}
