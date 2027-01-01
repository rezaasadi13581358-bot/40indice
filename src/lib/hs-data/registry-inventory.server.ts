// Read-only inventory of the existing Nexus scientific source. No parallel scientific register.
import {createHash} from 'node:crypto'
import {INDICATORS} from '../nexus/config'
import {checklist} from '../checklist'
import type {IndicatorDef} from '../nexus/types'
export const NEXUS_SOURCE = 'NEXUS:CORE40'
export function inventoryNexus(definitions: readonly IndicatorDef[]=INDICATORS){
 const codes=new Set<string>()
 const records=definitions.map(d=>{
  if(!d.code||!d.version||codes.has(d.code))throw Error('DUPLICATE_OR_INVALID_SOURCE_ID')
  codes.add(d.code)
  const original=checklist.find(x=>x.code===d.code)
  if(!original)throw Error('UNMAPPED_SOURCE_ID')
  return {namespace:NEXUS_SOURCE,sourceId:d.code,sourceVersion:d.version,definition:d,original,
    scientificStatus:'REVIEW_REQUIRED' as const,crosswalkStatus:'UNMAPPED' as const}
 }).sort((a,b)=>a.sourceId.localeCompare(b.sourceId,'en'))
 const revision=createHash('sha256').update(JSON.stringify(records)).digest('hex')
 return {namespace:NEXUS_SOURCE,revision,records,activation:'HOLD' as const}
}
