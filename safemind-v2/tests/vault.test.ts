import 'fake-indexeddb/auto';
import {describe,it,expect,afterEach} from 'vitest';
import {createVault,unlock,parseEnvelope,seal,VaultDB,commit} from '../src/vault';
import {emptyData,saveEntry} from '../src/model';
const pass='una frase de acceso muy larga';
const dbs:VaultDB[]=[];
function openDB(){const db=new VaultDB('test-'+crypto.randomUUID());dbs.push(db);return db;}
afterEach(async()=>{for(const db of dbs.splice(0)){await db.delete();}});
describe('bóveda cifrada',()=>{
 it('rechaza frases demasiado cortas',async()=>{await expect(createVault(emptyData(),'corta')).rejects.toThrow();});
 it('cifra, impide el acceso con otra frase y restaura exactamente',async()=>{
   const data={...emptyData(),plan:'texto muy privado'};
   const {envelope}=await createVault(data,pass);
   expect(JSON.stringify(envelope)).not.toContain('texto muy privado');
   expect(await unlock(envelope,pass)).toMatchObject({data});
   await expect(unlock(envelope,'frase incorrecta')).rejects.toThrow();
 });
 it('usa IV distintos y autentica los metadatos',async()=>{
   const {envelope,session}=await createVault(emptyData(),pass);
   const second=await seal(session.data,session.key,session.salt,0);
   expect(second.iv).not.toBe(envelope.iv);
   await expect(unlock({...envelope,revision:1},pass)).rejects.toThrow();
   const bytes=Uint8Array.from(atob(envelope.ciphertext),c=>c.charCodeAt(0));bytes[0]=bytes[0]!^1;
   await expect(unlock({...envelope,ciphertext:btoa(String.fromCharCode(...bytes))},pass)).rejects.toThrow();
   expect(()=>parseEnvelope({...envelope,iterations:1})).toThrow();
   expect(()=>parseEnvelope({...envelope,salt:'AAAAAAAAAAAAAAAAAAAAAAAA'})).toThrow();
 });
 it('persiste en IndexedDB, recupera tras reabrir y protege de escrituras antiguas',async()=>{
   const db=openDB(),{envelope,session}=await createVault(emptyData(),pass);await db.replace(envelope);
   const copy=await unlock(await db.read(),pass);
   const data=saveEntry(session.data,{id:crypto.randomUUID(),kind:'journal',date:'2026-12-28',title:'Secreto',notes:'privado',createdAt:new Date().toISOString()});
   const next=await commit(db,session,data);expect(next.revision).toBe(1);
   await expect(commit(db,copy,emptyData())).rejects.toThrow();
   db.close();await db.open();
   const stored=await db.read();expect(stored).toBeDefined();expect(JSON.stringify(stored)).not.toContain('Secreto');
   expect((await unlock(stored,pass)).data).toEqual(data);
   await expect(db.replace(envelope)).rejects.toThrow();
   await expect(db.remove(envelope)).rejects.toThrow();
   await db.remove(stored!);expect(await db.read()).toBeUndefined();
 });
 it('evita que dos escrituras simultáneas sobrescriban datos',async()=>{const db=openDB(),{envelope,session}=await createVault(emptyData(),pass);await db.replace(envelope);const results=await Promise.allSettled([commit(db,session,{...session.data,plan:'a'}),commit(db,session,{...session.data,plan:'b'})]);expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);expect(results.filter(x=>x.status==='rejected')).toHaveLength(1);});
});
