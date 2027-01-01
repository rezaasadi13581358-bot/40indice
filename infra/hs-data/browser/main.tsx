import {createRoot} from 'react-dom/client'
import {ExploreWorkspace} from '../../../src/components/ham-sarnevesht/ExploreWorkspace'
import {SemanticAtlasWorkspace} from '../../../src/components/ham-sarnevesht/SemanticAtlasWorkspace'
import '../../../src/components/ham-sarnevesht/ham-sarnevesht.css'
createRoot(document.getElementById('root')!).render(<><ExploreWorkspace/><SemanticAtlasWorkspace/></>)
