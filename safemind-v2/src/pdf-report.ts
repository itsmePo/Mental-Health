import {jsPDF} from 'jspdf';
import {reportHeaders,type ReportOptions} from './reports';
const FONT_URL=new URL('fonts/DejaVuSans-report.ttf',document.baseURI).href;
function encode(buffer:ArrayBuffer):string{
  const bytes=new Uint8Array(buffer);let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
// Los caracteres fuera del subconjunto se hacen explícitos, no se pierden silenciosamente.
export function pdfText(value:string):string {
  return Array.from(value.normalize('NFC')).map(c=>{const n=c.codePointAt(0)!;return n===10||n===13||n===9||(n>=32&&n<=0x24f)||(n>=0x370&&n<=0x52f)||(n>=0x2000&&n<=0x206f)||n===0x20ac||(n>=0x2190&&n<=0x21ff)||(n>=0x25a0&&n<=0x25ff)||n===0xfffd?c:'�';}).join('');
}
export async function makePdf(rows:string[][],options:ReportOptions):Promise<Blob>{
  const response=await fetch(FONT_URL); if(!response.ok)throw Error('No se pudo cargar la fuente del informe.');
  const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
  doc.addFileToVFS('DejaVuSans-report.ttf',encode(await response.arrayBuffer()));
  doc.addFont('DejaVuSans-report.ttf','DejaVu','normal');doc.setFont('DejaVu','normal');
  let y=18;const left=16,width=178,bottom=276;
  const line=(value:string,size=10)=>{
    doc.setFontSize(size);
    const lines=doc.splitTextToSize(pdfText(value),width) as string[];
    const step=size*0.43+0.9;
    for(const text of lines){if(y+step>bottom){doc.addPage();y=18;}doc.text(text,left,y);y+=step;}
  };
  line('SafeMind · Informe personal',16);
  line(options.start+' — '+options.end,11);
  line('Registros seleccionados: '+rows.length);
  line('Información personal sin cifrar. No constituye una evaluación clínica.',9);
  y+=4;
  for(const row of rows){
    if(y>bottom-14){doc.addPage();y=18;}
    line(row[0]+' · '+row[1],11);line(row[2]??'',12);
    for(let i=3;i<reportHeaders.length;i++){if(row[i])line(reportHeaders[i]+': '+row[i]);}
    y+=5;
  }
  if(!rows.length)line('Sin registros en el intervalo seleccionado.');
  const count=doc.getNumberOfPages();
  for(let page=1;page<=count;page++){doc.setPage(page);doc.setFontSize(8);doc.text('Página '+page+' de '+count,194,285,{align:'right'});}
  return doc.output('blob');
}
