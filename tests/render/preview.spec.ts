import {test,expect} from '@playwright/test'
for(const width of [360,390,768,1440]) test('isolated preview '+width,async({page})=>{
 await page.setViewportSize({width,height:900});const external:string[]=[];const writes:string[]=[];const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4405/'))external.push(r.url());if(!['GET','HEAD'].includes(r.method()))writes.push(r.url())});
 await page.goto('/');await expect(page.locator('main.hs')).toHaveAttribute('data-interactive','ready');await expect(page.locator('main.hs')).toHaveAttribute('dir','rtl');await expect(page.locator('.hs-grid button')).toHaveCount(6);await expect(page.locator('.hs-domains span')).toHaveCount(14);await expect(page.locator('.hs-links a')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 for(const button of await page.locator('.hs-grid button').all()){await button.click();const form=page.getByRole('region',{name:'فرم مشارکت'});await expect(form.getByRole('button',{name:'بازبینی'})).toBeDisabled();await form.getByLabel('شرح').fill('نمونه آزمایشی');await form.getByRole('button',{name:'بازبینی'}).click();await form.getByRole('button',{name:'ثبت پیش‌نویس آزمایشی'}).click();await expect(page.getByRole('status')).toContainText('به سرور ارسال نشده است');}
 await page.reload();await expect(page.locator('#hs-work')).toContainText('هنوز پیش‌نویس آزمایشی ندارید');expect(writes).toEqual([]);expect(external).toEqual([]);expect(errors).toEqual([]);
})
