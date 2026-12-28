import {dataSchema,localDate,names,periodSchema,type Data,type Kind,type Period,type Shortcut} from './model';
import {intervalDays} from './records';
export type Preferences=Data['prefs'];
export const defaultShortcuts:Shortcut[]=['calm','crisis','journal'];
export const shortcutNames:Record<Shortcut,string>={...names,calm:'Espacio de calma',calendar:'Calendario'};
export const defaultCalm={tools:['breathing','grounding','quiet'] as ('breathing'|'grounding'|'quiet')[],message:'',timing:false};
export function getCalm(prefs:Preferences){return prefs.calm??defaultCalm;}
export function visibleShortcuts(prefs:Preferences):Shortcut[]{
 return (prefs.shortcuts??defaultShortcuts).filter(s=>s==='calm'||s==='calendar'||prefs.modules.includes(s));
}
export function favoriteModules(prefs:Preferences):Kind[]{return prefs.modules.filter(k=>(prefs.favorites??[]).includes(k));}
export function homeModules(prefs:Preferences):Kind[]{
 const favorites=favoriteModules(prefs);
 if(prefs.homeLayout==='favorites'&&!prefs.lowStim)return favorites.length?favorites:prefs.modules;
 return [...favorites,...prefs.modules.filter(k=>!favorites.includes(k))];
}
export function moveModule(modules:Kind[],kind:Kind,direction:-1|1):Kind[]{
 const index=modules.indexOf(kind),target=index+direction;
 if(index<0||target<0||target>=modules.length)return modules;
 const next=[...modules];[next[index],next[target]]=[next[target]!,next[index]!];return next;
}
export function updateModules(prefs:Preferences,selected:Kind[]):Preferences{
 const modules=[...prefs.modules.filter(k=>selected.includes(k)),...selected.filter(k=>!prefs.modules.includes(k))];
 return {...prefs,modules,favorites:(prefs.favorites??[]).filter(k=>modules.includes(k))};
}
export function savePeriod(data:Data,period:Period,today=localDate()):Data{
 const value=periodSchema.parse(period);
 if(value.start>today||(value.end&&value.end>today))throw Error('Las fechas registradas no pueden estar en el futuro.');
 return dataSchema.parse({...data,periods:[...(data.periods??[]).filter(p=>p.id!==value.id),value]});
}
export function removePeriod(data:Data,id:string):Data{
 return dataSchema.parse({...data,periods:(data.periods??[]).filter(p=>p.id!==id)});
}
export function cycleHistory(data:Data){
 const sorted=[...(data.periods??[])].sort((a,b)=>a.start.localeCompare(b.start));
 return sorted.map((period,index)=>({period,bleedingDays:period.end?intervalDays(period.start,period.end):null,cycleDays:sorted[index+1]?intervalDays(period.start,sorted[index+1]!.start)-1:null})).reverse();
}
export function periodsOn(data:Data,day:string,today=localDate()):Period[]{
 return (data.periods??[]).filter(p=>p.start<=day&&(p.end??today)>=day);
}
