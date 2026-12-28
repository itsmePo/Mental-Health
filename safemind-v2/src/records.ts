import {dataSchema, localDate, saveEntry, kinds, type Data, type Entry, type Kind} from './model';
const DAY=86400000;
export function dateFrom(value:string):Date {
  const d=new Date(value+'T00:00:00');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(d.getTime())||localDate(d)!==value)throw Error('Fecha inválida');
  return d;
}
export function shiftDate(value:string,days:number):string {const d=dateFrom(value);d.setDate(d.getDate()+days);return localDate(d);}
export function intervalDays(start:string,end:string):number {
  dateFrom(start);dateFrom(end);
  return Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/DAY)+1;
}
export type CalendarView='month'|'week'|'day';
export function calendarDays(anchor:string,view:CalendarView):string[]{
  const d=dateFrom(anchor);
  if(view==='day')return [anchor];
  if(view==='month')d.setDate(1);
  const offset=(d.getDay()+6)%7;d.setDate(d.getDate()-offset);
  const length=view==='week'?7:42;
  return Array.from({length},(_,i)=>shiftDate(localDate(d),i));
}
export function calendarNavigate(anchor:string,view:CalendarView,direction:-1|1):string {
  if(view==='month'){const d=dateFrom(anchor);d.setDate(1);d.setMonth(d.getMonth()+direction);return localDate(d);}
  return shiftDate(anchor,direction*(view==='week'?7:1));
}
export function selectEntries(data:Data,start:string,end:string,modules:Kind[]):Entry[] {
  if(intervalDays(start,end)<1)throw Error('Intervalo inválido');
  const selected=new Set(modules);
  return data.entries.filter(e=>selected.has(e.kind)&&e.date>=start&&e.date<=end).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));
}
export function parseLabels(value:string):string[]{
  const items=value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
  return Array.from(new Set(items));
}
export function startCrisis(data:Data,now=new Date()):Data {
  if(data.activeCrisis)throw Error('Ya hay un cronómetro activo.');
  return dataSchema.parse({...data,activeCrisis:{id:crypto.randomUUID(),date:localDate(now),startedAt:now.toISOString()}});
}
export function elapsedSeconds(startedAt:string,now=new Date()):number {
  const delta=now.getTime()-Date.parse(startedAt);
  return Number.isFinite(delta)?Math.min(604800,Math.max(0,Math.floor(delta/1000))):0;
}
export function finishCrisis(data:Data,fields:{title:string;notes:string;intensity?:number;triggers?:string[];symptoms?:string[];strategies?:string[]},now=new Date()):Data {
  if(!data.activeCrisis)throw Error('No hay cronómetro activo.');
  const a=data.activeCrisis,seconds=elapsedSeconds(a.startedAt,now);
  const entry:Entry={...fields,id:a.id,kind:'crisis',date:a.date,createdAt:a.startedAt,durationSeconds:seconds,duration:Math.round(seconds/60)};
  const {activeCrisis:_,...rest}=saveEntry(data,entry);
  return dataSchema.parse(rest);
}
export function cancelCrisis(data:Data):Data {const {activeCrisis:_,...rest}=data;return dataSchema.parse(rest);}
export function deleteModuleRecords(data:Data,module:Kind):Data {
  const cleaned={...data,entries:data.entries.filter(e=>e.kind!==module),...(module==='cycle'?{periods:[]}: {})};
  return module==='crisis'?cancelCrisis(cleaned):dataSchema.parse(cleaned);
}
const mean=(numbers:number[])=>numbers.length?numbers.reduce((a,b)=>a+b,0)/numbers.length:null;
export function describe(data:Data,start:string,end:string,modules:Kind[]){
  const entries=selectEntries(data,start,end,modules);
  const days=intervalDays(start,end);
  const prevEnd=shiftDate(start,-1),prevStart=shiftDate(prevEnd,-(days-1));
  const previous=selectEntries(data,prevStart,prevEnd,modules);
  const result=kinds.filter(k=>modules.includes(k)).map(kind=>{
    const current=entries.filter(e=>e.kind===kind);
    const durations=current.flatMap(e=>e.kind==='crisis'?(e.durationSeconds!==undefined?[e.durationSeconds/60]:e.duration!==undefined?[e.duration]:[]):e.kind==='sleep'&&e.minutes!==undefined?[e.minutes]:[]);
    const ratings=current.flatMap(e=>e.kind==='mood'&&e.rating!==undefined?[e.rating]:e.kind==='crisis'&&e.intensity!==undefined?[e.intensity]:[]);
    return {kind,count:current.length,previousCount:previous.filter(e=>e.kind===kind).length,activeDays:new Set(current.map(e=>e.date)).size,meanMinutes:mean(durations),meanRating:mean(ratings),completed:kind==='habit'?current.filter(e=>e.kind==='habit'&&e.completed).length:null};
  });
  const monthly=new Map<string,number>();
  for(const entry of entries){const key=entry.date.slice(0,7);monthly.set(key,(monthly.get(key)??0)+1);}
  return {days,previousStart:prevStart,previousEnd:prevEnd,modules:result,monthly:[...monthly].map(([month,count])=>({month,count}))};
}
