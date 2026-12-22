import {Info} from 'lucide-react';

export default function AcademicSetupGuide({tab,french}:{tab:'structure'|'classes'|'subjects'|'tools'|'students'|'class-lists'|'teachers';french:boolean}){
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
  tools:{
   title:t('Manage your academic records','Gérez vos dossiers scolaires'),
   body:<p>{t('Use these tools to import records in bulk, reuse subject lists, transfer students and manage progression between academic years.','Utilisez ces outils pour importer les données en masse, réutiliser les listes de matières, transférer les élèves et gérer leur passage d’une année à l’autre.')}</p>
  }
 };
 const guide=guides[tab];
 return <aside className="academic-setup-guide" aria-label={guide.title} style={{display:'flex',alignItems:'flex-start',gap:12,padding:'13px 16px',marginBottom:18,border:'1px solid #e7dfff',borderRadius:10,backgroundColor:'var(--lavender, #f3efff)',color:'#464064',fontSize:11,lineHeight:1.55}}><Info size={17} aria-hidden="true" style={{flexShrink:0,marginTop:2,color:'var(--violet, #7055e8)'}}/><div style={{minWidth:0,display:'grid',gap:3}}><strong style={{fontSize:12,fontWeight:650,color:'var(--violet, #7055e8)'}}>{guide.title}</strong>{guide.body}</div></aside>
}
