'use client';

import {classLabel} from '../lib/education';
import type {Snapshot} from '../lib/model';
import {useEffect, useState} from 'react';
import {combineScores, type Period, type SchoolStatistics, type ScoreStats} from '../lib/statistics';
import {getSupabase} from '../lib/supabase';

const score = (value: number | null) => value === null ? '—' : value.toFixed(2);
const rate = (count: number, total: number) => total ? `${(100 * count / total).toFixed(1)}%` : '—';

export default function StatisticsDashboard({schoolId, term, section, admin, demoData, refreshKey}: {
  schoolId: string; term: number; section: string; admin: boolean; demoData?: SchoolStatistics; refreshKey: Snapshot;
}) {
  const [loaded, setLoaded] = useState<{schoolId: string; term: number; data?: SchoolStatistics; error?: string}>();
  const [period, setPeriod] = useState<Period>('term');
  const [classId, setClassId] = useState('');
  useEffect(() => {
    if (demoData) return;
    const supabase = getSupabase();
    if (!supabase) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const {data, error} = await supabase.rpc('school_statistics', {p_school: schoolId, p_term: term}).abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;
        setLoaded({schoolId, term, data: data as SchoolStatistics});
      } catch {
        if (!controller.signal.aborted) setLoaded(previous=>({schoolId,term,data:previous?.schoolId===schoolId&&previous.term===term?previous.data:undefined,error:'Statistics could not be refreshed. Use Refresh school data to try again.'}));
      }
    })();
    return () => controller.abort();
  }, [schoolId, term, refreshKey, !!demoData]);

  const current = loaded?.schoolId === schoolId && loaded.term === term ? loaded : undefined;
  const data = demoData ?? current?.data;
  if (!data) return <section className="panel"><div className="section-heading" role={current?.error ? 'alert' : 'status'}>{current?.error || 'Loading statistics…'}</div></section>;
  const matchesSection = (value: string) => section === 'All sections' || section === value;
  const labelFor=(id:string,fallback:string)=>{const room=refreshKey.classes.find(item=>item.id===id);return room?classLabel(room):fallback};
  const classes = data.classes.filter(room => matchesSection(room.section)).map(room=>({...room,name:labelFor(room.id,room.name)}));
  const subjects = data.subjects.filter(subject => matchesSection(subject.section)).map(subject=>({...subject,class_name:labelFor(subject.class_id,subject.class_name)}));
  const classOptions = new Map([...classes.map(room => [room.id, room.name] as const), ...subjects.map(subject => [subject.class_id, subject.class_name] as const)]);
  const selectedClass = classOptions.has(classId) ? classId : '';
  const visibleSubjects = subjects.filter(subject => !selectedClass || subject.class_id === selectedClass);
  const summary = combineScores(classes);
  const enrolled = classes.reduce((total, room) => total + room.enrolled, 0);
  const names = [...new Set(subjects.map(subject => subject.name))];

  return <div className="statistics-details">
    {current?.error&&<p className="form-hint" role="alert">{current.error}</p>}
    {admin && <section aria-label="School statistics" className="statistics-summary">
      <div><span>School pass rate</span><strong>{rate(summary.passed, summary.assessed)}</strong><small>{summary.passed} passed · {summary.assessed - summary.passed} failed</small></div>
      <div><span>School average /20</span><strong>{score(summary.assessed ? summary.score_sum / summary.assessed : null)}</strong><small>Weighted by number of assessed students</small></div>
      <div><span>Saved results coverage</span><strong>{summary.assessed}<em> / {enrolled}</em></strong><small>{enrolled - summary.assessed} students without marks</small></div>
    </section>}
    {(admin || classes.length > 0) && <section className="panel">
      <div className="section-heading"><div><h2>{admin ? 'Class results' : 'Classes I supervise'}</h2><p>Class averages and pass rates use currently saved term marks.</p></div></div>
      <StatsTable label="Class" rows={classes.map(room => ({id: room.id, name: room.name, enrolled: room.enrolled, stats: room}))}/>
    </section>}
    <section className="panel">
      <div className="section-heading">
        <div><h2>Subject results</h2><p>Counts and pass rates include only students with assessed marks for the selected subject and period.</p></div>
        <div className="statistics-detail-filters">
          <select aria-label="Subject statistics period" value={period} onChange={event => setPeriod(event.target.value as Period)}>
            <option value="term">Full term</option><option value="first">Sequence {term * 2 - 1}</option><option value="second">Sequence {term * 2}</option>
          </select>
          <select aria-label="Subject statistics class" value={selectedClass} onChange={event => setClassId(event.target.value)}>
            <option value="">All classes</option>{[...classOptions].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
      </div>
      <StatsTable label="Subject" showExempt rows={visibleSubjects.map(subject => ({
        id: subject.id, name: subject.name, stats: subject.periods[period],
        detail: `${subject.class_name} · ${Number(subject.first_submitted) + Number(subject.second_submitted)}/2 sequences submitted`,
      }))}/>
    </section>
    {admin && <section className="panel">
      <div className="section-heading"><div><h2>School-wide subject comparison</h2><p>Combines assessed students across classes by subject name for the selected period.</p></div></div>
      <StatsTable label="Subject" showExempt rows={names.sort().map(name => {
        const matching = subjects.filter(subject => subject.name === name);
        return {id: name, name, detail: `${matching.length} classes`, stats: combineScores(matching.map(subject => subject.periods[period]))};
      })}/>
    </section>}
    <p className="form-hint">Pass mark is 10/20. Absences count as zero. Exemptions and unavailable marks are excluded from pass and fail rates.</p>
  </div>;
}

function StatsTable({label, rows, showExempt = false}: {
  label: string; rows: {id: string; name: string; detail?: string; enrolled?: number; stats: ScoreStats}[]; showExempt?: boolean;
}) {
  if (!rows.length) return <p className="empty">No {label.toLowerCase()} statistics are available for this selection.</p>;
  return <div className="table-scroll"><table aria-label={`${label} statistics`}>
    <thead><tr>{[label, label==='Subject'?'Assessed':'Assessed / Enrolled', 'Passed', 'Failed', 'Pass rate', 'Fail rate', 'Average /20', 'Lowest', 'Highest', ...(showExempt ? ['Exempt'] : [])].map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
    <tbody>{rows.map(({id, name, detail, enrolled, stats}) => {
      const failed = stats.assessed - stats.passed;
      return <tr key={id}>
        <td><strong>{name}</strong>{detail && <small>{detail}</small>}</td>
        <td>{stats.assessed}{enrolled!==undefined&&` / ${enrolled}`}</td><td>{stats.assessed ? (label==='Subject'?`${stats.passed} of ${stats.assessed}`:stats.passed) : '—'}</td><td>{stats.assessed ? failed : '—'}</td>
        <td><span className="statistics-pass">{rate(stats.passed, stats.assessed)}</span></td><td>{rate(failed, stats.assessed)}</td>
        <td>{score(stats.assessed ? stats.score_sum / stats.assessed : null)}</td><td>{score(stats.lowest)}</td><td>{score(stats.highest)}</td>
        {showExempt && <td>{stats.exempt ?? 0}</td>}
      </tr>;
    })}</tbody>
  </table></div>;
}
