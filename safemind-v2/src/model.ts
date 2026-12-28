import { z } from 'zod';

export const kinds = ['mood', 'crisis', 'journal', 'cycle', 'sleep', 'habit'] as const;
export type Kind = typeof kinds[number];
export const names: Record<Kind, string> = { mood:'Emociones', crisis:'Crisis', journal:'Diario', cycle:'Ciclo menstrual', sleep:'Descanso', habit:'Hábitos' };
export const emojis: Record<Kind, string> = { mood:'♡', crisis:'✚', journal:'✎', cycle:'◉', sleep:'☾', habit:'✓' };
const text = z.string().max(8000);
const short = z.string().trim().min(1).max(120);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const parsed = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v;
}, 'Fecha inválida');
const labels = z.array(short).max(20).optional();
const common = { id:z.string().uuid(), date, title:short, notes:text, createdAt:z.string().datetime(), tags:labels, symptoms:labels, triggers:labels, strategies:labels };
export const entrySchema = z.discriminatedUnion('kind', [
  z.object({...common, kind:z.literal('mood'), rating:z.number().int().min(1).max(5).optional()}),
  z.object({...common, kind:z.literal('crisis'), intensity:z.number().int().min(1).max(10).optional(), duration:z.number().int().min(0).max(10080).optional(), durationSeconds:z.number().int().min(0).max(604800).optional()}),
  z.object({...common, kind:z.literal('journal')}),
  z.object({...common, kind:z.literal('cycle'), flow:z.enum(['Sin especificar','Manchado','Ligero','Moderado','Abundante']).optional()}),
  z.object({...common, kind:z.literal('sleep'), minutes:z.number().int().min(0).max(1440).optional()}),
  z.object({...common, kind:z.literal('habit'), completed:z.boolean()})
]);
export type Entry = z.infer<typeof entrySchema>;
export const contactSchema = z.object({ id:z.string().uuid(), name:short, phone:z.string().trim().regex(/^\+?[0-9 ()-]{3,30}$/), relationship:z.string().max(120), preferred:z.boolean().optional(), message:z.string().max(500).optional() });
export type Contact = z.infer<typeof contactSchema>;
export const shortcutKinds=['calm','mood','crisis','journal','cycle','sleep','habit','calendar'] as const;
export type Shortcut=typeof shortcutKinds[number];
export const periodSchema=z.object({id:z.string().uuid(),start:date,end:date.optional(),notes:text}).refine(p=>!p.end||p.end>=p.start,'La fecha final no puede ser anterior a la inicial');
export type Period=z.infer<typeof periodSchema>;
export const prefsSchema = z.object({
  modules:z.array(z.enum(kinds)).max(kinds.length).refine(x=>new Set(x).size===x.length),
  lowStim:z.boolean(), theme:z.enum(['organic','night','happy','minimal']), palette:z.number().int().min(0).max(3),
  companion:z.enum(['none','nox','momo','boo','musgo','luna','pipo']),
  name:z.string().max(80), onboarded:z.boolean(),
  favorites:z.array(z.enum(kinds)).max(kinds.length).refine(x=>new Set(x).size===x.length).optional(),
  shortcuts:z.array(z.enum(shortcutKinds)).max(shortcutKinds.length).refine(x=>new Set(x).size===x.length).optional(),
  homeLayout:z.enum(['tiles','list','favorites']).optional(),
  calm:z.object({tools:z.array(z.enum(['breathing','grounding','quiet'])).max(3).refine(x=>new Set(x).size===x.length),message:z.string().max(500),timing:z.boolean()}).optional()
});
export const supportPlanSchema=z.object({signs:text, coping:text, places:text, reachOut:text, urgent:text});
export const reminderSchema=z.object({enabled:z.boolean(),time:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),dismissedOn:date.optional()});
export const dataSchema = z.object({
  version:z.literal(1), entries:z.array(entrySchema).max(20000), contacts:z.array(contactSchema).max(200),
  plan:text, supportPlan:supportPlanSchema.optional(), reminder:reminderSchema.optional(), prefs:prefsSchema, periods:z.array(periodSchema).max(2000).optional(), activeCrisis:z.object({id:z.string().uuid(),startedAt:z.string().datetime(),date}).optional()
}).superRefine((d, ctx) => {
  if(new Set(d.entries.map(e=>e.id)).size!==d.entries.length || new Set(d.contacts.map(c=>c.id)).size!==d.contacts.length)
    ctx.addIssue({code:'custom',message:'Identificadores duplicados'});
  const periods=[...(d.periods??[])].sort((a,b)=>a.start.localeCompare(b.start));
  if(new Set(periods.map(p=>p.id)).size!==periods.length)ctx.addIssue({code:'custom',message:'Periodos duplicados'});
  for(let i=1;i<periods.length;i++){
    const prev=periods[i-1]!,current=periods[i]!;
    if(!prev.end||prev.end>=current.start)ctx.addIssue({code:'custom',message:'Los periodos no pueden solaparse'});
  }
});
export type Data = z.infer<typeof dataSchema>;
export function emptyData(): Data {
  return {version:1, entries:[],contacts:[],plan:'',prefs:{modules:['mood','crisis','journal'],lowStim:false,theme:'organic',palette:0,companion:'none',name:'',onboarded:false}};
}
export function localDate(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
export function saveEntry(d:Data, entry:Entry):Data {
  const value=entrySchema.parse(entry);
  return dataSchema.parse({...d,entries:[...d.entries.filter(e=>e.id!==value.id),value]});
}
export function removeEntry(d:Data,id:string):Data {return dataSchema.parse({...d,entries:d.entries.filter(e=>e.id!==id)});}
export function saveContact(d:Data,c:Contact):Data {
  const value=contactSchema.parse(c);
  return dataSchema.parse({...d,contacts:[...d.contacts.filter(e=>e.id!==value.id),value]});
}
export function removeContact(d:Data,id:string):Data {return dataSchema.parse({...d,contacts:d.contacts.filter(e=>e.id!==id)});}
export function summarize(d:Data, start:string, end:string):Record<Kind,number> {
  const counts:Record<Kind,number>={mood:0,crisis:0,journal:0,cycle:0,sleep:0,habit:0};
  for(const entry of d.entries) if(entry.date>=start&&entry.date<=end) counts[entry.kind]++;
  return counts;
}
