// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ExploreReadPanel } from '../../components/ham-sarnevesht/ExploreReadPanel'
import type { Definition, ExploreQuery, ReadScope } from './contract'
const active=process.env.HS_DATA_PG_TEST==='1'
const q:ExploreQuery={geographyId:'synthetic:pilot',timePeriod:'2026',capitalId:'human'}
const scope:ReadScope={geographyId:q.geographyId,timePeriod:q.timePeriod,sources:[{id:'fixture-allowed',version:'1',accessLevel:'test'}]}
const def:Definition={code:'TEST-1',capital:'human',nameFa:'سنجه مصنوعی',definition:'fixture',unit:'percent',version:'1',calibration:'PROVISIONAL',frequency:'annual'}
describe.skipIf(!active)('HS-DATA-002 actual PostgreSQL 16 / disposable CI',()=>{
 it('reads migrated physical columns, excludes disallowed rows, updates UI from fresh definitions and observations',async()=>{
   if(process.env.PGDATABASE!=='hs_data_test' || process.env.PGHOST!=='127.0.0.1' ||
      process.env.ATLAS_DB_URL!=='postgresql://hs_reader:hs_reader_test_only@127.0.0.1:5432/hs_data_test') throw new Error('CI_TEST_DATABASE_REQUIRED')
   const {readExploreSlice}=await import('./read.server')
   const first=await readExploreSlice(q,scope,[def])
   expect(first.cards[0].observations.map(o=>o.id)).toEqual(['01-visible','07-invalid','08-unit'])
   expect(first.cards[0].observations.map(o=>o.value)).toEqual([57,null,null])
   expect(first.cards[0].observations[0]).toMatchObject({sourceId:'fixture-allowed',sourceVersion:'1',missingness:'SIMULATED'})
   await expect(readExploreSlice({...q,geographyId:'synthetic:other'},scope,[def])).rejects.toThrow('DENIED')
   await expect(readExploreSlice({...q,geographyId:"x';DROP"},scope,[def])).rejects.toThrow('INVALID_QUERY')
   const empty=await readExploreSlice({...q,timePeriod:'2025'},{...scope,timePeriod:'2025'},[def])
   expect(empty.status).toBe('NO_AUTHORIZED_DATA')
   // Administrative synthetic fixture only; never a client mutation.
   execFileSync('psql',['-X','-v','ON_ERROR_STOP=1','-c',
    "INSERT INTO nexus_observations SELECT '09-fresh','TEST-2',capital_id,chain_stage,observation_type,67,unit,numerator,denominator,normalized_value,geography_id,population_group,time_period,collection_method,sample_size,source_id,source_version,source_url,retrieval_date,quality_flags,missingness,uncertainty,confidence_interval,evidence_level,transformation_history,'2',validation_status FROM nexus_observations WHERE id='01-visible'"],{stdio:'inherit'})
   const second=await readExploreSlice(q,scope,[def,{...def,code:'TEST-2',nameFa:'سنجه جدید آزمایشی'}])
   expect(second.cards[1].observations[0]).toMatchObject({value:67,calculationVersion:'2'})
   expect(second.cards[0].observations[0].value).toBe(57)
   const html=renderToStaticMarkup(createElement(ExploreReadPanel,{slice:second}))
   expect(html).toContain('سنجه جدید آزمایشی')
   expect(html).toContain('۶۷')
   expect(html).not.toContain('fixture-private')
   expect(html).not.toContain('06-withheld')
 },30000)
})
