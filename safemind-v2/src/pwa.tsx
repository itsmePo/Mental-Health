import {useEffect,useState} from 'react';
type InstallEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let promptEvent:InstallEvent|null=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event as InstallEvent;window.dispatchEvent(new Event('safemind-install'));});
window.addEventListener('appinstalled',()=>{promptEvent=null;window.dispatchEvent(new Event('safemind-install'));});
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone;
export function PwaControls(){
 const [canInstall,setCanInstall]=useState(!!promptEvent),[installed,setInstalled]=useState(standalone),[waiting,setWaiting]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{let active=true;let reg:ServiceWorkerRegistration|undefined;let worker:ServiceWorker|null=null;
 const update=()=>{if(active)setWaiting(!!reg?.waiting);};
 const found=()=>{worker=reg?.installing??null;worker?.addEventListener('statechange',update);update();};
 const installedChanged=()=>{setCanInstall(!!promptEvent);setInstalled(standalone());};
 window.addEventListener('safemind-install',installedChanged);
 if('serviceWorker' in navigator)void navigator.serviceWorker.getRegistration().then(r=>{if(!active)return;reg=r;reg?.addEventListener('updatefound',found);found();}).catch(()=>{});
 return()=>{active=false;window.removeEventListener('safemind-install',installedChanged);reg?.removeEventListener('updatefound',found);worker?.removeEventListener('statechange',update);};
 },[]);
 return <article className="panel"><h2>Instalación y actualizaciones</h2>{installed?<p>Abierta como aplicación instalada.</p>:<>{canInstall&&<button onClick={async()=>{const p=promptEvent;if(!p)return;try{await p.prompt();await p.userChoice;}catch{setStatus('No se pudo abrir la instalación. Usa el menú del navegador.');}finally{promptEvent=null;setCanInstall(false);}}}>Instalar aplicación</button>}<details><summary>Cómo instalar en mi dispositivo</summary><p>Android: abre el menú del navegador y busca Instalar aplicación o Añadir a pantalla de inicio.</p><p>iPhone/iPad: desde Safari, Compartir → Añadir a pantalla de inicio.</p><p>Ordenador: busca el icono de instalación en la barra de direcciones o el menú de Chrome o Edge. Si no está disponible, utiliza la web.</p></details></>}
 <button onClick={async()=>{try{const r=await navigator.serviceWorker?.getRegistration();if(!r)throw Error();await r.update();setWaiting(!!r.waiting);setStatus('Comprobación solicitada. Si hay una versión nueva, se descargará antes de instalarse.');}catch{setStatus('No se pudo comprobar. Puedes seguir utilizando la versión actual sin conexión.');}}}>Buscar actualizaciones</button>
 {waiting&&<p role="status">Actualización descargada. Guarda los cambios, bloquea y cierra todas las pestañas y ventanas de SafeMind. Vuelve a abrirla para actualizar. No se borrarán los registros.</p>}{status&&<p role="status">{status}</p>}</article>;
}
