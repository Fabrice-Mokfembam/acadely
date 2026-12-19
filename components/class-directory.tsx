'use client';

import {useState} from 'react';
import {ArrowRight, BookOpen, Plus,Pencil} from 'lucide-react';
import type {ClassRoom, Snapshot} from '../lib/model';
import ViewSwitch, {type ListView} from './view-switch';
import {educationTypes,trades} from '../lib/education';

export default function ClassDirectory({snapshot, classes, selectedId, onSelect, onAdd,onEdit}: {
  snapshot: Snapshot;
  classes: ClassRoom[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (room:ClassRoom) => void;
}) {
  const [view, setView] = useState<ListView>('table');
  const [education,setEducation]=useState('');
  const [specialization,setSpecialization]=useState('');
  const specializations=[...new Set([...educationTypes.filter(type=>!education||type===education).flatMap(type=>trades[type]),...classes.filter(room=>!education||(room.education_type||'General')===education).map(room=>room.specialization||'').filter(Boolean)])].sort();
  const rows = classes.filter(room=>(!education||(room.education_type||'General')===education)&&(!specialization||room.specialization===specialization)).map(room => ({
    ...room,
    studentCount: snapshot.students.filter(student => student.class_id === room.id).length,
    subjectCount: snapshot.subjects.filter(subject => subject.class_id === room.id).length,
  }));

  return (
    <section className="panel">
      <div className="section-heading">
        <div><h2>Levels &amp; classes</h2><p>Organize classes by section, education type and specialization.</p></div>
        <div className="teacher-directory-controls">
          <ViewSwitch label="Class list view" view={view} onChange={setView}/>
          <button type="button" className="button primary" onClick={onAdd}><Plus size={16}/>Add class</button>
        </div>
      </div>
      <div className="class-classification-filters">
        <select aria-label="Education type" value={education} onChange={event=>{setEducation(event.target.value);setSpecialization('')}}><option value="">All education types</option>{['General','Technical','Commercial'].map(type=><option key={type}>{type}</option>)}</select>
        {education!=='General'&&<select aria-label="Specialization" value={specialization} onChange={event=>setSpecialization(event.target.value)}><option value="">All specializations</option>{specializations.map(name=><option key={name}>{name}</option>)}</select>}
      </div>
      {rows.length === 0 ? (
        <div className="empty">
          <div className="empty-icon"><BookOpen size={25}/></div>
          <h3>{classes.length?'No matching classes':'No classes yet'}</h3><p>{classes.length?'Choose different classification filters.':'Create your first class to enrol students and assign subjects.'}</p>
        </div>
      ) : view === 'cards' ? (
        <div className="class-grid">
          {rows.map(room => (
            <article key={room.id} className={`class-card ${selectedId === room.id ? 'selected' : ''}`}>
              <span className="class-icon"><BookOpen size={20}/></span><h3>{room.name}</h3>
              <p>{room.level} · {room.section} · {room.education_type||'General'}{room.specialization?' · '+room.specialization:''}</p><span>{room.studentCount} students · {room.subjectCount} subjects</span><div className="class-card-actions"><button type="button" className="text-button" onClick={()=>onSelect(room.id)}>View subjects <ArrowRight size={14}/></button><button type="button" className="text-button" onClick={()=>onEdit(room)}><Pencil size={14}/> Edit</button></div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="class-directory-table" aria-label="Levels and classes">
            <thead><tr><th scope="col">Class</th><th scope="col">Level</th><th scope="col">Section</th><th scope="col">Education type</th><th scope="col">Specialization</th><th scope="col">Students</th><th scope="col">Subjects</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {rows.map(room => (
                <tr key={room.id} className={selectedId === room.id ? 'selected' : undefined}>
                  <td><button type="button" className="text-button class-directory-name" title={room.name} aria-pressed={selectedId === room.id} onClick={() => onSelect(room.id)}><span>{room.name}</span><ArrowRight size={14}/></button></td>
                  <td title={room.level}>{room.level}</td><td>{room.section}</td><td>{room.education_type||'General'}</td><td title={room.specialization||undefined}>{room.specialization||'—'}</td><td>{room.studentCount}</td><td>{room.subjectCount}</td><td><button className="text-button" onClick={()=>onEdit(room)}><Pencil size={14}/> Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
