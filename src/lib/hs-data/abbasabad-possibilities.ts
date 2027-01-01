import type {Realization} from './function-realization'
import {generatePossibilitySpace,type Slot,type Option} from './possibility-space'
// Explicit analyst hypotheses, not observed organizations. Only existing local leads used as references.
export function abbasabadSpace(realization:Realization,scenario:'unknown'|'no-consent'|'no-permission'='unknown'){
 const found=new Set(realization.elements.map(n=>n.id))
 const lead=(n:number)=>'AB-ATLAS-'+String(n).padStart(2,'0')
 function option(id:string,label:string,kind:Option['kind'],refs:number[]):Option{
  const elementIds=refs.map(lead)
  if(elementIds.some(x=>!found.has(x)))throw Error('MISSING_ATLAS_LEAD')
  return {id,label,kind,elementIds,requires:['consent','authority','safety','territory'],demands:{time:null}}
 }
 const newRole=option('role','نقش جدید هماهنگی با انتخاب داوطلبانه','new-role',[])
 const newActor=option('collective','هسته خودگردان داوطلبانه با اختیار مستقل','new-actor',[])
 const newCapability=option('capability','قابلیت جدید پیگیری غیرپزشکی و ارجاع مجاز','new-capability',[])
 let slots:Slot[]
 if(realization.functionId==='FS-02.1'){
  slots=[{id:'coord',label:'هماهنگی',options:[option('mosque','فضای هماهنگی مسجد؛ نیازمند احراز', 'reuse',[4]),newRole,newActor]},
   {id:'support',label:'پشتیبانی دسترسی',options:[option('family','همراهی خانوادگی','reuse',[2]),option('transport','پشتیبانی رفت‌وبرگشت','reuse',[9])]},
   {id:'service',label:'پیگیری خدمت',options:[option('clinic','بررسی مسیر پذیرش کلینیک','reuse',[13]),newCapability]}]
 }else if(realization.functionId==='FS-02.2'){
  slots=[{id:'coord',label:'هماهنگی پیشگیری',options:[option('volunteer','بررسی ظرفیت سفیران سلامت','reuse',[7]),newRole,newActor]},
   {id:'feedback',label:'دریافت تجربه و دسترسی',options:[option('peer','بررسی تجربه گروه همتا','reuse',[10]),option('sport','بررسی ظرفیت فعالیت گروهی','reuse',[12]),newCapability]}]
 }else if(realization.functionId==='FS-02.3'){
  slots=[{id:'coord',label:'هماهنگی بازتوانی غیرپزشکی',options:[option('family','بررسی ظرفیت همراهی خانواده','reuse',[2]),newRole,newActor]},
   {id:'support',label:'پشتیبانی و تجربه',options:[option('neighbor','بررسی همیاری همسایه','reuse',[3]),option('sport','بررسی تجربه گروه فعالیت','reuse',[12]),newCapability]}]
 }else throw Error('UNSUPPORTED_PILOT_FUNCTION')
 return generatePossibilitySpace({realization,slots,resources:[{id:'time',unit:'نفر-ساعت',available:null}],constraints:[
 {id:'consent',label:'رضایت مستقل افراد',state:scenario==='no-consent'?'blocked':'unknown',evidenceIds:[]},
 {id:'authority',label:'اختیار و مسئولیت معتبر',state:scenario==='no-permission'?'blocked':'unknown',evidenceIds:[]},
 {id:'safety',label:'ایمنی، عدم افشای اطلاعات و عدم جایگزینی مراقبت حرفه‌ای',state:'unknown',evidenceIds:[]},
 {id:'territory',label:'قلمرو و امکان دسترسی واقعی',state:'unknown',evidenceIds:[]}]})
}
