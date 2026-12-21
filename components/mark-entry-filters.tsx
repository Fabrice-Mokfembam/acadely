'use client';

import {assessmentLabel,assessmentPeriods,type ClassRoom,type School,type Subject} from '../lib/model';
import {classLabel,educationTypes} from '../lib/education';
import {resultLevelKey} from '../lib/result-groups';

type Selection={section?:string;term?:number;sequence?:number;class?:string|null;subject?:string|null};

export default function MarkEntryFilters({school,classes,subjects,room,subject,section,term,sequence,disabled,french,onChange}:{
 school:School;classes:ClassRoom[];subjects:Subject[];room?:ClassRoom;subject?:Subject;
 section:string;term:number;sequence:number;disabled:boolean;french:boolean;onChange:(selection:Selection)=>void;
}){
 const t=(en:string,fr:string)=>french?fr:en;
 const levels=[...new Map(classes.map(item=>[resultLevelKey(item),item])).entries()];
 const level=room?resultLevelKey(room):'';
 const levelRooms=classes.filter(item=>resultLevelKey(item)===level);
 const programme=room?.education_type||'General';
 const programmes=educationTypes.filter(type=>levelRooms.some(item=>(item.education_type||'General')===type));
 const programmeRooms=levelRooms.filter(item=>(item.education_type||'General')===programme);
 const classSubjects=subjects.filter(item=>item.class_id===room?.id);
 const selectRoom=(next?:ClassRoom)=>onChange({class:next?.id||null,subject:next?subjects.find(item=>item.class_id===next.id&&item.name===subject?.name)?.id||null:null});
 const selectLevel=(key:string)=>{
  const matching=classes.filter(item=>resultLevelKey(item)===key);
  selectRoom(matching.find(item=>(item.education_type||'General')==='General')||matching[0]);
 };
 return <section className="panel mark-selection-panel" aria-label={t('Mark entry selection','Sélection des notes')}>
  <div className="section-heading"><div><h2>{t('Select an assessment','Choisir une évaluation')}</h2></div><span className="year-chip">{school.year}</span></div>
  <div className="mark-selection-grid" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(max(calc((100% - 48px) / 4),min(190px,calc((100% - 16px) / 2))),1fr))',columnGap:16,rowGap:14}}>
   <label className="field"><span>{t('Subsystem','Sous-système')}</span><select value={section} disabled={disabled} onChange={e=>onChange({section:e.target.value,class:null,subject:null})}><option value="English">{t('English','Anglais')}</option><option value="French">{t('French','Français')}</option><option value="All sections">{t('All sections','Toutes les sections')}</option></select></label>
   <label className="field"><span>{t('Term','Trimestre')}</span><select value={term} disabled={disabled} onChange={e=>{const next=Number(e.target.value);onChange({term:next,sequence:assessmentPeriods(school,next)[0]})}}>{[1,2,3].map(n=><option key={n} value={n}>{t('Term','Trimestre')} {n}</option>)}</select></label>
   <label className="field"><span>{t('Assessment','Évaluation')}</span><select value={sequence} disabled={disabled} onChange={e=>onChange({sequence:Number(e.target.value)})}>{assessmentPeriods(school,term).map(q=><option key={q} value={q}>{assessmentLabel(q,french)}</option>)}</select></label>
   <label className="field"><span>{t('Level','Niveau')}</span><select value={level} disabled={disabled||!levels.length} onChange={e=>selectLevel(e.target.value)}>{!levels.length&&<option value="">{t('No classes','Aucune classe')}</option>}{levels.map(([key,item])=><option key={key} value={key}>{item.level}</option>)}</select></label>
   <label className="field"><span>{t('Programme','Filière')}</span><select value={room?programme:''} disabled={disabled||!programmes.length} onChange={e=>selectRoom(levelRooms.find(item=>(item.education_type||'General')===e.target.value))}>{!programmes.length&&<option value="">{t('No programmes','Aucune filière')}</option>}{programmes.map(type=><option key={type} value={type}>{type}</option>)}</select></label>
   {(programme==='Technical'||programmeRooms.length>1)&&<label className="field"><span>{programme==='Technical'?t('Specialization / class','Spécialité / classe'):t('Class','Classe')}</span><select value={room?.id||''} disabled={disabled} onChange={e=>selectRoom(programmeRooms.find(item=>item.id===e.target.value))}>{programmeRooms.map(item=><option key={item.id} value={item.id}>{classLabel(item)}</option>)}</select></label>}
   <label className="field"><span>{t('Subject','Matière')}</span><select value={subject?.id||''} disabled={disabled||!classSubjects.length} onChange={e=>onChange({class:room?.id||null,subject:e.target.value})}>{!classSubjects.length&&<option value="">{t('No subjects','Aucune matière')}</option>}{classSubjects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
  </div>
 </section>
}
