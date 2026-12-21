import {classLabel} from '../lib/education';
import {ArrowRight, BookOpen} from 'lucide-react';
import {assessmentLabel} from '../lib/model';
import type {ClassRoom, Snapshot, Subject} from '../lib/model';

export default function TeacherAssignments({classes, subjects, submissions, term, sequence, french, onOpen}: {
  classes: ClassRoom[];
  subjects: Subject[];
  submissions: Snapshot['submissions'];
  term: number;
  sequence: number;
  french: boolean;
  onOpen: (subject: Subject) => void;
}) {
  const t = (english: string, translated: string) => french ? translated : english;
  const assignments = classes.flatMap(room => subjects.filter(subject => subject.class_id === room.id).map(subject => ({room, subject})));
  const statuses = new Map(submissions.filter(item => item.sequence === sequence).map(item => [item.subject_id, item.status]));

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>{t('My assignments', 'Mes affectations')}</h2>
          <p>{t('Term', 'Trimestre')} {term} · {assessmentLabel(sequence,french)}</p>
        </div>
      </div>
      {assignments.length ? (
        <div className="table-scroll">
          <table aria-label={t('Assigned classes and subjects', 'Classes et matières affectées')}>
            <thead><tr>
              <th scope="col">{t('Class', 'Classe')}</th>
              <th scope="col">{t('Subject', 'Matière')}</th>
              <th scope="col">{t('Status', 'Statut')}</th>
              <th scope="col">{t('Marks', 'Notes')}</th>
            </tr></thead>
            <tbody>
              {assignments.map(({room, subject}) => {
                const status = statuses.get(subject.id);
                const submitted = status === 'submitted';
                const label = submitted ? t('Submitted', 'Soumises') : status === 'returned' ? t('Returned for correction', 'Renvoyées pour correction') : t('Pending submission', 'En attente');
                const action = submitted ? t('View marks', 'Voir les notes') : status === 'returned' ? t('Correct marks', 'Corriger les notes') : t('Enter marks', 'Saisir les notes');
                return (
                  <tr key={subject.id}>
                    <td><strong>{classLabel(room)}</strong></td>
                    <td>{subject.name}</td>
                    <td><span className="status"><i className={`status-dot ${submitted ? 'green' : 'amber'}`}/>{label}</span></td>
                    <td><button type="button" className="text-button" aria-label={`${action} · ${subject.name} · ${room.name}`} onClick={() => onOpen(subject)}>{action}<ArrowRight size={15}/></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <div className="empty-icon"><BookOpen size={25}/></div>
          <h3>{t('No assignments in this view', 'Aucune affectation dans cette vue')}</h3>
          <p>{t('Check the section filter or ask your school administrator to assign a class and subject.', 'Vérifiez le filtre de section ou demandez une affectation à votre administrateur.')}</p>
        </div>
      )}
    </section>
  );
}
