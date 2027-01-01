import {useState} from 'react'
import {compareNetwork,resilienceFixture} from '../../lib/hs-data/network-resilience'
export function NetworkResiliencePanel(){
 const [consent,setConsent]=useState(true),[permission,setPermission]=useState(true)
 const r=compareNetwork(resilienceFixture(true,consent,permission))
 return <section dir="rtl" style={{padding:12,border:'1px solid #bbc9c1',marginTop:16}}>
 <h3>تاب‌آوری شبکه‌ای | آزمایش مصنوعی</h3><p>اختلال هم‌زمان انرژی و ظرفیت جابه‌جایی؛ روابط و اعداد فرضی‌اند.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>رضایت فرضی عامل جایگزین</label>
 <label><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>اختیار فرضی عامل جایگزین</label>
 {r.comparison.map(n=><p key={n.id}>{({power:'انرژی',transport:'حمل‌ونقل',local:'ظرفیت محلی',health:'سلامت'} as Record<string,string>)[n.id]}: تغییر تجمعی خدمت {n.additionalService.toFixed(1)}؛ کمترین پوشش {Math.round(n.minimumCoverage*100)}٪</p>)}
 <p>مسیر جایگزین فعال در مدل: {r.alternative.activated.length}؛ بدون مجوز اجرای واقعی</p>
 <p>توزیع متناسب با تقاضا فرض شده است؛ عدالت واقعی یا پیدایش خودجوش عامل جدید اثبات نمی‌شود.</p>
 </section>
}
