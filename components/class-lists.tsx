'use client';
import {useState} from 'react';
import {Download,FileSpreadsheet,FileText} from 'lucide-react';
import type {ClassRoom,Snapshot,Subject} from '../lib/model';
import {assessmentPeriods,assessmentLabel} from '../lib/model';
import {createClassList,downloadClassListExcel,downloadClassListPdf} from '../lib/class-lists';

export default function ClassLists({snapshot,classes,subjects,french,onDownload,busy}:{snapshot:Snapshot;classes:ClassRoom[];subjects:Subject[];french:boolean;onDownload:(action:()=>Promise<void>)=>void;busy:boolean}){
 const [classId,setClassId]=useState(''),[subjectId,setSubjectId]=useState(''),[period,setPeriod]=useState('all'),[prefill,setPrefill]=useState(false);
 const room=classes.find(item=>item.id===classId)||classes[0];
 const available=subjects.filter(item=>item.class_id===room?.id);
 const subject=available.find(item=>item.id===subjectId);
 const allPeriods=[1,2,3].flatMap(term=>assessmentPeriods(snapshot.school,term));
 const sequences=period==='all'?allPeriods:period.startsWith('term')?assessmentPeriods(snapshot.school,Number(period.slice(4))):[Number(period)];
 const list=room?createClassList(snapshot,{room,subject,sequences,prefill:prefill&&!!subject,french}):null;
 const t=(en:string,fr:string)=>french?fr:en;
 return <section className="panel class-list-panel">
  <div className="section-heading"><div><h2>{t('Class mark sheets','Listes de classe')}</h2><p>{t('Prepare class registers for assessments and handwritten marks.','Préparez les listes pour saisir les notes des évaluations.')}</p></div><div className="inline-controls"><button className="button secondary" disabled={busy||!list?.rows.length} onClick={()=>onDownload(()=>downloadClassListExcel(list!))}><FileSpreadsheet size={16}/>Excel</button><button className="button primary" disabled={busy||!list?.rows.length} onClick={()=>onDownload(()=>downloadClassListPdf(list!))}><Download size={16}/>PDF</button></div></div>
  <div className="class-list-filters">
   <label className="field"><span>{t('Class','Classe')}</span><select value={room?.id||''} onChange={event=>{setClassId(event.target.value);setSubjectId('');setPrefill(false)}}>{classes.map(item=><option value={item.id} key={item.id}>{item.name} · {item.section}</option>)}</select></label>
   <label className="field"><span>{t('Subject','Matière')}</span><select value={subject?.id||''} onChange={event=>{setSubjectId(event.target.value);if(!event.target.value)setPrefill(false)}}><option value="">{t('General class list','Liste générale')}</option>{available.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
   <label className="field"><span>{t('Assessment period','Période')}</span><select value={period} onChange={event=>setPeriod(event.target.value)}><option value="all">{t('Full academic year','Année scolaire complète')}</option>{[1,2,3].map(term=><option value={'term'+term} key={'term'+term}>{t('Term','Trimestre')} {term}</option>)}{allPeriods.map(sequence=><option value={sequence} key={sequence}>{assessmentLabel(sequence,french)}</option>)}</select></label>
   <label className="field"><span>{t('Marks','Notes')}</span><select value={prefill&&subject?'saved':'blank'} disabled={!subject} onChange={event=>setPrefill(event.target.value==='saved')}><option value="blank">{t('Blank mark columns','Colonnes vides')}</option><option value="saved">{t('Include saved marks','Inclure les notes enregistrées')}</option></select></label>
  </div>
  {list&&list.rows.length?<><div className="class-list-preview-heading"><FileText size={18}/><div><strong>{list.room.name} · {list.subject}</strong><small>{list.rows.length} {t('students','élèves')} · {list.school.year}{list.teacher?' · '+list.teacher:''}</small></div></div><div className="table-scroll"><table className="class-list-preview"><thead><tr>{list.headers.map(header=><th key={header}>{header}</th>)}</tr></thead><tbody>{list.rows.map((row,index)=><tr key={index}>{row.map((value,column)=><td key={column}>{value}</td>)}</tr>)}</tbody></table></div></>:<div className="empty"><h3>{t('No students available','Aucun élève disponible')}</h3><p>{t('Select a class with enrolled students.','Sélectionnez une classe avec des élèves inscrits.')}</p></div>}
 </section>;
}
