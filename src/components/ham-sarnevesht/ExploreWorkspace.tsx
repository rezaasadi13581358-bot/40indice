import {useEffect,useRef,useState} from 'react'
import {ExploreReadPanel} from './ExploreReadPanel'
import type {ExploreSlice} from '../../lib/hs-data/contract'
// First migrated slice of UI-004, used only in disposable browser harness.
export function ExploreWorkspace(){
 const [actor,setActor]=useState('one'),[geo,setGeo]=useState('synthetic:pilot')
 const [slice,setSlice]=useState<ExploreSlice|null>(null),[revision,setRevision]=useState(''),[status,setStatus]=useState('')
 const request=useRef(0)
 const [auto,setAuto]=useState(false)
 function clear(){request.current++;setSlice(null);setRevision('');setStatus('')}
 useEffect(()=>{
  if(!auto)return
  const seq=++request.current
  setSlice(null);setRevision('');setStatus('در حال اتصال زنده')
  const query=new URLSearchParams({actorId:actor,geographyId:geo,timePeriod:'2026',capitalId:'human'})
  const stream=new EventSource('/__hs/events?'+query)
  stream.addEventListener('snapshot',event=>{
   if(seq!==request.current)return
   try{
    const data=JSON.parse(event.data) as {metadataRevision:string;slice:ExploreSlice}
    setSlice(data.slice);setRevision(data.metadataRevision);setStatus('به‌روزرسانی خودکار فعال است')
   }catch{setSlice(null);setRevision('');setStatus('داده در دسترس نیست')}
  })
  stream.addEventListener('denied',()=>{if(seq===request.current){setSlice(null);setRevision('');setStatus('دسترسی مجاز نیست یا اتصال قطع شده است')}stream.close()})
  stream.onerror=()=>{if(seq===request.current){setSlice(null);setRevision('');setStatus('اتصال زنده قطع شد؛ تلاش مجدد')}}
  return ()=>{request.current++;stream.close()}
 },[auto,actor,geo])
 async function refresh(){
  clear();const seq=request.current;setStatus('در حال دریافت')
  try{
   const query=new URLSearchParams({actorId:actor,geographyId:geo,timePeriod:'2026',capitalId:'human'})
   const r=await fetch('/__hs/read?'+query,{cache:'no-store',credentials:'same-origin'})
   if(seq!==request.current)return
   if(!r.ok){setStatus(r.status===403?'دسترسی مجاز نیست':'داده در دسترس نیست');return}
   const data=await r.json() as {metadataRevision:string;slice:ExploreSlice}
   if(seq!==request.current)return
   setSlice(data.slice);setRevision(data.metadataRevision);setStatus('داده آزمایشی دریافت شد')
  }catch{if(seq===request.current)setStatus('داده در دسترس نیست')}
 }
 return <main className="hs" dir="rtl" lang="fa"><div className="hs-wrap hs-content">
  <h1>هم‌سرنوشت | کاوش</h1><p>سندباکس مستقل · داده کاملاً مصنوعی</p>
  <section className="hs-panel"><h2>برش شناخت کیفیت</h2>
   <label>عامل<select aria-label="عامل" value={actor} onChange={e=>{clear();setActor(e.target.value)}}><option value="one">عامل یک</option><option value="two">عامل دو</option></select></label>
   <label>قلمرو<select aria-label="قلمرو" value={geo} onChange={e=>{clear();setGeo(e.target.value)}}><option value="synthetic:pilot">قلمرو آزمایشی یک</option><option value="synthetic:other">قلمرو آزمایشی دو</option></select></label>
   <p>دوره: ۲۰۲۶ · سرمایه انسانی</p><button type="button" className="hs-cta" disabled={auto} onClick={refresh}>دریافت / به‌روزرسانی</button>
   <label><input type="checkbox" checked={auto} onChange={e=>{clear();setAuto(e.target.checked)}}/>به‌روزرسانی خودکار</label>
   <p role="status">{status}</p>{revision&&<p>نسخه رجیستر: {revision}</p>}
  </section>{slice&&<ExploreReadPanel slice={slice}/>}
 </div></main>
}
