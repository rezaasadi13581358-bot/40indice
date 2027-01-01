import {createRoot} from 'react-dom/client'
import {MasRoadmap} from './MasRoadmap'
createRoot(document.getElementById('root')!).render(<MasRoadmap sessionEnabled onBack={()=>window.location.assign('/')}/>)
