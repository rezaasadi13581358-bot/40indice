export const journeys = [
  ['need','نیاز دارم','مسئله‌ای برای حل کردن'], ['ability','می‌توانم','ظرفیتی برای همکاری'],
  ['idea','پیشنهاد دارم','راهی برای تغییر'], ['join','همراه می‌شوم','آمادگی برای مشارکت'],
  ['experience','تجربیات من','درسی برای دیگران'], ['story','روایت من','زندگی از نگاه من'],
] as const
export const domains = [
  ['امنیت غذایی',['FS-09']],['سلامت',['FS-02']],['تعلیم و تربیت',['FS-03']],
  ['اقتصاد و اشتغال',['FS-07','FS-08']],['مسکن',['FS-14']],['آب و خاک',['FS-11','FS-12']],
  ['انرژی',['FS-13']],['خانواده و جمعیت',['FS-01']],['رفاه اجتماعی',['FS-06']],
  ['فرهنگ و هنر',['FS-04']],['علم و فناوری',['FS-10']],['عمران و ارتباطات',['FS-14','FS-15','FS-16']],
  ['محیط‌زیست',['FS-12']],['تاب‌آوری',['FS-18']],
] as const
export const scales = ['فرد','خانواده','محله','روستا','شهر','شهرستان','استان','منطقه عملکردی','ملی'] as const
export type Draft = { version: 1; journey: string; domain: string; scale: string; text: string }
export function validDraft(d: Draft) {
  return d.version === 1 && journeys.some(x=>x[0]===d.journey) && domains.some(x=>x[0]===d.domain) && scales.some(x=>x===d.scale) && d.text.trim().length>=3 && d.text.length<=500
}
