import {importTerritorialSlice} from './territorial-atlas'
import {STAGES,type Realization} from './function-realization'
// Only imports the historical source and analyst hypotheses, never field-confirmed records.
export function abbasabadRealization(atlas:unknown,local:unknown,functionId:string):Realization{
 const slice=importTerritorialSlice(atlas,local)
 if(!slice.functions.some(f=>f['شناسه']===functionId))throw Error('UNKNOWN_FUNCTION')
 const leads=slice.leads.filter(l=>slice.links.some(x=>x.leadId===l.id&&x.functionId===functionId))
 const territoryId='pilot:abbasabad-khomein:unverified-boundary',period='source-2026-12-24',group='older-adults:proposed'
 return {territoryId,functionId,referenceVersion:'NM-SEM-CORE-001:0.1',period,group,
 evidence:leads.map(l=>({id:'e:'+l.id,source:l.source,version:l.date,territoryId,functionId,period,group,status:'reported',kind:'historical'})),
 elements:leads.map(l=>({id:l.id,kind:'capability',name:l.name,state:'possible',evidenceIds:['e:'+l.id]})),
 relations:[],profile:STAGES.map(stage=>({stage,value:null,definitionId:'',definitionVersion:'',unit:'',comparableScaleId:'',evidenceIds:[]})),
 possibilities:leads.length?[{id:'verify-local-cooperation',title:'آزمون امکان همکاری محلی',mechanism:'بررسی جداگانه ظرفیت، دسترسی، اختیار و تمایل به همکاری؛ بدون انتساب نقش اجرایی',requiredElements:leads.map(l=>l.id),assumptions:['مصداق محلی و ظرفیت قابل استفاده هنوز احراز نشده','رضایت و اختیار مستقل لازم است'],falsification:'نبود مصداق، عدم تمایل یا نبود مسیر مجاز همکاری',stop:'عدم رضایت، خطر برای مشارکت‌کننده یا فقدان اختیار'}]:[]}
}
