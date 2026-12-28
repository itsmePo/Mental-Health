import {describe,it,expect} from 'vitest';
import {emptyData,entrySchema,dataSchema,saveEntry,removeEntry,saveContact,removeContact,summarize,localDate,type Entry} from '../src/model';
const sample=(kind:Entry['kind']='journal'):Entry=>({
  id:crypto.randomUUID(),kind,date:'2026-12-28',title:'Registro',notes:'Privado',createdAt:'2026-12-28T10:00:00.000Z',
  ...(kind==='habit'?{completed:true}:{})
} as Entry);
describe('modelo de datos',()=>{
 it('permite datos vacíos y módulos únicos',()=>{expect(dataSchema.parse(emptyData()).entries).toEqual([]);expect(()=>dataSchema.parse({...emptyData(),prefs:{...emptyData().prefs,modules:['mood','mood']}})).toThrow();});
 it('rechaza fechas imposibles, tipos erróneos e intensidad fuera de rango',()=>{expect(()=>entrySchema.parse({...sample(),date:'2026-02-31'})).toThrow();expect(()=>entrySchema.parse({...sample(),kind:'crisis',intensity:11})).toThrow();expect(()=>entrySchema.parse({...sample(),title:' '})).toThrow();expect(()=>entrySchema.parse({...sample(),kind:'sleep',minutes:2000})).toThrow();});
 it('crea, edita y borra sin mutar el original',()=>{const d=emptyData(),e=sample();const next=saveEntry(d,e);expect(d.entries).toHaveLength(0);expect(next.entries).toHaveLength(1);const edited=saveEntry(next,{...e,title:'Cambio'});expect(edited.entries[0]?.title).toBe('Cambio');expect(removeEntry(edited,e.id).entries).toEqual([]);});
 it('rechaza identificadores duplicados',()=>{const e=sample();expect(()=>dataSchema.parse({...emptyData(),entries:[e,e]})).toThrow();});
 it('admite contactos y valida el teléfono',()=>{const c={id:crypto.randomUUID(),name:'Amiga',phone:'+34 123 456 789',relationship:'Amiga'};const d=saveContact(emptyData(),c);expect(d.contacts).toEqual([c]);expect(removeContact(d,c.id).contacts).toEqual([]);expect(()=>saveContact(d,{...c,phone:'javascript:alert(1)'})).toThrow();});
 it('resume solo los registros del intervalo',()=>{let d=emptyData();d=saveEntry(d,sample('mood'));d=saveEntry(d,{...sample('cycle'),date:'2026-11-01'});expect(summarize(d,'2026-12-01','2026-12-31').mood).toBe(1);expect(summarize(d,'2026-12-01','2026-12-31').cycle).toBe(0);expect(localDate(new Date(2026,11,28,12))).toBe('2026-12-28');});
});
