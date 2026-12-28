import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Data, type Kind, type Entry, type Contact, emptyData, kinds, names, emojis, localDate, saveEntry, removeEntry, saveContact, removeContact, summarize, dataSchema } from './model';
import { VaultDB, createVault, unlock, commit, parseEnvelope, type Session, type Envelope } from './vault';
import './style.css';

const db=new VaultDB();
const safeError=(err:unknown)=>err instanceof Error && (err.message.includes('pestaña')||err.message.includes('otro lugar')||err.message.includes('12 caracteres'))?err.message:'No se pudo completar la operación. Comprueba los datos y vuelve a intentarlo.';
const companions={none:'Ayuda',nox:'Nox',momo:'Momo',boo:'Boo',musgo:'Musgo',luna:'Luna',pipo:'Pipo'};
const themeNames={organic:'Orgánico',night:'Nocturno',happy:'Atmosférico',minimal:'Minimalista'};
function App(){
 const [boot,setBoot]=useState(true),[exists,setExists]=useState(false),[session,setSession]=useState<Session|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState('home'),[help,setHelp]=useState(false),[offline,setOffline]=useState(!navigator.onLine);
 const [ready,setReady]=useState(false);const pending=useRef(false); 
 useEffect(()=>{db.read().then(e=>setExists(!!e)).catch(()=>setError('No se puede acceder al almacenamiento local. Revisa los permisos del navegador.')).finally(()=>setBoot(false));
  const status=()=>setOffline(!navigator.onLine); window.addEventListener('online',status);window.addEventListener('offline',status);
  if('serviceWorker' in navigator){navigator.serviceWorker.ready.then(()=>setReady(true));}
  return()=>{window.removeEventListener('online',status);window.removeEventListener('offline',status);};
 },[]);
 useEffect(()=>{if(!session)return;let timer:number;
  const reset=()=>{clearTimeout(timer);timer=window.setTimeout(()=>{if(!pending.current){setSession(null);setPage('home');setHelp(false);setError('Espacio bloqueado por inactividad.');}else reset();},15*60*1000);};
  reset();window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset);
  return()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset);};
 },[!!session]);
 async function run(task:()=>Promise<void>){if(pending.current)return false;pending.current=true;setBusy(true);setError('');try{await task();return true;}catch(e){setError(safeError(e));return false;}finally{pending.current=false;setBusy(false);}}
 function lock(){if(busy)return;setSession(null);setPage('home');setHelp(false);setError('');}
 async function change(next:Data){if(!session)return false;return run(async()=>{const result=await commit(db,session,next);setSession(result);});}
 async function access(password:string,repeat:string){await run(async()=>{
  const existing=await db.read();
  if(existing){try{setSession(await unlock(existing,password));}catch{setError('Frase de acceso incorrecta o datos dañados. No se ha modificado nada.');}return;}
  if(password!==repeat){setError('Las frases de acceso no coinciden.');return;}
  const created=await createVault(emptyData(),password);await db.replace(created.envelope);setExists(true);setSession(created.session);
 });}
 async function download(){await run(async()=>{const e=await db.read();if(!e)throw Error('No hay datos');const url=URL.createObjectURL(new Blob([JSON.stringify(e)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='safemind-copia-'+localDate()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});}
 async function restore(file:File,password:string){
  await run(async()=>{if(file.size>24_100_000)throw Error('Archivo grande');
    const previous=await db.read();if(previous&&!session){setError('Abre primero tu espacio para sustituir los datos.');return;}
    const envelope=parseEnvelope(JSON.parse(await file.text()));let opened:Session;
    try{opened=await unlock(envelope,password);}catch{setError('La copia o su frase de acceso no son válidas. No se han sustituido datos.');return;}
    if(previous&&!window.confirm('Esta copia sustituirá TODOS los datos actuales. ¿Continuar?'))return;
    if(previous&&(!session||session.stamp!==previous.ciphertext)){throw Error('Los datos han cambiado en otra pestaña.');}
    await db.replace(envelope,previous);setSession(opened);setExists(true);setPage('home');
  });
 }
 const d=session?.data;
 return <div className="app" data-theme={d?.prefs.theme??'organic'} data-palette={d?.prefs.palette??0} data-low={d?.prefs.lowStim??false}>
 <header><div><strong>SafeMind</strong><small>2.0 · desarrollo</small></div><div className="head-actions">{offline&&<span className="status">Sin conexión</span>}{session&&<button disabled={busy} onClick={lock}>Bloquear</button>}</div></header>
 <main>
 {error&&<p role="alert" className="error">{error}</p>}
 {boot?<p role="status">Abriendo almacenamiento…</p>:!session?<><Access exists={exists} busy={busy} onSubmit={access}/>{!exists&&<BackupForm busy={busy} restore={restore}/>}</>:<>
 {!d!.prefs.onboarded&&page!=='support'?<Onboarding data={d!} busy={busy} save={change}/>:<>
 <nav aria-label="Navegación principal">{[['home','Inicio'],['history','Historial'],['stats','Resumen'],['settings','Ajustes']].map(([value,label])=><button key={value} aria-current={page===value?'page':undefined} onClick={()=>setPage(value!)}>{label}</button>)}</nav>
 {page==='home'&&<><h1>{d!.prefs.name?'Hola, '+d!.prefs.name:'Tu espacio'}</h1><div className="tiles">{d!.prefs.modules.map(kind=><button key={kind} className="tile" onClick={()=>setPage(kind)}><span aria-hidden="true">{emojis[kind]}</span>{names[kind]}</button>)}</div>{!d!.prefs.modules.length&&<p>No hay módulos seleccionados. Puedes activarlos en Ajustes.</p>}</>}
 {kinds.includes(page as Kind)&&<Entries key={page} kind={page as Kind} data={d!} save={change} busy={busy}/>}
 {page==='history'&&<History data={d!}/>}
 {page==='stats'&&<Stats data={d!}/>}
 {page==='support'&&<Support data={d!} save={change} busy={busy}/>}
 {page==='settings'&&<Settings data={d!} save={change} busy={busy} download={download} restore={restore} ready={ready}/>}
 </>}
 </>}
 </main>
 <button className="help" aria-label="Abrir ayuda" onClick={()=>setHelp(v=>!v)}>{session?companions[d!.prefs.companion]:'Ayuda'} ♥</button>
 {help&&<section role="dialog" aria-label="Ayuda" className="help-panel"><button className="close" onClick={()=>setHelp(false)} aria-label="Cerrar ayuda">×</button><h2>¿Qué necesitas ahora?</h2>
 <p>Si necesitas asistencia inmediata o estás en peligro, contacta con los servicios de emergencia de tu zona.</p>
 {session&&<><button onClick={()=>{setPage('support');setHelp(false);}}>Mis contactos y plan personal</button><button disabled={busy} onClick={()=>{void change({...d!,prefs:{...d!.prefs,lowStim:!d!.prefs.lowStim}});setHelp(false);}}>{d!.prefs.lowStim?'Salir del modo baja estimulación':'Modo baja estimulación'}</button></>}
 <button onClick={()=>setHelp(false)}>Volver</button></section>}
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
function Entries({kind,data,save,busy}:{kind:Kind;data:Data;save:(d:Data)=>Promise<boolean>;busy:boolean}){
 const [edit,setEdit]=useState<Entry|null>(null),[form,setForm]=useState(false),[formError,setFormError]=useState('');
 const current=data.entries.filter(e=>e.kind===kind).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();const f=new FormData(event.currentTarget);
  const number=(field:string)=>{const v=f.get(field);return v===null||v===''?undefined:Number(v);};
  const source={id:edit?.id??crypto.randomUUID(),date:String(f.get('date')),title:String(f.get('title')),notes:String(f.get('notes')),createdAt:edit?.createdAt??new Date().toISOString()};
  let entry:Entry;switch(kind){case 'mood':entry={...source,kind,rating:number('rating')};break;case 'crisis':entry={...source,kind,intensity:number('intensity'),duration:number('duration')};break;case 'cycle':entry={...source,kind,flow:String(f.get('flow')) as Extract<Entry,{kind:'cycle'}>['flow']};break;case 'sleep':entry={...source,kind,minutes:number('minutes')};break;case 'habit':entry={...source,kind,completed:f.get('completed')==='on'};break;default:entry={...source,kind};}try{if(await save(saveEntry(data,entry))){setEdit(null);setForm(false);}}catch{setFormError("Revisa los campos del registro.");}
 }
 return <section><h1>{names[kind]}</h1><button className="primary" onClick={()=>{setEdit(null);setForm(v=>!v)}}>{form?'Cancelar':'Nuevo registro'}</button>
 {form&&<form key={edit?.id??'new'} className="panel" onSubmit={submit}>{formError&&<p role="alert">{formError}</p>}<label>Fecha<input type="date" name="date" required defaultValue={edit?.date??localDate()}/></label><label>Título<input name="title" required maxLength={120} defaultValue={edit?.title??''}/></label>
 {kind==='mood'&&<label>Cómo te encuentras (opcional, 1–5)<input type="number" min="1" max="5" name="rating" defaultValue={edit?.kind==='mood'?edit.rating:undefined}/></label>}
 {kind==='crisis'&&<><label>Intensidad (opcional, 1–10)<input type="number" min="1" max="10" name="intensity" defaultValue={edit?.kind==='crisis'?edit.intensity:undefined}/></label><label>Duración en minutos (opcional)<input type="number" min="0" max="10080" name="duration" defaultValue={edit?.kind==='crisis'?edit.duration:undefined}/></label></>}
 {kind==='cycle'&&<label>Flujo (opcional)<select name="flow" defaultValue={edit?.kind==='cycle'?edit.flow:'Sin especificar'}>{['Sin especificar','Manchado','Ligero','Moderado','Abundante'].map(v=><option key={v}>{v}</option>)}</select></label>}
 {kind==='sleep'&&<label>Minutos de sueño (opcional)<input name="minutes" type="number" min="0" max="1440" defaultValue={edit?.kind==='sleep'?edit.minutes:undefined}/></label>}
 {kind==='habit'&&<label className="check"><input name="completed" type="checkbox" defaultChecked={edit?.kind==='habit'?edit.completed:false}/>Hecho</label>}
 <label>Notas (opcional)<textarea name="notes" maxLength={8000} defaultValue={edit?.notes??''}/></label><button disabled={busy} className="primary">Guardar</button></form>}
 {!current.length&&<p>Todavía no hay registros.</p>}{current.map(e=><article className="panel entry" key={e.id}><div><strong>{e.title}</strong><small>{e.date}</small><p className="notes">{e.notes}</p></div><button onClick={()=>{setEdit(e);setForm(true)}}>Editar</button><button disabled={busy} onClick={()=>{if(confirm('¿Eliminar este registro?'))save(removeEntry(data,e.id))}}>Eliminar</button></article>)}</section>
}
function History({data}:{data:Data}){const[filter,setFilter]=useState('all');return <section><h1>Historial</h1><label>Módulo<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos</option>{kinds.map(k=><option value={k} key={k}>{names[k]}</option>)}</select></label>{data.entries.filter(e=>filter==='all'||e.kind===filter).sort((a,b)=>b.date.localeCompare(a.date)).map(e=><article className="panel" key={e.id}><small>{e.date} · {names[e.kind]}</small><strong>{e.title}</strong></article>)}</section>}
function Stats({data}:{data:Data}){const [start,setStart]=useState(localDate(new Date(new Date().getFullYear(),new Date().getMonth(),1))),[end,setEnd]=useState(localDate());const counts=summarize(data,start,end);return <section><h1>Resumen</h1><label>Desde<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Hasta<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label>{start>end?<p>Selecciona un intervalo válido.</p>:<div className="tiles">{data.prefs.modules.map(k=><article className="panel" key={k}><strong>{counts[k]}</strong><small>{names[k]} · registros</small></article>)}</div>}<p>Estos datos describen tus registros, no diagnostican ni predicen tu salud.</p></section>}
function Support({data,save,busy}:{data:Data;save:(d:Data)=>Promise<boolean>;busy:boolean}){const [editing,setEditing]=useState<Contact|null>(null),[contactError,setContactError]=useState('');return <section><h1>Mi apoyo</h1><h2>Contactos de confianza</h2>{data.contacts.map(c=><article className="panel" key={c.id}><strong>{c.name}</strong><small>{c.relationship}</small><a className="primary link" href={'tel:'+c.phone.replace(/[ ()-]/g,'')}>Llamar</a><button onClick={()=>setEditing(c)}>Editar</button><button disabled={busy} onClick={()=>{if(confirm('¿Eliminar contacto?'))save(removeContact(data,c.id));}}>Eliminar</button></article>)}
 <form className="panel" key={editing?.id??'new'} onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const f=new FormData(form);try{if(await save(saveContact(data,{id:editing?.id??crypto.randomUUID(),name:String(f.get('name')),phone:String(f.get('phone')),relationship:String(f.get('relationship'))}))){setEditing(null);setContactError('');form.reset();}}catch{setContactError('Revisa el nombre y el número de teléfono.');}}}><h3>{editing?'Editar':'Añadir'} contacto</h3>{contactError&&<p role="alert">{contactError}</p>}<label>Nombre<input name="name" required maxLength={120} defaultValue={editing?.name}/></label><label>Teléfono<input name="phone" type="tel" required pattern="\\+?[0-9 ()-]{3,30}" defaultValue={editing?.phone}/></label><label>Relación (opcional)<input name="relationship" maxLength={120} defaultValue={editing?.relationship}/></label><button disabled={busy}>Guardar contacto</button></form>
 <form className="panel" onSubmit={e=>{e.preventDefault();save({...data,plan:String(new FormData(e.currentTarget).get('plan'))});}}><h2>Mi plan personal</h2><label>Personas, lugares y estrategias que me ayudan<textarea name="plan" maxLength={8000} defaultValue={data.plan}/></label><button disabled={busy}>Guardar plan</button></form></section>}
