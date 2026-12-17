'use client';

import {useState} from 'react';
import {Search} from 'lucide-react';
import {teachesSubject, type Snapshot} from '../lib/model';
import ViewSwitch, {type ListView} from './view-switch';

export default function TeacherDirectory({snapshot, search, onSearch}: {
  snapshot: Snapshot;
  search: string;
  onSearch: (value: string) => void;
}) {
  const [view, setView] = useState<ListView>('table');
  const teachers = snapshot.members.filter(member => member.role === 'teacher');
  const query = search.trim().toLowerCase();
  const visibleTeachers = teachers
    .filter(teacher => `${teacher.name} ${teacher.email}`.toLowerCase().includes(query))
    .map(teacher => ({
      ...teacher,
      initials: teacher.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join(''),
      assignments: snapshot.subjects.filter(subject => teachesSubject(snapshot, subject, teacher.user_id)),
    }));
  const classNames = new Map(snapshot.classes.map(room => [room.id, room.name]));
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
          <p>{teachers.length ? 'Try another name or email address.' : 'Create teacher accounts, then assign subjects in Academic setup.'}</p>
        </div>
      ) : view === 'cards' ? (
        <div className="teacher-grid">
          {visibleTeachers.map(teacher => (
            <article className="teacher-card" key={teacher.user_id}>
              <div className="person-avatar" aria-hidden="true">{teacher.initials}</div>
              <h3>{teacher.name}</h3><p>{teacher.email}</p>
              <div>{teacher.assignments.map(assignment => <span className="assignment-tag" key={assignment.id}>{assignmentLabel(assignment)}</span>)}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="teacher-directory-table" aria-label="Teaching team">
            <thead><tr><th scope="col">Teacher</th><th scope="col">Email address</th><th scope="col">Assignments</th></tr></thead>
            <tbody>
              {visibleTeachers.map(teacher => (
                <tr key={teacher.user_id}>
                  <td><div className="person"><span className="person-avatar" aria-hidden="true">{teacher.initials}</span><strong>{teacher.name}</strong></div></td>
                  <td>{teacher.email}</td>
                  <td>{teacher.assignments.length ? <ul>{teacher.assignments.map(assignment => <li className="assignment-tag" key={assignment.id}>{assignmentLabel(assignment)}</li>)}</ul> : 'No assignments yet'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
