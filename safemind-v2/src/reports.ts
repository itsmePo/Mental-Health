import {type Data,type Entry,type Kind,names} from './model';
import {selectEntries} from './records';
export type ReportOptions={start:string;end:string;modules:Kind[];includeNotes:boolean;includeDetails:boolean};
export const reportHeaders=['Fecha','Módulo','Título','Medición','Etiquetas','Síntomas','Desencadenantes','Estrategias','Notas'];
export function measurement(entry:Entry):string {
  switch(entry.kind){
    case 'mood':return entry.rating===undefined?'':`Estado: ${entry.rating}/5`;
    case 'crisis':return [entry.intensity===undefined?'':`Intensidad: ${entry.intensity}/10`,entry.durationSeconds!==undefined?`Duración: ${entry.durationSeconds} s`:entry.duration!==undefined?`Duración: ${entry.duration} min`:''].filter(Boolean).join(' · ');
    case 'cycle':return entry.flow??'';
    case 'sleep':return entry.minutes===undefined?'':`${entry.minutes} min`;
    case 'habit':return entry.completed?'Hecho':'Sin completar';
    default:return '';
  }
}
export function reportRows(data:Data,options:ReportOptions):string[][] {
  return selectEntries(data,options.start,options.end,options.modules).map(entry=>[
    entry.date,names[entry.kind],entry.title,measurement(entry),
    ...(options.includeDetails?[entry.tags,entry.symptoms,entry.triggers,entry.strategies].map(items=>items?.join('; ')??''):['','','','']),
    options.includeNotes?entry.notes:''
  ]);
}
export function escapeCsv(value:string):string {
  // Neutraliza fórmulas en lectores de hojas de cálculo. El prefijo se añade solo a valores de riesgo.
  const safe=/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(value)?"'"+value:value;
  return '"'+safe.replace(/"/g,'""')+'"';
}
export function reportCsv(rows:string[][]):string {
  return '\uFEFF'+[reportHeaders,...rows].map(row=>row.map(escapeCsv).join(',')).join('\r\n');
}
