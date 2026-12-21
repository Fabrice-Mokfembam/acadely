import {classLabel} from '../lib/education';
import {assessmentPeriods,assessmentLabel,type School} from '../lib/model';
import type {ClassProgress, ClassRoom} from '../lib/model';

export default function ClassProgressPanel({classes, progress, term, school, onEdit}: {
  classes: ClassRoom[];
  progress: ClassProgress[];
  term: number;
  school?:School;
  onEdit?: (classId: string) => void;
}) {
  if (!progress.length) return null;
  const sequences = assessmentPeriods(school,term);
  return (
    <section className="panel">
      <div className="section-heading"><div><h2>Class submission progress</h2><p>Term {term} · assessment periods</p></div></div>
      {progress.map(entry => {
        const room = classes.find(item => item.id === entry.class_id);
        if (!room) return null;
        const ready = entry.subjects.length > 0 && entry.subjects.every(subject => sequences.every(sequence => subject.submissions[sequence] === 'submitted'));
        return (
          <details key={entry.class_id} className="class-progress-group" open={!onEdit || undefined}>
            <summary>
              <strong>{classLabel(room)}</strong> · <span>{entry.approved_terms.includes(term) ? 'Report cards approved' : ready ? 'Ready for admin approval' : 'Awaiting marks'}</span>
            </summary>
            <div className="section-heading">
              <span>Class Master / Mistress · {entry.class_master_name || 'Unassigned'}</span>
              {onEdit && <button type="button" className="button secondary" onClick={() => onEdit(entry.class_id)}>Assign class master</button>}
            </div>
            <div className="table-scroll">
              <table aria-label={`${room.name} submission progress`}>
                <thead><tr><th scope="col">Subject</th><th scope="col">Teachers</th>{sequences.map(sequence=><th scope="col" key={sequence}>{assessmentLabel(sequence)}</th>)}</tr></thead>
                <tbody>
                  {entry.subjects.map(subject => (
                    <tr key={subject.id}><td><strong>{subject.name}</strong></td>
                      <td>{!subject.teachers?.length?'Unassigned':subject.teachers.map((teacher,index)=><small key={teacher.user_id||`${teacher.name}:${index}`}>{teacher.name}{teacher.email&&<> · <a href={`mailto:${teacher.email}`}>{teacher.email}</a></>}{teacher.phone_number&&<> · <a href={`tel:${teacher.phone_number}`}>{teacher.phone_number}</a></>}</small>)}</td>
                      {sequences.map(sequence=>{
                        const status = subject.submissions[sequence];
                        return <td key={sequence}><span className="status"><i className={`status-dot ${status==='submitted'?'green':'amber'}`}/>{status==='submitted'?'Submitted':status==='returned'?'Returned':'Not submitted'}</span></td>;
                      })}
                    </tr>
                  ))}
                  {!entry.subjects.length && <tr><td colSpan={4}>No subjects configured.</td></tr>}
                </tbody>
              </table>
            </div>
          </details>
        );
      })}
    </section>
  );
}
