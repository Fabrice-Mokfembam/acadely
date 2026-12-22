import {Info} from 'lucide-react';

export default function AcademicSetupGuide({tab,french}:{tab:'structure'|'classes'|'subjects'|'tools'|'students'|'class-lists'|'teachers'|'mark-submissions'|'submission-overview'|'submission-deadlines'|'results'|'report-cards'|'statistics';french:boolean}){
 const t=(en:string,fr:string)=>french?fr:en;
 const guides={
  structure:{
   title:t('Choose how your school assesses students','Choisissez le mode d’évaluation de votre école'),
   body:<><p><strong>{t('Standard','Standard')}</strong> — {t('Six sequences per year, two per term. Each sequence has one mark out of 20.','Six séquences par an, deux par trimestre. Chaque séquence a une note sur 20.')}</p><p><strong>{t('Pre-evaluation','Pré-évaluation')}</strong> — {t('Each sequence includes a pre-evaluation and an exam, each worth 50%. Two sequence results form the term average.','Chaque séquence comprend une pré-évaluation et un examen, chacun comptant pour 50 %. Deux résultats de séquence forment la moyenne trimestrielle.')}</p></>
  },
  classes:{
   title:t('Set up your classes','Configurez vos classes'),
   body:<p>{t('Choose the subsystem, create the class level and select General, Commercial or Technical. For technical classes, choose the appropriate trade.','Choisissez le sous-système, créez le niveau et sélectionnez Général, Commercial ou Technique. Pour une classe technique, choisissez la spécialité.')}</p>
  },
  subjects:{
   title:t('Configure subjects and teachers','Configurez les matières et les enseignants'),
   body:<p>{t('Select a class, add its subjects and coefficients, then assign the teachers. You can assign more than one teacher to a subject and choose a class master or mistress.','Sélectionnez une classe, ajoutez ses matières et coefficients, puis affectez les enseignants. Vous pouvez affecter plusieurs enseignants à une matière et choisir un professeur principal.')}</p>
  },
  students:{
   title:t('Manage student enrolment','Gérez les inscriptions'),
   body:<p>{t('Select the subsystem and class to view its students. Add students individually or import a class list. Enrolment applies to the entire academic year.','Sélectionnez le sous-système et la classe pour consulter ses élèves. Ajoutez des élèves individuellement ou importez une liste. L’inscription couvre toute l’année scolaire.')}</p>
  },
  'class-lists':{
   title:t('Generate a class list','Générez une liste de classe'),
   body:<p>{t('Select a class level, programme and assessment period. Download a PDF or Excel list with blank mark columns for teachers to fill in. Choose All programmes to include every student at that level.','Sélectionnez le niveau, la filière et la période. Téléchargez une liste PDF ou Excel avec des colonnes de notes vides. Choisissez Toutes les filières pour inclure tous les élèves du niveau.')}</p>
  },
  teachers:{
   title:t('Manage your teaching team','Gérez votre équipe enseignante'),
   body:<p>{t('Create teacher accounts and assign classes and subjects for the academic year. Use Manage account to update login details and Teachers list to download your staff directory.','Créez les comptes des enseignants et affectez les classes et matières pour l’année scolaire. Gérez les comptes et téléchargez la liste du personnel.')}</p>
  },
  'mark-submissions':{
   title:t('Saving and submitting marks','Enregistrement et soumission des notes'),
   body:<><p>{t('Marks save automatically as you enter them. Leave a mark blank if a student does not take the subject.','Les notes s’enregistrent automatiquement pendant la saisie. Laissez la note vide si un élève ne suit pas la matière.')}</p><p><strong>{t('Submit marks','Soumettre les notes')}</strong> — {t('Locks the selected subject and assessment. If a correction is needed, the administrator can select that assessment and use Reopen submission.','Verrouille la matière et l’évaluation sélectionnées. Pour une correction, l’administrateur peut sélectionner l’évaluation et rouvrir la soumission.')}</p></>
  },
  'submission-overview':{
   title:t('Track marks by class and subject','Suivez les notes par classe et matière'),
   body:<><p>{t('Choose a term, assessment and class to see which subjects have saved marks, which have been submitted and which have been reopened for corrections.','Choisissez un trimestre, une évaluation et une classe pour voir les matières dont les notes sont enregistrées, soumises ou rouvertes pour correction.')}</p><p>{t('The student count shows how many students have recorded marks. Blank marks are allowed. Select View marks to open a subject.','Le nombre d’élèves indique combien ont des notes enregistrées. Les notes vides sont autorisées. Sélectionnez Voir les notes pour ouvrir une matière.')}</p></>
  },
  'submission-deadlines':{
   title:t('How submission deadlines work','Fonctionnement des dates limites'),
   body:<><p>{t('A deadline is optional and applies to all teachers for the selected assessment. Once the date and time pass, teachers can view saved marks but cannot edit or submit them. Existing marks remain available for results and report cards.','Une date limite est facultative et s’applique à tous les enseignants pour l’évaluation choisie. Après cette date, les enseignants peuvent consulter les notes enregistrées, mais ne peuvent plus les modifier ni les soumettre. Les notes restent disponibles pour les résultats et les bulletins.')}</p><p>{t('The deadline does not automatically submit marks or approve results. Administrators can extend or clear it to restore teacher access. Submitted or approved marks must also be reopened before editing.','La date limite ne soumet pas automatiquement les notes et ne valide pas les résultats. L’administrateur peut la prolonger ou la supprimer pour rétablir l’accès. Les notes soumises ou validées doivent aussi être rouvertes avant modification.')}</p></>
  },
  results:{
   title:t('Review and approve results','Vérifiez et validez les résultats'),
   body:<><p>{t('Results use saved marks and subject coefficients. Blank marks and exemptions are excluded. In schools using pre-evaluation, the pre-evaluation and exam are averaged for each sequence, then the two sequences form the term average.','Les résultats utilisent les notes enregistrées et les coefficients des matières. Les notes vides et les dispenses sont exclues. Avec la pré-évaluation, la moyenne de la pré-évaluation et de l’examen donne la note de séquence, puis les deux séquences forment la moyenne trimestrielle.')}</p><p><strong>{t('Approve results','Valider les résultats')}</strong> — {t('Locks all marks for the selected classes and term and finalizes their report cards.','Verrouille toutes les notes des classes et du trimestre sélectionnés et finalise leurs bulletins.')}</p><p><strong>{t('Reopen results','Rouvrir les résultats')}</strong> — {t('Reopens all subjects for the selected classes and term at once. Saved marks are retained. For an individual correction, use Mark submissions. Any submission deadline still applies.','Rouvre toutes les matières des classes et du trimestre sélectionnés en une seule fois. Les notes sont conservées. Pour une correction individuelle, utilisez la saisie des notes. Toute date limite reste applicable.')}</p></>
  },
  'report-cards':{
   title:t('Preview, download and print report cards','Prévisualisez, téléchargez et imprimez les bulletins'),
   body:<><p>{t('Choose the term, class level and programme. Select View all reports for the class or Preview & download for an individual student. In the preview, use Print or Download PDF.','Choisissez le trimestre, le niveau et la filière. Sélectionnez Voir tous les bulletins pour la classe ou Prévisualiser et télécharger pour un élève. Dans l’aperçu, utilisez Imprimer ou Télécharger le PDF.')}</p><p>{t('Report cards are available before results are approved, using the marks already saved. They remain drafts until approval. Use School-wide PDF to download all student reports for the term.','Les bulletins sont disponibles avant la validation des résultats, à partir des notes déjà enregistrées. Ils restent provisoires jusqu’à la validation. Utilisez le PDF de toute l’école pour télécharger tous les bulletins du trimestre.')}</p></>
  },
  statistics:{
   title:t('Understand school performance','Comprenez les performances scolaires'),
   body:<><p>{t('Choose a subsystem and term, then use the filters to compare classes or subjects for a particular period. Detailed results shows the individual figures, and the performance dashboard shows trends and charts.','Choisissez un sous-système et un trimestre, puis filtrez par classe, matière et période. Les résultats détaillés affichent les chiffres et le tableau de bord présente les tendances.')}</p><p>{t('A pass is 10/20 or above. Pass and failure rates use students with recorded results. Blank and exempt marks are excluded.','La moyenne de réussite est de 10/20. Les taux de réussite et d’échec utilisent les résultats enregistrés. Les notes vides et les dispenses sont exclues.')}</p></>
  },
  tools:{
   title:t('Manage your academic records','Gérez vos dossiers scolaires'),
   body:<p>{t('Use these tools to import records in bulk, reuse subject lists, transfer students and manage progression between academic years.','Utilisez ces outils pour importer les données en masse, réutiliser les listes de matières, transférer les élèves et gérer leur passage d’une année à l’autre.')}</p>
  }
 };
 const guide=guides[tab];
 return <aside className="academic-setup-guide" aria-label={guide.title} style={{display:'flex',alignItems:'flex-start',gap:12,padding:'13px 16px',marginBottom:18,border:'1px solid #e7dfff',borderRadius:10,backgroundColor:'var(--lavender, #f3efff)',color:'#464064',fontSize:11,lineHeight:1.55}}><Info size={17} aria-hidden="true" style={{flexShrink:0,marginTop:2,color:'var(--violet, #7055e8)'}}/><div style={{minWidth:0,display:'grid',gap:3}}><strong style={{fontSize:12,fontWeight:650,color:'var(--violet, #7055e8)'}}>{guide.title}</strong>{guide.body}</div></aside>
}
