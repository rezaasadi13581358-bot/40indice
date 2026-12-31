import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../src/styles.css'
import { HamSarnevesht } from '../../src/components/ham-sarnevesht/HamSarnevesht'
import { NegarGateway } from '../../src/components/negar-gateway/NegarGateway'
function Preview(){const [participation,setParticipation]=useState(false);return participation?<><button style={{padding:12,minHeight:44}} onClick={()=>setParticipation(false)}>بازگشت به نگار من</button><HamSarnevesht isolatedPreview /></>:<NegarGateway onPreview={()=>setParticipation(true)}/>}
createRoot(document.getElementById('root')!).render(<Preview/>)
