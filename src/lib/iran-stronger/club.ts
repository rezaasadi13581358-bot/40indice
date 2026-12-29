// IQ-CLUB-02: synthetic-only model. Not an authentication or persistence layer.
export type EntryKind = 'experience' | 'need' | 'capability' | 'proposal';
export type Visibility = 'public' | 'private';
export interface Group { id: string; name: string; mission: string; territory: string; field: string }
export interface Actor { id: string; groupId: string; alias: string; skill: string; role: string }
export interface Entry { id: string; groupId: string; kind: EntryKind; title: string; description: string; visibility: Visibility }
export const groups: readonly Group[] = [
 {id:'demo-a',name:'گروه آزمایشی الف',mission:'آموزش مهارت',territory:'محدوده مصنوعی الف',field:'آموزش'},
 {id:'demo-b',name:'گروه آزمایشی ب',mission:'تبادل تجربه',territory:'محدوده مصنوعی ب',field:'خدمات اجتماعی'}
];
export const actors: readonly Actor[] = [{id:'demo-actor-a',groupId:'demo-a',alias:'کنشگر آزمایشی الف',skill:'آموزش',role:'تسهیلگر'}];
export const entries: readonly Entry[] = [{id:'demo-entry-a',groupId:'demo-a',kind:'capability',title:'کارگاه آزمایشی',description:'نمونه مصنوعی',visibility:'public'}];
export function visibleEntries(items: readonly Entry[], demoGroupId: string | null): Entry[] {
 return items.filter(e => e.visibility === 'public' || e.groupId === demoGroupId);
}
// This is a local simulation, not a server authorization check.
export function addDemoEntry(items: readonly Entry[], demoGroupId: string, entry: Entry): Entry[] {
 if (!groups.some(g=>g.id===demoGroupId) || entry.groupId!==demoGroupId) throw new Error('Demo ownership mismatch');
 if (!entry.id.trim() || !entry.title.trim() || !entry.description.trim() || items.some(e=>e.id===entry.id)) throw new Error('Invalid demo entry');
 return [...items,{...entry}];
}
