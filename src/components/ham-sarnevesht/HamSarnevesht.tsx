import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { journeys, domains, scales, validDraft, type Draft } from './catalog'
import './ham-sarnevesht.css'

export function HamSarnevesht({ isolatedPreview = false }: { isolatedPreview?: boolean } = {}) {
  const [ready,setReady]=useState(false)
  useEffect(()=>{setReady(true)},[])
  const [draft,setDraft]=useState<Draft|null>(null)
  const [saved,setSaved]=useState<Draft[]>([])
  const [review,setReview]=useState(false)
  const [notice,setNotice]=useState('')
  function start(journey:string) {
    setDraft({version:1,journey,domain:domains[0][0],scale:'محله',text:''})
    setReview(false);setNotice('')
  }
  function save() {
    if (!draft || !validDraft(draft)) return
    setSaved(s=>[...s,draft]);setDraft(null);setReview(false)
    setNotice('پیش‌نویس آزمایشی در حافظه همین صفحه ثبت شد؛ به سرور ارسال نشده است.')
  }
  return <main className="hs" dir="rtl" lang="fa" data-interactive={ready ? "ready" : "loading"}>
    <div className="hs-flagline" aria-hidden="true"/>
    <div className="hs-top hs-wrap"><div><strong>هم‌سرنوشت</strong><small>ریشه‌های مشترک، آینده مشترک</small></div><a href="#hs-work">میز کار من</a></div>
    <section className="hs-hero"><div className="hs-wrap hs-hero-inner">
      <div><span className="hs-eyebrow">میراث دیروز · مسئولیت امروز · امید فردا</span><h1>برای آینده<br/>روشن ایران</h1><p>از تجربه و توانایی هر یک از ما، امکان‌های تازه‌ای برای پیشرفت مشترک شکل می‌گیرد.</p><a className="hs-cta" href="#hs-participate">سهم من در آینده ایران ←</a></div>
      <svg className="hs-art" viewBox="0 0 400 260" aria-hidden="true"><defs><pattern id="hs-tiles" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M20 0 40 20 20 40 0 20Z M20 10 30 20 20 30 10 20Z" fill="none" stroke="#5bb9b4" strokeWidth="1"/></pattern></defs><rect x="0" y="0" width="400" height="260" fill="url(#hs-tiles)" opacity=".32"/><circle cx="274" cy="65" r="38" fill="#e8c983"/><path d="M0 183 115 68 180 142 248 92 400 204V260H0Z" fill="#256c65"/><path d="M76 107 115 68 147 105 119 96 107 109Z" fill="#f8f5ed"/><path d="M0 230H400M20 216H380M45 204H355" stroke="#c5a367" strokeWidth="3"/><g stroke="#e8c983" fill="none" strokeWidth="6"><path d="M45 204V142M75 204V142M105 204V142M35 142H115M38 134H112"/><path d="M160 204V148Q200 80 240 148V204M175 204V151Q200 110 225 151V204"/><path d="M285 204V120H307V204M280 120H312M296 104V120M330 204V151Q350 123 370 151V204"/></g><path d="M0 240H400" stroke="#239f40" strokeWidth="5"/><path d="M0 245H400" stroke="#fff" strokeWidth="5"/><path d="M0 250H400" stroke="#da0000" strokeWidth="5"/></svg>
    </div></section>
    <div className="hs-wrap hs-content">
      <section id="hs-participate"><h2>سهم من در آینده ایران</h2><p className="hs-muted">{ready ? "مسیر نقش‌آفرینی خود را انتخاب کنید." : "در حال آماده‌سازی امکانات تعاملی…"}</p><div className="hs-grid">{journeys.map(([id,title,desc],i)=><button className="hs-card" key={id} type="button" disabled={!ready} onClick={()=>start(id)}><span className="hs-number">{['۰۱','۰۲','۰۳','۰۴','۰۵','۰۶'][i]}</span><strong>{title}</strong><span>{desc}</span></button>)}</div></section>
      {draft&&<section className="hs-panel" aria-label="فرم مشارکت"><h2>{journeys.find(j=>j[0]===draft.journey)?.[1]}</h2><p className="hs-muted">نمونه آزمایشی؛ اطلاعات شخصی، پزشکی یا محرمانه وارد نکنید.</p>{review?<><p>{draft.domain} · {draft.scale}</p><p>{draft.text}</p><button className="hs-cta" onClick={save}>ثبت پیش‌نویس آزمایشی</button><button className="hs-outline" onClick={()=>setReview(false)}>ویرایش</button></>:<form onSubmit={e=>{e.preventDefault();if(validDraft(draft))setReview(true)}}><label>عرصه<select value={draft.domain} onChange={e=>setDraft({...draft,domain:e.target.value})}>{domains.map(([d])=><option key={d}>{d}</option>)}</select></label><label>مقیاس<select value={draft.scale} onChange={e=>setDraft({...draft,scale:e.target.value})}>{scales.map(s=><option key={s}>{s}</option>)}</select></label><label>شرح<textarea required minLength={3} maxLength={500} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/></label><button className="hs-cta" disabled={!validDraft(draft)}>بازبینی</button></form>}<button className="hs-outline" onClick={()=>{setDraft(null);setReview(false)}}>انصراف</button></section>}
      <section><h2>عرصه‌های پیشرفت</h2><div className="hs-domains">{domains.map(([d])=><span key={d}>{d}</span>)}</div></section>
      <section><h2>شناخت و ساخت سرزمین</h2><div className="hs-links">{isolatedPreview ? <><div className="hs-card"><strong>اطلس هوشمند سرزمین</strong><span>در پیش‌نمایش مستقل فعال نیست</span></div><div className="hs-card"><strong>تحلیل و مهندسی پیشرفت</strong><span>در پیش‌نمایش مستقل فعال نیست</span></div></> : <><Link to="/" className="hs-card"><strong>اطلس هوشمند سرزمین</strong><span>ورود به محله‌نما و تحلیل مکانی ←</span></Link><Link to="/nexus" className="hs-card"><strong>تحلیل و مهندسی پیشرفت</strong><span>ورود به موتور Nexus ←</span></Link></>}</div></section>
      <section id="hs-work"><h2>میز کار من</h2><p role="status">{notice}</p><p className="hs-muted">{saved.length ? 'پیش‌نویس‌های همین نشست؛ با بستن صفحه حذف می‌شوند.' : 'هنوز پیش‌نویس آزمایشی ندارید.'}</p>{saved.map((d,i)=><div key={i} className="hs-panel"><strong>{journeys.find(j=>j[0]===d.journey)?.[1]} · {d.domain}</strong><p>{d.text}</p><button className="hs-outline" onClick={()=>setSaved(s=>s.filter((_,n)=>n!==i))}>حذف پیش‌نویس</button></div>)}</section>
      <p className="hs-muted">نسخه آزمایشی HS–01 · بدون اتصال ثبت مشارکت به سرور</p>
    </div>
  </main>
}
