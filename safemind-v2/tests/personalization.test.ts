import {describe,it,expect} from 'vitest';
import {emptyData,dataSchema,type Period} from '../src/model';
import {getCalm,visibleShortcuts,favoriteModules,homeModules,moveModule,updateModules,savePeriod,removePeriod,cycleHistory,periodsOn} from '../src/personalization';
import {deleteModuleRecords} from '../src/records';
import {reportRows} from '../src/reports';
const p=(start:string,end?:string):Period=>({id:crypto.randomUUID(),start,end,notes:'Nota privada'});
describe('personalización',()=>{
 it('mantiene preferencias de usuarios anteriores y omite accesos a módulos ocultos',()=>{
  const prefs=emptyData().prefs;expect(getCalm(prefs).tools).toEqual(['breathing','grounding','quiet']);expect(visibleShortcuts(prefs)).toEqual(['calm','crisis','journal']);
  expect(visibleShortcuts({...prefs,modules:['mood'],shortcuts:['calendar','sleep','calm','mood']})).toEqual(['calendar','calm','mood']);
  expect(getCalm({...prefs,calm:{tools:['quiet'],message:'Hola',timing:true}}).message).toBe('Hola');
 });
 it('ordena módulos y favoritos sin modificar arrays ni perder el orden al activar otros',()=>{
  const prefs=emptyData().prefs;expect(moveModule(prefs.modules,'journal',-1)).toEqual(['mood','journal','crisis']);expect(moveModule(prefs.modules,'mood',-1)).toEqual(prefs.modules);expect(moveModule(prefs.modules,'journal',1)).toEqual(prefs.modules);expect(moveModule(prefs.modules,'cycle',1)).toEqual(prefs.modules);
  const updated=updateModules({...prefs,modules:['journal','crisis','mood'],favorites:['mood','crisis']},['mood','journal','cycle']);expect(updated.modules).toEqual(['journal','mood','cycle']);expect(updated.favorites).toEqual(['mood']);
  expect(favoriteModules({...prefs,favorites:['cycle','journal','mood']})).toEqual(['mood','journal']);expect(homeModules({...prefs,favorites:['journal']})).toEqual(['journal','mood','crisis']);
  expect(homeModules({...prefs,homeLayout:'favorites',favorites:[]})).toEqual(prefs.modules);expect(homeModules({...prefs,homeLayout:'favorites',favorites:['journal']})).toEqual(['journal']);expect(homeModules({...prefs,homeLayout:'favorites',favorites:['journal'],lowStim:true})).toEqual(['journal','mood','crisis']);
 });
});
describe('periodos registrados',()=>{
 it('mantiene fechas y calcula duraciones e intervalos retrospectivos',()=>{
  const first=p('2026-10-01','2026-10-05'),second=p('2026-10-29','2026-11-02'),third=p('2026-11-28');
  let d=savePeriod(emptyData(),first,'2026-12-28');d=savePeriod(d,second,'2026-12-28');d=savePeriod(d,third,'2026-12-28');
  const history=cycleHistory(d);expect(history.map(x=>[x.bleedingDays,x.cycleDays])).toEqual([[null,null],[5,30],[5,28]]);
  expect(periodsOn(d,'2026-12-01','2026-12-28')).toEqual([third]);expect(periodsOn(d,'2026-12-29','2026-12-28')).toEqual([]);expect(periodsOn(d,'2026-10-03','2026-12-28')).toEqual([first]);
  d=savePeriod(d,{...third,end:'2026-12-02'},'2026-12-28');expect(cycleHistory(d)[0]?.bleedingDays).toBe(5);expect(removePeriod(d,first.id).periods).toHaveLength(2);expect(deleteModuleRecords(d,'cycle').periods).toEqual([]);
 });
 it('rechaza solapamientos, duplicados, periodos invertidos y fechas futuras',()=>{
  const first=p('2026-12-01','2026-12-05');const d=savePeriod(emptyData(),first,'2026-12-28');
  expect(()=>savePeriod(d,p('2026-12-05','2026-12-07'),'2026-12-28')).toThrow();expect(()=>savePeriod(d,p('2026-12-10','2026-12-08'),'2026-12-28')).toThrow();expect(()=>savePeriod(d,p('2026-12-29'),'2026-12-28')).toThrow();expect(()=>savePeriod(d,p('2026-12-27','2026-12-29'),'2026-12-28')).toThrow();
  expect(()=>dataSchema.parse({...d,periods:[first,first]})).toThrow();
  const open=savePeriod(d,p('2026-12-10'),'2026-12-28');expect(()=>savePeriod(open,p('2026-12-11'),'2026-12-28')).toThrow();
 });
 it('incluye únicamente el tramo seleccionado de los periodos en el informe y excluye notas inicialmente',()=>{
  const d=savePeriod(emptyData(),p('2026-10-29','2026-11-03'),'2026-12-28');
  const opts={start:'2026-11-01',end:'2026-11-02',modules:['cycle'] as ['cycle'],includeDetails:false,includeNotes:false};
  const rows=reportRows(d,opts);expect(rows[0]?.[0]).toBe('2026-11-01');expect(rows[0]?.[3]).toBe('Tramo seleccionado: 2026-11-01 — 2026-11-02');expect(rows[0]?.[8]).toBe('');
  expect(reportRows(d,{...opts,includeNotes:true})[0]?.[8]).toBe('Nota privada');expect(reportRows(d,{...opts,modules:[]})).toEqual([]);
 });
});
describe('validación adicional',()=>{
 it('rechaza favoritos, accesos y herramientas duplicados',()=>{
  const data=emptyData();
  expect(()=>dataSchema.parse({...data,prefs:{...data.prefs,favorites:['mood','mood']}})).toThrow();
  expect(()=>dataSchema.parse({...data,prefs:{...data.prefs,shortcuts:['calm','calm']}})).toThrow();
  expect(()=>dataSchema.parse({...data,prefs:{...data.prefs,calm:{tools:['quiet','quiet'],message:'',timing:false}}})).toThrow();
  expect(dataSchema.parse({...data,prefs:{...data.prefs,favorites:['mood'],shortcuts:['calm'],calm:{tools:['quiet'],message:'',timing:false}}}).prefs.favorites).toEqual(['mood']);
 });
 it('no exporta periodos fuera del intervalo y señala un periodo sin fecha final',()=>{
  const d=savePeriod(emptyData(),p('2026-01-01'),'2026-12-28');
  expect(reportRows(d,{start:'2025-01-01',end:'2025-01-02',modules:['cycle'],includeDetails:false,includeNotes:false})).toEqual([]);
  const rows=reportRows(d,{start:'2026-01-01',end:'2026-01-05',modules:['cycle'],includeDetails:false,includeNotes:false});
  expect(rows[0]?.[3]).toContain('(sin fecha final)');
  expect(periodsOn(emptyData(),'2026-01-01')).toEqual([]);
 });
});
