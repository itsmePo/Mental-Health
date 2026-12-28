import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
test('subruta Pages, actualización en espera, persistencia y arranque sin red',async({browser})=>{
 test.setTimeout(60000);
 const prefix='/Mental-Health/',root=resolve('dist');let version=1;
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url??'/', 'http://localhost').pathname;
  if(!path.startsWith(prefix)){res.writeHead(404).end();return;}
  const rel=path.slice(prefix.length)||'index.html';const file=resolve(root,rel);if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
  try{let data=await readFile(file);if(rel==='sw.js'&&version===2)data=Buffer.from(data.toString().replace(/safemind-v2-[a-f0-9]{16}/,'safemind-v2-update-test')+'\n// update test');if(rel==='index.html'&&version===2)data=Buffer.from(data.toString().replace('</body>','<span hidden id="updated-build">v2</span></body>'));
   const mime:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-cache'}).end(data);
  }catch{res.writeHead(404).end();}
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();if(!address||typeof address==='string')throw Error('server');
 const url='http://127.0.0.1:'+address.port+prefix;const context=await browser.newContext();
 try{let page=await context.newPage();await page.goto(url);await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 const phrase='frase actualización persistente';await page.getByLabel('Frase de acceso',{exact:true}).first().fill(phrase);await page.getByLabel('Repetir frase de acceso').fill(phrase);await page.getByRole('button',{name:'Crear espacio'}).click();await page.getByRole('button',{name:'Explorar por mi cuenta'}).click();await page.getByRole('button',{name:'Diario',exact:true}).click();await page.getByRole('button',{name:'Nuevo registro'}).click();await page.getByLabel('Título').fill('Dato antes de actualizar');await page.getByRole('button',{name:'Guardar',exact:true}).click();await expect(page.getByText('Dato antes de actualizar')).toBeVisible();
 version=2;await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.getByRole('button',{name:'Buscar actualizaciones'}).click();await expect.poll(()=>page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);await expect(page.getByText('Actualización descargada.',{exact:false})).toBeVisible();await expect(page.locator('#updated-build')).toHaveCount(0);await page.getByRole('button',{name:'Bloquear'}).click();await page.close();
 page=await context.newPage();await page.goto(url);await expect.poll(async()=>{await page.reload();return page.locator('#updated-build').count();}).toBe(1);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();await page.getByLabel('Frase de acceso',{exact:true}).fill(phrase);await page.getByRole('button',{name:'Abrir',exact:true}).click();await page.getByRole('button',{name:'Historial',exact:true}).click();await expect(page.getByText('Dato antes de actualizar')).toBeVisible();
 }finally{await context.close();await new Promise<void>(r=>server.close(()=>r()));}
});
