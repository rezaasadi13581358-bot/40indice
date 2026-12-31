import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {resolve} from 'node:path'
export default defineConfig({root:resolve(process.cwd(),'preview/negar-sandbox'),publicDir:false,plugins:[react()],build:{outDir:resolve(process.cwd(),'dist-negar-sandbox'),emptyOutDir:true,assetsInlineLimit:0}})
