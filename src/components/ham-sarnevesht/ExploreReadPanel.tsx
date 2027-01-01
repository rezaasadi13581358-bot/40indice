import type { ExploreSlice } from '../../lib/hs-data/contract'

// Presentation only: supplied authorized slice; no client-side access to DB or authorization data.
export function ExploreReadPanel({slice}: {slice:ExploreSlice}) {
  return <section dir="rtl" lang="fa" aria-label="کاوش داده‌های مجاز">
    <h2>کاوش کیفیت و شواهد</h2>
    <p>{slice.query.geographyId} · {slice.query.timePeriod}</p>
    {slice.status==='NO_AUTHORIZED_DATA' && <p role="status">داده مجاز در این برش موجود نیست؛ این وضعیت به معنی صفر نیست.</p>}
    {slice.truncated && <p role="status">برش محدود به ۱۰۰ مشاهده است؛ برای تحلیل جامع کافی نیست.</p>}
    {slice.unmappedCount>0 && <p role="status">برخی مشاهدات فاقد تعریف منطبق در رجیستر هستند.</p>}
    {slice.cards.map(c=><article key={c.definition.code} className="hs-panel">
      <h3>{c.definition.nameFa}</h3>
      <p>{c.definition.definition}</p>
      <small>{c.definition.code} · {c.definition.version} · {c.definition.calibration}</small>
      {!c.observations.length ? <p>— داده مجاز در دسترس نیست</p> : <ul>{c.observations.map(o=><li key={o.id}>
        <strong>{o.value===null?'—':o.value.toLocaleString('fa-IR')} {o.unit}</strong>
        <p>{o.sourceName} · {o.sourceVersion} · {o.validationStatus} · {o.missingness}</p>
        <small>نسخه محاسبه: {o.calculationVersion} · عدم‌قطعیت: {o.uncertainty} · {o.unitMatch?'واحد منطبق':'واحد نامنطبق'} · {o.qualityFlags.join('، ')}</small>
      </li>)}</ul>}
    </article>)}
  </section>
}
