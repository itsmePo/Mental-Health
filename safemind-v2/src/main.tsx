import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Data, type Kind, type Entry, emptyData, kinds, names, emojis, localDate, saveEntry, removeEntry, dataSchema } from './model';
import { VaultDB, createVault, unlock, commit, parseEnvelope, changePassphrase, type Session } from './vault';
import {Calendar, CrisisTimer, DeleteData, EntryDetails, Reports, Stats} from './features';
import {parseLabels} from './records';
import {Calm, PeriodTracker, Personalization, PhraseForm} from './wellbeing';
import {homeModules,shortcutNames,visibleShortcuts,updateModules} from './personalization';
import {Support} from './support';
import {PwaControls} from './pwa';
import {reminderDue} from './local-tools';
import './style.css';

const db=new VaultDB();
const safeError=(err:unknown)=>err instanceof Error && (err.message.includes('pestaña')||err.message.includes('otro lugar')||err.message.includes('12 caracteres')||err.message.includes('frase de acceso actual')||err.message.includes('frase distinta'))?err.message:'No se pudo completar la operación. Comprueba los datos y vuelve a intentarlo.';
const companions={none:'Ayuda',nox:'Nox',momo:'Momo',boo:'Boo',musgo:'Musgo',luna:'Luna',pipo:'Pipo'};
const themeNames={organic:'Orgánico',night:'Nocturno',happy:'Atmosférico',minimal:'Minimalista'};
function App(){
 const [boot,setBoot]=useState(true),[exists,setExists]=useState(false),[session,setSession]=useState<Session|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState('home'),[help,setHelp]=useState(false),[offline,setOffline]=useState(!navigator.onLine);
 const [now,setNow]=useState(()=>new Date()),[canRecover,setCanRecover]=useState(false),[recoveryMode,setRecoveryMode]=useState(false),[storageFailed,setStorageFailed]=useState(false);
 const [ready,setReady]=useState(false),[entryToEdit,setEntryToEdit]=useState<Entry|null>(null);const pending=useRef(false);const helpRef=useRef<HTMLDialogElement>(null);const helpTrigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const dialog=helpRef.current;if(!help||!dialog)return;if(!dialog.open)dialog.showModal();return()=>{if(dialog.open)dialog.close();helpTrigger.current?.focus();};},[help]); 
 useEffect(()=>{Promise.all([db.read(),db.hasMirror()]).then(([e,m])=>{setExists(!!e||m);setCanRecover(m);if(!e&&m)setRecoveryMode(true);}).catch(()=>{setStorageFailed(true);setError('No se puede acceder al almacenamiento local. Revisa los permisos del navegador.');}).finally(()=>setBoot(false));
  const status=()=>setOffline(!navigator.onLine); window.addEventListener('online',status);window.addEventListener('offline',status);
  if('serviceWorker' in navigator){navigator.serviceWorker.ready.then(()=>setReady(true));}
  return()=>{window.removeEventListener('online',status);window.removeEventListener('offline',status);};
 },[]);
 useEffect(()=>{if(!session)return;const tick=()=>setNow(new Date());tick();const id=window.setInterval(tick,15000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick);};},[!!session]);
 useEffect(()=>{if(!session)return;let timer:number;
  const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>{if(!pending.current){setSession(null);setEntryToEdit(null);setPage('home');setHelp(false);setError('Espacio bloqueado por inactividad.');}else reset();},15*60*1000);};
  reset();window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset);
  return()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset);};
 },[!!session]);
 async function run(task:()=>Promise<void>){if(pending.current)return false;pending.current=true;setBusy(true);setError('');try{await task();return true;}catch(e){setError(safeError(e));return false;}finally{pending.current=false;setBusy(false);}}
 function lock(){if(busy)return;setSession(null);setEntryToEdit(null);setPage('home');setHelp(false);setError('');}
 async function change(next:Data){if(!session)return false;return run(async()=>{const result=await commit(db,session,next);setSession(result);});}
 async function rotate(current:string,next:string){if(!session)return false;return run(async()=>{setSession(await changePassphrase(db,session,current,next));});}
 async function erase(){if(!session)return false;return run(async()=>{const current=await db.read();if(!current||current.ciphertext!==session.stamp||current.revision!==session.revision)throw Error('Datos modificados en otro lugar. Vuelve a abrir el espacio.');await db.remove(current);setSession(null);setEntryToEdit(null);setExists(false);setCanRecover(false);setRecoveryMode(false);setPage('home');setHelp(false);});}
 function navigate(target:string){setEntryToEdit(null);setPage(target);}
 function openEntry(entry:Entry){setEntryToEdit(entry);setPage(entry.kind);}
 async function access(password:string,repeat:string){await run(async()=>{
  const existing=await db.read();
  if(existing){try{setSession(await unlock(existing,password));setRecoveryMode(false);}catch{setError('Frase de acceso incorrecta o datos dañados. No se ha modificado nada.');setCanRecover(await db.hasMirror());setRecoveryMode(true);}return;}
  if(await db.hasMirror()){setCanRecover(true);setRecoveryMode(true);setError('Hay una copia local de recuperación. No se han creado datos nuevos.');return;}
  if(password!==repeat){setError('Las frases de acceso no coinciden.');return;}
  const created=await createVault(emptyData(),password);await db.replace(created.envelope);setExists(true);setCanRecover(true);setSession(created.session);
 });}
 async function recover(password:string){await run(async()=>{try{setSession(await db.recover(password));setExists(true);setRecoveryMode(false);}catch{setError('No se ha podido recuperar la copia local. Comprueba la frase o utiliza una copia externa. No se han modificado los datos.');}});}
 async function download(){await run(async()=>{const e=await db.read();if(!e||!session||e.ciphertext!==session.stamp||e.revision!==session.revision)throw Error('Datos modificados en otro lugar. Vuelve a abrir el espacio.');const url=URL.createObjectURL(new Blob([JSON.stringify(e)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='safemind-copia-'+localDate()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});}
 async function restore(file:File,password:string){
  await run(async()=>{if(file.size>24_100_000)throw Error('Archivo grande');
    const previous=await db.read();const mirror=await db.readMirror();if((previous||mirror)&&!session&&!recoveryMode){setError('Abre primero tu espacio para sustituir los datos.');return;}
    const envelope=parseEnvelope(JSON.parse(await file.text()));let opened:Session;
    try{opened=await unlock(envelope,password);}catch{setError('La copia o su frase de acceso no son válidas. No se han sustituido datos.');return;}
    if((previous||mirror)&&!window.confirm('Esta copia sustituirá TODOS los datos actuales. ¿Continuar?'))return;
    if((previous||mirror)&&!session&&window.prompt('Esta recuperación reemplazará los datos locales sin poder verificar el espacio anterior. Escribe SUSTITUIR para confirmar.')!=='SUSTITUIR')return;
    if(previous&&session&&session.stamp!==previous.ciphertext){throw Error('Los datos han cambiado en otra pestaña.');}
    await db.replace(envelope,previous,mirror);setSession(opened);setEntryToEdit(null);setExists(true);setCanRecover(true);setRecoveryMode(false);setPage('home');
  });
 }
 const d=session?.data;
 return <div className="app" data-theme={d?.prefs.theme??'organic'} data-palette={d?.prefs.palette??0} data-low={d?.prefs.lowStim??false}>
 <a className="skip-link" href="#main-content">Saltar al contenido</a><header><div><strong>SafeMind</strong><small>2.0 · desarrollo</small></div><div className="head-actions">{offline&&<span className="status">Sin conexión</span>}{session&&<button disabled={busy} onClick={lock}>Bloquear</button>}</div></header>
 <main id="main-content" tabIndex={-1}>
 {error&&<p role="alert" className="error">{error}</p>}
 {boot?<p role="status">Abriendo almacenamiento…</p>:storageFailed?<p>Recarga cuando el almacenamiento vuelva a estar disponible. No se crearán ni reemplazarán datos.</p>:!session&&page==='calm'?<><button onClick={()=>navigate('home')}>Volver al acceso</button><Calm data={emptyData()} save={async()=>false} busy={false} readOnly/></>:!session?<><Access exists={exists} busy={busy} onSubmit={access}/>{(!exists||recoveryMode)&&<BackupForm busy={busy} restore={restore}/>}<PwaControls/>{recoveryMode&&canRecover&&<form className="panel" onSubmit={e=>{e.preventDefault();void recover(String(new FormData(e.currentTarget).get('recovery')));}}><h2>Recuperar copia local</h2><p>Solo si el espacio principal está dañado. Se comprueba la copia antes de sustituirlo.</p><label>Frase de acceso para recuperación<input name="recovery" type="password" required maxLength={512}/></label><button disabled={busy}>Recuperar copia local</button></form>}</>:<>
 {!d!.prefs.onboarded&&page!=='support'&&page!=='crisis'&&page!=='calm'?<Onboarding data={d!} busy={busy} save={change}/>:<>
 <nav aria-label="Navegación principal">{[['home','Inicio'],['calendar','Calendario'],['history','Historial'],['stats','Resumen'],['calm','Calma'],['settings','Ajustes']].map(([value,label])=><button key={value} aria-current={page===value?'page':undefined} onClick={()=>navigate(value!)}>{label}</button>)}</nav>
 {page==='home'&&<>{reminderDue(d!,now)&&<article className="panel"><p>¿Te apetece dedicarte un momento? No tienes que hacer nada ahora.</p><button disabled={busy} onClick={()=>change({...d!,reminder:{...d!.reminder!,dismissedOn:localDate(now)}})}>Ahora no</button></article>}{d!.activeCrisis&&<button className="primary" onClick={()=>navigate('crisis')}>Continuar cronómetro de crisis</button>}<h1>{d!.prefs.name?'Hola, '+d!.prefs.name:'Tu espacio'}</h1><div className={d!.prefs.lowStim||d!.prefs.homeLayout==='list'?'home-list':'tiles'}>{homeModules(d!.prefs).map(kind=><button key={kind} className="tile" onClick={()=>navigate(kind)}>{!d!.prefs.lowStim&&<span aria-hidden="true">{emojis[kind]}</span>}{names[kind]}</button>)}</div>{!d!.prefs.modules.length&&<p>No hay módulos seleccionados. Puedes activarlos en Ajustes.</p>}</>}
 {page==='calm'&&<Calm data={d!} save={change} busy={busy}/>}
 {page==='cycle'&&<PeriodTracker data={d!} save={change} busy={busy}/>}
 {page==='crisis'&&<CrisisTimer data={d!} save={change} busy={busy}/>}
 {kinds.includes(page as Kind)&&<Entries key={page+(entryToEdit?.id??'')} kind={page as Kind} data={d!} initialEdit={entryToEdit} save={change} busy={busy}/>}
 {page==='calendar'&&<Calendar data={d!} openEntry={openEntry}/>}
 {page==='history'&&<History data={d!} openEntry={openEntry}/>}
 {page==='stats'&&<Stats data={d!}/>}
 {page==='support'&&<Support data={d!} save={change} busy={busy}/>}
 {page==='settings'&&<Settings data={d!} save={change} busy={busy} download={download} restore={restore} ready={ready} erase={erase} rotate={rotate}/>}
 </>}
 </>}
 </main>
 <button ref={helpTrigger} className="help" aria-label={session&&!d!.prefs.lowStim&&d!.prefs.companion!=='none'?'Abrir ayuda — '+companions[d!.prefs.companion]:'Abrir ayuda'} aria-haspopup="dialog" aria-expanded={help} onClick={()=>setHelp(v=>!v)}>{session&&!d!.prefs.lowStim?companions[d!.prefs.companion]:'Ayuda'} ♥</button>
 {help&&<dialog ref={helpRef} aria-labelledby="help-title" className="help-panel" onCancel={e=>{e.preventDefault();setHelp(false);}}><button className="close" onClick={()=>setHelp(false)} aria-label="Cerrar ayuda">×</button><h2 id="help-title">¿Qué necesitas ahora?</h2>
 <p>Si necesitas asistencia inmediata o estás en peligro, contacta con los servicios de emergencia de tu zona.</p>
 {!session&&<button onClick={()=>{navigate('calm');setHelp(false);}}>Espacio de calma</button>}
 {session&&<>{visibleShortcuts(d!.prefs).map(shortcut=><button key={shortcut} onClick={()=>{navigate(shortcut);setHelp(false);}}>{shortcut==='crisis'?'Abrir cronómetro de crisis':shortcutNames[shortcut]}</button>)}{d!.activeCrisis&&!visibleShortcuts(d!.prefs).includes('crisis')&&<button onClick={()=>{navigate('crisis');setHelp(false);}}>Continuar cronómetro de crisis</button>}<button onClick={()=>{navigate('support');setHelp(false);}}>Mis contactos y plan personal</button><button disabled={busy} onClick={()=>{void change({...d!,prefs:{...d!.prefs,lowStim:!d!.prefs.lowStim}});setHelp(false);}}>{d!.prefs.lowStim?'Salir del modo baja estimulación':'Modo baja estimulación'}</button></>}
 <button onClick={()=>setHelp(false)}>Volver</button></dialog>}
 </div>
}
function Access({exists,busy,onSubmit}:{exists:boolean;busy:boolean;onSubmit:(p:string,r:string)=>void}){
 return <section className="panel"><h1>{exists?'Abre tu espacio':'Tu espacio, a tu ritmo'}</h1><p>{exists?'Introduce tu frase de acceso local.':'Crea una frase de acceso de al menos 12 caracteres. No hay cuentas ni servidores. Si la olvidas, no podremos recuperar tus registros.'}</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);onSubmit(String(f.get('password')),String(f.get('repeat')??''));}}>
 <label>Frase de acceso<input name="password" type="password" autoComplete={exists?'current-password':'new-password'} required maxLength={512} minLength={exists?1:12}/></label>
 {!exists&&<label>Repetir frase de acceso<input name="repeat" type="password" autoComplete="new-password" required minLength={12} maxLength={512}/></label>}<button className="primary" disabled={busy}>{busy?'Un momento…':exists?'Abrir':'Crear espacio'}</button></form></section>
}
function Onboarding({data,save,busy}:{data:Data;save:(d:Data)=>Promise<boolean>;busy:boolean}){
 const [chosen,setChosen]=useState<Kind[]>([]);
 return <section><h1>¿Qué te gustaría utilizar?</h1><p>Puedes elegir varias opciones y cambiarlo después.</p><div className="tiles">{kinds.map(k=><button key={k} className="tile" aria-pressed={chosen.includes(k)} onClick={()=>setChosen(old=>old.includes(k)?old.filter(x=>x!==k):[...old,k])}><span aria-hidden="true">{emojis[k]}</span>{names[k]}</button>)}</div>
 <button className="primary" disabled={busy} onClick={()=>save({...data,prefs:{...data.prefs,onboarded:true,modules:chosen}})}>Continuar</button> <button disabled={busy} onClick={()=>save({...data,prefs:{...data.prefs,onboarded:true}})}>Explorar por mi cuenta</button></section>
}
function Entries({kind,data,initialEdit,save,busy}:{kind:Kind;data:Data;initialEdit:Entry|null;save:(d:Data)=>Promise<boolean>;busy:boolean}){
 const [edit,setEdit]=useState<Entry|null>(initialEdit?.kind===kind?initialEdit:null),[form,setForm]=useState(initialEdit?.kind===kind),[formError,setFormError]=useState('');
 const current=data.entries.filter(e=>e.kind===kind).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();const f=new FormData(event.currentTarget);
  const number=(field:string)=>{const v=f.get(field);return v===null||v===''?undefined:Number(v);};
  const source={id:edit?.id??crypto.randomUUID(),date:String(f.get('date')),title:String(f.get('title')),notes:String(f.get('notes')),createdAt:edit?.createdAt??new Date().toISOString(),tags:parseLabels(String(f.get('tags')??'')),symptoms:parseLabels(String(f.get('symptoms')??'')),triggers:parseLabels(String(f.get('triggers')??'')),strategies:parseLabels(String(f.get('strategies')??''))};
  let entry:Entry;switch(kind){case 'mood':entry={...source,kind,rating:number('rating')};break;case 'crisis':entry={...source,kind,intensity:number('intensity'),duration:number('duration'),durationSeconds:edit?.kind==='crisis'&&edit.duration===number('duration')?edit.durationSeconds:undefined};break;case 'cycle':entry={...source,kind,flow:String(f.get('flow')) as Extract<Entry,{kind:'cycle'}>['flow']};break;case 'sleep':entry={...source,kind,minutes:number('minutes')};break;case 'habit':entry={...source,kind,completed:f.get('completed')==='on'};break;default:entry={...source,kind};}try{if(await save(saveEntry(data,entry))){setEdit(null);setForm(false);}}catch{setFormError("Revisa los campos del registro.");}
 }
 return <section><h1>{names[kind]}</h1><button className="primary" onClick={()=>{setEdit(null);setForm(v=>!v)}}>{form?'Cancelar':'Nuevo registro'}</button>
 {form&&<form key={edit?.id??'new'} className="panel" onSubmit={submit}>{formError&&<p role="alert">{formError}</p>}<label>Fecha<input type="date" name="date" required defaultValue={edit?.date??localDate()}/></label><label>Título<input name="title" required maxLength={120} defaultValue={edit?.title??''}/></label>
 {kind==='mood'&&<label>Cómo te encuentras (opcional, 1–5)<input type="number" min="1" max="5" name="rating" defaultValue={edit?.kind==='mood'?edit.rating:undefined}/></label>}
 {kind==='crisis'&&<><label>Intensidad (opcional, 1–10)<input type="number" min="1" max="10" name="intensity" defaultValue={edit?.kind==='crisis'?edit.intensity:undefined}/></label><label>Duración en minutos (opcional)<input type="number" min="0" max="10080" name="duration" defaultValue={edit?.kind==='crisis'?edit.duration:undefined}/></label></>}
 {kind==='cycle'&&<label>Flujo (opcional)<select name="flow" defaultValue={edit?.kind==='cycle'?edit.flow:'Sin especificar'}>{['Sin especificar','Manchado','Ligero','Moderado','Abundante'].map(v=><option key={v}>{v}</option>)}</select></label>}
 {kind==='sleep'&&<label>Minutos de sueño (opcional)<input name="minutes" type="number" min="0" max="1440" defaultValue={edit?.kind==='sleep'?edit.minutes:undefined}/></label>}
 {kind==='habit'&&<label className="check"><input name="completed" type="checkbox" defaultChecked={edit?.kind==='habit'?edit.completed:false}/>Hecho</label>}
 <details><summary>Detalles opcionales</summary>{([['tags','Etiquetas'],['symptoms','Síntomas'],['triggers','Desencadenantes'],['strategies','Estrategias utilizadas']] as const).map(([field,label])=><label key={field}>{label} (separados por comas)<input name={field} maxLength={1000} defaultValue={edit?.[field]?.join(', ')}/></label>)}</details><label>Notas (opcional)<textarea name="notes" maxLength={8000} defaultValue={edit?.notes??''}/></label><button disabled={busy} className="primary">Guardar</button></form>}
 {!current.length&&<p>Todavía no hay registros.</p>}{current.map(e=><article className="panel entry" key={e.id}><div><strong>{e.title}</strong><EntryDetails entry={e}/></div><button onClick={()=>{setEdit(e);setForm(true)}}>Editar</button><button disabled={busy} onClick={()=>{if(confirm('¿Eliminar este registro?'))save(removeEntry(data,e.id))}}>Eliminar</button></article>)}</section>
}
function History({data,openEntry}:{data:Data;openEntry:(e:Entry)=>void}){const[filter,setFilter]=useState('all');const entries=data.entries.filter(e=>data.prefs.modules.includes(e.kind)&&(filter==='all'||e.kind===filter)).sort((a,b)=>b.date.localeCompare(a.date));return <section><h1>Historial</h1><label>Módulo<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos los visibles</option>{data.prefs.modules.map(k=><option value={k} key={k}>{names[k]}</option>)}</select></label>{!entries.length&&<p>No hay registros para esta selección.</p>}{entries.map(e=><article className="panel" key={e.id}><strong>{e.title}</strong><EntryDetails entry={e}/><button onClick={()=>openEntry(e)}>Ver o editar registro</button></article>)}</section>}
function BackupForm({busy,restore}:{busy:boolean;restore:(f:File,p:string)=>void}){return <form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const file=f.get('file');if(file instanceof File&&file.size)restore(file,String(f.get('password')));}}><h2>Restaurar copia cifrada</h2><label>Archivo de copia<input type="file" name="file" accept=".json,application/json" required/></label><label>Frase de acceso de la copia<input name="password" type="password" required maxLength={512}/></label><button disabled={busy}>Restaurar</button></form>}
function Settings({data,save,busy,download,restore,ready,erase,rotate}:{data:Data;rotate:(current:string,next:string)=>Promise<boolean>;erase:()=>Promise<boolean>;save:(d:Data)=>Promise<boolean>;busy:boolean;download:()=>void;restore:(f:File,p:string)=>void;ready:boolean}){const [persist,setPersist]=useState('');return <section><h1>Ajustes</h1><form className="panel" key={JSON.stringify([data.prefs.modules,data.prefs.theme,data.prefs.palette,data.prefs.lowStim,data.prefs.companion,data.prefs.name])} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save(dataSchema.parse({...data,prefs:{...updateModules(data.prefs,f.getAll('modules') as Kind[]),name:String(f.get('name')),lowStim:f.get('low')==='on',theme:f.get('theme'),palette:Number(f.get('palette')),companion:f.get('companion')}}));}}><label>Nombre o alias<input name="name" defaultValue={data.prefs.name} maxLength={80}/></label><fieldset><legend>Módulos</legend>{kinds.map(k=><label key={k} className="check"><input type="checkbox" name="modules" value={k} defaultChecked={data.prefs.modules.includes(k)}/>{names[k]}</label>)}</fieldset><label>Tema<select name="theme" defaultValue={data.prefs.theme}>{Object.entries(themeNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>Paleta<select name="palette" defaultValue={data.prefs.palette}>{[0,1,2,3].map(p=><option value={p} key={p}>Paleta {p+1}</option>)}</select></label><label>Companion (acceso nominal provisional)<select name="companion" defaultValue={data.prefs.companion}>{Object.entries(companions).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label className="check"><input name="low" type="checkbox" defaultChecked={data.prefs.lowStim}/>Baja estimulación</label><button className="primary" disabled={busy}>Guardar ajustes</button></form>
 <Personalization data={data} busy={busy} save={save}/><form className="panel" key={JSON.stringify(data.reminder)} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void save({...data,reminder:{enabled:f.get('enabled')==='on',time:String(f.get('time'))}});}}><h2>Recordatorio personal</h2><p>Opcional. Solo aparece en Inicio mientras la aplicación está abierta y desbloqueada, a partir de la hora elegida. No hay avisos con la aplicación cerrada ni en baja estimulación.</p><label className="check"><input name="enabled" type="checkbox" defaultChecked={data.reminder?.enabled}/>Activar recordatorio diario</label><label>Hora local<input name="time" type="time" required defaultValue={data.reminder?.time??'18:00'}/></label><button disabled={busy}>Guardar recordatorio</button></form><PwaControls/><article className="panel"><h2>Datos y privacidad</h2><p>{ready?'Recursos offline preparados.':'La descarga offline todavía no se ha confirmado.'} El navegador puede eliminar datos locales. Conserva una copia cifrada fuera del navegador.</p><button disabled={busy} onClick={download}>Exportar copia cifrada</button><button onClick={async()=>{try{setPersist(await navigator.storage.persist()?'El navegador ha concedido almacenamiento persistente.':'El navegador no ha concedido almacenamiento persistente.');}catch{setPersist('Almacenamiento persistente no disponible.');}}}>Solicitar almacenamiento persistente</button>{persist&&<p role="status">{persist}</p>}</article><PhraseForm busy={busy} change={rotate}/><BackupForm busy={busy} restore={restore}/><Reports data={data} busy={busy}/><DeleteData data={data} save={save} busy={busy} erase={erase}/></section>}
createRoot(document.getElementById('root')!).render(<App/>);
if(import.meta.env.PROD && 'serviceWorker' in navigator){void navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{/* status remains unconfirmed */});}
