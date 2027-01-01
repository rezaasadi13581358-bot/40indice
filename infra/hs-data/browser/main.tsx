import {createRoot} from 'react-dom/client'
import {ExploreWorkspace} from '../../../src/components/ham-sarnevesht/ExploreWorkspace'
import {SemanticAtlasWorkspace} from '../../../src/components/ham-sarnevesht/SemanticAtlasWorkspace'
import {TerritorialAtlasWorkspace} from '../../../src/components/ham-sarnevesht/TerritorialAtlasWorkspace'
import {RealizationWorkspace} from '../../../src/components/ham-sarnevesht/RealizationWorkspace'
import '../../../src/components/ham-sarnevesht/ham-sarnevesht.css'
createRoot(document.getElementById('root')!).render(<><ExploreWorkspace/><SemanticAtlasWorkspace/><TerritorialAtlasWorkspace/><RealizationWorkspace/></>)
