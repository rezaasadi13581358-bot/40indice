import {test,expect} from '@playwright/test'
import {execFileSync} from 'node:child_process'
test('two isolated sessions, DB snapshot refresh, denied cross-scope, no stale display',async({browser})=>{
 if(process.env.PGDATABASE!=='hs_data_test'||process.env.PGHOST!=='127.0.0.1'||process.env.HS_BROWSER_TEST!=='1')throw Error('DISPOSABLE_TEST_ONLY')
 const a=await browser.newContext({extraHTTPHeaders:{'x-hs-test-session':process.env.HS_SESSION_ONE!},viewport:{width:390,height:844}})
 const b=await browser.newContext({extraHTTPHeaders:{'x-hs-test-session':process.env.HS_SESSION_TWO!}})
 try{
  const p=await a.newPage(),q=await b.newPage()
  await Promise.all([p.goto('/infra/hs-data/browser/'),q.goto('/infra/hs-data/browser/')])
  await q.getByLabel('عامل',{exact:true}).selectOption('two');await q.getByLabel('قلمرو',{exact:true}).selectOption('synthetic:other')
  const refresh=(page:typeof p)=>page.getByRole('button',{name:'دریافت / به‌روزرسانی'}).click()
  await Promise.all([refresh(p),refresh(q)])
  await expect(p.getByText('۵۷ percent',{exact:true})).toBeVisible()
  await expect(q.getByText('۸۱ percent',{exact:true})).toBeVisible()
  await expect(p.getByText('۸۱ percent',{exact:true})).toHaveCount(0)
  await expect(q.getByText('۵۷ percent',{exact:true})).toHaveCount(0)
  await expect(p.getByText('fixture-private',{exact:false})).toHaveCount(0)
  await p.getByLabel('قلمرو',{exact:true}).selectOption('synthetic:other')
  await expect(p.getByText('۵۷ percent',{exact:true})).toHaveCount(0)
  await refresh(p);await expect(p.getByRole('status')).toHaveText('دسترسی مجاز نیست')
  await p.getByLabel('قلمرو',{exact:true}).selectOption('synthetic:pilot')
  // Admin mutation of synthetic data only; neither browser has write capability.
  execFileSync('psql',['-X','-v','ON_ERROR_STOP=1','--single-transaction','-c',
    "UPDATE hs_fixture.metadata_snapshot SET active=false WHERE revision='m1'; INSERT INTO hs_fixture.metadata_snapshot SELECT 'm2',definitions || '[{\"code\":\"TEST-2\",\"capital\":\"human\",\"nameFa\":\"سنجه تازه آزمایشی\",\"definition\":\"صرفاً آزمون\",\"unit\":\"percent\",\"version\":\"1\",\"calibration\":\"PROVISIONAL\",\"frequency\":\"annual\"}]'::jsonb,true FROM hs_fixture.metadata_snapshot WHERE revision='m1'; UPDATE nexus_observations SET raw_value=73 WHERE id='09-fresh'"],{stdio:'inherit'})
  await Promise.all([refresh(p),refresh(q)])
  await expect(p.getByText('نسخه رجیستر: m2')).toBeVisible()
  await expect(q.getByText('نسخه رجیستر: m2')).toBeVisible()
  await expect(p.getByRole('heading',{name:'سنجه تازه آزمایشی'})).toBeVisible()
  await expect(p.getByText('۷۳ percent',{exact:true})).toBeVisible()
  await expect(q.getByText('۷۳ percent',{exact:true})).toHaveCount(0)
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const anon=await browser.newContext();try{const r=await anon.request.get('http://127.0.0.1:4414/__hs/read?actorId=one&geographyId=synthetic%3Apilot&timePeriod=2026&capitalId=human');expect(r.status()).toBe(403)}finally{await anon.close()}
 }finally{await a.close();await b.close()}
})
