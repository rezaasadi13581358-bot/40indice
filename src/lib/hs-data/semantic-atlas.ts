// Import a historical source without converting proposed roles or measures into observations.
export const TABLES={systems:'۰٫۴ • ۲۰ نظام',functions:'ماتریس پنج‌گانه',links:'پیوند کارکرد و نظام',governance:'۰٫۴ • مبنای کامل',relations:'۰٫۴ • روابط',devices:'۰٫۴ • دستگاه‌ها',decisions:'تصمیم‌ها',future:'۰٫۴ • امکان و آینده',trials:'آزمون ترکیب',sources:'۰٫۴ • تطبیق منابع'} as const
export type TableKey=keyof typeof TABLES
export type AtlasRow=Record<string,string>
export type Atlas={id:string;version:string;status:string;source:{filename:string;sha256:string};tables:Record<string,string[][]>;limitations:string[]}
export function rows(a:Atlas,key:TableKey):AtlasRow[]{
 const [head,...body]=a.tables[TABLES[key]]
 return body.map(row=>Object.fromEntries(head.map((h,i)=>[h,row[i]])))
}
function required(a:Atlas,k:TableKey,headers:string[]){
 const head=a.tables[TABLES[k]]?.[0]
 if(!head||headers.some(h=>!head.includes(h)))throw Error('MISSING_COLUMNS:'+k)
}
export function parseAtlas(input:unknown):Atlas{
 if(!input||typeof input!=='object')throw Error('INVALID_SOURCE')
 const a=input as Atlas
 if(a.id!=='NM-SEM-CORE-001'||typeof a.version!=='string'||!a.version||a.status!=='historical_source_extraction_not_empirical_validation'||!a.source||typeof a.source.filename!=='string'||! /^[a-f0-9]{64}$/.test(a.source.sha256)||!a.tables||!Array.isArray(a.limitations))throw Error('INVALID_SOURCE')
 for(const [name,table] of Object.entries(a.tables)){
  if(!Array.isArray(table)||!table.length||!Array.isArray(table[0])||!table[0].length||new Set(table[0]).size!==table[0].length||table.some(row=>!Array.isArray(row)||row.length!==table[0].length||row.some(c=>typeof c!=='string')))throw Error('INVALID_TABLE:'+name)
  if(new Set(table.slice(1).map(row=>JSON.stringify(row))).size!==table.length-1)throw Error('DUPLICATE_ROW:'+name)
 }
 required(a,'systems',['کد','عنوان مبنا']);required(a,'functions',['شناسه','کد نظام','کارکرد','غایت اصلی','نیاز','قابلیت لازم','سنجه پیشنهادی']);required(a,'links',['شناسه','کارکرد','نظام','نقش']);required(a,'governance',['شناسه جدید','نظام','سطح جدید','نوع اختیار یا نقش','سنجه مشترک پیشنهادی','واحد']);required(a,'relations',['نظام','نوع','مقصد','منشأ','اعتبار']);required(a,'devices',['کد','نام']);required(a,'decisions',['کد','عنوان مبنا']);required(a,'future',['کد','کارکرد']);required(a,'trials',['شناسه','میدان پیشنهادی']);required(a,'sources',['منبع','کد مرجع'])
 const unique=(list:AtlasRow[],key:string)=>{const ids=new Set(list.map(r=>r[key]));if(ids.has('')||ids.has(undefined as unknown as string)||ids.size!==list.length)throw Error('DUPLICATE_ID:'+key);return ids}
 const systems=unique(rows(a,'systems'),'کد'), functions=unique(rows(a,'functions'),'شناسه'), houses=unique(rows(a,'governance'),'شناسه جدید')
 unique(rows(a,'links'),'شناسه');unique(rows(a,'devices'),'کد')
 if(rows(a,'functions').some(r=>!systems.has(r['کد نظام']))||rows(a,'links').some(r=>!functions.has(r['کارکرد'])||!systems.has(r['نظام']))||rows(a,'relations').some(r=>!systems.has(r['نظام']))||[...houses].some(id=>!systems.has(id.split('-G')[0])))throw Error('DANGLING_REFERENCE')
 if([...functions].some(id=>!rows(a,'links').some(r=>r['کارکرد']===id)))throw Error('UNLINKED_FUNCTION')
 return a
}
export function systemSlice(a:Atlas,id:string){
 const system=rows(a,'systems').find(r=>r['کد']===id)
 if(!system)throw Error('UNKNOWN_SYSTEM')
 const links=rows(a,'links').filter(r=>r['نظام']===id)
 const functions=rows(a,'functions').filter(r=>links.some(l=>l['کارکرد']===r['شناسه']))
 const governance=rows(a,'governance').filter(r=>r['شناسه جدید'].startsWith(id+'-G'))
 const relations=rows(a,'relations').filter(r=>r['نظام']===id)
 const devices=rows(a,'devices').filter(r=>relations.some(l=>l['نوع']==='دستگاه'&&l['مقصد']===r['کد']))
 const partners=rows(a,'links').filter(r=>functions.some(f=>f['شناسه']===r['کارکرد'])&&r['نظام']!==id)
 return {system,functions,links,governance,relations,devices,partners,qualityProposals:functions.map(r=>({functionId:r['شناسه'],definition:r['سنجه پیشنهادی'],observedValue:null,status:'PROPOSED_UNMAPPED' as const}))}
}
