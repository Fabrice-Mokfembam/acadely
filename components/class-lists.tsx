'use client';
import {useState} from 'react';
import {Download,FileSpreadsheet,FileText} from 'lucide-react';
import type {ClassRoom,Snapshot,Subject} from '../lib/model';
import {assessmentPeriods,assessmentLabel} from '../lib/model';
import {createClassList,downloadClassListExcel,downloadClassListPdf} from '../lib/class-lists';

export default function ClassLists({snapshot,classes,subjects,french,onDownload,busy}:{snapshot:Snapshot;classes:ClassRoom[];subjects:Subject[];french:boolean;onDownload:(action:()=>Promise<void>)=>void;busy:boolean}){
 const [levelKey,setLevelKey]=useState(''),[programme,setProgramme]=useState(''),[subjectKey,setSubjectKey]=useState(''),[period,setPeriod]=useState('all'),[prefill,setPrefill]=useState(false);
 const keyFor=(room:ClassRoom)=>JSON.stringify([room.section,room.level]);
 const levels=[...new Map(classes.map(room=>[keyFor(room),{section:room.section,level:room.level}])).entries()];
 const activeLevel=levels.some(([key])=>key===levelKey)?levelKey:levels[0]?.[0];
 const levelClasses=classes.filter(room=>keyFor(room)===activeLevel);
 const programmes=[...new Set(levelClasses.map(room=>room.education_type||'General'))];
 const activeProgramme=programmes.includes(programme as typeof programmes[number])?programme:'';
 const selectedClasses=levelClasses.filter(room=>!activeProgramme||(room.education_type||'General')===activeProgramme);
 const available=subjects.filter(item=>selectedClasses.some(room=>room.id===item.class_id));
 const subjectOptions=[...new Map(available.map(subject=>[subject.name.trim().toLowerCase(),subject.name])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
 const selectedSubjects=available.filter(subject=>subject.name.trim().toLowerCase()===subjectKey);
 const subject=selectedSubjects[0];
 const room=selectedClasses[0];
 const allPeriods=[1,2,3].flatMap(term=>assessmentPeriods(snapshot.school,term));
 const sequences=period==='all'?allPeriods:period.startsWith('term')?assessmentPeriods(snapshot.school,Number(period.slice(4))):[Number(period)];
 const list=room?createClassList(snapshot,{room,rooms:selectedClasses,subject,subjects:selectedSubjects,combined:true,sequences,prefill:prefill&&!!subject,french}):null;
 const t=(en:string,fr:string)=>french?fr:en;
 return <section className="panel class-list-panel">
  <div className="section-heading"><div><h2>{t('Class mark sheets','Listes de classe')}</h2><p>{t('Prepare class registers for assessments and handwritten marks.','Préparez les listes pour saisir les notes des évaluations.')}</p></div><div className="inline-controls"><button className="button secondary" disabled={busy||!list?.rows.length} onClick={()=>onDownload(()=>downloadClassListExcel(list!))}><FileSpreadsheet size={16}/>Excel</button><button className="button primary" disabled={busy||!list?.rows.length} onClick={()=>onDownload(()=>downloadClassListPdf(list!))}><Download size={16}/>PDF</button></div></div>
  <div className="class-list-filters">
   <label className="field"><span>{t('Level','Niveau')}</span><select aria-label={t('Level','Niveau')} value={activeLevel||''} onChange={event=>{setLevelKey(event.target.value);setProgramme('');setSubjectKey('');setPrefill(false)}}>{levels.map(([key,item])=><option value={key} key={key}>{item.level} · {item.section}</option>)}</select></label>
   <label className="field"><span>{t('Programme','Filière')}</span><select aria-label={t('Programme','Filière')} value={activeProgramme} onChange={event=>{setProgramme(event.target.value);setSubjectKey('');setPrefill(false)}}><option value="">{t('All programmes','Toutes les filières')}</option>{programmes.map(item=><option key={item} value={item}>{item}</option>)}</select></label>
   <label className="field"><span>{t('Subject','Matière')}</span><select value={subject?subjectKey:''} onChange={event=>{setSubjectKey(event.target.value);if(!event.target.value)setPrefill(false)}}><option value="">{t('General class list','Liste générale')}</option>{subjectOptions.map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>
   <label className="field"><span>{t('Assessment period','Période')}</span><select value={period} onChange={event=>setPeriod(event.target.value)}><option value="all">{t('Full academic year','Année scolaire complète')}</option>{[1,2,3].map(term=><option value={'term'+term} key={'term'+term}>{t('Term','Trimestre')} {term}</option>)}{allPeriods.map(sequence=><option value={sequence} key={sequence}>{assessmentLabel(sequence,french)}</option>)}</select></label>
   <label className="field"><span>{t('Marks','Notes')}</span><select value={prefill&&subject?'saved':'blank'} disabled={!subject} onChange={event=>setPrefill(event.target.value==='saved')}><option value="blank">{t('Blank mark columns','Colonnes vides')}</option><option value="saved">{t('Include saved marks','Inclure les notes enregistrées')}</option></select></label>
  </div>
  {list&&list.rows.length?<><div className="class-list-preview-heading"><FileText size={18}/><div><strong>{list.room.name} · {list.subject}</strong><small>{list.rows.length} {t('students','élèves')} · {list.school.year}{list.teacher?' · '+list.teacher:''}</small></div></div><div className="table-scroll"><table className="class-list-preview"><thead><tr>{list.headers.map(header=><th key={header}>{header}</th>)}</tr></thead><tbody>{list.rows.map((row,index)=><tr key={index}>{row.map((value,column)=><td key={column}>{value}</td>)}</tr>)}</tbody></table></div></>:<div className="empty"><h3>{t('No students available','Aucun élève disponible')}</h3><p>{t('Select a class with enrolled students.','Sélectionnez une classe avec des élèves inscrits.')}</p></div>}
 </section>;
}
