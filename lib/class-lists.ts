import type {ClassRoom,School,Snapshot,Subject} from './model.ts';
import {saveBlob} from './excel.ts';

export type ClassListOptions={room:ClassRoom;rooms?:ClassRoom[];subject?:Subject;subjects?:Subject[];combined?:boolean;sequences:number[];prefill:boolean;french:boolean};
export type ClassList={school:School;room:ClassRoom;subject:string;teacher:string;title:string;headers:string[];rows:(string|number)[][];french:boolean};

export function createClassList(snapshot:Snapshot,options:ClassListOptions):ClassList{
 const {room,subject,sequences,prefill,french}=options;
 const t=(en:string,fr:string)=>french?fr:en;
 const rooms=options.rooms??[room];
 const selectedSubjects=options.subjects??(subject?[subject]:[]);
 const subjectIds=new Set(selectedSubjects.map(item=>item.id));
 const roomIds=new Set(rooms.map(item=>item.id));
 const teachers=selectedSubjects.flatMap(item=>[item.teacher_id,...(snapshot.co_teachers||[]).filter(co=>co.subject_id===item.id).map(co=>co.user_id)]);
 const students=snapshot.students.filter(student=>roomIds.has(student.class_id)).sort((a,b)=>a.name.localeCompare(b.name)||a.code.localeCompare(b.code));
 const subjectForClass=new Map(selectedSubjects.map(item=>[item.class_id,item.id]));
 const marks=new Map(snapshot.marks.filter(mark=>subjectIds.has(mark.subject_id)).map(mark=>[`${mark.student_id}:${mark.subject_id}:${mark.sequence}`,mark]));
 const rows=students.map((student,index)=>[index+1,student.code,student.name,...sequences.map(sequence=>{
  if(!prefill||!subject)return '';
  const mark=marks.get(`${student.id}:${subjectForClass.get(student.class_id)}:${sequence}`);
  if(!mark)return '';
  return mark.status==='absent'?t('ABS','ABS'):mark.status==='exempt'?t('EX','DISP'):mark.value??'';
 })]);
 const types=[...new Set(rooms.map(item=>item.education_type||'General'))];
 const displayRoom=options.combined?{...room,name:room.level,education_type:types.length===1?types[0]:undefined,specialization:rooms.length===1?room.specialization:undefined}:room;
 return {school:snapshot.school,room:displayRoom,subject:subject?.name||t('All-purpose roster','Liste générale'),teacher:[...new Set(teachers)].map(id=>snapshot.members.find(member=>member.user_id===id)?.name).filter(Boolean).join(', '),title:t('CLASS MARK SHEET','LISTE DE CLASSE – NOTES'),headers:[t('No.','N°'),t('Student ID','Matricule'),t('Student name','Nom et prénom'),...sequences.map(sequence=>sequence>6?`${t('Pre-eval.','Pré-éval.')} ${sequence-6} /20`:`${t('Seq.','Séq.')} ${sequence} /20`)],rows,french};
}

