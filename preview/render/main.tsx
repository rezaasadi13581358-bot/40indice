import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import '../../src/styles.css'
import {HamSarnevesht} from '../../src/components/ham-sarnevesht/HamSarnevesht'
import {NegarGateway} from '../../src/components/negar-gateway/NegarGateway'
import {SemanticAtlasWorkspace} from '../../src/components/ham-sarnevesht/SemanticAtlasWorkspace'
import {TerritorialAtlasWorkspace} from '../../src/components/ham-sarnevesht/TerritorialAtlasWorkspace'
import {RealizationWorkspace} from '../../src/components/ham-sarnevesht/RealizationWorkspace'
import {ProgressLabPanel} from '../../src/components/ham-sarnevesht/ProgressLabPanel'
function Preview(){
 const [page,setPage]=useState('home')
 return <><aside dir="rtl" style={{padding:12,background:'#e4eee8',color:'#153e42'}}>RC5 — پیش‌نمایش عمومی مستقل؛ بدون ورود، ذخیره سروری یا داده شخصی. فقط فایل نمونه غیرمحرمانه.</aside>
 {page==='home'?<NegarGateway onPreview={()=>setPage('participation')} identityPanel={selected=><><p>اتصال هویت و پایگاه داده هنوز فعال نیست.</p>{['system','territory','neighborhood','city','village','laboratory'].includes(selected)&&<button className="nm-primary" onClick={()=>setPage(selected)}>باز کردن پیش‌نمایش مستقل</button>}</>}/>:<><button style={{padding:12,minHeight:44}} onClick={()=>setPage('home')}>بازگشت به نگار من</button>{page==='participation'?<HamSarnevesht isolatedPreview/>:page==='system'?<SemanticAtlasWorkspace/>:page==='laboratory'?<ProgressLabPanel candidateId="public-synthetic-demo"/>:<><TerritorialAtlasWorkspace/><RealizationWorkspace/></>}</>}</>
}
createRoot(document.getElementById('root')!).render(<Preview/>)
