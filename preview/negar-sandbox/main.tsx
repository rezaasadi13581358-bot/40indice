import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import '../../src/styles.css'
import {NegarGateway} from '../../src/components/negar-gateway/NegarGateway'
import {HamSarnevesht} from '../../src/components/ham-sarnevesht/HamSarnevesht'
type Scope={actor:string;territory:string;app:string}
type Session={synthetic:true;options:Scope[];csrf:string}
const names:Record<string,string>={farmer:'بهره‌بردار',facilitator:'تسهیلگر',coop:'ارزیاب'}
function Panel({selected,session}:{selected:string;session:Session|null|undefined}){
 const [chosen,setChosen]=useState(''),[result,setResult]=useState('')
 const choices=session?.options.filter(x=>selected==='workspace'||x.app===selected)??[]
 const scope=choices.find(x=>x.actor===chosen)
 async function open(){
  setResult('')
  if(!scope)return
  try{
   const r=await fetch('/api/workspace?'+new URLSearchParams(scope),{cache:'no-store'})
   if(!r.ok){setResult('دسترسی رد شد');return}
   const data=await r.json()
   if(data.synthetic!==true||data.actor!==scope.actor||data.territory!==scope.territory||data.app!==scope.app){setResult('دسترسی رد شد');return}
   setResult('میز کار مصنوعی: آب و کشاورزی — فقط خواندن')
  }catch{setResult('دسترسی رد شد')}
 }
 if(session===undefined)return <p role="status">بررسی نشست</p>
 if(!session)return <><p>فقط هویت‌های مصنوعی در سندباکس مستقل.</p><a className="nm-secondary" href="/auth/login">ورود آزمایشی</a></>
 return <><p>هویت تأیید شد؛ اختیار مستقل بررسی می‌شود.</p>{choices.length?<><label>عامل و قلمرو مجاز<select aria-label="عامل و قلمرو مجاز" value={chosen} onChange={e=>{setChosen(e.target.value);setResult('')}}><option value="">انتخاب کنید</option>{choices.map(x=><option key={x.actor} value={x.actor}>{names[x.actor]} — خمین (مصنوعی)</option>)}</select></label><button className="nm-primary" disabled={!scope} onClick={open}>گشودن میز کار مجاز</button></>:<p role="status">برای این محیط اختیار تعریف نشده است.</p>}{result&&<p role="status">{result}</p>}<form method="post" action="/auth/logout"><input type="hidden" name="csrf" value={session.csrf}/><button className="nm-secondary">خروج</button></form></>
}
function App(){
 const [session,setSession]=useState<Session|null|undefined>(undefined),[preview,setPreview]=useState(false)
 useEffect(()=>{let active=true;fetch('/api/workspace-session',{cache:'no-store'}).then(async r=>r.ok?await r.json():null).then(s=>{if(active)setSession(s?.synthetic===true?s:null)}).catch(()=>{if(active)setSession(null)});return()=>{active=false}},[])
 return preview?<><button onClick={()=>setPreview(false)}>بازگشت به نگار من</button><HamSarnevesht isolatedPreview/></>:<NegarGateway onPreview={()=>setPreview(true)} identityPanel={selected=><Panel key={selected} selected={selected} session={session}/>}/>
}
createRoot(document.getElementById('root')!).render(<App/>)
