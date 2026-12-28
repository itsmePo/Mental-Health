import {describe,it,expect} from 'vitest';
import {emptyData,localDate,dataSchema} from '../src/model';
import {reminderDue,orderedContacts} from '../src/local-tools';
describe('apoyo y recordatorio',()=>{
 it('opcional, horario local, baja estimulación, una vez al día si se descarta',()=>{
 const now=new Date(2026,11,28,12,30),d=emptyData();
 expect(reminderDue(d,now)).toBe(false);
 const enabled={...d,reminder:{enabled:true,time:'12:00'}};
 expect(reminderDue(enabled,now)).toBe(true);
 expect(reminderDue({...enabled,reminder:{enabled:false,time:'12:00'}},now)).toBe(false);
 expect(reminderDue({...enabled,reminder:{enabled:true,time:'13:00'}},now)).toBe(false);
 expect(reminderDue({...enabled,reminder:{...enabled.reminder,dismissedOn:localDate(now)}},now)).toBe(false);
 expect(reminderDue({...enabled,prefs:{...d.prefs,lowStim:true}},now)).toBe(false);
 expect(dataSchema.safeParse({...d,reminder:{enabled:true,time:'99:99'}}).success).toBe(false);
 });
 it('ordena contactos prioritarios sin mutar el original y conserva los antiguos',()=>{
 const d={...emptyData(),contacts:[{id:crypto.randomUUID(),name:'Uno',phone:'123',relationship:''},{id:crypto.randomUUID(),name:'Dos',phone:'456',relationship:'',preferred:true}]};
 expect(dataSchema.parse(d).contacts).toEqual(d.contacts);
 expect(orderedContacts(d).map(c=>c.name)).toEqual(['Dos','Uno']);expect(d.contacts[0]?.name).toBe('Uno');
 });
});
