import {localDate,type Data} from './model';
export const blankPlan={signs:'',coping:'',places:'',reachOut:'',urgent:''};
export const planFields=[['signs','Señales de que necesito apoyo'],['coping','Cosas que me ayudan a sentirme mejor'],['places','Lugares o personas con quienes me siento a salvo'],['reachOut','Cómo me gustaría pedir ayuda'],['urgent','A quién acudir si necesito ayuda urgente']] as const;
export function reminderDue(data:Data,now=new Date()):boolean {
 const r=data.reminder;
 if(!r?.enabled||r.dismissedOn===localDate(now)||data.prefs.lowStim)return false;
 const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 return time>=r.time;
}
export function orderedContacts(data:Data){return [...data.contacts].sort((a,b)=>Number(!!b.preferred)-Number(!!a.preferred));}
