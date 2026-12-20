import {appreciation,rank,type ClassRoom,type Result,type School} from './model.ts';
import type {ReportElement,ReportOptions} from './report-layout.ts';

export function alternativeReportLayout(result:Result,school:School,room:ClassRoom,term:number,french:boolean,draft:boolean,options:ReportOptions):ReportElement[]{
 const items:ReportElement[]=[];
 const t=(en:string,fr:string)=>french?fr:en;
 const score=(value:number|null|undefined)=>value==null?'':value.toFixed(2);
 const evaluation=options.template==='evaluation'||options.template==='progress';
 const period=evaluation?options.period||'term':'term';
 const individual=period!=='term';
 const index=period==='second'?1:0;
 const sequence=term*2-1;
 const theme=options.template==='modern'?{ink:'#17375A',accent:'#176D83',pale:'#E8F3F5',band:true}:options.template==='executive'?{ink:'#262B34',accent:'#74603E',pale:'#F3EFE6',band:false}:options.template==='evaluation'?{ink:'#253C35',accent:'#367A66',pale:'#E9F2ED',band:true}:{ink:'#342D56',accent:'#7356A5',pale:'#F1EDF7',band:false};
 const left=30,width=535.28,right=left+width;
 const text=(value:string,x:number,y:number,w:number,size=9,bold=false,align:'left'|'center'|'right'='left',color=theme.ink)=>items.push({kind:'text',value,x,y,width:w,size,bold,align,color});
 const box=(x:number,y:number,w:number,h:number,fill?:string,stroke?:string,strokeWidth=.5)=>items.push({kind:'box',x,y,width:w,height:h,fill,stroke:stroke||fill||'#D3DADE',strokeWidth});
 const line=(y:number)=>box(left,y,width,.6,theme.accent,theme.accent,0);
 const title=individual?t(`Sequence ${sequence+index} assessment report`,`Bulletin de la séquence ${sequence+index}`):t(`Term ${term} academic report`,`Bulletin du trimestre ${term}`);
 text('REPUBLIC OF CAMEROON',left,22,235,8,true);
 text('RÉPUBLIQUE DU CAMEROUN',right-235,22,235,8,true,'right');
 text('Peace · Work · Fatherland',left,33,235,7);
 text('Paix · Travail · Patrie',right-235,33,235,7,false,'right');
 text('MINISTRY OF SECONDARY EDUCATION',left,44,250,7,true);
 text('MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES',right-250,44,250,7,true,'right');
 if(school.logo_data)items.push({kind:'image',source:school.logo_data,x:left,y:54,width:40,height:40});
 const schoolX=school.logo_data?left+50:left;
 text(school.name.toUpperCase(),schoolX,71,right-schoolX,15,true,theme.band?'left':'center');
 text([school.address,school.report_email,school.report_phone].filter(Boolean).join(' · '),schoolX,86,right-schoolX,8,false,theme.band?'left':'center');
 if(theme.band){box(left,100,width,34,theme.ink,theme.ink,0);text(title.toUpperCase(),left+12,121,width-24,13,true,'left','#FFFFFF')}
 else{line(102);text(title.toUpperCase(),left,122,width,16,true,'center');line(132)}
 text(school.year,left,148,width,9,false,'right');
 if(draft)text(t('DRAFT · FOR REVIEW','BROUILLON · POUR VÉRIFICATION'),left,148,width*.55,8,true,'left','#97572B');
 text(result.student.name.toUpperCase(),left,170,width*.64,15,true);
 text(t('Student ID','Matricule')+'  '+result.student.code,left,185,width*.52,9);
 text(t('Date of birth','Date de naissance')+'  '+(result.student.dob||'—'),left,199,width*.52,9);
 text(room.name,right-200,170,200,11,true,'right');
 text([room.section,room.education_type||'General',room.specialization].filter(Boolean).join(' · '),right-220,185,220,8,false,'right');
 text(t('Students on roll','Effectif')+'  '+result.size,right-180,199,180,9,false,'right');
 if(options.rankingGroup)text(options.rankingGroup,left,207,width*.55,7.5);
 const peers=options.classResults?.length===result.size?options.classResults:undefined;
 const average=individual?(index?result.seq2:result.seq1):result.average;
 const peerAverages=peers?.flatMap(person=>{const value=individual?(index?person.seq2:person.seq1):person.average;return value==null?[]:[value]});
 const position=individual?(peerAverages&&average!=null?rank(peerAverages,average):undefined):result.position;
 const pre=(rowId:string,i:number)=>{const row=result.rows.find(item=>item.subject_id===rowId);return (i?row?.pre2:row?.pre1)??options.preEvaluations?.[result.student.id]?.[rowId]?.[i]};
 const preAverage=(i:number)=>{
  const rows=result.rows.filter(row=>pre(row.subject_id,i)!=null);
  if(!rows.length)return undefined;
  return rows.reduce((sum,row)=>sum+pre(row.subject_id,i)!*row.coefficient,0)/rows.reduce((sum,row)=>sum+row.coefficient,0);
 };
 const metrics=[{label:individual?t('Sequence average','Moyenne séquence'):t('Term average','Moyenne trimestre'),value:average==null?'':score(average)+' / 20'},{label:t('Class rank','Rang'),value:!position?'':position+' / '+result.size},{label:t('Class average','Moyenne de classe'),value:score(peerAverages?.length?peerAverages.reduce((a,b)=>a+b,0)/peerAverages.length:undefined)}];
 if(evaluation&&individual)metrics[2]={label:t('Pre-evaluation average','Moyenne pré-évaluation'),value:score(preAverage(index))};
 const metricWidth=(width-16)/3;
 metrics.forEach((metric,i)=>{
  const x=left+i*(metricWidth+8);
  if(theme.band){
   box(x,211,metricWidth,48,theme.pale,theme.pale,0);
   text(metric.label,x+9,227,metricWidth-18,8,true);
   text(metric.value,x+9,249,metricWidth-18,16,true,'left',theme.accent);
  }else{
   box(x,211,metricWidth,48,undefined,theme.accent,.6);
   text(metric.value,x+6,234,metricWidth-12,18,true,'center',theme.accent);
   text(metric.label,x+6,249,metricWidth-12,8,false,'center');
  }
 });
 text(t('Class Master / Mistress','Professeur principal')+'  '+(options.classMasterName||school.report_class_master_name||'—'),left,277,width*.65,9,true);
 text(school.report_principal||'',right-width*.32,277,width*.32,8,false,'right');
 const headers=individual?[t('Subject / Teacher','Matière / Enseignant'),'Coef.',t('Pre-eval. /20','Pré-éval. /20'),t('Seq. /20','Séq. /20'),t('Average /20','Moy. /20'),t('Points','Points'),t('Remark','Appréciation')]:evaluation?[t('Subject / Teacher','Matière / Enseignant'),'Coef.',t('Pre ','Pré ')+sequence,t('Seq. ','Séq. ')+sequence,t('Pre ','Pré ')+(sequence+1),t('Seq. ','Séq. ')+(sequence+1),t('Term /20','Trim. /20'),t('Remark','Appréciation')]:[t('Subject / Teacher','Matière / Enseignant'),'Coef.',`Seq. ${sequence}`,`Seq. ${sequence+1}`,t('Average /20','Moy. /20'),t('Points','Points'),t('Remark','Appréciation')];
 const widths=individual?[172,35,65,55,65,60,83.28]:evaluation?[171,32,46,46,46,46,54,94.28]:[190,35,57,57,64,56,76.28];
 let x=left;const positions=widths.map(w=>{const start=x;x+=w;return start});
 const tableTop=288,headerHeight=24;
 box(left,tableTop,width,headerHeight,theme.band?theme.ink:theme.pale,theme.accent,theme.band?0:.6);
 headers.forEach((label,i)=>text(label,positions[i]+5,tableTop+16,widths[i]-10,8,true,i?'center':'left',theme.band?'#FFFFFF':theme.ink));
 const maxBottom=650;
 const rowHeight=Math.min(theme.band?28:26,(maxBottom-tableTop-headerHeight)/Math.max(1,result.rows.length));
 const rowSize=Math.min(9,rowHeight*.66);
 let y=tableTop+headerHeight;
 result.rows.forEach((row,i)=>{
  if(i%2===0&&theme.band)box(left,y,width,rowHeight,theme.pale,theme.pale,0);
  if(options.template==='progress')box(positions[widths.length-2],y,widths[widths.length-2],rowHeight,theme.pale,theme.pale,0);
  if(!theme.band)box(left,y+rowHeight-.4,width,.4,'#D2D5D9','#D2D5D9',0);
  const mark=individual?(index?row.seq2:row.seq1):row.average;
  const remark=row.exempt?t('Exempt','Dispensé'):mark==null?'':appreciation(mark,french,school.remark_ranges);
  const rawFirst=row.rawSeq1===undefined?row.seq1:row.rawSeq1,rawSecond=row.rawSeq2===undefined?row.seq2:row.rawSeq2;
  const values=individual?[String(row.coefficient),score(pre(row.subject_id,index)),score(index?rawSecond:rawFirst),score(mark),score(mark==null?null:mark*row.coefficient),remark]:evaluation?[String(row.coefficient),score(pre(row.subject_id,0)),score(rawFirst),score(pre(row.subject_id,1)),score(rawSecond),score(row.average),remark]:[String(row.coefficient),score(row.seq1),score(row.seq2),score(row.average),score(row.average==null?null:row.points),remark];
  if(rowHeight>=18){text(row.name,left+5,y+rowHeight*.41,widths[0]-10,rowSize,true);text(row.teacher,left+5,y+rowHeight*.83,widths[0]-10,Math.min(7,rowSize*.8))}
  else{text(row.name,left+5,y+rowHeight*.65,widths[0]*.58-8,rowSize,true);text(row.teacher,left+widths[0]*.58,y+rowHeight*.65,widths[0]*.42-5,rowSize*.8)}
  values.forEach((value,col)=>text(value,positions[col+1]+3,y+rowHeight*.64,widths[col+1]-6,rowSize,col===values.length-2,'center'));
  y+=rowHeight;
 });
 y+=8;
 line(y);
 y+=17;
 text(t('Total coefficient','Coefficient total')+'  '+(individual?result.rows.filter(row=>(index?row.seq2:row.seq1)!=null).reduce((sum,row)=>sum+row.coefficient,0):result.totalCoef||''),left,y,width*.4,9,true);
 text(t('Overall result','Résultat général')+'  '+(average==null?'':score(average)+' / 20'),left+width*.42,y,width*.58,10,true,'right',theme.accent);
 y+=13;
 const half=(width-10)/2;
 box(left,y,half,64,theme.pale,theme.pale,0);
 box(left+half+10,y,half,64,theme.pale,theme.pale,0);
 text(t('ATTENDANCE & CONDUCT','ASSIDUITÉ ET CONDUITE'),left+9,y+14,half-18,8,true, 'left',theme.accent);
 text(t('Absences','Absences')+'  '+result.remark.absences+'  ·  '+t('Lateness','Retards')+'  '+result.remark.lateness,left+9,y+31,half-18,9);
 text(t('Conduct','Conduite')+'  '+(result.remark.conduct||'—'),left+9,y+47,half-18,9);
 const rightX=left+half+19;
 text(evaluation?t('ASSESSMENT SUMMARY','SYNTHÈSE DES ÉVALUATIONS'):t('PERFORMANCE SUMMARY','SYNTHÈSE DES RÉSULTATS'),rightX,y+14,half-18,8,true,'left',theme.accent);
 if(evaluation&&!individual){
  text(t('Pre-evaluation 1','Pré-évaluation 1')+'  '+score(preAverage(0))+'   ·   '+t('Sequence','Séquence')+` ${sequence}  `+score(result.seq1),rightX,y+30,half-18,8);
  text(t('Pre-evaluation 2','Pré-évaluation 2')+'  '+score(preAverage(1))+'   ·   '+t('Sequence','Séquence')+` ${sequence+1}  `+score(result.seq2),rightX,y+45,half-18,8);
 }else{
  text(t('Highest','Maximum')+'  '+score(peerAverages?.length?Math.max(...peerAverages):undefined)+'   ·   '+t('Lowest','Minimum')+'  '+score(peerAverages?.length?Math.min(...peerAverages):undefined),rightX,y+31,half-18,9);
  text(t('Overall appreciation','Appréciation générale')+'  '+(average==null?'':appreciation(average,french,school.remark_ranges)),rightX,y+47,half-18,9);
 }
 return items;
}
