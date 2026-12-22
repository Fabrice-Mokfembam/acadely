'use client';

import {useMemo} from 'react';
import {Users,GraduationCap,School,BookOpen} from 'lucide-react';
import {calculate,type Snapshot} from '../lib/model';
import {classLabel} from '../lib/education';

export default function SchoolOverview({snapshot,term,section,french}:{snapshot:Snapshot;term:number;section:string;french:boolean}){
 const t=(en:string,fr:string)=>french?fr:en;
 const rooms=useMemo(()=>snapshot.classes.filter(room=>section==='All sections'||room.section===section),[snapshot.classes,section]);
 const performance=useMemo(()=>rooms.map(room=>{
  const results=snapshot.approvals.find(item=>item.class_id===room.id&&item.term===term)?.results||calculate(snapshot,room.id,term);
  const scores=results.flatMap(result=>result.average==null?[]:[result.average]);
  return {id:room.id,name:classLabel(room),assessed:scores.length,passed:scores.filter(score=>score>=10).length,sum:scores.reduce((total,score)=>total+score,0)};
 }),[snapshot,rooms,term]);
 const assessed=performance.reduce((total,room)=>total+room.assessed,0);
 const passed=performance.reduce((total,room)=>total+room.passed,0);
 const sum=performance.reduce((total,room)=>total+room.sum,0);
 const figures=[
  {label:t('Students','\u00c9l\u00e8ves'),value:snapshot.students.length,Icon:Users},
  {label:t('Teachers','Enseignants'),value:snapshot.members.filter(member=>member.role==='teacher'&&member.active!==false).length,Icon:GraduationCap},
  {label:t('Classes','Classes'),value:snapshot.classes.length,Icon:School},
  {label:t('Subjects','Mati\u00e8res'),value:new Set(snapshot.subjects.map(subject=>subject.name.trim().toLowerCase())).size,Icon:BookOpen},
 ];
 const percent=(count:number)=>assessed?`${(100*count/assessed).toFixed(1)}%`:'\u2014';
 return <div className="school-overview">
  <section aria-label={t('School totals','Effectifs de l\u2019\u00e9cole')}>
   <h2 className="school-overview-totals-heading">{t('School totals','Effectifs de l\u2019\u00e9cole')}</h2>
   <div className="school-overview-totals">
   {figures.map(({label,value,Icon})=><article key={label} className="school-overview-stat"><span className="school-overview-icon"><Icon size={20}/></span><div><span>{label}</span><strong>{value.toLocaleString(french?'fr':'en')}</strong></div></article>)}
   </div>
  </section>
  <section className="panel school-overview-performance">
   <div className="section-heading"><div><h2>{t('Academic performance','R\u00e9sultats scolaires')}</h2><p>{t('Term','Trimestre')} {term} \u00b7 {section==='All sections'?t('All sections','Toutes les sections'):section==='English'?t('English subsystem','Sous-syst\u00e8me anglophone'):t('French subsystem','Sous-syst\u00e8me francophone')}</p></div></div>
   <div className="school-overview-results">
    <div><span>{t('School average','Moyenne g\u00e9n\u00e9rale')}</span><strong>{assessed?(sum/assessed).toFixed(2):'\u2014'}<small>{assessed?' /20':''}</small></strong><span>{assessed} {t('students assessed','\u00e9l\u00e8ves \u00e9valu\u00e9s')}</span></div>
    <div><span>{t('Pass rate','Taux de r\u00e9ussite')}</span><strong className="school-overview-pass">{percent(passed)}</strong><span>{passed} {t('passed','admis')}</span></div>
    <div><span>{t('Failure rate','Taux d\u2019\u00e9chec')}</span><strong className="school-overview-fail">{percent(assessed-passed)}</strong><span>{assessed-passed} {t('failed','en \u00e9chec')}</span></div>
   </div>
  </section>
  <section className="panel school-overview-comparison">
   <div className="section-heading"><div><h2>{t('Class averages','Moyennes par classe')}</h2><p>{t('Average out of 20, based on saved marks','Moyenne sur 20, selon les notes enregistr\u00e9es')}</p></div></div>
   {assessed?<div className="school-overview-chart">{performance.filter(room=>room.assessed>0).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map(room=>{
    const average=room.sum/room.assessed;
    return <div key={room.id} className="school-overview-chart-row"><span>{room.name}</span><div className="school-overview-track"><i style={{width:`${average/20*100}%`}}/></div><strong>{average.toFixed(2)}</strong></div>;
   })}</div>:<p className="school-overview-empty">{t('Class averages will appear when marks are saved.','Les moyennes appara\u00eetront apr\u00e8s l\u2019enregistrement des notes.')}</p>}
  </section>
 </div>
}
