'use client';

import {useState} from 'react';
import {ArrowRight, BookOpen, Plus} from 'lucide-react';
import type {ClassRoom, Snapshot} from '../lib/model';
import ViewSwitch, {type ListView} from './view-switch';

export default function ClassDirectory({snapshot, classes, selectedId, onSelect, onAdd}: {
  snapshot: Snapshot;
  classes: ClassRoom[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
}) {
  const [view, setView] = useState<ListView>('table');
  const rows = classes.map(room => ({
    ...room,
    studentCount: snapshot.students.filter(student => student.class_id === room.id).length,
    subjectCount: snapshot.subjects.filter(subject => subject.class_id === room.id).length,
  }));

  return (
    <section className="panel">
      <div className="section-heading">
        <div><h2>Levels &amp; classes</h2><p>English and French classes are configured independently.</p></div>
        <div className="teacher-directory-controls">
          <ViewSwitch label="Class list view" view={view} onChange={setView}/>
          <button type="button" className="button primary" onClick={onAdd}><Plus size={16}/>Add class</button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="empty">
          <div className="empty-icon"><BookOpen size={25}/></div>
          <h3>No classes yet</h3><p>Create your first class to enrol students and assign subjects.</p>
        </div>
      ) : view === 'cards' ? (
        <div className="class-grid">
          {rows.map(room => (
            <button type="button" key={room.id} className={`class-card ${selectedId === room.id ? 'selected' : ''}`} aria-pressed={selectedId === room.id} onClick={() => onSelect(room.id)}>
              <span className="class-icon"><BookOpen size={20}/></span><h3>{room.name}</h3>
              <p>{room.level} · {room.section}</p><span>{room.studentCount} students · {room.subjectCount} subjects</span><ArrowRight size={17}/>
            </button>
          ))}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="class-directory-table" aria-label="Levels and classes">
            <thead><tr><th scope="col">Class</th><th scope="col">Level</th><th scope="col">Section</th><th scope="col">Students</th><th scope="col">Subjects</th></tr></thead>
            <tbody>
              {rows.map(room => (
                <tr key={room.id} className={selectedId === room.id ? 'selected' : undefined}>
                  <td><button type="button" className="text-button" aria-pressed={selectedId === room.id} onClick={() => onSelect(room.id)}>{room.name}<ArrowRight size={14}/></button></td>
                  <td>{room.level}</td><td>{room.section}</td><td>{room.studentCount}</td><td>{room.subjectCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
