'use client';

import {classLabel} from '../lib/education';
import {useState} from 'react';
import {Pencil,Search} from 'lucide-react';
import {teachesSubject, type Snapshot,type Member} from '../lib/model';
import ViewSwitch, {type ListView} from './view-switch';

export default function TeacherDirectory({snapshot, search, onSearch,onManage,onAssign}: {
  snapshot: Snapshot;
  search: string;
  onSearch: (value: string) => void;
  onManage: (teacher:Member) => void;
  onAssign: (teacher:Member) => void;
}) {
  const [view, setView] = useState<ListView>('table');
  const teachers = snapshot.members.filter(member => member.role === 'teacher');
  const query = search.trim().toLowerCase();
  const visibleTeachers = teachers
    .filter(teacher => `${teacher.name} ${[teacher.email,teacher.phone_number].filter(Boolean).join(' · ')} ${teacher.phone_number||''}`.toLowerCase().includes(query))
    .map(teacher => ({
      ...teacher,
      assignments: snapshot.subjects.filter(subject => teachesSubject(snapshot, subject, teacher.user_id)),
    }));
  const classNames = new Map(snapshot.classes.map(room => [room.id, classLabel(room)]));
  const assignmentLabel = (assignment: Snapshot['subjects'][number]) =>
    [assignment.name, classNames.get(assignment.class_id)].filter(Boolean).join(' · ');

  return (
    <section className="panel">
      <div className="section-heading">
        <div><h2>Teaching team</h2><p>School-managed teacher accounts and their assignments.</p></div>
        <div className="teacher-directory-controls">
          <label className="search-box">
            <Search size={16}/>
            <input aria-label="Find a teacher" value={search} onChange={event => onSearch(event.target.value)} placeholder="Find a teacher…"/>
          </label>
          <ViewSwitch label="Teacher list view" view={view} onChange={setView}/>
        </div>
      </div>
      {visibleTeachers.length === 0 ? (
        <div className="empty">
          <h3>{teachers.length ? 'No teachers found' : 'Build your teaching team'}</h3>
          <p>{teachers.length ? 'Try another name, email address or phone number.' : 'Create teacher accounts, then assign their classes and subjects here.'}</p>
        </div>
      ) : view === 'cards' ? (
        <div className="teacher-grid">
          {visibleTeachers.map(teacher => (
            <article className="teacher-card" key={teacher.user_id}>
              <h3>{teacher.name}</h3><p>{[teacher.email,teacher.phone_number].filter(Boolean).join(' · ')}</p><span className="status"><i className={`status-dot ${teacher.active===false?'amber':'green'}`}/>{teacher.active===false?'Inactive':'Active'}</span>
              <div>{teacher.assignments.map(assignment => <span className="assignment-tag" key={assignment.id}>{assignmentLabel(assignment)}</span>)}</div>
              <div className="teacher-row-actions"><button className="button secondary" disabled={teacher.active===false} onClick={()=>onAssign(teacher)}><Pencil size={14}/>Assignments</button><button className="button secondary" onClick={()=>onManage(teacher)}>Manage account</button></div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="teacher-directory-table" aria-label="Teaching team">
            <thead><tr><th scope="col">Teacher</th><th scope="col">Classes</th><th scope="col">Subjects</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {visibleTeachers.map(teacher => (
                <tr key={teacher.user_id}>
                  <td><strong>{teacher.name}</strong><small>{[teacher.email,teacher.phone_number].filter(Boolean).join(' · ')}</small></td>
                  <td>{[...new Set(teacher.assignments.map(assignment=>classNames.get(assignment.class_id)))].filter(Boolean).join(', ')||'—'}</td>
                  <td>{teacher.assignments.length ? [...new Set(teacher.assignments.map(assignment=>assignment.name))].join(', ') : 'Unassigned'}</td>
                  <td><span className="status"><i className={`status-dot ${teacher.active===false?'amber':'green'}`}/>{teacher.active===false?'Inactive':'Active'}</span></td>
                  <td><div className="teacher-row-actions"><button type="button" className="text-button" disabled={teacher.active===false} onClick={()=>onAssign(teacher)}><Pencil size={14}/> Assignments</button><button type="button" className="text-button" onClick={()=>onManage(teacher)}>Manage account</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
