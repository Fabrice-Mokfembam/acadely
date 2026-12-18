import {saveBlob} from './excel';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
export type ExportSection={title:string;headers:string[];rows:(string|number)[][]};

export async function exportStatistics(format:'xlsx'|'pdf',title:string,sections:ExportSection[]){
 const filename=title.replace(/[^a-zA-Z0-9-]+/g,'-').replace(/-+$/,'');
 if(format==='xlsx'){
  const {default:ExcelJS}=await import('exceljs');
  const workbook=new ExcelJS.Workbook();
  for(const section of sections){
   const sheet=workbook.addWorksheet(section.title.slice(0,31));
   sheet.addRow(section.headers);sheet.getRow(1).font={bold:true};
   section.rows.forEach(row=>sheet.addRow(row));
   sheet.columns.forEach((column,index)=>{column.width=Math.min(42,Math.max(16,...[section.headers[index],...section.rows.map(row=>row[index])].map(value=>String(value??'').length+2)))});
   sheet.views=[{state:'frozen',ySplit:1}];
  }
  saveBlob(new Blob([await workbook.xlsx.writeBuffer() as ArrayBuffer]),filename+'.xlsx');
  return;
 }
 const doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const safe=(value:unknown)=>Array.from(String(value??''),character=>{try{regular.encodeText(character);return character}catch{return '-'}}).join('');
 for(const section of sections){
  let page=doc.addPage([841.89,595.28]),y=553;
  const width=785/Math.max(1,section.headers.length);
  const draw=(value:unknown,x:number,y:number,max:number,isBold=false,size=9)=>{
   const text=safe(value),font=isBold?bold:regular;
   if(!text)return;
   page.drawText(text,{x,y,size:Math.min(size,max/font.widthOfTextAtSize(text,1)),font,color:rgb(.15,.15,.2)});
  };
  function header(){
   draw(title,28,y,785,true,14);y-=22;
   draw(section.title,28,y,785,true,12);y-=25;
   section.headers.forEach((name,index)=>draw(name,28+index*width,y,width-5,true));
   y-=18;
  }
  header();
  for(const row of section.rows){
   if(y<32){page=doc.addPage([841.89,595.28]);y=553;header()}
   row.forEach((value,index)=>draw(value,28+index*width,y,width-5));
   page.drawLine({start:{x:28,y:y-5},end:{x:813,y:y-5},thickness:.3,color:rgb(.8,.8,.8)});
   y-=18;
  }
 }
 saveBlob(new Blob([await doc.save() as Uint8Array<ArrayBuffer>],{type:'application/pdf'}),filename+'.pdf');
}
