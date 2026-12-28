import {useEffect,useState} from 'react';
import {type Data,type Kind,type Entry,kinds,names,localDate} from './model';
import {calendarDays,calendarNavigate,cancelCrisis,deleteModuleRecords,describe,elapsedSeconds,finishCrisis,parseLabels,selectEntries,startCrisis,type CalendarView} from './records';
import {periodsOn} from './personalization';
import {measurement,reportCsv,reportRows,type ReportOptions} from './reports';
type Save=(next:Data)=>Promise<boolean>;
const formatDate=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('es-ES',{dateStyle:'long'});
export function EntryDetails({entry}:{entry:Entry}){
 return <><small>{entry.date} · {names[entry.kind]}</small>{measurement(entry)&&<p>{measurement(entry)}</p>}
 {([['Etiquetas',entry.tags],['Síntomas',entry.symptoms],['Desencadenantes',entry.triggers],['Estrategias',entry.strategies]] as const).map(([label,values])=>values?.length?<small key={label}>{label}: {values.join(', ')}</small>:null)}
 {entry.notes&&<p className="notes">{entry.notes}</p>}</>;
}
export function Calendar({data,openEntry}:{data:Data;openEntry:(entry:Entry)=>void}){
 const [anchor,setAnchor]=useState(localDate()),[selected,setSelected]=useState(localDate()),[view,setView]=useState<CalendarView>('month'),[filter,setFilter]=useState<Kind[]>(data.prefs.modules);
 const days=calendarDays(anchor,view),visible=filter.filter(k=>data.prefs.modules.includes(k));
 const byDate=new Map<string,Entry[]>();
 if(days.length)for(const e of selectEntries(data,days[0]!,days[days.length-1]!,visible)){const group=byDate.get(e.date)??[];group.push(e);byDate.set(e.date,group);}
 const selectedEntries=byDate.get(selected)??[];const selectedPeriods=visible.includes('cycle')?periodsOn(data,selected):[];
 const heading=view==='month'?new Date(anchor+'T12:00:00').toLocaleDateString('es-ES',{month:'long',year:'numeric'}):view==='week'?formatDate(days[0]!)+' — '+formatDate(days[6]!):formatDate(anchor);
 function navigate(direction:-1|1){const next=calendarNavigate(anchor,view,direction);setAnchor(next);setSelected(next);}
 return <section><h1>Calendario</h1><div className="toolbar"><button aria-label="Periodo anterior" onClick={()=>navigate(-1)}>‹</button><button onClick={()=>{setAnchor(localDate());setSelected(localDate());}}>Hoy</button><button aria-label="Periodo siguiente" onClick={()=>navigate(1)}>›</button><label>Vista<select value={view} onChange={e=>{setView(e.target.value as CalendarView);setAnchor(selected)}}><option value="month">Mes</option><option value="week">Semana</option><option value="day">Día</option></select></label></div>
 <details><summary>Filtrar módulos</summary>{data.prefs.modules.map(k=><label key={k} className="check"><input type="checkbox" checked={filter.includes(k)} onChange={e=>setFilter(old=>e.target.checked?[...old,k]:old.filter(x=>x!==k))}/>{names[k]}</label>)}</details>
 <h2 className="period">{heading}</h2>
 {view!=='day'&&<div className="calendar-grid" aria-label="Calendario de registros">{['L','M','X','J','V','S','D'].map((day,i)=><span className="weekday" key={i}>{day}</span>)}{days.map(day=><button key={day} className={'calendar-day '+(view==='month'&&day.slice(0,7)!==anchor.slice(0,7)?'outside':'')} aria-pressed={day===selected} aria-describedby={'day-description-'+day} onClick={()=>setSelected(day)}><strong>{Number(day.slice(-2))}</strong>{byDate.get(day)?.length?<small>{byDate.get(day)?.length} reg.</small>:null}{visible.includes('cycle')&&periodsOn(data,day).length>0&&<small>Periodo</small>}<span hidden id={'day-description-'+day}>{formatDate(day)+': '+(byDate.get(day)?.length??0)+' registros'+(visible.includes('cycle')&&periodsOn(data,day).length?' · periodo registrado':'')}</span></button>)}</div>}
 <h3>{formatDate(selected)}</h3>{selectedPeriods.map(period=><article className="panel" key={period.id}><strong>Periodo registrado</strong><small>{period.start} — {period.end??'Sin fecha final'}</small></article>)}{!selectedEntries.length&&!selectedPeriods.length&&<p>Sin registros para esta selección.</p>}{selectedEntries.map(e=><article className="panel" key={e.id}><strong>{e.title}</strong><EntryDetails entry={e}/><button onClick={()=>openEntry(e)}>Ver o editar registro</button></article>)}</section>
}
export function CrisisTimer({data,save,busy}:{data:Data;save:Save;busy:boolean}){
 const [now,setNow]=useState(()=>new Date()),[show,setShow]=useState(false),[error,setError]=useState('');
 const active=data.activeCrisis;
 useEffect(()=>{if(data.prefs.lowStim)setShow(false);},[data.prefs.lowStim]);
 useEffect(()=>{if(!active)return;setNow(new Date());const id=window.setInterval(()=>setNow(new Date()),1000);return()=>window.clearInterval(id);},[active?.startedAt]);
 const seconds=active?elapsedSeconds(active.startedAt,now):0;
 const display=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
 return <section className="panel"><h2>Cronómetro de crisis</h2>{!active?<><p>Opcional. Puedes registrar el tiempo y completar los detalles después.</p><button className="primary" disabled={busy} onClick={()=>{void save(startCrisis(data));}}>Iniciar cronómetro</button></>:<>
 <p>En curso. Puedes cerrar la aplicación y volver más tarde.</p>
 {show&&<div className="timer" aria-label="Tiempo transcurrido">{display}</div>}<button onClick={()=>setShow(v=>!v)}>{show?'Ocultar tiempo':'Ver tiempo'}</button>
 <form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const intensity=f.get('intensity');const next=finishCrisis(data,{title:String(f.get('title')).trim()||'Crisis',notes:String(f.get('notes')),intensity:intensity?Number(intensity):undefined,triggers:parseLabels(String(f.get('triggers'))),symptoms:parseLabels(String(f.get('symptoms'))),strategies:parseLabels(String(f.get('strategies')))});if(await save(next))setError('');}catch{setError('Revisa los datos. El cronómetro sigue activo.');}}}>
 {error&&<p role="alert">{error}</p>}<label>Título (opcional)<input name="title" maxLength={120} placeholder="Crisis"/></label><details><summary>Completar detalles opcionales</summary><label>Intensidad (1–10)<input name="intensity" type="number" min="1" max="10"/></label><label>Desencadenantes (separados por comas)<input name="triggers" maxLength={1000}/></label><label>Síntomas (separados por comas)<input name="symptoms" maxLength={1000}/></label><label>Estrategias utilizadas (separadas por comas)<input name="strategies" maxLength={1000}/></label><label>Notas<textarea name="notes" maxLength={8000}/></label></details>
 <button disabled={busy} className="primary">Finalizar y guardar crisis</button></form>
 <button disabled={busy} onClick={()=>{if(confirm('¿Cancelar el cronómetro sin crear un registro?'))void save(cancelCrisis(data));}}>Cancelar sin guardar</button></>}</section>
}
const numberFormat=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
export function Stats({data}:{data:Data}){
 const [start,setStart]=useState(localDate(new Date(new Date().getFullYear(),new Date().getMonth(),1))),[end,setEnd]=useState(localDate());
 let summary:ReturnType<typeof describe>|undefined;try{summary=describe(data,start,end,data.prefs.modules);}catch{/* invalid input */}
 return <section><h1>Resumen</h1><div className="toolbar"><label>Desde<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Hasta<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
 {!summary?<p>Selecciona un intervalo válido.</p>:<><p>Comparación con el periodo anterior de {summary.days} días ({summary.previousStart} a {summary.previousEnd}).</p><div className="tiles">{summary.modules.map(m=><article className="panel" key={m.kind}><h3>{names[m.kind]}</h3><strong>{m.count} registros</strong><small>Periodo anterior: {m.previousCount}</small><small>Días con registros: {m.activeDays}</small>{m.meanMinutes!==null&&<small>Duración media registrada: {numberFormat.format(m.meanMinutes)} min</small>}{m.meanRating!==null&&<small>Media de valoraciones registradas: {numberFormat.format(m.meanRating)} / {m.kind==='mood'?5:10}</small>}{m.completed!==null&&<small>Marcados como hechos: {m.completed}</small>}</article>)}</div>
 {!data.prefs.lowStim&&summary.monthly.length>0&&<section><h2>Registros por mes</h2>{summary.monthly.map(m=><div className="bar-row" key={m.month}><span>{m.month}</span><meter min={0} max={Math.max(1,...summary!.monthly.map(x=>x.count))} value={m.count} aria-label={m.month+': '+m.count+' registros'}/><strong>{m.count}</strong></div>)}</section>}</>}
 <p>Estos datos describen tus registros, no diagnostican ni predicen tu salud. La ausencia de registros no implica la ausencia de eventos.</p></section>
}
function downloadFile(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
export function Reports({data,busy}:{data:Data;busy:boolean}){
 const [processing,setProcessing]=useState(false),[status,setStatus]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(processing||busy)return;const f=new FormData(e.currentTarget);const submitter=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
  const format=submitter?.value??'csv';const options:ReportOptions={start:String(f.get('start')),end:String(f.get('end')),modules:f.getAll('reportModules') as Kind[],includeNotes:f.get('notes')==='on',includeDetails:f.get('details')==='on'};
  try{setProcessing(true);setStatus('');if(!options.modules.length)throw Error('Selecciona al menos un módulo.');const rows=reportRows(data,options);
   const name='safemind-informe-'+localDate();
   if(format==='pdf'){const {makePdf}=await import('./pdf-report');downloadFile(await makePdf(rows,options),name+'.pdf');}
   else downloadFile(new Blob([reportCsv(rows)],{type:'text/csv;charset=utf-8'}),name+'.csv');
   setStatus('Informe preparado: '+rows.length+' registros.');
  }catch{setStatus('No se pudo generar el informe. Revisa las fechas y los módulos seleccionados.');}finally{setProcessing(false);}
 }
 return <section className="panel"><h2>Exportar informe</h2><p>Los informes PDF y CSV no están cifrados. Selecciona solo lo que quieras compartir. Usa una copia cifrada para proteger todos tus datos.</p>
 <form onSubmit={submit}><div className="toolbar"><label>Inicio del informe<input type="date" name="start" required defaultValue={localDate(new Date(new Date().getFullYear(),new Date().getMonth(),1))}/></label><label>Fin del informe<input type="date" name="end" required defaultValue={localDate()}/></label></div>
 <fieldset><legend>Módulos del informe</legend>{kinds.map(k=><label className="check" key={k}><input type="checkbox" name="reportModules" value={k} defaultChecked={data.prefs.modules.includes(k)}/>{names[k]}</label>)}</fieldset>
 <label className="check"><input name="notes" type="checkbox"/>Incluir notas privadas</label><label className="check"><input name="details" type="checkbox"/>Incluir etiquetas, síntomas, desencadenantes y estrategias</label>
 <label className="check"><input name="consent" type="checkbox" required/>Entiendo que el informe no está cifrado.</label>
 <button name="format" value="csv" disabled={processing||busy}>Exportar CSV</button><button name="format" value="pdf" disabled={processing||busy}>Exportar PDF</button></form>
 <small>El PDF admite caracteres de la fuente incluida (latino, griego y cirílico principalmente); para conservar texto Unicode íntegro, utiliza CSV.</small>{status&&<p role="status">{status}</p>}</section>
}
export function DeleteData({data,save,busy,erase}:{data:Data;save:Save;busy:boolean;erase:()=>Promise<boolean>}){
 const [kind,setKind]=useState<Kind>('mood'),[confirmation,setConfirmation]=useState('');
 const count=data.entries.filter(e=>e.kind===kind).length+(kind==='cycle'?(data.periods?.length??0):0);
 return <section className="panel"><h2>Eliminar datos</h2><p>Ocultar módulos no elimina sus registros. El borrado no puede deshacerse; conserva una copia cifrada si lo necesitas.</p><label>Módulo que deseas vaciar<select value={kind} onChange={e=>setKind(e.target.value as Kind)}>{kinds.map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label><button disabled={busy||(!count&&!(kind==='crisis'&&data.activeCrisis))} onClick={()=>{if(confirm('¿Eliminar todos los registros de '+names[kind]+(kind==='crisis'?' y cancelar su cronómetro activo':kind==='cycle'?' incluidos los periodos':'')+'?'))void save(deleteModuleRecords(data,kind));}}>Eliminar {count} registros del módulo</button>
 <details><summary>Eliminar todo el espacio local</summary><p>Esto elimina registros, contactos, ajustes, plan y frase de acceso del dispositivo actual. No elimina las copias externas.</p><label>Escribe ELIMINAR para confirmar<input value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><button disabled={busy||confirmation!=='ELIMINAR'} onClick={()=>{if(confirm('¿Eliminar definitivamente el espacio local completo?'))void erase();}}>Eliminar todos mis datos</button></details></section>
}
