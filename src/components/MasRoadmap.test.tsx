// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MasRoadmap } from './MasRoadmap'
afterEach(cleanup)
describe('MAS roadmap workspace',()=>{
 it('shows measured evidence and answers without claiming AI or production access',()=>{
 const back=vi.fn()
 render(<MasRoadmap onBack={back}/>)
 expect(screen.getByText('۵۰')).toBeTruthy()
 expect(screen.getByText('۱۰۱')).toBeTruthy()
 expect(screen.getByText('۵۰۵ ms')).toBeTruthy()
 expect(screen.getByRole('link',{name:/مشاهده شاهد/}).getAttribute('href')).toContain('53115300297')
 fireEvent.change(screen.getByLabelText('پرسش'),{target:{value:'depends'}})
 fireEvent.click(screen.getByRole('button',{name:'دریافت پاسخ مستند'}))
 expect(screen.getByText(/۵۰ عامل هم‌آفرین — احراز در سندباکس/)).toBeTruthy()
 fireEvent.change(screen.getByLabelText('انتخاب گره'),{target:{value:'B3'}})
 fireEvent.change(screen.getByLabelText('پرسش'),{target:{value:'status'}})
 fireEvent.click(screen.getByRole('button',{name:'دریافت پاسخ مستند'}))
 expect(screen.getByText(/شاهد اجرایی ثبت نشده است/)).toBeTruthy()
 expect((screen.getByRole('button',{name:/ثبت در حافظه مشترک/}) as HTMLButtonElement).disabled).toBe(true)
 fireEvent.change(screen.getByPlaceholderText(/پیشنهاد یا نقد/),{target:{value:'پیشنهاد آزمایشی'}})
 expect((screen.getByPlaceholderText(/پیشنهاد یا نقد/) as HTMLTextAreaElement).value).toBe('پیشنهاد آزمایشی')
 fireEvent.click(screen.getByRole('button',{name:'چرخش راست'}))
 fireEvent.click(screen.getByRole('button',{name:/بازگشت به اطلس/}))
 expect(back).toHaveBeenCalledOnce()
 })
})
