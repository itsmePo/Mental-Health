import {readdirSync,statSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const walk=p=>readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(p,e.name)):[join(p,e.name)]);
const files=walk('dist'),bytes=files.reduce((sum,p)=>sum+statSync(p).size,0);
const initial=files.filter(p=>/assets[/\\]index-[^/]+\.js$/.test(p));
if(bytes>3_000_000||initial.length!==1||statSync(initial[0]).size>650_000)throw Error('Presupuesto de tamaño excedido');
const sw=readFileSync('dist/sw.js','utf8');for(const file of files.filter(p=>!p.endsWith('/sw.js')))if(!sw.includes('./'+file.slice(5)))throw Error('Recurso sin precaché: '+file);
console.log('Recursos offline: '+files.length+'; '+bytes+' bytes; JS inicial: '+statSync(initial[0]).size+' bytes');
