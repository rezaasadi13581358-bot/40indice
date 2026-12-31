import { useState, type ReactNode } from 'react'
import './gateway.css'
const apps = [
 ['neighborhood','محله‌نگار','زندگی و پیشرفت محله','⌂'],
 ['village','روستانگار','ظرفیت‌های روستایی','♧'],
 ['city','شهرنگار','شناخت و تحول شهر','▥'],
 ['territory','سرزمین‌نگار','آمایش و پیشرفت منطقه‌ای','◎'],
 ['system','نظام‌نگار','نظام‌های عملکردی','◇'],
 ['collaboration','هم‌میدان','همکاری و اقدام مشترک','⊕'],
 ['participation','هم‌سرنوشت','مشارکت مردمی','♡'],
 ['laboratory','آزمایشگاه پیشرفت','آزمون امکان‌های تحول','⚗'],
] as const
export function NegarGateway({onPreview,identityPanel}:{onPreview:()=>void;identityPanel?:(selected:string)=>ReactNode}) {
 const [selected,setSelected]=useState<string|null>(null)
 const name=apps.find(a=>a[0]===selected)?.[1]??'میز کار مشترک'
 return <main className="nm-gateway" lang="fa" dir="rtl">
 <header className="nm-header"><span>نگار من</span><small>درگاه مشترک · نسخه آزمایشی</small></header>
 <section className="nm-hero"><svg viewBox="0 0 100 100" aria-hidden="true">{Array.from({length:8},(_,i)=><rect key={i} x="34" y="12" width="32" height="76" rx="6" fill="none" stroke="#d7bb79" strokeWidth="1.5" transform={`rotate(${i*45} 50 50)`}/>)}<circle cx="50" cy="50" r="13" fill="#d7bb79"/><circle cx="50" cy="50" r="6" fill="#103c39"/></svg><h1>نگار من</h1><p>شناخت سرزمین، مشارکت در ساخت آینده</p></section>
 <div className="nm-content">{selected===null?<><h2>به نگار من خوش آمدید</h2><p>محیط فعالیت خود را انتخاب کنید.</p><div className="nm-grid">{apps.map(([id,title,desc,symbol])=><button type="button" className="nm-tile" key={id} onClick={()=>setSelected(id)}><span aria-hidden="true">{symbol}</span><strong>{title}</strong><small>{desc}</small></button>)}</div><button className="nm-primary" onClick={()=>setSelected('workspace')}>ورود به میز کار من</button></>:<><button className="nm-back" onClick={()=>setSelected(null)}>بازگشت به نگارها ←</button><h2>{name}</h2><section className="nm-panel" aria-label="درگاه هویت مشترک"><h3>درگاه هویت مشترک</h3>{identityPanel?identityPanel(selected):<><p>ورود با شماره همراه و رمز یک‌بارمصرف یا حساب حرفه‌ای و سازمانی، پس از اتصال و اعتبارسنجی سرویس هویت مشترک.</p><button className="nm-primary" disabled>ورود امن — هنوز فعال نیست</button><p role="status">این محیط نمایشی است؛ اطلاعات هویتی دریافت نمی‌کند و دسترسی عملیاتی اعطا نمی‌شود.</p></>}{selected==='participation'&&<button className="nm-secondary" onClick={onPreview}>مشاهده پیش‌نمایش هم‌سرنوشت</button>}</section></>}</div>
 <footer>یک هویت · چند محیط فعالیت · همکاری یکپارچه</footer></main>
}
