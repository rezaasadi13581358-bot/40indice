import {useState} from 'react'
import {NetworkResiliencePanel} from './NetworkResiliencePanel'
import {labFixture,runProgressLab} from '../../lib/hs-data/progress-lab'
const names:Record<string,string>={normal:'شرایط عادی فرضی','resource-loss':'کاهش منابع و تغییر هزینه همکاری',withdrawal:'خروج داوطلبانه',revocation:'لغو اختیار'}
export function ProgressLabPanel({candidateId}:{candidateId:string}){
 const [shock,setShock]=useState('normal')
 const r=runProgressLab(labFixture(candidateId)),runs=r.runs.filter(x=>x.shockId===shock)
 const labels=(id:string)=>id==='no-action'?'عدم مداخله':id==='comparison-priority'?'بدیل فرضی با اولویت گروهی':'ترکیب منتخب (پارامتر فرضی مشترک)'
 return <section aria-label="آزمایشگاه پویایی" style={{marginTop:20,border:'1px solid #bbc9c1',padding:12}}>
 <h3>آزمایشگاه پویایی امکان تحول</h3><p>مدل مصنوعی، بدون داده واقعی عباس‌آباد. شناسه ترکیب فقط برای ردیابی است؛ ظرفیت و رفتار عامل‌ها کالیبره نشده‌اند.</p>
 <label>تنش<select value={shock} onChange={e=>setShock(e.target.value)}>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {runs.map(s=><article key={s.organizationId} style={{borderBottom:'1px solid #bbc9c1',padding:8}}><h4>{labels(s.organizationId)}</h4>
 <p>خدمت تکمیل‌شده: {s.served} از {s.arrived} · تقاضای باقیمانده: {s.unmet}</p>
 {s.groupMetrics.map(g=><p key={g.id}>{g.id}: {g.served} از {g.arrived} · انباشت صف: {g.queueExposure}</p>)}
 <p>شکاف پوشش: {s.equityGap===null?'نامعلوم':(100*s.equityGap).toFixed(1)+' واحد درصد'} · پذیرش داوطلبانه در مدل: {s.voluntaryAcceptance===null?'نامعلوم':(100*s.voluntaryAcceptance).toFixed(1)+'٪'}</p>
 <p>خدمت تکمیل‌شده در هر گام: {s.trace.map(t=>t.served).join('، ')}</p></article>)}
 <p>کمترین افزایش خدمت در چهار سناریو: {r.comparisons[0].worstAdditionalServed} · تصمیم: بدون انتخاب خودکار</p>
 <p>این سنجه‌ها نماینده محدود دسترسی و اختیار انتخاب در مدل‌اند؛ کیفیت زندگی یا عاملیت واقعی را اندازه نمی‌گیرند.</p>
 <NetworkResiliencePanel/>
 </section>
}
