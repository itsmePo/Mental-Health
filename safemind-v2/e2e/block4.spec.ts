import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const phrase='frase bloque cuatro segura';
test('cuatro temas y dieciséis paletas, plan, contactos, recordatorio y recuperación offline',async({page,context})=>{
 test.setTimeout(120000);page.setDefaultTimeout(10000);await page.setViewportSize({width:360,height:800});
 await page.goto('/');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();
 await page.getByLabel('Frase de acceso',{exact:true}).first().fill(phrase);await page.getByLabel('Repetir frase de acceso').fill(phrase);await page.getByRole('button',{name:'Crear espacio'}).click();await page.getByRole('button',{name:'Explorar por mi cuenta'}).click();
 const audit=async()=>{const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);};
 for(const theme of ['organic','night','happy','minimal'])for(const palette of ['0','1','2','3']){
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.getByRole('combobox',{name:'Tema',exact:true}).selectOption(theme);await page.getByRole('combobox',{name:'Paleta',exact:true}).selectOption(palette);
  await page.getByRole('button',{name:'Guardar ajustes'}).click();
  await expect(page.locator('.app')).toHaveAttribute('data-theme',theme);await expect(page.locator('.app')).toHaveAttribute('data-palette',palette);await expect(page.getByRole('button',{name:'Guardar ajustes'})).toBeEnabled();
  await audit();await page.getByRole('button',{name:'Inicio',exact:true}).click();await audit();console.log('Auditoría '+theme+'/'+palette);
 }
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByLabel('Activar recordatorio diario').check();await page.getByLabel('Hora local').fill('00:00');await page.getByRole('button',{name:'Guardar recordatorio'}).click();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();await expect(page.getByText('¿Te apetece dedicarte un momento?',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Ahora no'}).click();await expect(page.getByText('¿Te apetece dedicarte un momento?',{exact:false})).toHaveCount(0);
 await page.getByRole('button',{name:'Abrir ayuda'}).click();await page.getByRole('button',{name:'Mis contactos y plan personal'}).click();
 await page.getByRole('button',{name:'Editar plan'}).click();await page.getByLabel('Señales de que necesito apoyo').fill('Señal privada');await page.getByRole('button',{name:'Guardar plan'}).click();await expect(page.getByText('Señal privada',{exact:true})).toBeVisible();
 await page.getByLabel('Nombre',{exact:true}).fill('Contacto prueba');await page.getByLabel('Teléfono',{exact:true}).fill('600000000');await page.getByLabel('Contacto prioritario').check();await page.getByRole('button',{name:'Guardar contacto'}).click();await expect(page.getByText('Contacto prueba',{exact:true})).toBeVisible();await audit();
 await page.getByRole('button',{name:'Bloquear'}).click();await page.reload();
 // Deliberately corrupt only the primary; mirrored ciphertext must recover the latest record.
 await page.evaluate(async()=>{await new Promise<void>((resolve,reject)=>{const req=indexedDB.open('safemind-v2-vault');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('vault','readwrite');const store=tx.objectStore('vault');const get=store.get('vault');get.onsuccess=()=>{const row=get.result;row.envelope.ciphertext=(row.envelope.ciphertext[0]==='A'?'B':'A')+row.envelope.ciphertext.slice(1);store.put(row);};tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});});
 await page.getByLabel('Frase de acceso',{exact:true}).fill(phrase);await page.getByRole('button',{name:'Abrir',exact:true}).click();await expect(page.getByRole('alert')).toContainText('dañados');
 await page.getByLabel('Frase de acceso para recuperación').fill(phrase);await page.getByRole('button',{name:'Recuperar copia local',exact:true}).click();await expect(page.getByRole('button',{name:'Inicio',exact:true})).toBeVisible();
 await expect(page.getByText('¿Te apetece dedicarte un momento?',{exact:false})).toHaveCount(0);await page.getByRole('button',{name:'Abrir ayuda'}).click();await page.getByRole('button',{name:'Mis contactos y plan personal'}).click();await expect(page.getByText('Señal privada',{exact:true})).toBeVisible();await expect(page.getByText('Contacto prueba',{exact:true})).toBeVisible();
});