const filename=(list:ClassList)=>[list.room.name,list.room.section,list.room.education_type||'All programmes',list.room.specialization,list.subject,'class-list'].filter(Boolean).join('-').replace(/[<>:"/\\|?*]/g,'-');
export async function createClassListWorkbook(list:ClassList){
 const {default:ExcelJS}=await import('exceljs');
 const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet('Class list');
 const count=list.headers.length;
 sheet.columns=[{width:7},{width:19},{width:39},...list.headers.slice(3).map(()=>({width:15}))];
 const classification=[list.room.education_type,list.room.specialization].filter(Boolean).join(' · ');
 const heading=[list.school.name,list.title,[list.room.name,list.school.year,list.subject,classification].filter(Boolean).join(' · '),`${list.french?'Enseignant':'Teacher'}: ${list.teacher||'—'}   |   ${list.french?'Effectif':'Students'}: ${list.rows.length}`];
 heading.forEach((value,index)=>{const row=sheet.addRow([value]);sheet.mergeCells(row.number,1,row.number,count);row.height=index===0?24:19;row.font={name:'Arial',bold:index<2,size:index===0?15:11};row.alignment={horizontal:'center',vertical:'middle'}});
 if(list.school.logo_data){try{const data=list.school.logo_data;const extension=data.startsWith('data:image/png')?'png':'jpeg';const id=workbook.addImage({base64:data,extension});sheet.addImage(id,{tl:{col:0,row:0},ext:{width:45,height:45}})}catch{}}
 const header=sheet.addRow(list.headers);header.height=24;header.font={name:'Arial',bold:true,color:{argb:'FFFFFFFF'},size:10};header.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF374151'}};header.alignment={horizontal:'center',vertical:'middle'};
 list.rows.forEach(values=>{const row=sheet.addRow(values);row.height=23;row.font={name:'Arial',size:11};row.eachCell({includeEmpty:true},(cell,col)=>{cell.border={top:{style:'thin',color:{argb:'FFB8BEC7'}},bottom:{style:'thin',color:{argb:'FFB8BEC7'}},left:{style:'thin',color:{argb:'FFB8BEC7'}},right:{style:'thin',color:{argb:'FFB8BEC7'}}};cell.alignment={horizontal:col===3?'left':'center',vertical:'middle'};if(col>=4&&typeof cell.value==='number')cell.numFmt='0.##'})});
 sheet.views=[{state:'frozen',ySplit:5,xSplit:3}];
 sheet.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:5',horizontalCentered:true,margins:{left:.25,right:.25,top:.35,bottom:.35,header:.15,footer:.15}};
 return workbook;
}
export async function downloadClassListExcel(list:ClassList){
 const workbook=await createClassListWorkbook(list);
 saveBlob(new Blob([await workbook.xlsx.writeBuffer() as ArrayBuffer]),filename(list)+'.xlsx');
}

export async function createClassListPdf(list:ClassList){
 const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');
 const document=await PDFDocument.create(),regular=await document.embedFont(StandardFonts.Helvetica),bold=await document.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.1,.12,.15),border=rgb(.55,.58,.63),shade=rgb(.92,.94,.96),width=841.89,height=595.28,margin=30,rowHeight=24;
 const totalWidth=width-margin*2;
 const widths=[34,105,Math.max(230,totalWidth-139-(list.headers.length-3)*68)];
 const remaining=totalWidth-widths.reduce((a,b)=>a+b,0);
 for(let i=3;i<list.headers.length;i++)widths.push(remaining/(list.headers.length-3));
 if(list.headers.length===3)widths[2]=totalWidth-widths[0]-widths[1];
 let logo;
 if(list.school.logo_data){try{logo=await(list.school.logo_data.startsWith('data:image/png')?document.embedPng(list.school.logo_data):document.embedJpg(list.school.logo_data))}catch{}}
 const rowsPerPage=17,pageCount=Math.max(1,Math.ceil(list.rows.length/rowsPerPage));
 for(let pageIndex=0;pageIndex<pageCount;pageIndex++){
  const page=document.addPage([width,height]);
  const text=(value:unknown,x:number,y:number,maxWidth:number,size:number,strong=false,center=false)=>{
   const font=strong?bold:regular;
   const label=Array.from(String(value??''),character=>{try{font.encodeText(character);return character}catch{return '-'}}).join('');
   if(!label)return;
   const fitted=Math.min(size,maxWidth/font.widthOfTextAtSize(label,1));
   const measured=font.widthOfTextAtSize(label,fitted);
   page.drawText(label,{x:x+(center?(maxWidth-measured)/2:0),y,size:fitted,font,color:ink});
  };
  if(logo){const fitted=logo.scaleToFit(48,48);page.drawImage(logo,{...fitted,x:margin,y:height-72})}
  text(list.school.name.toUpperCase(),margin+55,height-39,totalWidth-110,16,true,true);
  text(list.title,margin+55,height-59,totalWidth-110,12,true,true);
  text([list.room.name,list.school.year,list.subject,list.room.education_type,list.room.specialization].filter(Boolean).join(' · '),margin,height-78,totalWidth,11,false,true);
  text(`${list.french?'Enseignant':'Teacher'}: ${list.teacher||'—'}`,margin,height-98,totalWidth*.72,10);
  text(`${list.french?'Effectif':'Students'}: ${list.rows.length}`,width-margin-120,height-98,120,10,false,true);
  const body=[list.headers,...list.rows.slice(pageIndex*rowsPerPage,(pageIndex+1)*rowsPerPage)];
  body.forEach((row,index)=>{let x=margin;const y=height-109-(index+1)*rowHeight;row.forEach((value,column)=>{const cellWidth=widths[column];page.drawRectangle({x,y,width:cellWidth,height:rowHeight,borderColor:border,borderWidth:.6,...(index===0?{color:shade}:{})});text(value,x+5,y+8,cellWidth-10,index===0?9:10,index===0,column!==2);x+=cellWidth})});
  text(`${list.room.name}  ·  ${list.french?'Page':'Page'} ${pageIndex+1} / ${pageCount}`,margin,23,totalWidth,9,false,true);
 }
 return document;
}
export async function downloadClassListPdf(list:ClassList){
 const document=await createClassListPdf(list);
 saveBlob(new Blob([await document.save() as Uint8Array<ArrayBuffer>],{type:'application/pdf'}),filename(list)+'.pdf');
}