function BackupForm({busy,restore}:{busy:boolean;restore:(f:File,p:string)=>void}){return <form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const file=f.get('file');if(file instanceof File&&file.size)restore(file,String(f.get('password')));}}><h2>Restaurar copia cifrada</h2><label>Archivo de copia<input type="file" name="file" accept=".json,application/json" required/></label><label>Frase de acceso de la copia<input name="password" type="password" required maxLength={512}/></label><button disabled={busy}>Restaurar</button></form>}
function Settings({data,save,busy,download,restore,ready}:{data:Data;save:(d:Data)=>Promise<boolean>;busy:boolean;download:()=>void;restore:(f:File,p:string)=>void;ready:boolean}){const [persist,setPersist]=useState('');return <section><h1>Ajustes</h1><form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save(dataSchema.parse({...data,prefs:{...data.prefs,name:String(f.get('name')),modules:f.getAll('modules'),lowStim:f.get('low')==='on',theme:f.get('theme'),palette:Number(f.get('palette')),companion:f.get('companion')}}));}}><label>Nombre o alias<input name="name" defaultValue={data.prefs.name} maxLength={80}/></label><fieldset><legend>Módulos</legend>{kinds.map(k=><label key={k} className="check"><input type="checkbox" name="modules" value={k} defaultChecked={data.prefs.modules.includes(k)}/>{names[k]}</label>)}</fieldset><label>Tema<select name="theme" defaultValue={data.prefs.theme}>{Object.entries(themeNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>Paleta<select name="palette" defaultValue={data.prefs.palette}>{[0,1,2,3].map(p=><option value={p} key={p}>Paleta {p+1}</option>)}</select></label><label>Companion (acceso nominal provisional)<select name="companion" defaultValue={data.prefs.companion}>{Object.entries(companions).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label className="check"><input name="low" type="checkbox" defaultChecked={data.prefs.lowStim}/>Baja estimulación</label><button className="primary" disabled={busy}>Guardar ajustes</button></form>
 <article className="panel"><h2>Datos y privacidad</h2><p>{ready?'Recursos offline preparados.':'La descarga offline todavía no se ha confirmado.'} El navegador puede eliminar datos locales. Conserva una copia cifrada fuera del navegador.</p><button disabled={busy} onClick={download}>Exportar copia cifrada</button><button onClick={async()=>{try{setPersist(await navigator.storage.persist()?'El navegador ha concedido almacenamiento persistente.':'El navegador no ha concedido almacenamiento persistente.');}catch{setPersist('Almacenamiento persistente no disponible.');}}}>Solicitar almacenamiento persistente</button>{persist&&<p role="status">{persist}</p>}</article><BackupForm busy={busy} restore={restore}/></section>}
createRoot(document.getElementById('root')!).render(<App/>);
if(import.meta.env.PROD && 'serviceWorker' in navigator){void navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{/* status remains unconfirmed */});}
