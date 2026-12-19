import type {Snapshot,Member} from './model.ts';
import {teachesSubject} from './model.ts';
import {saveBlob} from './excel.ts';

export interface TeacherListEntry {
 teacher:Member;
 classes:{id:string;name:string;subjects:string[];classMaster:boolean}[];
}

export function createTeacherList(snapshot:Snapshot):TeacherListEntry[]{
 return snapshot.members.filter(member=>member.role==='teacher').sort((a,b)=>a.name.localeCompare(b.name)).map(teacher=>({
  teacher,
  classes:snapshot.classes.flatMap(room=>{
   const subjects=snapshot.subjects.filter(subject=>subject.class_id===room.id&&teachesSubject(snapshot,subject,teacher.user_id)).map(subject=>subject.name).sort((a,b)=>a.localeCompare(b));
   const classMaster=room.class_master_id===teacher.user_id;
   const programme=room.education_type||'General';
   const className=room.name.toLowerCase().includes(programme.toLowerCase())?room.name:`${room.name} ${programme}`;
   return subjects.length||classMaster?[{id:room.id,name:[className,room.section,room.specialization].filter(Boolean).join(' · '),subjects,classMaster}]:[];
  }).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})),
 }));
}

export async function createTeacherListPdf(snapshot:Snapshot,french=false){
 const {PDFDocument,StandardFonts,rgb}=await import('pdf-lib');
 const pdf=await PDFDocument.create(),regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const entries=createTeacherList(snapshot),t=(en:string,fr:string)=>french?fr:en;
 const width=841.89,height=595.28,margin=34,bodyWidth=width-margin*2;
 const columns=[24,152,190,180,bodyWidth-24-152-190-180];
 const ink=rgb(.13,.18,.24),muted=rgb(.32,.37,.44),line=rgb(.81,.84,.88),navy=rgb(.13,.23,.36),pale=rgb(.96,.97,.98);
 const safe=(value:string)=>Array.from(value,character=>{try{regular.encodeText(character);return character}catch{return '-'}}).join('');
 const wrap=(value:string,maxWidth:number,size=10,strong=false)=>{
  const font=strong?bold:regular;
  const result:string[]=[];
  for(const paragraph of value.split('\n').map(safe)){
   let current='';
   for(const word of paragraph.split(/\s+/)){
    const candidate=current?`${current} ${word}`:word;
    if(font.widthOfTextAtSize(candidate,size)<=maxWidth){current=candidate;continue;}
    if(current)result.push(current);
    current='';
    for(const char of word){if(current&&font.widthOfTextAtSize(current+char,size)>maxWidth){result.push(current);current='';}current+=char;}
   }
   if(current||!paragraph)result.push(current);
  }
  return result.length?result:[''];
 };
 let page=pdf.addPage([width,height]),y=0;
 const startPage=(first=false)=>{
  if(!first)page=pdf.addPage([width,height]);
  const title=t('TEACHERS LIST','LISTE DES ENSEIGNANTS');
  const school=safe(snapshot.school.name);
  const schoolSize=Math.min(17,(bodyWidth-8)/Math.max(1,bold.widthOfTextAtSize(school,1)));
  page.drawText(school,{x:margin,y:height-42,size:schoolSize,font:bold,color:ink});
  page.drawText(title,{x:margin,y:height-65,size:12,font:bold,color:navy});
  page.drawText(`${t('Academic year','Année scolaire')} ${safe(snapshot.school.year)}  |  ${entries.length} ${t('teachers','enseignants')}`,{x:margin,y:height-84,size:10,font:regular,color:muted});
  y=height-100;
  page.drawRectangle({x:margin,y:y-25,width:bodyWidth,height:25,color:navy});
  let x=margin;
  ['#',t('Teacher / status','Enseignant / statut'),t('Contact details','Coordonnées'),t('Class','Classe'),t('Subjects / responsibility','Matières / responsabilité')].forEach((label,index)=>{page.drawText(safe(label),{x:x+6,y:y-16,size:9,font:bold,color:rgb(1,1,1)});x+=columns[index];});
  y-=25;
 };
 startPage(true);
 entries.forEach(({teacher,classes},index)=>{
  const status=teacher.active===false?t('Inactive','Inactif'):t('Active','Actif');
  const contact=[teacher.email,teacher.phone_number,teacher.whatsapp_number&&teacher.whatsapp_number!==teacher.phone_number?`WhatsApp: ${teacher.whatsapp_number}`:''].filter(Boolean).join('\n')||'—';
  const rows=classes.length?classes:[{name:'—',subjects:[t('Unassigned','Sans affectation')],classMaster:false}];
  const identity=[String(index+1),`${teacher.name}\n${status}`,contact].map((value,col)=>wrap(value,columns[col]-12,10,col===1));
  const identityLines=Math.max(...identity.map(cell=>cell.length));
  const assignments=rows.flatMap(room=>{
   const cells=[room.name,[...room.subjects,...(room.classMaster?[t('Class master / mistress','Professeur principal')]:[])].join(', ')||'—'].map((value,col)=>wrap(value,columns[col+3]-12));
   const count=Math.max(...cells.map(cell=>cell.length));
   // Break exceptionally long subject lists into printable parts.
   return Array.from({length:Math.ceil(count/24)},(_,part)=>{
    const lines=cells.map(cell=>cell.slice(part*24,(part+1)*24));
    return {lines,height:Math.max(25,Math.max(...lines.map(cell=>cell.length))*13+12)};
   });
  });
  const identityHeight=identityLines*13+12;
  const totalHeight=Math.max(identityHeight,assignments.reduce((sum,row)=>sum+row.height,0));
  const bottom=margin+24,fullHeight=height-125-bottom;
  if(totalHeight<=fullHeight&&totalHeight>y-bottom)startPage();
  const drawCell=(x:number,top:number,column:number,rowHeight:number,lines:string[],strong=false)=>{
   page.drawRectangle({x,y:top-rowHeight,width:column,height:rowHeight,borderWidth:.5,borderColor:line,...(index%2?{color:pale}:{})});
   lines.forEach((value,i)=>page.drawText(value,{x:x+6,y:top-15-i*13,size:10,font:strong?bold:regular,color:ink}));
  };
  let next=0,identityOffset=0;
  while(next<assignments.length||identityOffset<identityLines){
   if(y-bottom<25)startPage();
   const available=y-bottom;
   const chunk=[];
   let heightUsed=0;
   while(next<assignments.length&&heightUsed+assignments[next].height<=available){const row=assignments[next++];chunk.push(row);heightUsed+=row.height;}
   const visibleIdentity=Math.min(identityLines-identityOffset,Math.floor((available-12)/13));
   const blockHeight=Math.max(heightUsed,visibleIdentity>0?visibleIdentity*13+12:0);
   if(!blockHeight){startPage();continue;}
   let x=margin;
   identity.forEach((cell,col)=>{drawCell(x,y,columns[col],blockHeight,cell.slice(identityOffset,identityOffset+visibleIdentity),col===1);x+=columns[col];});
   let top=y;
   for(const [i,row] of chunk.entries()){
    const rowHeight=i===chunk.length-1?row.height+blockHeight-heightUsed:row.height;
    drawCell(x,top,columns[3],rowHeight,row.lines[0]);
    drawCell(x+columns[3],top,columns[4],rowHeight,row.lines[1]);
    top-=rowHeight;
   }
   if(!chunk.length){drawCell(x,y,columns[3],blockHeight,[]);drawCell(x+columns[3],y,columns[4],blockHeight,[]);}
   y-=blockHeight;identityOffset+=visibleIdentity;
  }
 });
 if(!entries.length)page.drawText(t('No teachers registered.','Aucun enseignant enregistré.'),{x:margin+8,y:y-24,size:11,font:regular,color:muted});
 const pages=pdf.getPages();
 pages.forEach((p,index)=>p.drawText(`${t('Page','Page')} ${index+1} / ${pages.length}`,{x:width-margin-70,y:24,size:9,font:regular,color:muted}));
 return pdf;
}

export async function downloadTeacherListPdf(snapshot:Snapshot,french=false){
 const pdf=await createTeacherListPdf(snapshot,french);
 const name=`${snapshot.school.name}-${snapshot.school.year}-teachers-list`.replace(/[<>:"/\\|?*]/g,'-');
 saveBlob(new Blob([await pdf.save() as Uint8Array<ArrayBuffer>],{type:'application/pdf'}),`${name}.pdf`);
}
