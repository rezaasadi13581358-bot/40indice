import {test,expect} from '@playwright/test'
for(const width of [360,390,768,1440])test('gateway '+width,async({page},info)=>{
 await page.setViewportSize({width,height:900});const writes:string[]=[],external:string[]=[],errors:string[]=[]
 page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());if(new URL(r.url()).origin!=='https://negar-man-rc2.onrender.com')external.push(r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 const response=await page.goto('/',{waitUntil:'networkidle'});expect(response?.status()).toBe(200);await expect(page.locator('main.nm-gateway')).toHaveAttribute('dir','rtl');await expect(page.locator('.nm-tile')).toHaveCount(8)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
 for(let i=0;i<8;i++){await page.locator('.nm-tile').nth(i).click();await expect(page.getByRole('button',{name:'ورود امن — هنوز فعال نیست'})).toBeDisabled();await expect(page.locator('input')).toHaveCount(0);await page.getByRole('button',{name:/بازگشت به نگارها/}).click()}
 await page.getByRole('button',{name:'ورود به میز کار من'}).click();await expect(page.getByRole('button',{name:'ورود امن — هنوز فعال نیست'})).toBeDisabled();await page.getByRole('button',{name:/بازگشت به نگارها/}).click()
 await page.getByRole('button',{name:/هم‌سرنوشت/}).click();await page.getByRole('button',{name:'مشاهده پیش‌نمایش هم‌سرنوشت'}).click();await expect(page.locator('main.hs')).toHaveAttribute('data-interactive','ready');await expect(page.locator('.hs-grid button')).toHaveCount(6)
 for(const button of await page.locator('.hs-grid button').all()){await button.click();const form=page.getByRole('region',{name:'فرم مشارکت'});await expect(form.getByRole('button',{name:'بازبینی'})).toBeDisabled();await form.getByLabel('شرح').fill('نمونه آزمایشی');await form.getByRole('button',{name:'بازبینی'}).click();await form.getByRole('button',{name:'ثبت پیش‌نویس آزمایشی'}).click();await expect(page.getByRole('status')).toContainText('به سرور ارسال نشده است')}
 await page.getByRole('button',{name:'بازگشت به نگار من'}).click();await expect(page.locator('.nm-tile')).toHaveCount(8);expect(writes).toEqual([]);expect(external).toEqual([]);expect(errors).toEqual([]);await page.screenshot({path:info.outputPath('gateway-'+width+'.png'),fullPage:true})
})
