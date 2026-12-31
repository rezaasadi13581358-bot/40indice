import { test, expect } from '@playwright/test'
const names = ['نیاز دارم','می‌توانم','پیشنهاد دارم','همراه می‌شوم','تجربیات من','روایت من']
for (const width of [360,390,768,1440]) {
  test('layout and navigation '+width, async ({page}, testInfo) => {
    await page.setViewportSize({width,height:900})
    await page.goto('/ham-sarnevesht')
    await expect(page.locator('main.hs')).toHaveAttribute('dir','rtl')
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('.hs-grid button')).toHaveCount(6)
    await expect(page.locator('.hs-domains span')).toHaveCount(14)
    await expect(page.getByRole('link',{name:/اطلس هوشمند سرزمین/})).toHaveAttribute('href','/')
    await expect(page.getByRole('link',{name:/تحلیل و مهندسی پیشرفت/})).toHaveAttribute('href','/nexus')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1)).toBe(true)
    for(const button of await page.locator('.hs-grid button').all()){
      const b=await button.boundingBox()
      expect(b?.height ?? 0).toBeGreaterThanOrEqual(44)
      expect(b?.width ?? 0).toBeGreaterThanOrEqual(44)
    }
    await page.screenshot({path:testInfo.outputPath('gateway-'+width+'.png'),fullPage:true})
  })
}
for (const name of names) {
  test('journey '+name, async ({page})=>{
    await page.setViewportSize({width:390,height:844})
    await page.goto('/ham-sarnevesht')
    const writes:string[]=[]
    page.on('request',r=>{if(['POST','PUT','PATCH','DELETE'].includes(r.method())) writes.push(r.url())})
    await page.getByRole('button',{name:new RegExp(name)}).click()
    const form=page.getByRole('region',{name:'فرم مشارکت'})
    await expect(form).toBeVisible()
    await expect(form.getByRole('button',{name:'بازبینی'})).toBeDisabled()
    await form.getByLabel('عرصه').selectOption({label:'سلامت'})
    await form.getByLabel('مقیاس').selectOption({label:'محله'})
    await form.getByLabel('شرح').fill('نمونه آزمایشی بدون اطلاعات شخصی')
    await form.getByRole('button',{name:'بازبینی'}).click()
    await expect(form.getByText('سلامت · محله')).toBeVisible()
    await form.getByRole('button',{name:'ویرایش'}).click()
    await expect(form.getByLabel('شرح')).toHaveValue('نمونه آزمایشی بدون اطلاعات شخصی')
    await form.getByRole('button',{name:'بازبینی'}).click()
    await form.getByRole('button',{name:'ثبت پیش‌نویس آزمایشی'}).click()
    await expect(page.getByRole('status')).toContainText('به سرور ارسال نشده است')
    await expect(page.locator('#hs-work')).toContainText('نمونه آزمایشی بدون اطلاعات شخصی')
    await page.getByRole('button',{name:'حذف پیش‌نویس'}).click()
    await expect(page.locator('#hs-work')).toContainText('هنوز پیش‌نویس آزمایشی ندارید')
    expect(writes).toEqual([])
  })
}
test('keyboard and cancel',async({page})=>{
  await page.goto('/ham-sarnevesht')
  const first=page.locator('.hs-grid button').first()
  await first.focus()
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region',{name:'فرم مشارکت'})).toBeVisible()
  await page.getByRole('button',{name:'انصراف'}).click()
  await expect(page.getByRole('region',{name:'فرم مشارکت'})).toHaveCount(0)
})
test('draft is not persistent',async({page})=>{
  await page.goto('/ham-sarnevesht')
  await page.locator('.hs-grid button').first().click()
  await page.getByLabel('شرح').fill('نمونه آزمایشی')
  await page.getByRole('button',{name:'بازبینی'}).click()
  await page.getByRole('button',{name:'ثبت پیش‌نویس آزمایشی'}).click()
  await page.reload()
  await expect(page.locator('#hs-work')).toContainText('هنوز پیش‌نویس آزمایشی ندارید')
})
