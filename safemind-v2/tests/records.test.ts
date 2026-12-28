import {describe,it,expect} from 'vitest';
import {emptyData,saveEntry,dataSchema,type Entry} from '../src/model';
import {calendarDays,calendarNavigate,cancelCrisis,dateFrom,deleteModuleRecords,describe as describeRecords,elapsedSeconds,finishCrisis,intervalDays,parseLabels,selectEntries,shiftDate,startCrisis} from '../src/records';
import {escapeCsv,measurement,reportCsv,reportRows,type ReportOptions} from '../src/reports';
function record(kind:Entry['kind'],date='2026-12-28',extra={}):Entry{return {kind,id:crypto.randomUUID(),date,title:'Registro',notes:'Privado',createdAt:'2026-12-28T10:00:00.000Z',...extra} as Entry;}
describe('calendario y filtros',()=>{
 it('genera semanas de lunes a domingo, meses y días',()=>{
  expect(calendarDays('2026-12-28','week')).toEqual(['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
  const month=calendarDays('2026-12-28','month');expect(month).toHaveLength(42);expect(month[0]).toBe('2026-11-30');expect(month.at(-1)).toBe('2027-01-10');
  expect(calendarDays('2026-12-28','day')).toEqual(['2026-12-28']);
  expect(calendarNavigate('2026-12-31','month',1)).toBe('2027-01-01');expect(calendarNavigate('2026-12-01','week',-1)).toBe('2026-11-24');expect(calendarNavigate('2026-12-31','day',1)).toBe('2027-01-01');
  expect(shiftDate('2024-02-28',1)).toBe('2024-02-29');expect(intervalDays('2026-03-28','2026-03-30')).toBe(3);expect(()=>dateFrom('2026-02-31')).toThrow();expect(()=>dateFrom('')).toThrow();
 });
 it('filtra fechas inclusivas y módulos; rechaza intervalos invertidos',()=>{
  let d=emptyData();d=saveEntry(d,record('journal','2026-12-01'));d=saveEntry(d,record('cycle'));d=saveEntry(d,record('journal','2026-12-31'));d=saveEntry(d,record('journal','2027-01-01'));
  expect(selectEntries(d,'2026-12-01','2026-12-31',['journal']).map(x=>x.date)).toEqual(['2026-12-01','2026-12-31']);expect(selectEntries(d,'2026-12-01','2026-12-31',[])).toEqual([]);
  expect(()=>selectEntries(d,'2026-12-31','2026-12-01',['cycle'])).toThrow();
 });
});
describe('cronómetro y privacidad',()=>{
 it('registra una sola crisis persistente, calcula por tiempo real y permite completar',()=>{
  const began=new Date('2026-12-28T10:00:00Z');const d=startCrisis(emptyData(),began);expect(d.activeCrisis?.startedAt).toBe(began.toISOString());expect(()=>startCrisis(d)).toThrow();
  expect(elapsedSeconds(began.toISOString(),new Date(began.getTime()+65000))).toBe(65);expect(elapsedSeconds(began.toISOString(),new Date(began.getTime()-1))).toBe(0);expect(elapsedSeconds('invalid')).toBe(0);
  expect(elapsedSeconds(began.toISOString(),new Date(began.getTime()+10*86400000))).toBe(604800);
  const reopened=dataSchema.parse(JSON.parse(JSON.stringify(d)));const completed=finishCrisis(reopened,{title:'Crisis',notes:'',intensity:3,triggers:['Ruido']},new Date(began.getTime()+65000));
  expect(completed.activeCrisis).toBeUndefined();expect(completed.entries[0]).toMatchObject({kind:'crisis',durationSeconds:65,duration:1,intensity:3,triggers:['Ruido']});expect(()=>finishCrisis(completed,{title:'Crisis',notes:''})).toThrow();
  expect(cancelCrisis(d).entries).toEqual([]);expect(cancelCrisis(d).activeCrisis).toBeUndefined();
 });
 it('el borrado selectivo elimina solo el módulo y su cronómetro si corresponde',()=>{
  let d=startCrisis(emptyData());d=saveEntry(d,record('cycle'));d=saveEntry(d,record('journal'));d=saveEntry(d,record('crisis'));
  const cycle=deleteModuleRecords(d,'cycle');expect(cycle.entries.map(x=>x.kind)).toEqual(['journal','crisis']);expect(cycle.activeCrisis).toBeDefined();
  const crises=deleteModuleRecords(cycle,'crisis');expect(crises.entries.map(x=>x.kind)).toEqual(['journal']);expect(crises.activeCrisis).toBeUndefined();
 });
 it('normaliza etiquetas y conserva compatibilidad con los registros anteriores',()=>{expect(parseLabels(' ruido, casa;ruido\n ')).toEqual(['ruido','casa']);expect(dataSchema.parse(emptyData()).activeCrisis).toBeUndefined();expect(dataSchema.parse(saveEntry(emptyData(),record('journal'))).entries[0]?.tags).toBeUndefined();});
});
describe('estadísticas e informes',()=>{
 it('compara intervalos de igual duración y solo medias de valores consignados',()=>{
  let d=emptyData();for(const e of [record('crisis','2026-12-26',{durationSeconds:90,intensity:5}),record('crisis','2026-12-27',{duration:3}),record('crisis','2026-12-25',{duration:2}),record('mood','2026-12-27',{rating:4}),record('sleep','2026-12-27',{minutes:450}),record('habit','2026-12-27',{completed:true}),record('journal','2026-12-27')])d=saveEntry(d,e);
  const stat=describeRecords(d,'2026-12-26','2026-12-27',['crisis','mood','sleep','habit','journal']);
  expect(stat.previousStart).toBe('2026-12-24');expect(stat.previousEnd).toBe('2026-12-25');expect(stat.modules.find(x=>x.kind==='crisis')).toMatchObject({count:2,previousCount:1,meanMinutes:2.25,meanRating:5,activeDays:2});expect(stat.modules.find(x=>x.kind==='sleep')?.meanMinutes).toBe(450);expect(stat.modules.find(x=>x.kind==='habit')?.completed).toBe(1);expect(stat.modules.find(x=>x.kind==='journal')?.meanRating).toBeNull();expect(stat.monthly).toEqual([{month:'2026-12',count:6}]);
 });
 it('exporta solo selección y evita fórmulas de hoja de cálculo',()=>{
  const e=record('journal','2026-12-28',{title:'=SUM(A1:A2)',notes:'Privado, "sí"',tags:['privado'],symptoms:['síntoma'],triggers:['ruido'],strategies:['descanso']});
  let d=saveEntry(emptyData(),e);d=saveEntry(d,record('cycle','2026-12-28',{flow:'Ligero'}));
  const options:ReportOptions={start:'2026-12-01',end:'2026-12-31',modules:['journal'],includeNotes:false,includeDetails:false};
  const rows=reportRows(d,options);expect(rows).toHaveLength(1);expect(rows[0]?.slice(4)).toEqual(['','','','','']);expect(reportCsv(rows)).not.toContain('Privado');expect(reportCsv(rows)).toContain('"\'=SUM(A1:A2)"');expect(escapeCsv(' texto "normal"')).toBe('" texto ""normal"""');expect(escapeCsv('  -2')).toBe('"\'  -2"');
  const withNotes=reportRows(d,{...options,includeNotes:true,includeDetails:true});expect(withNotes[0]?.slice(4)).toEqual(['privado','síntoma','ruido','descanso','Privado, "sí"']);expect(reportCsv(withNotes)).toContain('"Privado, ""sí"""');
 });
 it('presenta unidades y distingue ausencia de valor de cero',()=>{
  expect(measurement(record('mood'))).toBe('');expect(measurement(record('mood','2026-12-28',{rating:1}))).toBe('Estado: 1/5');expect(measurement(record('crisis','2026-12-28',{intensity:3,durationSeconds:0}))).toBe('Intensidad: 3/10 · Duración: 0 s');expect(measurement(record('crisis'))).toBe('');expect(measurement(record('crisis','2026-12-28',{duration:10}))).toBe('Duración: 10 min');
  expect(measurement(record('cycle'))).toBe('');expect(measurement(record('cycle','2026-12-28',{flow:'Ligero'}))).toBe('Ligero');expect(measurement(record('sleep'))).toBe('');expect(measurement(record('sleep','2026-12-28',{minutes:0}))).toBe('0 min');expect(measurement(record('habit','2026-12-28',{completed:false}))).toBe('Sin completar');expect(measurement(record('habit','2026-12-28',{completed:true}))).toBe('Hecho');expect(measurement(record('journal'))).toBe('');
 });
});
