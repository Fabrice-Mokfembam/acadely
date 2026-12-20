import {calculate,teachesSubject, type Snapshot} from './model.ts';

export type ScoreStats = {assessed: number; passed: number; exempt?: number; score_sum: number; lowest: number | null; highest: number | null};
export type ClassStats = ScoreStats & {id: string; name: string; section: string; enrolled: number};
export type Period = 'term' | 'first' | 'second';
export type SubjectStats = {
  id: string; name: string; class_id: string; class_name: string; section: string; enrolled: number;
  first_submitted: boolean; second_submitted: boolean; periods: Record<Period, ScoreStats>;
};
export type SchoolStatistics = {classes: ClassStats[]; subjects: SubjectStats[]};

export function combineScores(rows: readonly ScoreStats[]): ScoreStats {
  return rows.reduce<ScoreStats>((stats, row) => ({
    assessed: stats.assessed + row.assessed,
    passed: stats.passed + row.passed,
    exempt: (stats.exempt ?? 0) + (row.exempt ?? 0),
    score_sum: stats.score_sum + row.score_sum,
    lowest: row.lowest === null ? stats.lowest : Math.min(stats.lowest ?? row.lowest, row.lowest),
    highest: row.highest === null ? stats.highest : Math.max(stats.highest ?? row.highest, row.highest),
  }), {assessed: 0, passed: 0, exempt: 0, score_sum: 0, lowest: null, highest: null});
}

function summarize(scores: number[], exempt = 0): ScoreStats {
  return {
    assessed: scores.length, passed: scores.filter(score => score >= 10).length, exempt,
    score_sum: scores.reduce((sum, score) => sum + score, 0),
    lowest: scores.length ? Math.min(...scores) : null, highest: scores.length ? Math.max(...scores) : null,
  };
}

export function demoStatistics(snapshot: Snapshot, term: number, teacherId?: string): SchoolStatistics {
  const classes: ClassStats[] = [], subjects: SubjectStats[] = [];
  const first = term * 2 - 1, second = term * 2;
  for (const room of snapshot.classes) {
    const roster = snapshot.students.filter(student => student.class_id === room.id);
    const classSubjects = snapshot.subjects.filter(subject => subject.class_id === room.id);
    const canReadClass = !teacherId || (room.class_master_id === teacherId && classSubjects.some(subject => teachesSubject(snapshot, subject, teacherId)));
    if (canReadClass) {
      const approved = snapshot.approvals.find(item => item.class_id === room.id && item.term === term);
      classes.push({id: room.id, name: room.name, section: room.section, enrolled: roster.length, ...summarize((approved?.results??calculate(snapshot,room.id,term)).flatMap(result => result.average==null?[]:[result.average]))});
    }
    for (const subject of classSubjects) {
      if (!canReadClass && teacherId && !teachesSubject(snapshot, subject, teacherId)) continue;
      const submitted = (sequence: number) => snapshot.submissions.some(item => item.subject_id === subject.id && item.sequence === sequence && item.status === 'submitted');
      const period = (sequences: number[]) => {
        const scores: number[] = [];
        let exempt = 0;
        for (const student of roster) {
          const marks=sequences.map(sequence=>{
            const periods=snapshot.school.assessment_structure==='pre_evaluation'?[sequence,sequence+6]:[sequence];
            return snapshot.marks.filter(mark=>mark.subject_id===subject.id&&mark.student_id===student.id&&periods.includes(mark.sequence));
          });
          const recorded=marks.flat();
          if(recorded.length&&recorded.every(mark=>mark.status==='exempt'))exempt++;
          const paired=marks.flatMap(items=>{
            const values=items.filter(mark=>mark.status!=='exempt').map(mark=>mark.value??0);
            return values.length?[values.reduce((sum,value)=>sum+value,0)/values.length]:[];
          });
          if(paired.length)scores.push(paired.reduce((sum,value)=>sum+value,0)/paired.length);
        }
        return summarize(scores, exempt);
      };
      subjects.push({
        id: subject.id, name: subject.name, class_id: room.id, class_name: room.name, section: room.section, enrolled: roster.length,
        first_submitted: submitted(first), second_submitted: submitted(second),
        periods: {first: period([first]), second: period([second]), term: period([first, second])},
      });
    }
  }
  return {classes, subjects};
}
