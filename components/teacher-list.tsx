'use client';

import {Download} from 'lucide-react';
import type {Snapshot} from '../lib/model';
import {createTeacherList,downloadTeacherListPdf} from '../lib/teacher-lists';

export default function TeacherList({snapshot,french,busy,onDownload}:{snapshot:Snapshot;french:boolean;busy:boolean;onDownload:(action:()=>Promise<void>)=>void}){
 const entries=createTeacherList(snapshot),t=(en:string,fr:string)=>french?fr:en;
 return <section className="panel">
  <div className="section-heading">
   <div><h2>{t('Teachers list','Liste des enseignants')}</h2><p>{snapshot.school.name} · {snapshot.school.year} · {entries.length} {t('teachers','enseignants')}</p></div>
   <button className="button primary" disabled={busy||!entries.length} onClick={()=>onDownload(()=>downloadTeacherListPdf(snapshot,french))}><Download size={16}/>{t('Download PDF','Télécharger le PDF')}</button>
  </div>
  {entries.length?<div className="table-scroll"><table aria-label={t('Teachers list','Liste des enseignants')}>
   <thead><tr><th>#</th><th>{t('Teacher','Enseignant')}</th><th>{t('Contact details','Coordonnées')}</th><th>{t('Class','Classe')}</th><th>{t('Subjects / responsibility','Matières / responsabilité')}</th></tr></thead>
   <tbody>{entries.map(({teacher,classes},index)=>{
    const rows=classes.length?classes:[{id:'unassigned',name:'—',subjects:[t('Unassigned','Sans affectation')],classMaster:false}];
    return rows.map((room,rowIndex)=><tr key={`${teacher.user_id}:${room.id}`}>
     {rowIndex===0&&<><td rowSpan={rows.length}>{index+1}</td><td rowSpan={rows.length}><strong>{teacher.name}</strong><small>{teacher.active===false?t('Inactive','Inactif'):t('Active','Actif')}</small></td><td rowSpan={rows.length}>{teacher.email&&<small>{teacher.email}</small>}{teacher.phone_number&&<small>{teacher.phone_number}</small>}{teacher.whatsapp_number&&teacher.whatsapp_number!==teacher.phone_number&&<small>WhatsApp: {teacher.whatsapp_number}</small>}{!teacher.email&&!teacher.phone_number&&!teacher.whatsapp_number&&'—'}</td></>}
     <td>{room.name}</td><td>{room.subjects.join(', ')||'—'}{room.classMaster&&<small>{t('Class master / mistress','Professeur principal')}</small>}</td>
    </tr>);
   })}</tbody>
  </table></div>:<div className="empty"><h3>{t('No teachers registered','Aucun enseignant enregistré')}</h3><p>{t('Add teachers to generate your school list.','Ajoutez des enseignants pour générer votre liste.')}</p></div>}
 </section>;
}
